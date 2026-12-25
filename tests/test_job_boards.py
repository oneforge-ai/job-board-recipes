import contextlib
import csv
import email.message
import gzip
import http.client
import io
import json
import pathlib
import socket
import sys
import tempfile
import unittest
import unittest.mock
import urllib.error

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "python"))

import job_boards

BOARDS = ["greenhouse:example-co", "lever:example-co", "ashby:example-co"]
HOSTS = {"boards-api.greenhouse.io": "greenhouse", "api.lever.co": "lever", "api.ashbyhq.com": "ashby"}


def stored(name):
    return json.loads((HERE / name).read_text(encoding="utf-8"))


class Answer(io.BytesIO):
    def __init__(self, body, headers=None):
        super().__init__(body)
        self.headers = headers or {}


def refusal(code, headers=()):
    message = email.message.Message()
    for name, value in headers:
        message[name] = value
    return urllib.error.HTTPError("https://example.com", code, "", message, io.BytesIO(b""))


class JobBoardsTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.file = pathlib.Path(folder.name) / "jobs.csv"
        self.day = "day-1"
        self.requests = []
        self.first_answers = []
        self.waits = []
        self.patch(socket, "socket", side_effect=AssertionError("a test used the network"))
        self.patch(job_boards.time, "sleep", side_effect=self.waits.append)
        self.patch(job_boards.urllib.request, "urlopen", side_effect=self.answer)

    def patch(self, owner, name, **options):
        change = unittest.mock.patch.object(owner, name, **options)
        change.start()
        self.addCleanup(change.stop)

    def answer(self, request, timeout):
        self.requests.append(request)
        if self.first_answers:
            first = self.first_answers.pop(0)
            if isinstance(first, Exception):
                raise first
            return first
        name = request.full_url.split("?")[0]
        if "example-co" not in name.lower():
            raise refusal(404)
        body = (HERE / "answers" / self.day / (HOSTS[request.host] + ".json")).read_bytes()
        return Answer(gzip.compress(body), {"Content-Encoding": "gzip"})

    def recipe(self, *arguments):
        self.output = io.StringIO()
        with contextlib.redirect_stdout(self.output), contextlib.redirect_stderr(self.output):
            return job_boards.main([*arguments, "--out", str(self.file)])

    def rows(self):
        with open(self.file, newline="", encoding="utf-8-sig") as file:
            return list(csv.DictReader(file))

    def test_the_first_run_writes_one_row_for_each_open_job(self):
        self.assertEqual(self.recipe(*BOARDS), 0)
        rows = self.rows()
        for row in rows:
            self.assertRegex(row.pop("first_seen"), r"^\d{4}-\d\d-\d\d$")
        self.assertEqual(rows, stored("expected-rows.json"))

    def test_a_second_run_with_the_same_answers_adds_0_rows(self):
        self.recipe(*BOARDS, "--new")
        before = self.file.read_bytes()
        self.assertEqual(self.recipe(*BOARDS, "--new"), 0)
        self.assertEqual(self.file.read_bytes(), before)

    def test_a_run_with_one_new_job_adds_1_row_and_keeps_the_old_rows(self):
        self.recipe(*BOARDS, "--new")
        before = self.rows()
        self.day = "day-2"
        self.assertEqual(self.recipe(*BOARDS, "--new"), 0)
        after = self.rows()
        self.assertEqual(after[:-1], before)
        self.assertEqual(after[-1]["title"], "Product Designer")

    def test_a_board_name_in_capital_letters_gives_no_second_copy(self):
        self.recipe("greenhouse:example-co", "--new")
        self.assertEqual(self.recipe("https://boards.greenhouse.io/Example-Co", "--new"), 0)
        self.assertIn("3 open jobs, 0 new", self.output.getvalue())
        self.assertEqual(len(self.rows()), 3)

    def test_a_row_that_the_user_deletes_comes_back(self):
        self.recipe("lever:example-co", "--new")
        lines = self.file.read_bytes().splitlines(keepends=True)
        self.file.write_bytes(b"".join(lines[:1] + lines[2:]))
        self.recipe("lever:example-co", "--new")
        self.assertEqual([row["title"] for row in self.rows()], ['Technician, "Night" Shift', "Account Manager"])

    def test_with_no_option_the_recipe_does_not_change_a_file_that_exists(self):
        self.recipe(*BOARDS)
        before = self.file.read_bytes()
        self.day = "day-2"
        self.assertEqual(self.recipe(*BOARDS), 2)
        self.assertEqual(self.file.read_bytes(), before)

    def test_columns_that_the_user_adds_or_moves_stay(self):
        self.file.write_text("notes,job_id,board,source,title\nmine,8000000001,example-co,greenhouse,Old", encoding="utf-8")
        self.assertEqual(self.recipe("greenhouse:example-co", "--new"), 0)
        rows = self.rows()
        self.assertEqual([row["job_id"] for row in rows], ["8000000001", "8000000002", "8000000003"])
        self.assertEqual([row["notes"] for row in rows], ["mine", "", ""])
        self.assertEqual(rows[1]["title"], "Développeur Web")

    def test_a_file_with_no_job_id_column_stays_as_it_is(self):
        self.file.write_text("name,phone\n", encoding="utf-8")
        self.assertEqual(self.recipe(*BOARDS, "--new"), 2)
        self.assertEqual(self.file.read_text(encoding="utf-8"), "name,phone\n")

    def test_one_board_that_fails_does_not_stop_the_others(self):
        self.assertEqual(self.recipe("greenhouse:no-such-name", "lever:example-co"), 1)
        self.assertIn("greenhouse:no-such-name: ERROR: no board has this name", self.output.getvalue())
        self.assertEqual(len(self.rows()), 2)

    def test_no_file_when_no_board_gives_an_answer(self):
        self.assertEqual(self.recipe("greenhouse:no-such-name", "not a board"), 1)
        self.assertFalse(self.file.exists())

    def test_a_title_cannot_become_a_formula(self):
        self.recipe("greenhouse:example-co")
        self.assertEqual(self.rows()[2]["title"], "'=Support Agent")

    def test_each_form_of_a_board_is_understood(self):
        forms = stored("board-forms.json")
        for text, source, name in forms["good"]:
            self.assertEqual(job_boards.parse_board(text), (source, name), text)
        for text in forms["bad"]:
            with self.assertRaises(job_boards.BoardError, msg=text):
                job_boards.parse_board(text)

    def test_a_board_file_is_read_line_by_line(self):
        boards = self.file.with_name("boards.txt")
        boards.write_text("greenhouse:example-co\n\nlever:example-co\ngreenhouse:example-co\n", encoding="utf-8")
        self.assertEqual(self.recipe("--boards", str(boards)), 0)
        self.assertEqual(len(self.requests), 2)
        self.assertEqual(len(self.rows()), 5)

    def test_a_board_file_that_is_not_utf_8_gives_a_clear_error(self):
        boards = self.file.with_name("boards.txt")
        boards.write_bytes("greenhouse:example-co\r\n".encode("utf-16"))
        self.assertEqual(self.recipe("--boards", str(boards)), 2)
        self.assertIn("boards.txt is not a UTF-8 file", self.output.getvalue())

    def test_a_salary_that_is_a_text_stops_only_its_board(self):
        jobs = [{"id": "1", "text": "Cook", "salaryRange": {"min": "80000", "max": "90000"}}]
        self.first_answers = [Answer(json.dumps(jobs).encode())]
        self.assertEqual(self.recipe("lever:example-co", "ashby:example-co"), 1)
        self.assertIn("a form that this recipe does not know", self.output.getvalue())
        self.assertEqual({row["source"] for row in self.rows()}, {"ashby"})

    def test_a_title_with_half_of_an_emoji_stops_no_board(self):
        jobs = {"jobs": [{"id": 1, "title": "Chef " + chr(0xD83D)}, {"id": 2, "title": "Cook"}]}
        self.first_answers = [Answer(json.dumps(jobs).encode())]
        self.assertEqual(self.recipe("greenhouse:example-co", "ashby:example-co"), 0)
        self.assertEqual([row["title"] for row in self.rows()][:2], ["Chef ?", "Cook"])

    def test_each_cell_has_quote_marks(self):
        self.recipe(*BOARDS)
        for line in self.file.read_text(encoding="utf-8-sig").splitlines():
            self.assertRegex(line, r'^"([^"]|"")*"(,"([^"]|"")*"){10}$')

    def test_a_file_with_no_quote_marks_gets_only_the_new_jobs(self):
        self.recipe("greenhouse:example-co")
        rows = self.rows()
        with open(self.file, "w", newline="", encoding="utf-8-sig") as file:
            writer = csv.DictWriter(file, job_boards.COLUMNS)
            writer.writeheader()
            writer.writerows(rows[:2])
        self.assertEqual(self.recipe("greenhouse:example-co", "--new"), 0)
        self.assertIn("3 open jobs, 1 new", self.output.getvalue())
        self.assertEqual(self.rows(), rows)

    def test_a_busy_board_gets_a_second_request_after_the_time_that_it_asks_for(self):
        self.first_answers = [refusal(429, [("Retry-After", "7")])]
        self.assertEqual(self.recipe("lever:example-co"), 0)
        self.assertEqual(self.waits, [1, 7, 1])

    def test_a_cut_answer_gets_a_second_request(self):
        whole = (HERE / "answers/day-1/lever.json").read_bytes()
        cut = Answer(gzip.compress(whole)[:60], {"Content-Encoding": "gzip"})
        broken = Answer(b"")
        broken.read = unittest.mock.Mock(side_effect=http.client.IncompleteRead(b""))
        self.first_answers = [cut, broken]
        self.assertEqual(self.recipe("lever:example-co"), 0)
        self.assertEqual(len(self.rows()), 2)

    def test_three_bad_answers_give_an_error_and_not_an_empty_board(self):
        self.first_answers = [refusal(503), refusal(503), refusal(503)]
        self.assertEqual(self.recipe("lever:example-co", "ashby:example-co"), 1)
        self.assertIn("lever:example-co: ERROR: the job board is busy (answer 503)", self.output.getvalue())
        self.assertEqual({row["source"] for row in self.rows()}, {"ashby"})

    def test_an_answer_with_an_unknown_form_gives_an_error(self):
        for body in (b"{}", b"[1]", b'{"jobs": [{"title": "no id"}]}', b"null"):
            self.first_answers = [Answer(body)]
            self.assertEqual(self.recipe("greenhouse:example-co", "--new"), 1, body)
            self.assertIn("a form that this recipe does not know", self.output.getvalue())

    def test_each_request_has_a_client_name_and_waits_1_second(self):
        self.recipe(*BOARDS)
        self.assertEqual(self.waits, [1, 1, 1])
        for request in self.requests:
            self.assertNotIn("urllib", request.get_header("User-agent"))


if __name__ == "__main__":
    unittest.main()

# SPDX-License-Identifier: MIT
import argparse
import csv
import gzip
import http.client
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from datetime import datetime, timezone

COLUMNS = [
    "source",
    "board",
    "job_id",
    "title",
    "location",
    "workplace",
    "department",
    "salary",
    "posted",
    "url",
    "first_seen",
]
KEY_COLUMNS = ["source", "board", "job_id"]
CLIENT_NAME = "Mozilla/5.0 (compatible; job-board-reader/1.0)"
SECONDS_BETWEEN_REQUESTS = 1
LONGEST_WAIT = 60
ATTEMPTS = 3
BUSY_ANSWERS = {429, 500, 502, 503, 504}

API_ADDRESSES = {
    "greenhouse": "https://boards-api.greenhouse.io/v1/boards/{}/jobs?pay_transparency=true",
    "lever": "https://api.lever.co/v0/postings/{}?mode=json",
    "lever-eu": "https://api.eu.lever.co/v0/postings/{}?mode=json",
    "ashby": "https://api.ashbyhq.com/posting-api/job-board/{}?includeCompensation=true",
}

BOARD_ADDRESSES = [
    ("greenhouse", r"(?:job-)?boards\.greenhouse\.io/embed/[^?#]*\?(?:[^#]*&)?for=([^&#]+)"),
    ("greenhouse", r"(?:job-)?boards\.greenhouse\.io/(?!embed(?:[/?#]|$))([^/?#]+)"),
    ("greenhouse", r"boards-api\.greenhouse\.io/v1/boards/([^/?#]+)"),
    ("lever", r"jobs\.lever\.co/([^/?#]+)"),
    ("lever", r"api\.lever\.co/v0/postings/([^/?#]+)"),
    ("lever-eu", r"jobs\.eu\.lever\.co/([^/?#]+)"),
    ("lever-eu", r"api\.eu\.lever\.co/v0/postings/([^/?#]+)"),
    ("ashby", r"jobs\.ashbyhq\.com/([^/?#]+)"),
    ("ashby", r"api\.ashbyhq\.com/posting-api/job-board/([^/?#]+)"),
]


class BoardError(Exception):
    pass


class FileError(Exception):
    pass


def parse_board(text):
    text = text.strip()
    source, _, name = text.partition(":")
    source, name = source.strip().lower(), name.strip()
    if source in API_ADDRESSES and name:
        return source, urllib.parse.unquote(name)
    address = re.sub(r"^https?://", "", text, flags=re.IGNORECASE)
    for source, pattern in BOARD_ADDRESSES:
        found = re.match(pattern, address, flags=re.IGNORECASE)
        if found:
            return source, urllib.parse.unquote(found.group(1))
    raise BoardError(
        "this is not a board. Write greenhouse:NAME, lever:NAME, lever-eu:NAME, or ashby:NAME, "
        "or give the address of the board"
    )


def seconds_to_wait(headers, attempt):
    asked = (headers.get("Retry-After") or "") if headers else ""
    return min(int(asked), LONGEST_WAIT) if asked.isdecimal() else 2**attempt


def read_answer(address):
    request = urllib.request.Request(
        address,
        headers={"User-Agent": CLIENT_NAME, "Accept": "application/json", "Accept-Encoding": "gzip"},
    )
    for attempt in range(1, ATTEMPTS + 1):
        time.sleep(SECONDS_BETWEEN_REQUESTS)
        headers = None
        try:
            with urllib.request.urlopen(request, timeout=90) as answer:
                body = answer.read()
                if answer.headers.get("Content-Encoding") == "gzip":
                    body = gzip.decompress(body)
            return json.loads(body)
        except urllib.error.HTTPError as error:
            if error.code == 404:
                raise BoardError("no board has this name (answer 404)") from None
            if error.code not in BUSY_ANSWERS:
                raise BoardError(f"the job board refused the request (answer {error.code})") from None
            headers, problem = error.headers, f"the job board is busy (answer {error.code})"
        except (OSError, http.client.HTTPException, EOFError, zlib.error, ValueError) as error:
            problem = f"no complete answer ({type(error).__name__}: {error})"
        if attempt < ATTEMPTS:
            time.sleep(seconds_to_wait(headers, attempt))
    raise BoardError(problem)


def day_in_utc(value):
    try:
        if isinstance(value, (int, float)):
            moment = datetime.fromtimestamp(value / 1000, tz=timezone.utc)
        else:
            moment = datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc)
    except (AttributeError, OverflowError, OSError, ValueError):
        return ""
    return moment.date().isoformat()


def amount(number):
    return re.sub(r"\.00$", "", f"{number:.2f}")


def pay(low, high, *words):
    if low is None or high is None:
        return ""
    return " ".join([amount(low), "-", amount(high), *(word for word in words if word)])


def joined(values):
    return "; ".join(dict.fromkeys(value for value in values if value))


def greenhouse_row(job):
    ranges = []
    for part in job.get("pay_input_ranges") or []:
        if part.get("min_cents") is not None and part.get("max_cents") is not None:
            ranges.append(pay(part["min_cents"] / 100, part["max_cents"] / 100, part.get("currency_type")))
    return {
        "job_id": job["id"],
        "title": job.get("title"),
        "location": (job.get("location") or {}).get("name"),
        "salary": joined(ranges),
        "posted": day_in_utc(job.get("first_published")),
        "url": job.get("absolute_url"),
    }


def lever_row(job):
    groups = job.get("categories") or {}
    salary = job.get("salaryRange") or {}
    return {
        "job_id": job["id"],
        "title": job.get("text"),
        "location": joined([groups.get("location"), *(groups.get("allLocations") or [])]),
        "workplace": (job.get("workplaceType") or "").lower(),
        "department": groups.get("department") or groups.get("team"),
        "salary": pay(salary.get("min"), salary.get("max"), salary.get("currency"), salary.get("interval")),
        "posted": day_in_utc(job.get("createdAt")),
        "url": job.get("hostedUrl"),
    }


def ashby_row(job):
    places = [place.get("location") for place in job.get("secondaryLocations") or []]
    return {
        "job_id": job["id"],
        "title": job.get("title"),
        "location": joined([job.get("location"), *places]),
        "workplace": (job.get("workplaceType") or "").lower(),
        "department": job.get("department") or job.get("team"),
        "salary": (job.get("compensation") or {}).get("scrapeableCompensationSalarySummary"),
        "posted": day_in_utc(job.get("publishedAt")),
        "url": job.get("jobUrl"),
    }


ROW_MAKERS = {"greenhouse": greenhouse_row, "lever": lever_row, "lever-eu": lever_row, "ashby": ashby_row}


def jobs_in(source, answer):
    jobs = answer if source.startswith("lever") else answer.get("jobs") if isinstance(answer, dict) else None
    if not isinstance(jobs, list):
        raise BoardError("the answer has a form that this recipe does not know")
    return [job for job in jobs if job.get("isListed") is not False]


def safe_text(value):
    text = " ".join(str("" if value is None else value).split()).encode("utf-8", "replace").decode("utf-8")
    return "'" + text if text[:1] in ("=", "+", "-", "@") else text


def make_rows(source, name, answer, today):
    rows = []
    for job in jobs_in(source, answer):
        values = {"source": source, "board": name, "first_seen": today, **ROW_MAKERS[source](job)}
        rows.append({column: safe_text(values.get(column)) for column in COLUMNS})
    return rows


def open_jobs(source, name, today):
    answer = read_answer(API_ADDRESSES[source].format(urllib.parse.quote(name, safe="")))
    try:
        return make_rows(source, name, answer, today)
    except (AttributeError, KeyError, TypeError, ValueError):
        raise BoardError("the answer has a form that this recipe does not know") from None


def key_of(row):
    source, board, job_id = (row.get(column) or "" for column in KEY_COLUMNS)
    return source, board.lower(), job_id


def read_file(path):
    try:
        with open(path, newline="", encoding="utf-8-sig") as file:
            reader = csv.DictReader(file)
            header = list(reader.fieldnames or [])
            missing = [column for column in KEY_COLUMNS if column not in header]
            if missing:
                raise FileError(f"{path} has no column {', '.join(missing)}. Give a different file with --out")
            return header, {key_of(row) for row in reader}
    except UnicodeDecodeError:
        raise FileError(f"{path} is not a UTF-8 file. Give a different file with --out") from None


def start_file(path):
    with open(path, "x", newline="", encoding="utf-8-sig") as file:
        csv.writer(file, quoting=csv.QUOTE_ALL).writerow(COLUMNS)


def ends_with_a_line_end(path):
    with open(path, "rb") as file:
        file.seek(-1, os.SEEK_END)
        return file.read(1) in (b"\n", b"\r")


def add_rows(path, header, rows):
    line_end = "" if ends_with_a_line_end(path) else "\r\n"
    with open(path, "a", newline="", encoding="utf-8") as file:
        file.write(line_end)
        csv.DictWriter(file, header, restval="", extrasaction="ignore", quoting=csv.QUOTE_ALL).writerows(rows)


def wanted_boards(arguments):
    boards = list(arguments.board)
    if arguments.boards:
        try:
            with open(arguments.boards, encoding="utf-8-sig") as file:
                boards += file.read().splitlines()
        except UnicodeDecodeError:
            raise FileError(f"{arguments.boards} is not a UTF-8 file. Save it again as UTF-8") from None
    return list(dict.fromkeys(board.strip() for board in boards if board.strip()))


def run(boards, path, only_new):
    header, known = COLUMNS, set()
    if os.path.exists(path):
        if not only_new:
            raise FileError(f"{path} exists. Use --new to add only the new jobs, or give a different file with --out")
        header, known = read_file(path)
    today = datetime.now(timezone.utc).date().isoformat()
    added = failed = 0
    for board in boards:
        try:
            rows = open_jobs(*parse_board(board), today)
        except BoardError as error:
            failed += 1
            print(f"{board}: ERROR: {error}")
            continue
        fresh = list({key_of(row): row for row in rows if key_of(row) not in known}.values())
        if not os.path.exists(path):
            start_file(path)
        add_rows(path, header, fresh)
        known.update(key_of(row) for row in fresh)
        added += len(fresh)
        print(f"{board}: {len(rows)} open jobs, {len(fresh)} new")
    print(f"{path}: {added} rows added" if failed < len(boards) else "No board gave an answer, and no file changed")
    return 1 if failed else 0


def main(arguments=None):
    parser = argparse.ArgumentParser(
        description="Write the open jobs of the companies that you name into one CSV file. "
        "It reads the public job boards on Greenhouse, Lever, and Ashby.",
        epilog="Example: python3 job_boards.py greenhouse:gitlab lever:palantir ashby:ramp --new. "
        "Do not use the rows of Lever to train or fine-tune AI models.",
    )
    parser.add_argument("board", nargs="*", help="greenhouse:NAME, lever:NAME, lever-eu:NAME, ashby:NAME, or an address")
    parser.add_argument("--boards", metavar="FILE", help="a text file with one board on each line")
    parser.add_argument("--out", metavar="FILE", default="jobs.csv", help="the CSV file (default: jobs.csv)")
    parser.add_argument("--new", action="store_true", help="add only the jobs that the CSV file does not have")
    options = parser.parse_args(arguments)
    try:
        boards = wanted_boards(options)
        if not boards:
            parser.error("name one board or more, for example greenhouse:gitlab")
        return run(boards, options.out, options.new)
    except (FileError, OSError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())

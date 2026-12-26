# The proof for the numbers and the statements

This page has the command or the address behind each number and each statement
about an API in this repository. All dates are 2026-12-25, and all times are
UTC+7, if a line does not say something else. The numbers of jobs change each day.

## The recipes

| Statement | Command | Result |
| --- | --- | --- |
| The Python recipe wrote 739 rows from three boards in 6.4 s | `time python3 job_boards.py greenhouse:gitlab lever:palantir ashby:ramp --new` | 246 + 315 + 178 rows, 6.412 s, exit code 0, start at 01:33:55 |
| A second run adds 0 rows | the same command again | 0 rows, the file did not change, 5.772 s, start at 01:34:02 |
| A second run with the same answers adds 0 rows, and a new job adds 1 row, for both recipes | `python3 -B tests/run.py` | the tests `a second run with the same answers adds 0 rows` and `a run with one new job adds 1 row and keeps the old rows`, ok |
| The two recipes give the same rows for the stored answers of the tests | `python3 -B tests/run.py` | both compare their rows with `tests/expected-rows.json`, ok |
| `workplace` and `department` are empty for Greenhouse. Lever and Ashby had both in each row of the first run | a count of the filled cells in the file of the first run | Greenhouse 0 of 246, Lever 315 of 315, Ashby 178 of 178 |
| An Ashby company does not always give a `workplace` | the two commands of [the Ashby count](#the-ashby-count) | 213 of 641 rows had an empty `workplace`: Ramp 0 of 178, Mistral 148 of 289, Notion 65 of 174. 2026-12-26, 07:54 |
| `title`, `location`, `posted`, and `url` are filled in each row of the three boards | a count of the filled cells in `jobs.csv` of the test with a new user, which ran the command of the first row at 01:49 | Greenhouse 246 of 246, Lever 315 of 315, Ashby 178 of 178, for each of the four columns |
| For Lever, `posted` comes from the field `createdAt` | `python/job_boards.py` and `google-sheets/JobBoards.gs`, then `python3 -B tests/run.py` | both recipes read `createdAt`. `The day on which the company made the job` is our reading of the name of the field: no source says it |
| A company can give a salary on each source | the same count, and `https://api.eu.lever.co/v0/postings/engelvoelkers?mode=json&limit=1` | Greenhouse 95 of 246, Ashby 165 of 178, Lever 0 of 315 at Palantir, but 1 of 1 at Engel & Völkers (`salaryRange`) |
| The recipe waits 1 second before each request, and tries 3 times at most | `python3 -B tests/run.py` | the tests `each request has a client name and waits 1 second` and `three bad answers give an error and not an empty board`, ok |
| The exit codes 0, 1, and 2; the file stays as it is without `--new`; the messages; the `'` before `=` | `python3 -B tests/run.py` | ok |
| An address, a European Lever board, and a wrong name in one list | `python3 job_boards.py --boards boards.txt --new` with `https://jobs.ashbyhq.com/ramp`, `lever-eu:engelvoelkers`, and `greenhouse:no-such-board-name` | 178 + 331 rows, one error (answer 404), exit code 1, 5.8 s, at 01:43 |
| The tests use no network | `strace -f -e trace=connect -o trace.txt python3 -B tests/run.py`, then `grep -c 'connect(' trace.txt` | 0 |
| The version of Python in the test | `python3 --version` | 3.12.3 on Linux |
| The line for `cron` | its command, by hand with `/bin/sh -c`, two times, in a trial folder, with only `HOME`, `PATH=/usr/bin:/bin`, `SHELL`, and two variables of Python that give the stored answers of `tests/answers/day-1` in place of the network | exit code 0 two times; `run.log` has 7 new rows, then 0. No cron job was installed |
| The icon **Download raw file** on a laptop | the public page of `python/job_boards.py` with no login, in Chromium at a width of 1280, and one click on the icon. 2026-12-26 | the click saved `job_boards.py` with the bytes of the public file. The [page of GitHub](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-files-from-github) names this icon too |
| The menu **...** and **Download** on a phone | the same page at a width of 390, with the client name of a phone browser, and one tap on each | the tap saved `job_boards.py` with the bytes of the public file. Not tried on a real phone. 2026-12-26 |
| The command `py` on Windows, and the download page of Python | [Using Python on Windows](https://docs.python.org/3/using/windows.html) | the page names `python`, `py`, and python.org/downloads. We did not run them on Windows |

Do not use the rows of Lever to train or fine-tune AI models.

## The Ashby count

The first command ran one time in a new, empty folder, on 2026-12-26 at 07:54. It wrote 641 rows.

```bash
python3 job_boards.py ashby:ramp ashby:mistral.ai ashby:notion
```

The second command counted the rows with an empty `workplace`:

```bash
python3 - <<'END'
import collections, csv
total, empty = collections.Counter(), collections.Counter()
for row in csv.DictReader(open("jobs.csv", newline="", encoding="utf-8-sig")):
    total[row["board"]] += 1
    if not row["workplace"]:
        empty[row["board"]] += 1
for board in total:
    print(board, "empty", empty[board], "of", total[board])
print("all", sum(empty.values()), "of", sum(total.values()))
END
```

```text
ramp empty 0 of 178
mistral.ai empty 148 of 289
notion empty 65 of 174
all 213 of 641
```

We then deleted `jobs.csv`.

## The traps

Each trap in [API-TRAPS.md](API-TRAPS.md) has its command, and the text below the
command is its real output. All commands ended with the exit code 0.

| Trap | Time of the run | More proof |
| --- | --- | --- |
| 1. The wrong board with the right name | 01:39 | |
| 2. Three forms of time | 01:39 | The [API page of Lever](https://github.com/lever/postings-api) has no field `createdAt` (a search of its full text gave 0 results) |
| 3. "Job not found" for a wrong board | 01:38 | |
| 4. No pay, department, or text until you ask | 01:38 | [API page of Greenhouse](https://developers.greenhouse.io/job-board.html), "List jobs" and "Retrieve a job" |
| 5. Pay in cents | 01:38 | the same page, `min_cents` and `max_cents` |
| 6. HTML with one more level of escapes | 01:38 | |
| 7. More posts than jobs | 01:38 | the same page: `id` is the post, `internal_job_id` is the job |
| 8. `updated_at` is not a sign of a new job | 01:38 | |
| 9. Capital letters | 01:38 | one board of each source, so it can be different for other boards |
| 10. The European instance of Lever | 01:38 | [API page of Lever](https://github.com/lever/postings-api), "Sites" |
| 11. The size of the answer | 01:38 | |
| 12. The client name of Python | 01:39 | |
| 13. `isRemote` for hybrid jobs | 01:38 | [API page of Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api), `jobs[].isRemote` |
| 14. No pay until you ask | 01:38 | the same page, "Introduction" |

"One small request to Lever took 29 s, and the fastest one took 0.8 s": the time of 7 requests with `curl -w '%{time_total}'`
between 01:25 and 01:27. The slowest was `https://api.lever.co/v0/postings/palantir?mode=json&skip=1&limit=2` with 29.06 s, and
the fastest was `https://api.lever.co/v0/postings/no-such-site-xyz-1118?mode=json` with 0.77 s.

## The job boards

| Statement | Address | Result |
| --- | --- | --- |
| The lists need no login and no key | the commands in [API-TRAPS.md](API-TRAPS.md) | no command sends a key |
| `boards.greenhouse.io/NAME/` | [API page of Greenhouse](https://developers.greenhouse.io/job-board.html) | the example `https://boards.greenhouse.io/vaulttec/jobs/127817` |
| `job-boards.greenhouse.io/NAME/` | `https://boards-api.greenhouse.io/v1/boards/gitlab/jobs` | the field `absolute_url` of all 245 jobs at 01:25 |
| `gh_jid=` in an address means Greenhouse | [API page of Greenhouse](https://developers.greenhouse.io/job-board.html) | the example `http://your.co/careers?gh_jid=444444` |
| `jobs.lever.co/NAME` and `jobs.eu.lever.co/NAME` | [API page of Lever](https://github.com/lever/postings-api) | the section "Sites" |
| `jobs.ashbyhq.com/NAME` | [API page of Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) | "How to find your jobs page name" |
| The name check for Greenhouse | `https://boards-api.greenhouse.io/v1/boards/gitlab` | `{"name":"GitLab","content":""}` |
| `content` of this answer can hold a long text | `https://boards-api.greenhouse.io/v1/boards/figma` at 02:01 | the name `Figma`, and a `content` of 486 characters |
| An Ashby job with `isListed` false is not for the public list | [API page of Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) | the field `jobs[].isListed` |
| Lever rows are not for AI training | [robots file of the Lever job site](https://jobs.lever.co/robots.txt) | `Content-Signal: search=yes,ai-train=no,use=reference` for all readers |

## The five pages

Each command of the pages ran on Linux on 2026-12-25 with the real job boards. The text below a command is its real output.
We changed `compare.py` and the pattern `jobs-20*.csv` at 11:36. After this, the comparisons ran again with the two files of
04:18 and 04:19, and with no new request to a job board.
At 12:10 we changed three more things: the names with the time in UTC, the `grep` command, and the count by source and board.
Then these comparisons and the count ran again with the same files. In the outputs of the steps, we changed only the file names.
At 12:29 we changed the text of `compare.py` for an old file with no jobs. Then the comparisons ran again with the same files,
and each output was the same as on the page.

| Page or statement | Time or source | Result |
| --- | --- | --- |
| [Check the careers pages](pages/check-careers-pages-for-new-jobs.md), step 3 | 03:57 | 1070 rows, exit code 0 |
| The same page, the `cron` line, by hand with `/bin/sh -c` | 03:57 | 0 new rows, exit code 0. We installed no cron job |
| [Competitors](pages/track-open-jobs-of-competitors.md), steps 3 and 6, and the count | 04:18 and 04:19 | 739 rows two times, exit code 0 three times |
| [Excel](pages/export-greenhouse-jobs-to-excel.md), step 3 | 03:58 | 246 rows, exit code 0. The first 3 bytes of the file are `ef bb bf`, the UTF-8 mark |
| [One schema](pages/one-schema-for-greenhouse-lever-ashby.md), the two commands | 03:57 | 739 rows, exit code 0 two times. 95 of 246 jobs of GitLab have a salary |
| The same page, the table of the fields | `python/job_boards.py` | the functions `greenhouse_row`, `lever_row`, and `ashby_row` |
| The same page, "about 20 times larger" | trap 4 | 3739 KB and 173 KB |
| [New and removed jobs](pages/detect-new-and-removed-jobs.md), the two runs and the comparison | 04:18 and 04:19 | 1070 jobs before and after, 0 new, 0 removed, exit code 0. The first run has no older file, so `compare.py` says this and ends with exit code 1. The two examples with a change use copies of the two files |
| The same page, the board that fails | 04:05, with `greenhouse:no-such-board-name` in the list | exit code 1, and no comparison ran |
| The same page, a company that closes all its jobs | the commands of the page with the stored answers of 04:18, where we removed all 178 jobs of one board from the second answer | `all 178 jobs are removed`, exit code 0. In a third run with these jobs, `all 178 jobs are new` |
| The same page, a different file with the name `jobs-all.csv` | the same stored answers, with 5 jobs removed from the second answer | `0 new, 5 removed`, exit code 0 |
| The same page, an old file or a new file with no jobs | 12:29, with a file that has only the names of the columns | for the old file, the text says that all jobs of the new file are new. For the new file, it says that all jobs are removed. Exit code 1 two times |
| The same page, the line for a crontab, by hand with `/bin/sh -c` from a different folder | 12:29, two times, with the stored answers of `tests/answers/day-1` | `run.log` has the output of the two runs. The first run has no older file, so its exit code is 1. The second one gives `0 new, 0 removed` and exit code 0. We installed no cron job |
| The same page, `only 45 of them were new` | trap 8 | 45 of 246 |

## The paid tool

| Statement | Proof |
| --- | --- |
| You pay for each job row, and for nothing else | the words of the maker of the tool, and the section "Price" of its page |
| It takes the address of a job board. It has filters for words, places, remote work, and the date. It has each field of the table in the README | the source code, the input form, and the page of the public tool on 2026-12-25 (commit `0479e3c` of our private repository). We did not run the tool again for this page |
| The option "Only new jobs" (`onlyNewJobs`) and its four points in [PRICE.md](PRICE.md) | the same commit: the input form, the memory of seen ids in the code, and the section "Only new jobs" of its page |
| The form of the tool starts with a maximum of 10 jobs for each company, and 0 is no maximum | the input form of the same commit |
| The example of 739 job rows in [PRICE.md](PRICE.md) | the 739 rows of the first run above. It assumes no filter and no maximum. No bill was measured |

## What we did not measure

- **The Google Sheets recipe in a real Google Sheet.** Not tested: the menu names, the permission, the page Triggers, the
  time that Google gives to a run, and if the three job boards answer the computers of Google.
- The recipes on Windows or macOS, and `jobs.csv` in a spreadsheet program. Also the commands for Windows and macOS in
  the steps of the Python recipe.
- A cron job that `cron` itself starts.
- Python 3.7 and Node.js 18. We ran the recipes and the tests only with Python 3.12.3 and Node.js 24.21.0.
- The maximum of 100 boards for one Google Sheet. We calculated it: 360 seconds for one run, and 3 seconds for each board, give 120.
- The hints of [WHICH-JOB-BOARD.md](WHICH-JOB-BOARD.md), step 2, about the text of a page, `for=`, and the button "Apply". They are general knowledge.
- The number of companies that use Greenhouse, Lever, or Ashby. "Many" is general knowledge.

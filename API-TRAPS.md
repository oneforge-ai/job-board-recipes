# The traps of the job board APIs of Greenhouse, Lever, and Ashby

You read the public job boards with your own script, and a number is wrong, a
field is empty, or the board does not answer. This page has the traps that we
found, and one command that shows each trap.

The commands need `curl` and `python3`. They read the public boards of GitLab,
Palantir, Ramp, and Engel & Völkers. Each output below is from 2026-12-25. Your
numbers will be different, because companies open and close jobs each day.

**Lever:** do not use the rows of Lever to train or fine-tune AI models. The
[robots file of the Lever job site](https://jobs.lever.co/robots.txt) says `ai-train=no`.

| Source | Address of the job list |
| --- | --- |
| Greenhouse | `https://boards-api.greenhouse.io/v1/boards/NAME/jobs` |
| Lever | `https://api.lever.co/v0/postings/NAME?mode=json` |
| Lever, European instance | `https://api.eu.lever.co/v0/postings/NAME?mode=json` |
| Ashby | `https://api.ashbyhq.com/posting-api/job-board/NAME` |

## All three

### 1. A board with the right name can be the wrong board

The name `ramp` exists on Greenhouse and on Ashby. The jobs of Ramp are on
Ashby. The board on Greenhouse has the same company name, but almost no jobs.

```bash
curl -s https://boards-api.greenhouse.io/v1/boards/ramp/jobs | python3 -c '
import json, sys
jobs = json.load(sys.stdin)["jobs"]
print("Greenhouse:", len(jobs), "jobs of", {job["company_name"] for job in jobs})'
sleep 1
curl -s https://api.ashbyhq.com/posting-api/job-board/ramp | python3 -c '
import json, sys
print("Ashby:", len(json.load(sys.stdin)["jobs"]), "jobs")'
```

```text
Greenhouse: 1 jobs of {'RAMP'}
Ashby: 178 jobs
```

**The fix:** take the name from the careers page of the company. Do not guess it.
See [Which job board does a company use?](WHICH-JOB-BOARD.md)

### 2. The three sources write the time in three forms

Greenhouse uses a local time with an offset, Lever uses milliseconds since 1970,
and Ashby uses UTC. If you cut the first 10 characters of the Greenhouse time,
you can get the wrong day. (Do not use the rows of Lever to train AI models.)

```bash
curl -s https://boards-api.greenhouse.io/v1/boards/gitlab/jobs | python3 -c '
import json, sys
print("Greenhouse:", json.load(sys.stdin)["jobs"][0]["first_published"])'
sleep 1
curl -s "https://api.lever.co/v0/postings/palantir?mode=json&limit=1" | python3 -c '
import json, sys
print("Lever:", json.load(sys.stdin)[0]["createdAt"])'
sleep 1
curl -s https://api.ashbyhq.com/posting-api/job-board/ramp | python3 -c '
import json, sys
print("Ashby:", json.load(sys.stdin)["jobs"][0]["publishedAt"])'
```

```text
Greenhouse: 2026-12-16T04:49:42-05:00
Lever: 1786469891368
Ashby: 2026-12-19T06:47:34.720+00:00
```

**The fix:** change each time to UTC before you compare two days. The
[API page of Lever](https://github.com/lever/postings-api) does not list the field `createdAt`,
but the answer has it.

## Greenhouse

### 3. The error for a wrong board name speaks about a job

```bash
curl -s https://boards-api.greenhouse.io/v1/boards/no-such-board-name/jobs
```

```text
{"status":404,"error":"Job not found"}
```

**The fix:** read the answer 404 as "no board has this name".

### 4. The list has no pay, no department, and no job text until you ask

```bash
for option in "" "?pay_transparency=true" "?content=true"; do
  curl -s "https://boards-api.greenhouse.io/v1/boards/gitlab/jobs$option" | python3 -c '
import json, sys
text = sys.stdin.read()
job = json.loads(text)["jobs"][0]
extra = [name for name in ("pay_input_ranges", "departments", "offices", "content") if name in job]
print(sys.argv[1] or "no option", "-", round(len(text.encode()) / 1000), "KB -", extra)' "$option"
  sleep 1
done
```

```text
no option - 173 KB - []
?pay_transparency=true - 353 KB - ['pay_input_ranges']
?content=true - 3739 KB - ['departments', 'offices', 'content']
```

**The fix:** ask for `content=true` only if you need the text or the department. The answer is much larger.

### 5. The pay is in cents

```bash
curl -s "https://boards-api.greenhouse.io/v1/boards/gitlab/jobs?pay_transparency=true" | python3 -c '
import json, sys
jobs = json.load(sys.stdin)["jobs"]
paid = [job["pay_input_ranges"][0] for job in jobs if job["pay_input_ranges"]]
print(len(paid), "of", len(jobs), "jobs have a pay range. The first one:")
print({name: paid[0][name] for name in ("min_cents", "max_cents", "currency_type")})'
```

```text
95 of 246 jobs have a pay range. The first one:
{'min_cents': 5900000, 'max_cents': 8400000, 'currency_type': 'USD'}
```

**The fix:** divide by 100.

### 6. The job text is HTML with one more level of escapes

```bash
curl -s "https://boards-api.greenhouse.io/v1/boards/gitlab/jobs?content=true" | python3 -c '
import html, json, sys
text = json.load(sys.stdin)["jobs"][0]["content"]
print("as it comes:   ", text[:10])
print("unescaped once:", html.unescape(text)[:4])'
```

```text
as it comes:    &lt;div cl
unescaped once: <div
```

**The fix:** unescape the text one time. Then you have the HTML.

### 7. One job can have more than one row

```bash
curl -s https://boards-api.greenhouse.io/v1/boards/gitlab/jobs | python3 -c '
import json, sys
jobs = json.load(sys.stdin)["jobs"]
print(len({job["id"] for job in jobs}), "posts,", len({job["internal_job_id"] for job in jobs}), "jobs")'
```

```text
246 posts, 243 jobs
```

**The fix:** count `internal_job_id` if you want to know how many jobs a company has. Use `id` to know a post again.

### 8. A new `updated_at` does not mean a new job

```bash
curl -s https://boards-api.greenhouse.io/v1/boards/gitlab/jobs | python3 -c '
import json, sys
from datetime import datetime, timedelta, timezone
jobs = json.load(sys.stdin)["jobs"]
week = datetime.now(timezone.utc) - timedelta(days=7)
for name in ("updated_at", "first_published"):
    print(name, "in the last 7 days:", sum(datetime.fromisoformat(job[name]) > week for job in jobs), "of", len(jobs))'
```

```text
updated_at in the last 7 days: 246 of 246
first_published in the last 7 days: 45 of 246
```

**The fix:** keep the `id` of each job that you saw. A job is new if its `id` is not in your list.

## Lever

**Lever:** do not use the rows of Lever to train or fine-tune AI models.

### 9. Capital letters count

```bash
for address in \
  "https://api.lever.co/v0/postings/Palantir?limit=1" \
  "https://api.lever.co/v0/postings/palantir?limit=1" \
  "https://boards-api.greenhouse.io/v1/boards/GitLab/jobs" \
  "https://api.ashbyhq.com/posting-api/job-board/RAMP"; do
  curl -s -o /dev/null -w "%{http_code} $address\n" "$address"
  sleep 1
done
```

```text
404 https://api.lever.co/v0/postings/Palantir?limit=1
200 https://api.lever.co/v0/postings/palantir?limit=1
200 https://boards-api.greenhouse.io/v1/boards/GitLab/jobs
200 https://api.ashbyhq.com/posting-api/job-board/RAMP
```

**The fix:** copy the name from the address of the job board, letter by letter. In this
test with one board of each source, only Lever refused the other form.

### 10. A European company can be on a different address

```bash
for host in api.lever.co api.eu.lever.co; do
  curl -s -o /dev/null -w "%{http_code} $host\n" "https://$host/v0/postings/engelvoelkers?mode=json&limit=1"
  sleep 1
done
```

```text
404 api.lever.co
200 api.eu.lever.co
```

**The fix:** if the job page is on `jobs.eu.lever.co`, ask `api.eu.lever.co`. The wrong address gives the
same 404 as a wrong name.

### 11. The answer is large if you do not ask for a packed one

```bash
curl -s -o /dev/null -w "plain:  %{size_download} bytes in %{time_total} s\n" "https://api.lever.co/v0/postings/palantir?mode=json"
sleep 1
curl -s --compressed -o /dev/null -w "packed: %{size_download} bytes in %{time_total} s\n" "https://api.lever.co/v0/postings/palantir?mode=json"
```

```text
plain:  6236985 bytes in 3.693623 s
packed: 182536 bytes in 1.634204 s
```

**The fix:** send `Accept-Encoding: gzip`. Also give the request much time. One small request to Lever took
29 s on 2026-12-25, and the fastest one took 0.8 s.

## Ashby

### 12. Python gets the answer 403 with its normal client name

```bash
python3 - <<'END'
import time
import urllib.error
import urllib.request

address = "https://api.ashbyhq.com/posting-api/job-board/ramp"
for headers in ({}, {"User-Agent": "Mozilla/5.0 (compatible; job-board-reader/1.0)"}):
    try:
        code = urllib.request.urlopen(urllib.request.Request(address, headers=headers)).status
    except urllib.error.HTTPError as error:
        code = error.code
    print(code, headers or "normal client name of Python")
    time.sleep(1)
END
```

```text
403 normal client name of Python
200 {'User-Agent': 'Mozilla/5.0 (compatible; job-board-reader/1.0)'}
```

**The fix:** set a client name of your own.

### 13. `isRemote` is also true for hybrid jobs

```bash
curl -s https://api.ashbyhq.com/posting-api/job-board/ramp | python3 -c '
import collections, json, sys
jobs = json.load(sys.stdin)["jobs"]
for (remote, place), count in collections.Counter((job["isRemote"], job["workplaceType"]) for job in jobs).items():
    print("isRemote", remote, "- workplaceType", place, "-", count, "jobs")'
```

```text
isRemote False - workplaceType OnSite - 20 jobs
isRemote True - workplaceType Hybrid - 133 jobs
isRemote True - workplaceType Remote - 25 jobs
```

**The fix:** read `workplaceType`. The [API page of Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) says this too.
Not each job has it: the [README](README.md#what-is-in-a-row) has a count of jobs without it.

### 14. The pay is absent until you ask

```bash
for option in "" "?includeCompensation=true"; do
  curl -s "https://api.ashbyhq.com/posting-api/job-board/ramp$option" | python3 -c '
import json, sys
jobs = json.load(sys.stdin)["jobs"]
paid = [job for job in jobs if (job.get("compensation") or {}).get("scrapeableCompensationSalarySummary")]
print(sys.argv[1] or "no option", "-", len(paid), "of", len(jobs), "jobs with a salary")' "$option"
  sleep 1
done
```

```text
no option - 0 of 178 jobs with a salary
?includeCompensation=true - 165 of 178 jobs with a salary
```

**The fix:** add `includeCompensation=true`.

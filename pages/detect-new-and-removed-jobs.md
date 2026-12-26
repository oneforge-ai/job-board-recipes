# Detect new and removed jobs between two runs of a job board API

Save each run into its own file. Then compare the ids of the jobs in the last two files. An id only in the new file is a new
job. An id only in the old file is a removed job.

**The free script on this page reads only the public APIs of Greenhouse, Lever, and Ashby.** It needs no login and no key.

## Steps

The commands are for Linux. We did not test them on macOS or on Windows.

1. Put the file [`job_boards.py`](../python/job_boards.py) into an empty folder. To download it, open the page of the file. On a laptop, click the icon **Download raw file**.
   On a phone, tap the menu **...** at the top right of the box with the code, and then tap **Download**.
   [The steps of the recipe](../python/README.md) show more. You need Python 3.7 or later and no package.
2. Make the file `compare.py` in the same folder:

   ```bash
   cat > compare.py <<'END'
   import collections
   import csv
   import sys


   def jobs_of(path, meaning):
       with open(path, newline="", encoding="utf-8-sig") as file:
           jobs = {(row["source"], row["board"], row["job_id"]): row["title"] for row in csv.DictReader(file)}
       if not jobs:
           sys.exit(
               f"STOP: {path} has no jobs, so there is no comparison. "
               f"If its run showed 0 open jobs for each board, {meaning}"
           )
       return jobs


   if len(sys.argv) < 3:
       sys.exit("This is the first file. Run the same command again later to compare two files.")
   old_file, new_file = sys.argv[-2:]
   before = jobs_of(old_file, f"all jobs of {new_file} are new.")
   after = jobs_of(new_file, "all their jobs are removed. Delete this file.")
   sizes_before = collections.Counter(key[:2] for key in before)
   sizes_after = collections.Counter(key[:2] for key in after)
   in_both = sizes_before.keys() & sizes_after.keys()
   for sizes, other_file, change in ((sizes_before, new_file, "removed"), (sizes_after, old_file, "new")):
       for board in sorted(sizes.keys() - in_both):
           result = f"if its run showed 0 open jobs for this board, all {sizes[board]} jobs are {change}"
           print("not compared", *board, f"{other_file} has no jobs of it", result, sep=" | ")
   new = sorted(key for key in after.keys() - before.keys() if key[:2] in in_both)
   removed = sorted(key for key in before.keys() - after.keys() if key[:2] in in_both)
   for key in new:
       print("new", *key, after[key], sep=" | ")
   for key in removed:
       print("removed", *key, before[key], sep=" | ")
   print(f"{old_file}: {len(before)} jobs")
   print(f"{new_file}: {len(after)} jobs")
   not_compared = len(sizes_before.keys() ^ sizes_after.keys())
   print(f"{len(new)} new, {len(removed)} removed" + (f", boards not compared: {not_compared}" if not_compared else ""))
   END
   ```

3. Run this command, with your job boards in place of these four:

   ```bash
   python3 job_boards.py greenhouse:gitlab lever:palantir ashby:ramp lever-eu:engelvoelkers --out "jobs-$(date -u +%F-%H%M%S).csv" && python3 compare.py jobs-20*.csv
   ```

   ```text
   greenhouse:gitlab: 246 open jobs, 246 new
   lever:palantir: 315 open jobs, 315 new
   ashby:ramp: 178 open jobs, 178 new
   lever-eu:engelvoelkers: 331 open jobs, 331 new
   jobs-2026-12-24-211836.csv: 1070 rows added
   This is the first file. Run the same command again later to compare two files.
   ```

4. Later, run the same command again, for example each day. Change nothing in it. Each run makes a new file, because the
   name has the date and the time. `compare.py` compares the last two files with a name that starts with `jobs-20`.
   Keep no other file with such a name in the folder. **After a line with `ERROR`, delete the new
   file.** This is the output of the second run:

   ```text
   greenhouse:gitlab: 246 open jobs, 246 new
   lever:palantir: 315 open jobs, 315 new
   ashby:ramp: 178 open jobs, 178 new
   lever-eu:engelvoelkers: 331 open jobs, 331 new
   jobs-2026-12-24-211935.csv: 1070 rows added
   jobs-2026-12-24-211836.csv: 1070 jobs
   jobs-2026-12-24-211935.csv: 1070 jobs
   0 new, 0 removed
   ```

The two runs started at 04:18 and 04:19 (UTC+7) on 2026-12-25, and the names have the time in UTC.
No company changed its list in this time.

In a crontab, write `\%` in place of `%`. Put `cd` and the path of your folder with `&&` in front, and a log at the end. This
line runs the command each day at 08:00, in the folder `jobs` of your home folder. Write your job boards in place of these four:

```text
0 8 * * * cd "$HOME/jobs" && (python3 job_boards.py greenhouse:gitlab lever:palantir ashby:ramp lever-eu:engelvoelkers --out "jobs-$(date -u +\%F-\%H\%M\%S).csv" && python3 compare.py jobs-20*.csv) >> run.log 2>&1
```

The file `run.log` gets the output of each run. We ran the command of this line by hand, with stored answers. We installed no
cron job.

To see a change, we removed two jobs from a copy of the first file, and one job from a copy of the second file:

```bash
sed '2,3d' jobs-2026-12-24-211836.csv > old.csv
sed '4d' jobs-2026-12-24-211935.csv > new.csv
python3 compare.py old.csv new.csv
```

```text
new | greenhouse | gitlab | 8955474002 | Associate Backend Engineer
new | greenhouse | gitlab | 8985068002 | Account Executive, Netherlands Public Sector
removed | greenhouse | gitlab | 8962191002 | Backend Engineer (Go), Primitives: Workflow Engine
old.csv: 1068 jobs
new.csv: 1069 jobs
2 new, 1 removed
```

**Lever:** do not use the rows of Lever to train or fine-tune AI models.

## Five traps

**A board that fails has no jobs in the file.** Then each of its jobs looks removed. So the script ends with exit code 1, and
`&&` stops the comparison. Delete the new file. Then the next run compares with the last complete file. If you keep
the file, you never see the changes of the other boards on that day. If a board fails on each run, remove it from the command.

`compare.py` leaves out a board that has no jobs in one of the files. Here, the second file has no jobs of Lever:

```bash
grep -v -E '^"?lever"?,' new.csv > no-lever.csv
python3 compare.py old.csv no-lever.csv
```

```text
not compared | lever | palantir | no-lever.csv has no jobs of it | if its run showed 0 open jobs for this board, all 315 jobs are removed
new | greenhouse | gitlab | 8955474002 | Associate Backend Engineer
new | greenhouse | gitlab | 8985068002 | Account Executive, Netherlands Public Sector
removed | greenhouse | gitlab | 8962191002 | Backend Engineer (Go), Primitives: Workflow Engine
old.csv: 1068 jobs
no-lever.csv: 754 jobs
2 new, 1 removed, boards not compared: 1
```

**A company that closes all its jobs has no jobs in the file.** Then the script shows `0 open jobs` for it, and `compare.py`
shows the line "not compared". All its jobs of the older file are removed, but the last line does not count them. When its
jobs come back, the line says that they are new. You also see such a line after you add a board to your command.

**The time of the last change does not show a new job.** On 2026-12-25, all 246 jobs of one Greenhouse board had a change in
the last 7 days, and only 45 of them were new. [Trap 8](../API-TRAPS.md) has the command.

**The same job can come back with a new id.** Then you see one removed job and one new job with the same title.

**You see only what is open at the time of a run.** A job that opens and closes between two runs is in no file.

## When the free way becomes hard

The free way is good on a computer that is always on, with a list of boards that you know. It becomes hard when
you have no place for the script and its files.

For this point, we make a paid tool: [Greenhouse, Lever & Ashby Jobs Scraper](https://apify.com/thanhnx12/ats-jobs). We earn money if you use it. Give it
the address of each job board. The form starts with a maximum of 10 jobs for each company. For all jobs, set it to 0. The run does not use your computer.

The tool gives one table of open jobs. It does not list the removed jobs, and `compare.py` cannot read its table. For the
removed jobs, use the free steps of this page.

The first run on this page has 1,070 job rows. [This page](../PRICE.md) says what you pay for. It also says
which rows a second run charges.

AI agents wrote this page. No person checked it.

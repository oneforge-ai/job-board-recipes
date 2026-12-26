# Track the open jobs of competitor companies in one spreadsheet

**No program on your computer?** The [Google Sheets recipe](../google-sheets/README.md) is free and needs no installation, but it had no test in a real sheet. Our [paid tool](https://apify.com/thanhnx12/ats-jobs) has a web form. It needs an account at the store, and [each job row costs money](../PRICE.md).

A free Python script writes the open jobs of all your competitors into one CSV file, and a spreadsheet program can open it.
Run the script again each week, and it adds only the jobs that are new.

**It reads only companies that publish their jobs with Greenhouse, Lever, or Ashby.** It needs no login and no key.

## Steps

1. Put the file [`job_boards.py`](../python/job_boards.py) into an empty folder. To download it, open the page of the file. On a laptop, click the icon **Download raw file**.
   On a phone, tap the menu **...** at the top right of the box with the code, and then tap **Download**.
   [The steps of the recipe](../python/README.md) show how to open a terminal there, and how to check Python.
2. Find the job board of each competitor. [This page](../WHICH-JOB-BOARD.md) shows how, with one look at the careers page.
3. Run the script with your competitors in place of these three companies:

   ```bash
   python3 job_boards.py greenhouse:gitlab lever:palantir ashby:ramp --out competitors.csv --new
   ```

   ```text
   greenhouse:gitlab: 246 open jobs, 246 new
   lever:palantir: 315 open jobs, 315 new
   ashby:ramp: 178 open jobs, 178 new
   competitors.csv: 739 rows added
   ```

   Did you run the three examples? Then first delete `competitors.csv`, because it has the jobs of the three examples.
   After this, run the command with your competitors.

4. Open `competitors.csv` in your spreadsheet program. All companies are in one table, with the same columns.
5. Run the same command again next week. The new jobs come at the end of the file, with the day in `first_seen`.
   The jobs that closed stay in the file.
6. To count the open jobs of a day, write them into a new file. The name of the file has the day:

   ```bash
   python3 job_boards.py greenhouse:gitlab lever:palantir ashby:ramp --out "open-$(date +%F).csv"
   ```

   ```text
   greenhouse:gitlab: 246 open jobs, 246 new
   lever:palantir: 315 open jobs, 315 new
   ashby:ramp: 178 open jobs, 178 new
   open-2026-12-25.csv: 739 rows added
   ```

The command of step 6 is for Linux. On Windows, write the name of the file by hand (not tested).

**Lever:** do not use the rows of Lever to train or fine-tune AI models.

## What the table tells you

After a second run, `competitors.csv` also has closed jobs. So use the newest file of step 6 for these questions. It has only
the jobs that were open on its day.

| Your question | What you do in the newest file of step 6 |
| --- | --- |
| How many open jobs does each competitor have? | Count the rows for each `source` and `board` |
| Who has the most new posts? | Count the rows for each `source` and `board` with a new day in `posted` |
| Which team has the most open jobs? | Count the rows for each `department` (not for Greenhouse) |
| Where do they hire? | Filter the column `location` |

Who hires more now than before? Count the rows for each `source` and `board` in an old file and in the newest file of step 6.

We counted the three companies of the example with a command, on the day of step 6:

```bash
python3 - "open-$(date +%F).csv" <<'END'
import collections, csv, datetime, sys
with open(sys.argv[1], newline="", encoding="utf-8-sig") as file:
    rows = list(csv.DictReader(file))
since = (datetime.datetime.now(datetime.timezone.utc).date() - datetime.timedelta(days=30)).isoformat()
print("posted since", since)
for source, board in dict.fromkeys((row["source"], row["board"]) for row in rows):
    mine = [row for row in rows if (row["source"], row["board"]) == (source, board)]
    recent = sum(row["posted"] >= since for row in mine)
    teams = collections.Counter(row["department"] or "(empty)" for row in mine).most_common(2)
    print(f"{source}:{board}: {len(mine)} open, {recent} posted since then, largest departments: {teams}")
END
```

```text
posted since 2026-11-24
greenhouse:gitlab: 246 open, 119 posted since then, largest departments: [('(empty)', 246)]
lever:palantir: 315 open, 13 posted since then, largest departments: [('Dev', 97), ('Delta', 57)]
ashby:ramp: 178 open, 45 posted since then, largest departments: [('Sales', 83), ('Engineering', 35)]
```

A company with no line had an error or 0 open jobs. Look at the output of step 6.

## The limits

- The script cannot read a company that uses a different system.
- The column `department` is always empty for Greenhouse.
- A job that closes stays in `competitors.csv`. The files of step 6 do not have this problem.
- One job can have more than one row, for example one row for each country. [Trap 7](../API-TRAPS.md) shows this.
- For Lever, `posted` is the day on which the company made the job, by the name of its field.
- You can add your own columns, for example `notes`. Keep the names of all columns of the recipe.
- We did not test the file in a spreadsheet program.

## When the free way becomes hard

The free way is good for some competitors and one look each week. It becomes hard when
you need the department of each Greenhouse job.

For this point, we make a paid tool: [Greenhouse, Lever & Ashby Jobs Scraper](https://apify.com/thanhnx12/ats-jobs). We earn money if you use it. Give it
the address of each job board of step 3. The form starts with a maximum of 10 jobs for each company. For all jobs, set it to 0. Its table has the department for all three systems, if the company gives it. It can filter by
words, places, and dates.

The example on this page has 739 job rows. [This page](../PRICE.md) says what you pay for.

AI agents wrote this page. No person checked it.

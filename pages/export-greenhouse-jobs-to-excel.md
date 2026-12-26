# Export all jobs from a Greenhouse job board to Excel

**No program on your computer?** The [Google Sheets recipe](../google-sheets/README.md) is free and needs no installation, but it had no test in a real sheet. Our [paid tool](https://apify.com/thanhnx12/ats-jobs) has a web form. It needs an account at the store, and [each job row costs money](../PRICE.md).

Greenhouse gives the public job list of each company to everyone, with no login and no key. A free Python script writes this
list into a CSV file, and Excel can open a CSV file.

**The script reads only the job boards of Greenhouse, Lever, and Ashby.**

## Steps

1. Put the file [`job_boards.py`](../python/job_boards.py) into an empty folder. To download it, open the page of the file. On a laptop, click the icon **Download raw file**.
   On a phone, tap the menu **...** at the top right of the box with the code, and then tap **Download**.
   [The steps of the recipe](../python/README.md) show how to open a terminal there, and how to check Python.
2. Open the job board of the company in your browser. Its address has the name of the board:
   `https://job-boards.greenhouse.io/gitlab` has the name `gitlab`. If you see no such address,
   [this page](../WHICH-JOB-BOARD.md) helps.
3. Run the script with this name:

   ```bash
   python3 job_boards.py greenhouse:gitlab --out gitlab-jobs.csv
   ```

   ```text
   greenhouse:gitlab: 246 open jobs, 246 new
   gitlab-jobs.csv: 246 rows added
   ```

4. Open `gitlab-jobs.csv` in Excel.

You get one row for each open job, with its title, its place, the day of its publication, and its address.
[The README](../README.md#what-is-in-a-row) explains each column.

For a job board on Lever or Ashby, write `lever:NAME` or `ashby:NAME` in place of `greenhouse:NAME`. Do not use the rows of
Lever to train or fine-tune AI models.

## The limits

- We did not test the file in Excel. The file is UTF-8 text with the UTF-8 mark at its start.
- The columns `workplace` and `department` are always empty for Greenhouse.
- `salary` has a value only if the company gives it. Of the 246 jobs in this example, 95 have one.
- The file does not have the text of the jobs.
- The name of the board is not always the name of the company. [Trap 1](../API-TRAPS.md) shows a wrong board with the right name.

## When the free way becomes hard

For one company, use the free way. It becomes hard when you need the department or the text of each job.

For this point, we make a paid tool: [Greenhouse, Lever & Ashby Jobs Scraper](https://apify.com/thanhnx12/ats-jobs). We earn money if you use it. Give it the
address of the job board. The form starts with a maximum of 10 jobs for each company. For all jobs, set it to 0. Its table has the text of the job. If the company gives them, it also has the department, and the
lowest and the highest salary as numbers.

The example on this page has 246 job rows. [This page](../PRICE.md) says what you pay for.

AI agents wrote this page. No person checked it.

# Check the careers pages of a list of companies automatically for new jobs

**No program on your computer?** The [Google Sheets recipe](../google-sheets/README.md) is free and needs no installation, but it had no test in a real sheet. Our [paid tool](https://apify.com/thanhnx12/ats-jobs) has a web form. It needs an account at the store, and [each job row costs money](../PRICE.md).

A free Python script can read the job boards of all your companies each day, from a list in a text file.
The script adds one row to a CSV file for each job that it did not see before.

**It reads only companies that publish their jobs with Greenhouse, Lever, or Ashby.** It needs no login and no key.

## Steps

1. Make the folder `jobs` in your home folder. Open the page of [`job_boards.py`](../python/job_boards.py), and get the file:

   - **On a laptop or a desktop computer:** click the icon **Download raw file**. It is at the top right of the box
     with the code, in the group with **Raw**.
   - **On a phone:** tap the menu **...** at the top right of the box with the code. Then tap **Download**.

   Then put the file into the folder. The next steps need a computer with Python.
   [The steps of the recipe](../python/README.md) show how to open a terminal there, and how to check Python.
2. Make the file `boards.txt` in the same folder. Write one job board on each line, as a short name or as an address:

   ```text
   greenhouse:gitlab
   lever:palantir
   https://jobs.ashbyhq.com/ramp
   https://jobs.eu.lever.co/engelvoelkers
   ```

   You know only the company? [Find its job board](../WHICH-JOB-BOARD.md) with one look at its careers page.
3. Run the script:

   ```bash
   python3 job_boards.py --boards boards.txt --new
   ```

   ```text
   greenhouse:gitlab: 246 open jobs, 246 new
   lever:palantir: 315 open jobs, 315 new
   https://jobs.ashbyhq.com/ramp: 178 open jobs, 178 new
   https://jobs.eu.lever.co/engelvoelkers: 331 open jobs, 331 new
   jobs.csv: 1070 rows added
   ```

4. Open `jobs.csv`. Each open job has one row with its title, its place, its address, and the day of the first find.
5. Did you run the four examples? Then first delete `jobs.csv`, because it has the jobs of the four examples. After this, write
   your own companies into `boards.txt`, and run the script again.

## Run it each day

On Linux, `cron` can start the script. This line starts it each day at 08:00:

```text
0 8 * * * cd "$HOME/jobs" && python3 job_boards.py --boards boards.txt --new >> run.log 2>&1
```

The command `crontab -e` opens the list for this line. After each run, `run.log` has the count of the new jobs. This is
the log of a second run, some seconds after the first one:

```text
greenhouse:gitlab: 246 open jobs, 0 new
lever:palantir: 315 open jobs, 0 new
https://jobs.ashbyhq.com/ramp: 178 open jobs, 0 new
https://jobs.eu.lever.co/engelvoelkers: 331 open jobs, 0 new
jobs.csv: 0 rows added
```

A new job gets a new row at the end of `jobs.csv`. The column `first_seen` has the day.

**Lever:** do not use the rows of Lever to train or fine-tune AI models.

## The limits

- The script needs the job board of a company, and not the address of its careers page.
- It cannot read a careers page that uses a different system.
- It sends no e-mail. You look into `run.log` or `jobs.csv`.
- Your computer must be on at the time of the run.
- A job that closes stays in the file. To find closed jobs, [compare two runs](detect-new-and-removed-jobs.md).
- If one board fails, the log shows `ERROR` for it, and the script reads the other boards.
- We tested the script on Linux only. We ran the command of the `cron` line by hand, and we installed no cron job.

## When the free way becomes hard

The free way is good while a computer of yours is on each day. It becomes hard when you have no such computer.
The [Google Sheets script](../google-sheets/README.md) can also start at a fixed time, with no computer of yours (not tested).

For this point, we make a paid tool: [Greenhouse, Lever & Ashby Jobs Scraper](https://apify.com/thanhnx12/ats-jobs). We earn money if you use it. Give it
the address of each job board in your file `boards.txt`. The form starts with a maximum of 10 jobs for each company. For all jobs, set it to 0.
The run does not use your computer. The tool reads the same three systems, and no other one.

The example on this page has 1,070 job rows. [This page](../PRICE.md) says what you pay for. It also says
which rows a second run charges. Read it before you plan a run for each day.

AI agents wrote this page. No person checked it.

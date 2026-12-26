# The open jobs of your companies in a CSV file, with Python

You need Python 3.7 or later and nothing else: no package, no login, and no key. We tested
it on Linux with Python 3.12. On Windows, the command can be `python` or `py` in
place of `python3` (not tested).

## Steps

1. Make an empty folder with the name `jobs` in your home folder. Open the page of
   [`job_boards.py`](job_boards.py), and get the file:

   - **On a laptop or a desktop computer:** click the icon **Download raw file**. It is at the top right of the box
     with the code, in the group with **Raw**.
   - **On a phone:** tap the menu **...** at the top right of the box with the code. Then tap **Download**. We tried
     this in a browser with the width of a phone, and not on a real phone.

   Then put the file into the folder. The next steps need a computer with Python.
2. Open a terminal. Then go to the folder, and check that Python is there, with the line of your system:

   | System | Go to the folder | Check Python |
   | --- | --- | --- |
   | Linux | `cd ~/jobs` | `python3 --version` |
   | macOS (not tested) | `cd ~/jobs` | `python3 --version` |
   | Windows, in PowerShell (not tested) | `cd $HOME\jobs` | `py --version` |

   The check prints `Python 3.` and two more numbers. On our Linux machine, it printed `Python 3.12.3`. If you see
   no such line, install Python from [python.org](https://www.python.org/downloads/).
3. Run the recipe:

   ```bash
   python3 job_boards.py greenhouse:gitlab lever:palantir ashby:ramp --new
   ```

   **Lever:** do not use the rows of Lever to train or fine-tune AI models.

4. Open the file `jobs.csv` in the same folder. It has one row for each open job.
5. Put your own companies in place of the three examples. First delete `jobs.csv`, because it has the jobs of the three
   examples. Write `greenhouse:NAME`,
   `lever:NAME`, `lever-eu:NAME`, or `ashby:NAME`. You can also give the address of a job
   board or of one job. In a command, put an address in double quote marks. [How to find the name](../WHICH-JOB-BOARD.md)

## A long list of companies

Write one board on each line of a text file, for example `boards.txt`:

```text
greenhouse:gitlab
https://jobs.ashbyhq.com/ramp
```

```bash
python3 job_boards.py --boards boards.txt --new
```

## Only the new jobs

With `--new`, the recipe reads `jobs.csv` first, and it adds only the jobs that the
file does not have. A second run one second after the first one gave:

```text
greenhouse:gitlab: 246 open jobs, 0 new
lever:palantir: 315 open jobs, 0 new
ashby:ramp: 178 open jobs, 0 new
jobs.csv: 0 rows added
```

- The column `first_seen` has the day (in UTC) on which the recipe found the job.
- The rows of `jobs.csv` are the memory. If you delete a row, and the job is open, the next run adds it again.
- A job that closes stays in the file.
- You can add columns of your own, for example `notes`. Keep the names of all columns of the recipe. A column with a different name gets no new values.

Without `--new`, the recipe makes a new file. If the file exists, the recipe stops
and changes nothing. Use `--out FILE` for a different file.

## Run it each day

Use the scheduler of your computer, for example `cron` on Linux. This line runs the recipe each day at 08:00, in the
folder `jobs` of your home folder, with the boards of `boards.txt`:

```text
0 8 * * * cd "$HOME/jobs" && python3 job_boards.py --boards boards.txt --new >> run.log 2>&1
```

First make `boards.txt`, as in "A long list of companies". The command `crontab -e` opens your list of cron jobs. Add the
line there. The file `run.log` gets the messages of each run.

We ran the command of this line by hand on Linux, with stored answers. We did not install a cron job. If `run.log` says
that `python3` is not found, write its full path in the line. The command `which python3` prints this path.

## If something goes wrong

| Message | What to do |
| --- | --- |
| `no board has this name (answer 404)` | Copy the name from the address of the job board. For Lever, capital letters count, and a European company can need `lever-eu:` |
| `this is not a board` | You gave a company name or the address of a careers page. [Find the board](../WHICH-JOB-BOARD.md) |
| `the job board is busy` | Run the command again later |
| `jobs.csv exists` | Add `--new`, or give a different file with `--out` |

A board that fails does not stop the other boards. The exit code is 0 if each
board gave an answer. It is 1 if a board failed, and 2 if the command or the file is wrong.

A title that starts with `=`, `+`, `-`, or `@` gets a `'` in front. This is to stop
a spreadsheet program from running it as a formula (not tested in one).

# Get the open jobs of the companies you choose into a Google Sheet or a CSV file

You have a list of companies, and you want one table with all their open jobs.
Many companies publish their jobs with Greenhouse, Lever, or Ashby. These three
systems give the public job list of a company to everyone, with no login and no key.

This repository has two free recipes that read these lists:

| You want | Recipe |
| --- | --- |
| A Google Sheet, with no program to install | [google-sheets](google-sheets/README.md) |
| A CSV file on your computer, with Python | [python](python/README.md) |

You write the names of the job boards. You get one row for each open job. The
second run adds only the jobs that are new.

## Try it

Download [`python/job_boards.py`](python/job_boards.py). Open the page of the file, and then:

- **On a laptop or a desktop computer:** click the icon **Download raw file**. It is at the top right of the box with the code, in the group with **Raw**.
- **On a phone:** tap the menu **...** at the top right of the box with the code. Then tap **Download**.

Then run this command on your computer, in the folder of the file. [The steps](python/README.md) show how to open
a terminal there.

```bash
python3 job_boards.py greenhouse:gitlab lever:palantir ashby:ramp --new
```

```text
greenhouse:gitlab: 246 open jobs, 246 new
lever:palantir: 315 open jobs, 315 new
ashby:ramp: 178 open jobs, 178 new
jobs.csv: 739 rows added
```

This is the output of 2026-12-25. The run took 6.4 seconds. Your numbers will be different.

Before you run it with your own companies, first delete `jobs.csv`, because it has the jobs of the three examples.

**Lever:** do not use the rows of Lever to train or fine-tune AI models.

## What is in a row

| Column | Example (made up) | Greenhouse | Lever | Ashby |
| --- | --- | --- | --- | --- |
| `source` | `ashby` | yes | yes | yes |
| `board` | `example-co` | yes | yes | yes |
| `job_id` | `8000000001` | yes | yes | yes |
| `title` | Data Engineer | yes | yes | yes |
| `location` | London, UK; Dublin | yes | yes | yes |
| `workplace` | `hybrid` | always empty | yes | if the company gives it |
| `department` | Engineering | always empty | yes | yes |
| `salary` | 90000 - 120000 USD | if the company gives it | if the company gives it | if the company gives it |
| `posted` | 2026-12-02 | yes | yes | yes |
| `url` | the page of the job | yes | yes | yes |
| `first_seen` | 2026-12-24 | yes | yes | yes |

On 2026-12-26, 213 of 641 rows from three Ashby job boards had an empty `workplace`: 0 of 178 at `ashby:ramp`,
148 of 289 at `ashby:mistral.ai`, and 65 of 174 at `ashby:notion`.

`posted` and `first_seen` are days in UTC. The recipes do not save the text of a job.

For Lever, `posted` comes from the field `createdAt`. By its name, it is the day on which the company made the job.
The [API page of Lever](https://github.com/lever/postings-api) does not list this field ([trap 2](API-TRAPS.md)).

## More pages

- [Which job board does a company use?](WHICH-JOB-BOARD.md) How to find the name by hand. [The traps of the three APIs](API-TRAPS.md) has 14 traps, each with a command.
- [Answers to five questions](#answers-to-five-questions): new jobs each day, competitors, Excel, new and removed jobs, and one schema.

## When the free recipes are enough, and when a paid tool is better

We made these recipes. We also make a paid tool for the same three job boards:
[Greenhouse, Lever & Ashby Jobs Scraper](https://apify.com/thanhnx12/ats-jobs) in the Apify Store.
So we earn money if you use it.

You need an Apify account. You need no login at the job boards.
The free recipes need no account.

**The free recipes are enough if:**

- you know the job boards of your companies, or you can find them by hand;
- the columns above are all that you need;
- you want only the new jobs each day.

**The paid tool is better if:**

- you want no script, and a run that does not use your computer;
- you want one table with more fields for the three sources (the table below);
- you want filters for words, places, remote work, or the date of publication.

Give the tool the address of each job board, for example `https://jobs.ashbyhq.com/ramp`.
[This page](WHICH-JOB-BOARD.md) helps you to find the board of a company.
The form starts with a maximum of 10 jobs for each company. For all jobs, set it to 0.

| Field | Free recipes | Paid tool |
| --- | --- | --- |
| Salary | one text | the lowest and the highest amount, the currency, and a text, if the company gives them |
| The text of the job | no | plain text |
| Department, for Greenhouse | always empty | if the company gives it |
| Workplace, for Greenhouse | always empty | if it is known |
| Team and type of employment, for Lever and Ashby | no column of their own | yes |
| The page to apply | no | yes |
| Company name and day of the last change, for Greenhouse | no | yes |
| The time of the run | no, only the day of the first find | yes |

[This page](PRICE.md) says what you pay for, with an example.

## What you must know before you use the recipes

- **The Google Sheets recipe had no test in a real Google Sheet.** We tested it only with a program that acts as a sheet.
  We tested the Python recipe with the real job boards, on Linux with Python 3.12.
- The recipes read only Greenhouse, Lever, and Ashby. Many companies use a different system.
- The recipes leave out a job that the company marks as not listed on Ashby (`isListed` is false).
- A job that closes stays in your table. For the jobs that are open today, start with a new file or an empty tab.
- The recipes know a job by its id. If a company publishes the same job again with a new id, you get a new row.
- The recipes send no login and no personal data. They wait 1 second before each request. If a job board is busy, they
  wait and try again, at most 3 times in total.
- **Lever rows are not for AI training.** Do not use the rows of Lever to train or fine-tune AI models. The
  [robots file of the Lever job site](https://jobs.lever.co/robots.txt) says `ai-train=no`.

## Answers to five questions

- [Check the careers pages of a list of companies automatically for new jobs](pages/check-careers-pages-for-new-jobs.md)
- [Track the open jobs of competitor companies in one spreadsheet](pages/track-open-jobs-of-competitors.md)
- [Export all jobs from a Greenhouse job board to Excel](pages/export-greenhouse-jobs-to-excel.md)
- [Detect new and removed jobs between two runs of a job board API](pages/detect-new-and-removed-jobs.md)
- [The same schema for Greenhouse, Lever, and Ashby jobs](pages/one-schema-for-greenhouse-lever-ashby.md)

## Who made this

AI agents wrote the recipes, the tests, and these pages. No person checked them.
[PROOF.md](PROOF.md) has the command or the address behind each number and each statement about an API.
[PARTS.md](PARTS.md) lists what is not our own work. To run the tests, with no network: `python3 tests/run.py`
(it needs Python 3.9 or later, and Node.js 18 or later for the Google Sheets recipe; we ran it only with Python 3.12 and Node.js 24).

We have no connection with Greenhouse, Lever, Ashby, Google, or the companies in the examples. We sell our paid tool in the store
of Apify, and Apify did not check this repository. The licence is [MIT](LICENSE).

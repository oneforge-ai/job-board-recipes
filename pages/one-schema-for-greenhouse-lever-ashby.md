# The same schema for Greenhouse, Lever, and Ashby jobs

The three public job board APIs give the same facts with different field names, units, and time forms. This table maps them to
one schema, and a free Python script does the work.

**The table and the script are only for Greenhouse, Lever, and Ashby.** The three APIs need no login and no key.

| Column | Greenhouse | Lever | Ashby |
| --- | --- | --- | --- |
| `job_id` | `id` | `id` | `id` |
| `title` | `title` | `text` | `title` |
| `location` | `location.name` | `categories.location` and `categories.allLocations` | `location` and `secondaryLocations[].location` |
| `workplace` | empty | `workplaceType` | `workplaceType` |
| `department` | empty | `categories.department`, or `categories.team` | `department`, or `team` |
| `salary` | `pay_input_ranges[]`, in cents | `salaryRange` | `compensation.scrapeableCompensationSalarySummary` |
| `posted` | `first_published`, a local time with an offset | `createdAt`, in milliseconds since 1970 | `publishedAt`, in UTC |
| `url` | `absolute_url` | `hostedUrl` | `jobUrl` |

- The key of a job is the source, the name of the board, and `job_id` together.
- Greenhouse gives the salary only with `?pay_transparency=true`. Ashby gives it only with `?includeCompensation=true`.
- Greenhouse gives the department only with `?content=true`. This answer is about 20 times larger, so the script does not ask for it.
- Ashby can give a job with `isListed` false. The script leaves it out.
- The API page of Lever does not list `createdAt`, but the answer has it.

[The traps of the three APIs](../API-TRAPS.md) has a command for most of these points.

## Get the table

Put the file [`job_boards.py`](../python/job_boards.py) into an empty folder.
To download it, open the page of the file. On a laptop, click the icon **Download raw file**.
On a phone, tap the menu **...** at the top right of the box with the code, and then tap **Download**.
[The steps of the recipe](../python/README.md) show more.
Then run it with one board or more:

```bash
python3 job_boards.py greenhouse:gitlab lever:palantir ashby:ramp
```

```text
greenhouse:gitlab: 246 open jobs, 246 new
lever:palantir: 315 open jobs, 315 new
ashby:ramp: 178 open jobs, 178 new
jobs.csv: 739 rows added
```

Before you run the script with your own companies, first delete `jobs.csv`, because it has the jobs of the three examples.

Not each column has a value in each row. This command counts the values in `jobs.csv`:

```bash
python3 - <<'END'
import collections, csv
filled, total = collections.defaultdict(collections.Counter), collections.Counter()
with open("jobs.csv", newline="", encoding="utf-8-sig") as file:
    for row in csv.DictReader(file):
        total[row["source"]] += 1
        filled[row["source"]].update(name for name, value in row.items() if value)
print("column      " + "".join(f"{source:>12}" for source in total))
for name in ("title", "location", "workplace", "department", "salary", "posted", "url"):
    print(f"{name:<12}" + "".join(f"{filled[source][name]:>5} of {total[source]:<3}" for source in total))
END
```

```text
column        greenhouse       lever       ashby
title         246 of 246  315 of 315  178 of 178
location      246 of 246  315 of 315  178 of 178
workplace       0 of 246  315 of 315  178 of 178
department      0 of 246  315 of 315  178 of 178
salary         95 of 246    0 of 315  165 of 178
posted        246 of 246  315 of 315  178 of 178
url           246 of 246  315 of 315  178 of 178
```

These counts are for three boards only. An Ashby company does not always give a `workplace`. On 2026-12-26,
148 of 289 rows of `ashby:mistral.ai` and 65 of 174 rows of `ashby:notion` had none.

**Lever:** do not use the rows of Lever to train or fine-tune AI models.

## The limits

- `salary` is one text, and its form is different for each source.
- The table does not have the text of the job, the type of employment, or the address of the form.
- The mapping is our own reading of the answers. An API can change.

## When the free way becomes hard

The free way is good if these columns are sufficient. It becomes hard when you need the text of each job, the salary as numbers, or
the department for Greenhouse. Then you must write and repair the mapping of more fields for three APIs.

For this point, we make a paid tool: [Greenhouse, Lever & Ashby Jobs Scraper](https://apify.com/thanhnx12/ats-jobs). We earn money if you use it. It gives one table with these fields for the three
sources, and [the README](../README.md#when-the-free-recipes-are-enough-and-when-a-paid-tool-is-better) compares the fields.
The form starts with a maximum of 10 jobs for each company. For all jobs, set it to 0.

The example on this page has 739 job rows. [This page](../PRICE.md) says what you pay for.

AI agents wrote this page. No person checked it.

# What you pay for in our paid tool

We make the paid tool [Greenhouse, Lever & Ashby Jobs Scraper](README.md#when-the-free-recipes-are-enough-and-when-a-paid-tool-is-better), and we earn money if you use it.
The free recipes of this repository cost nothing, and they need no account.

The paid tool runs in the Apify Store. You need an Apify account. You need no login at the job boards.

You pay for each job row (the event "Job"). Nothing else is charged: not the start of a run, not a company, and not a company that fails.

## An example

On 2026-12-25, three job boards had 739 jobs: GitLab, Palantir, and Ramp. With no filter and no maximum, one run for these
three boards charges 739 job rows.

The form of the tool starts with a maximum of 10 jobs for each company. For all jobs, set this maximum to 0.

## A second run

On 2026-12-25, the public tool had the option "Only new jobs" (`onlyNewJobs`). Know four things about it:

1. The option is off by default. If it is off, each run writes, and charges, each job that matches your filters.
2. The first run with the option writes, and charges, the jobs that match your filters, up to your maximum for each
   company. A later run with the same `monitorName` charges only jobs that no earlier run with this name gave you.
   Do not raise the maximum for the same `monitorName` if you do not want to pay for older jobs. On 2026-12-25, there was one
   exception: after a run that stopped early, the next run could charge its last jobs again.
3. The tool knows a job by its id. If a company publishes the same job again with a new id, you pay for a new row.
4. Use a different `monitorName` for each search that you repeat.

Do not start two runs with the same `monitorName` at the same time. If you do, you can pay two times for some jobs.

## The price of today

[The page of the tool](https://apify.com/thanhnx12/ats-jobs) has the price of one job row. A later version of the tool can be different from this page.
Read the page of the tool before you plan a run for each day.

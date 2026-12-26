# Which job board does a company use?

You know the company, and a recipe or an API asks you for the name of its job
board. You can find it by hand on the careers page of the company.

## 1. Open one job, and read the address

Open the careers page of the company. Then open one job. Look at the address in the browser.
Find the start of the address in this list, and write the words of its line:

- Write `greenhouse:NAME` for `https://boards.greenhouse.io/NAME/` or `https://job-boards.greenhouse.io/NAME/`
- Write `lever:NAME` for `https://jobs.lever.co/NAME/`
- Write `lever-eu:NAME` for `https://jobs.eu.lever.co/NAME/`
- Write `ashby:NAME` for `https://jobs.ashbyhq.com/NAME/`

An example: the address of a job at GitLab starts with
`https://job-boards.greenhouse.io/gitlab/`, so you write `greenhouse:gitlab`. The recipes
also accept the full address of the job. In a command, put an address in double quote marks.
The recipes cannot read an address on `eu.greenhouse.io`.

**Lever:** do not use the rows of Lever to train or fine-tune AI models.

## 2. If the address stays on the site of the company

- **The address has `gh_jid=`:** the company uses Greenhouse. Find the name with the next step.
- **Look into the page:** right-click on the page, and choose "View page source". Search the text for
  `greenhouse.io`, `lever.co`, and `ashbyhq.com`. The name of the board comes after the address, as in the
  list above, or after `for=`.
- **Click on "Apply":** the page with the form can have the address of the job board.

If you find none of the three, the company can use a different system. The recipes cannot read it.

## 3. Check the name

Put the name into one of these addresses. Then open the address in the browser:

- **Greenhouse:** `https://boards-api.greenhouse.io/v1/boards/NAME`\
  You see the name of the company, for example `{"name":"GitLab","content":""}`.
- **Lever:** `https://api.lever.co/v0/postings/NAME?mode=json&limit=1`\
  You see one job.
- **Lever, European instance:** `https://api.eu.lever.co/v0/postings/NAME?mode=json&limit=1`\
  You see one job.
- **Ashby:** `https://api.ashbyhq.com/posting-api/job-board/NAME`\
  You see all jobs.

For Greenhouse, `content` can hold a long text. Look only at `name`.

Three errors from our tests:

- **The name is a guess.** `greenhouse:ramp` exists, but it has 1 job. The 178 jobs of Ramp are on `ashby:ramp`. (2026-12-25)
- **Capital letters.** `lever:palantir` is correct, and `lever:Palantir` gives the answer 404.
- **Europe.** `engelvoelkers` gives 404 on `api.lever.co`, and jobs on `api.eu.lever.co`. You then write `lever-eu:engelvoelkers`.

**Lever:** do not use the rows of Lever to train or fine-tune AI models. The commands for these three errors are in [the page with the traps](API-TRAPS.md): 1, 9, and 10.

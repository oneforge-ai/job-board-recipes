# The open jobs of your companies in a Google Sheet

You write the job boards of your companies into column A. The script writes one
row for each open job. Each later run adds only the jobs that are new.

**This script had no test in a real Google Sheet.** We tested it only with a
program that acts as a sheet, and with made-up jobs. The steps below come from
general knowledge of Google Sheets, so the name of a menu can be different. If you
want the recipe that we tested with the real job boards, use [Python](../python/README.md).

## Steps

1. Make a new Google Sheet.
2. In the menu, open **Extensions > Apps Script**.
3. Delete the text in the editor. Copy the full text of [`JobBoards.gs`](JobBoards.gs) into it. Then save.
4. Go back to the sheet. Then load the page again. A new menu **Job boards** comes after some seconds.
5. Choose **Job boards > Get new jobs**. Google asks one time for your permission. Then choose it again if nothing
   happens. Nobody saw the permission screens yet, because no test in a real sheet exists. The script makes two tabs,
   `Boards` and `Jobs`.
6. In the tab `Boards`, write one board into each cell of column A, from row 2:

   | Board | Result of the last run |
   | --- | --- |
   | `greenhouse:gitlab` | |
   | `lever:palantir` | |
   | `ashby:ramp` | |

   **Lever:** do not use the rows of Lever to train or fine-tune AI models.

   Write `greenhouse:NAME`, `lever:NAME`, `lever-eu:NAME`, or `ashby:NAME`. You can also give the
   address of a job board. [How to find the name](../WHICH-JOB-BOARD.md)
7. Choose **Job boards > Get new jobs** again. The jobs come into the tab `Jobs`. Column B of the tab `Boards` shows the
   result for each board, for example `246 open jobs, 246 new (2026-12-24)`, or the reason of an error.

## What you must know

- The rows in the tab `Jobs` are the memory. If you delete a row, and the job is open, the next run adds it again.
- A job that closes stays in the tab.
- You can add columns of your own, for example `notes`, and you can move the columns. Keep the names of all columns
  of the recipe in the first row. A column with a different name gets no new values.
- Write no note below the last job. The next new job can come into the same line.
- Use at most 100 boards in one sheet (calculated, not tested in a real sheet). We assumed 6 minutes for one run and 3 seconds
  for each board. Each run starts at the first board, so a longer list can leave its last boards with no result.
- The script asks for permission for this one sheet and for requests to web addresses (not tested). The script sends requests only to the job
  boards of Greenhouse, Lever, and Ashby. It sends nothing of your sheet but the names of the boards.
- Apps Script can also start a function at a fixed time (the page **Triggers**). The function is `getNewJobs`. We did not test this.
- A title that starts with `=`, `+`, `-`, or `@` gets a `'` in front. This is to stop the sheet from running it as a
  formula (not tested in a real sheet).

## If something goes wrong

| Text in column B | What to do |
| --- | --- |
| `ERROR: no board has this name (answer 404)` | Copy the name from the address of the job board. For Lever, capital letters count, and a European company can need `lever-eu:` |
| `ERROR: this is not a board` | You gave a company name or the address of a careers page. [Find the board](../WHICH-JOB-BOARD.md) |
| `ERROR: the job board is busy` | Run it again later |
| `ERROR: the job board refused the request` | The job board gave an error that the script does not try again. Use the [Python recipe](../python/README.md) |

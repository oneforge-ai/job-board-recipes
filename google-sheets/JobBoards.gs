// SPDX-License-Identifier: MIT
/** @OnlyCurrentDoc */

const COLUMNS = [
  'source',
  'board',
  'job_id',
  'title',
  'location',
  'workplace',
  'department',
  'salary',
  'posted',
  'url',
  'first_seen',
];
const KEY_COLUMNS = ['source', 'board', 'job_id'];
const BOARDS_TAB = 'Boards';
const JOBS_TAB = 'Jobs';
const BOARDS_HEADER = ['Board', 'Result of the last run'];
const RESULT_OF_A_RUN = /^(ERROR: |\d+ open jobs, \d+ new \()/;
const MILLISECONDS_BETWEEN_REQUESTS = 1000;
const LONGEST_WAIT_IN_SECONDS = 60;
const ATTEMPTS = 3;
const BUSY_ANSWERS = [429, 500, 502, 503, 504];

const API_ADDRESSES = {
  greenhouse: (name) => 'https://boards-api.greenhouse.io/v1/boards/' + name + '/jobs?pay_transparency=true',
  lever: (name) => 'https://api.lever.co/v0/postings/' + name + '?mode=json',
  'lever-eu': (name) => 'https://api.eu.lever.co/v0/postings/' + name + '?mode=json',
  ashby: (name) => 'https://api.ashbyhq.com/posting-api/job-board/' + name + '?includeCompensation=true',
};

const BOARD_ADDRESSES = [
  ['greenhouse', /^(?:job-)?boards\.greenhouse\.io\/embed\/[^?#]*\?(?:[^#]*&)?for=([^&#]+)/i],
  ['greenhouse', /^(?:job-)?boards\.greenhouse\.io\/(?!embed(?:[\/?#]|$))([^\/?#]+)/i],
  ['greenhouse', /^boards-api\.greenhouse\.io\/v1\/boards\/([^\/?#]+)/i],
  ['lever', /^jobs\.lever\.co\/([^\/?#]+)/i],
  ['lever', /^api\.lever\.co\/v0\/postings\/([^\/?#]+)/i],
  ['lever-eu', /^jobs\.eu\.lever\.co\/([^\/?#]+)/i],
  ['lever-eu', /^api\.eu\.lever\.co\/v0\/postings\/([^\/?#]+)/i],
  ['ashby', /^jobs\.ashbyhq\.com\/([^\/?#]+)/i],
  ['ashby', /^api\.ashbyhq\.com\/posting-api\/job-board\/([^\/?#]+)/i],
];

const ROW_MAKERS = { greenhouse: greenhouseRow, lever: leverRow, 'lever-eu': leverRow, ashby: ashbyRow };

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Job boards').addItem('Get new jobs', 'getNewJobs').addToUi();
}

function getNewJobs() {
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(1000)) {
    throw new Error('A different run is in progress. Wait until it ends.');
  }
  try {
    addNewJobs(SpreadsheetApp.getActiveSpreadsheet());
  } finally {
    lock.releaseLock();
  }
}

function addNewJobs(book) {
  const boardsTab = tabWithHeader(book, BOARDS_TAB, BOARDS_HEADER);
  needFreeResultColumn(boardsTab);
  const jobsTab = tabWithHeader(book, JOBS_TAB, COLUMNS);
  const boards = wantedBoards(boardsTab);
  if (boards.length === 0) {
    book.toast('Write one board into each cell of column A in the tab "Boards", for example greenhouse:gitlab. Then run again.');
    return;
  }
  const header = headerOf(jobsTab);
  const known = knownJobs(jobsTab, header);
  const today = new Date().toISOString().slice(0, 10);
  let added = 0;
  let failed = 0;
  boards.forEach(({ line, text }) => {
    let result;
    try {
      const { source, name } = parseBoard(text);
      const rows = openJobs(source, name, today);
      const fresh = freshRows(rows, known);
      appendRows(jobsTab, header, fresh);
      fresh.forEach((row) => known.add(keyOf(row)));
      added += fresh.length;
      result = rows.length + ' open jobs, ' + fresh.length + ' new (' + today + ')';
    } catch (error) {
      failed += 1;
      result = 'ERROR: ' + error.message;
    }
    boardsTab.getRange(line, 2).setValue(result);
  });
  book.toast(added + ' new jobs. Boards with an error: ' + failed + '.');
}

function tabWithHeader(book, name, header) {
  const tab = book.getSheetByName(name) || book.insertSheet(name);
  if (tab.getLastRow() === 0) {
    tab.getRange(1, 1, 1, header.length).setValues([header]);
    tab.setFrozenRows(1);
  }
  return tab;
}

function needFreeResultColumn(tab) {
  const text = String(tab.getRange(1, 2).getValues()[0][0]);
  if (text !== '' && text !== BOARDS_HEADER[1] && !RESULT_OF_A_RUN.test(text)) {
    throw new Error(
      'The cell B1 of the tab "' + BOARDS_TAB + '" has a different text. The script writes its results into column B. ' +
        'If this tab is your list of boards, make the cell B1 empty. If not, give the tab a different name. Then run again.'
    );
  }
}

function wantedBoards(tab) {
  return tab
    .getRange(1, 1, tab.getLastRow(), 1)
    .getValues()
    .map((cells, index) => ({ line: index + 1, text: String(cells[0]).trim() }))
    .filter(({ line, text }) => text !== '' && !(line === 1 && text === BOARDS_HEADER[0]));
}

function headerOf(tab) {
  const header = tab.getRange(1, 1, 1, tab.getLastColumn()).getValues()[0].map(String);
  const missing = KEY_COLUMNS.filter((column) => !header.includes(column));
  if (missing.length > 0) {
    throw new Error('The first row of the tab "' + JOBS_TAB + '" has no column ' + missing.join(', ') + '.');
  }
  return header;
}

function knownJobs(tab, header) {
  const lines = tab.getRange(1, 1, tab.getLastRow(), header.length).getValues().slice(1);
  return new Set(lines.map((cells) => keyOf(Object.fromEntries(header.map((column, index) => [column, cells[index]])))));
}

function keyOf(row) {
  const [source, board, jobId] = KEY_COLUMNS.map((column) => String(row[column]));
  return JSON.stringify([source, board.toLowerCase(), jobId]);
}

function freshRows(rows, known) {
  const fresh = new Map();
  rows.filter((row) => !known.has(keyOf(row))).forEach((row) => fresh.set(keyOf(row), row));
  return Array.from(fresh.values());
}

function appendRows(tab, header, rows) {
  if (rows.length === 0) {
    return;
  }
  const columns = COLUMNS.filter((column) => header.includes(column));
  const first = lastLineWithAJob(tab, header, columns) + 1;
  const missing = first + rows.length - 1 - tab.getMaxRows();
  if (missing > 0) {
    tab.insertRowsAfter(tab.getMaxRows(), missing);
  }
  const idAtTheEnd = columns.filter((column) => column !== 'job_id').concat('job_id');
  idAtTheEnd.forEach((column) => {
    const cells = rows.map((row) => [row[column]]);
    tab.getRange(first, header.indexOf(column) + 1, rows.length, 1).setNumberFormat('@').setValues(cells);
  });
}

function lastLineWithAJob(tab, header, columns) {
  const places = columns.map((column) => header.indexOf(column));
  const lines = tab.getRange(1, 1, tab.getLastRow(), header.length).getValues();
  return lines.reduce((last, cells, index) => (places.some((place) => cells[place] !== '') ? index + 1 : last), 1);
}

function parseBoard(text) {
  const colon = text.indexOf(':');
  const source = text.slice(0, Math.max(colon, 0)).trim().toLowerCase();
  const name = text.slice(colon + 1).trim();
  if (Object.keys(API_ADDRESSES).includes(source) && name !== '') {
    return { source, name: decodeURIComponent(name) };
  }
  const address = text.trim().replace(/^https?:\/\//i, '');
  const match = BOARD_ADDRESSES.map(([kind, pattern]) => [kind, pattern.exec(address)]).find(([, found]) => found);
  if (!match) {
    throw new Error(
      'this is not a board. Write greenhouse:NAME, lever:NAME, lever-eu:NAME, or ashby:NAME, or give the address of the board'
    );
  }
  return { source: match[0], name: decodeURIComponent(match[1][1]) };
}

function openJobs(source, name, today) {
  const answer = readAnswer(API_ADDRESSES[source](encodeURIComponent(name)));
  return jobsIn(source, answer).map((job) => {
    const values = Object.assign({ source, board: name, first_seen: today }, ROW_MAKERS[source](job));
    return Object.fromEntries(COLUMNS.map((column) => [column, safeText(values[column])]));
  });
}

function readAnswer(address) {
  let problem;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    Utilities.sleep(MILLISECONDS_BETWEEN_REQUESTS);
    let headers = {};
    try {
      const response = UrlFetchApp.fetch(address, { muteHttpExceptions: true, headers: { Accept: 'application/json' } });
      const code = response.getResponseCode();
      if (code === 200) {
        return JSON.parse(response.getContentText('UTF-8'));
      }
      problem = refusal(code);
      headers = response.getHeaders();
      if (!BUSY_ANSWERS.includes(code)) {
        break;
      }
    } catch (error) {
      problem = 'no complete answer (' + error.message + ')';
    }
    if (attempt < ATTEMPTS) {
      Utilities.sleep(secondsToWait(headers, attempt) * 1000);
    }
  }
  throw new Error(problem);
}

function refusal(code) {
  if (code === 404) {
    return 'no board has this name (answer 404)';
  }
  return BUSY_ANSWERS.includes(code)
    ? 'the job board is busy (answer ' + code + ')'
    : 'the job board refused the request (answer ' + code + ')';
}

function secondsToWait(headers, attempt) {
  const asked = String(headers['Retry-After'] || '');
  return /^\d+$/.test(asked) ? Math.min(Number(asked), LONGEST_WAIT_IN_SECONDS) : 2 ** attempt;
}

function jobsIn(source, answer) {
  const jobs = source.startsWith('lever') ? answer : answer && answer.jobs;
  if (!Array.isArray(jobs)) {
    throw new Error('the answer has a form that this recipe does not know');
  }
  return jobs.filter((job) => job.isListed !== false);
}

function greenhouseRow(job) {
  const ranges = (job.pay_input_ranges || [])
    .filter((part) => isNumber(part.min_cents) && isNumber(part.max_cents))
    .map((part) => pay(part.min_cents / 100, part.max_cents / 100, part.currency_type));
  return {
    job_id: job.id,
    title: job.title,
    location: (job.location || {}).name,
    salary: joined(ranges),
    posted: dayInUtc(job.first_published),
    url: job.absolute_url,
  };
}

function leverRow(job) {
  const groups = job.categories || {};
  const salary = job.salaryRange || {};
  return {
    job_id: job.id,
    title: job.text,
    location: joined([groups.location, ...(groups.allLocations || [])]),
    workplace: (job.workplaceType || '').toLowerCase(),
    department: groups.department || groups.team,
    salary: pay(salary.min, salary.max, salary.currency, salary.interval),
    posted: dayInUtc(job.createdAt),
    url: job.hostedUrl,
  };
}

function ashbyRow(job) {
  const places = (job.secondaryLocations || []).map((place) => place.location);
  return {
    job_id: job.id,
    title: job.title,
    location: joined([job.location, ...places]),
    workplace: (job.workplaceType || '').toLowerCase(),
    department: job.department || job.team,
    salary: (job.compensation || {}).scrapeableCompensationSalarySummary,
    posted: dayInUtc(job.publishedAt),
    url: job.jobUrl,
  };
}

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function amount(number) {
  return number.toFixed(2).replace(/\.00$/, '');
}

function pay(low, high, ...words) {
  if (!isNumber(low) || !isNumber(high)) {
    return '';
  }
  return [amount(low), '-', amount(high), ...words.filter(Boolean)].join(' ');
}

function joined(values) {
  return Array.from(new Set(values.filter(Boolean))).join('; ');
}

function dayInUtc(value) {
  const moment = new Date(value === undefined || value === null ? NaN : value);
  return Number.isNaN(moment.getTime()) ? '' : moment.toISOString().slice(0, 10);
}

function safeText(value) {
  const text = String(value === undefined || value === null ? '' : value).split(/\s+/).filter(Boolean).join(' ');
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RECIPE = path.join(__dirname, '..', 'google-sheets', 'JobBoards.gs');
const HOSTS = { 'boards-api.greenhouse.io': 'greenhouse', 'api.lever.co': 'lever', 'api.ashbyhq.com': 'ashby' };
const BOARDS = ['greenhouse:example-co', 'lever:example-co', 'ashby:example-co'];

function stored(name) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
}

function cellFrom(value, format) {
  if (typeof value !== 'string') {
    return value;
  }
  if (value.startsWith('=')) {
    return { formula: value };
  }
  if (value.startsWith("'")) {
    return value.slice(1);
  }
  if (format === '@') {
    return value;
  }
  if (/^\d+(\.\d+)?$/.test(value)) {
    return Number(value);
  }
  return /^\d{4}-\d\d-\d\d$/.test(value) ? new Date(value) : value;
}

class StubTab {
  constructor() {
    this.cells = Array.from({ length: 1000 }, () => Array(26).fill(''));
    this.formats = new Map();
  }

  getMaxRows() {
    return this.cells.length;
  }

  getLastRow() {
    return this.cells.findLastIndex((line) => line.some((cell) => cell !== '')) + 1;
  }

  getLastColumn() {
    return Math.max(...this.cells.map((line) => line.findLastIndex((cell) => cell !== ''))) + 1;
  }

  setFrozenRows() {}

  insertRowsAfter(line, count) {
    this.cells.splice(line, 0, ...Array.from({ length: count }, () => Array(26).fill('')));
  }

  getRange(line, column, lines = 1, columns = 1) {
    assert(lines >= 1 && columns >= 1, 'The number of rows in the range must be at least 1.');
    assert(
      line + lines - 1 <= this.cells.length && column + columns - 1 <= 26,
      'The coordinates of the range are outside the dimensions of the sheet.'
    );
    const places = Array.from({ length: lines }, (_, y) =>
      Array.from({ length: columns }, (_, x) => [line - 1 + y, column - 1 + x])
    );
    const range = {
      getValues: () => places.map((row) => row.map(([y, x]) => this.cells[y][x])),
      setNumberFormat: (format) => {
        places.flat().forEach((place) => this.formats.set(String(place), format));
        return range;
      },
      setValues: (values) => {
        assert.strictEqual(values.length, lines);
        values.forEach((row) => assert.strictEqual(row.length, columns));
        places.forEach((row, y) =>
          row.forEach((place, x) => {
            this.cells[place[0]][place[1]] = cellFrom(values[y][x], this.formats.get(String(place)));
          })
        );
        return range;
      },
      setValue: (value) => range.setValues([[value]]),
    };
    return range;
  }

  column(column) {
    return this.cells.slice(0, this.getLastRow()).map((line) => line[column - 1]);
  }

  rows() {
    const [header, ...lines] = this.cells.slice(0, this.getLastRow());
    return lines.map((line) => Object.fromEntries(header.filter(Boolean).map((name, index) => [name, line[index]])));
  }
}

class Trial {
  constructor(boards = BOARDS) {
    this.tabs = new Map();
    this.messages = [];
    this.waits = [];
    this.requests = [];
    this.firstAnswers = [];
    this.menu = [];
    this.day = 'day-1';
    this.lockIsFree = true;
    const book = {
      getSheetByName: (name) => this.tabs.get(name) || null,
      insertSheet: (name) => this.tabs.set(name, new StubTab()).get(name),
      toast: (text) => this.messages.push(text),
    };
    const menu = {
      addItem: (label, name) => {
        this.menu.push([label, name]);
        return menu;
      },
      addToUi: () => {},
    };
    this.world = vm.createContext({
      SpreadsheetApp: { getActiveSpreadsheet: () => book, getUi: () => ({ createMenu: () => menu }) },
      LockService: { getDocumentLock: () => ({ tryLock: () => this.lockIsFree, releaseLock: () => {} }) },
      Utilities: { sleep: (milliseconds) => this.waits.push(milliseconds) },
      UrlFetchApp: { fetch: (address, options) => this.answer(address, options) },
    });
    vm.runInContext(fs.readFileSync(RECIPE, 'utf8'), this.world);
    if (boards.length > 0) {
      this.tabs.set('Boards', new StubTab());
      this.write('Boards', [['Board', 'Result of the last run'], ...boards.map((board) => [board, ''])]);
    }
  }

  write(tab, lines) {
    this.tabs.get(tab).getRange(1, 1, lines.length, lines[0].length).setValues(lines);
  }

  answer(address, options) {
    assert.strictEqual(options.muteHttpExceptions, true);
    this.requests.push(address);
    if (this.firstAnswers.length > 0) {
      const first = this.firstAnswers.shift();
      if (first instanceof Error) {
        throw first;
      }
      return response(...first);
    }
    const [host, ...rest] = address.replace('https://', '').split('/');
    return rest.join('/').includes('example-co')
      ? response(200, JSON.stringify(stored('answers/' + this.day + '/' + HOSTS[host] + '.json')))
      : response(404, 'Not Found');
  }

  run() {
    this.world.getNewJobs();
    return this.jobs();
  }

  jobs() {
    return this.tabs.get('Jobs').rows();
  }

  results() {
    return this.tabs.get('Boards').column(2).slice(1);
  }
}

function response(code, text, headers = {}) {
  return { getResponseCode: () => code, getContentText: () => text, getHeaders: () => headers };
}

const tests = {
  'the first run writes one row for each open job'() {
    const rows = new Trial().run().map(({ first_seen: firstSeen, ...row }) => {
      assert.match(firstSeen, /^\d{4}-\d\d-\d\d$/);
      return row;
    });
    const expected = stored('expected-rows.json').map((row) => ({ ...row, title: row.title.replace(/^'/, '') }));
    assert.deepStrictEqual(rows, expected);
  },

  'a second run with the same answers adds 0 rows'() {
    const trial = new Trial();
    const before = trial.run();
    assert.deepStrictEqual(trial.run(), before);
    assert.match(trial.results()[0], /^3 open jobs, 0 new/);
  },

  'a run with one new job adds 1 row and keeps the old rows'() {
    const trial = new Trial();
    const before = trial.run();
    trial.day = 'day-2';
    const after = trial.run();
    assert.deepStrictEqual(after.slice(0, -1), before);
    assert.strictEqual(after.at(-1).title, 'Product Designer');
  },

  'a second run adds 0 rows when the sheet turned the ids into numbers'() {
    const trial = new Trial();
    const before = trial.run();
    const header = Object.keys(before[0]);
    trial.tabs.set('Jobs', new StubTab());
    trial.write('Jobs', [header, ...before.map((row) => header.map((name) => row[name]))]);
    assert.strictEqual(typeof trial.jobs()[0].job_id, 'number');
    assert.strictEqual(trial.run().length, before.length);
  },

  'columns that the user adds or moves stay'() {
    const trial = new Trial(['greenhouse:example-co']);
    trial.tabs.set('Jobs', new StubTab());
    trial.write('Jobs', [
      ['notes', 'job_id', 'board', 'source', 'title'],
      ['mine', '8000000001', 'Example-Co', 'greenhouse', 'Old'],
    ]);
    const rows = trial.run();
    assert.deepStrictEqual(rows.map((row) => String(row.job_id)), ['8000000001', '8000000002', '8000000003']);
    assert.deepStrictEqual(rows.map((row) => row.notes), ['mine', '', '']);
    assert.strictEqual(rows[1].title, 'Développeur Web');
  },

  'a filled column of the user does not move the new jobs, and it stays as it is'() {
    const trial = new Trial(['greenhouse:example-co']);
    const tab = new StubTab();
    trial.tabs.set('Jobs', tab);
    const [first] = new Trial(['greenhouse:example-co']).run();
    trial.write('Jobs', [[...Object.keys(first), 'applied']]);
    tab.cells.slice(1).forEach((line) => (line[11] = false));
    const before = tab.column(12);
    trial.run();
    assert.deepStrictEqual(tab.column(3).slice(1, 5), ['8000000001', '8000000002', '8000000003', '']);
    assert.deepStrictEqual(tab.column(12), before);
    assert.strictEqual(tab.formats.get('1,2'), '@');
    assert.strictEqual(tab.formats.get('1,11'), undefined);
  },

  'a row that the user wrote with no job_id stays'() {
    const trial = new Trial(['greenhouse:example-co']);
    trial.run();
    trial.tabs.get('Jobs').cells[4][3] = 'A job from a friend';
    trial.day = 'day-2';
    trial.run();
    assert.strictEqual(trial.jobs()[3].title, 'A job from a friend');
  },

  'a tab Boards with a different text in column B stays as it is'() {
    const trial = new Trial([]);
    const lines = [['Date', 'Agenda'], ['10 Jan', 'Budget'], ['10 Feb', 'Hiring']];
    trial.tabs.set('Boards', new StubTab());
    trial.write('Boards', lines);
    assert.throws(() => trial.run(), /cell B1 of the tab "Boards"/);
    assert.deepStrictEqual(trial.tabs.get('Boards').column(2), ['Agenda', 'Budget', 'Hiring']);
    assert.strictEqual(trial.requests.length, 0);
  },

  'a board in the first line can have the result of the last run'() {
    ['lever:example-co', 'stripe'].forEach((board) => {
      const trial = new Trial([]);
      trial.tabs.set('Boards', new StubTab());
      trial.write('Boards', [[board]]);
      const before = trial.run();
      assert.deepStrictEqual(trial.run(), before);
    });
  },

  'a tab Jobs with no job_id column stays as it is'() {
    const trial = new Trial();
    trial.tabs.set('Jobs', new StubTab());
    trial.write('Jobs', [['name', 'phone']]);
    assert.throws(() => trial.run(), /has no column source, board, job_id/);
    assert.deepStrictEqual(trial.jobs(), []);
  },

  'a row that the user deletes comes back'() {
    const trial = new Trial(['lever:example-co']);
    trial.run();
    trial.tabs.get('Jobs').cells.splice(1, 1);
    assert.deepStrictEqual(trial.run().map((row) => row.title), ['Technician, "Night" Shift', 'Account Manager']);
  },

  'one board that fails does not stop the others'() {
    const trial = new Trial(['greenhouse:no-such-name', 'stripe', 'lever:example-co']);
    assert.strictEqual(trial.run().length, 2);
    assert.match(trial.results()[0], /^ERROR: no board has this name/);
    assert.match(trial.results()[1], /^ERROR: this is not a board/);
    assert.match(trial.results()[2], /^2 open jobs, 2 new/);
  },

  'a tab with 1000 lines grows when there are more jobs'() {
    const trial = new Trial(['greenhouse:example-co']);
    const [job] = stored('answers/day-1/greenhouse.json').jobs;
    const jobs = Array.from({ length: 2500 }, (_, index) => ({ ...job, id: 9000000000 + index }));
    trial.firstAnswers = [[200, JSON.stringify({ jobs })]];
    assert.strictEqual(trial.run().length, 2500);
  },

  'a title cannot become a formula'() {
    const titles = new Trial().run().map((row) => row.title);
    assert(titles.includes('=Support Agent'));
    assert(titles.every((title) => typeof title === 'string'));
  },

  'each form of a board is understood'() {
    const { world } = new Trial();
    const forms = stored('board-forms.json');
    forms.good.forEach(([text, source, name]) => {
      assert.deepStrictEqual({ ...world.parseBoard(text) }, { source, name }, text);
    });
    forms.bad.forEach((text) => assert.throws(() => world.parseBoard(text), /this is not a board/, text));
  },

  'a busy board gets a second request after the time that it asks for'() {
    const trial = new Trial(['lever:example-co']);
    trial.firstAnswers = [[429, '', { 'Retry-After': '7' }]];
    assert.strictEqual(trial.run().length, 2);
    assert.deepStrictEqual(trial.waits, [1000, 7000, 1000]);
  },

  'a cut answer and a lost connection get a new request'() {
    const trial = new Trial(['lever:example-co']);
    trial.firstAnswers = [[200, '[{"id": "a'], new Error('Address unavailable')];
    assert.strictEqual(trial.run().length, 2);
  },

  'three bad answers give an error and not an empty board'() {
    const trial = new Trial(['lever:example-co', 'ashby:example-co']);
    trial.firstAnswers = [[503, ''], [503, ''], [503, '']];
    assert.deepStrictEqual([...new Set(trial.run().map((row) => row.source))], ['ashby']);
    assert.strictEqual(trial.results()[0], 'ERROR: the job board is busy (answer 503)');
  },

  'an answer with an unknown form gives an error'() {
    ['{}', 'null', '"text"'].forEach((text) => {
      const trial = new Trial(['greenhouse:example-co']);
      trial.firstAnswers = [[200, text]];
      assert.deepStrictEqual(trial.run(), []);
      assert.match(trial.results()[0], /^ERROR: the answer has a form/);
    });
  },

  'the first run in a new sheet makes the two tabs and asks for boards'() {
    const trial = new Trial([]);
    assert.deepStrictEqual(trial.run(), []);
    assert.deepStrictEqual([...trial.tabs.keys()], ['Boards', 'Jobs']);
    assert.match(trial.messages[0], /column A/);
    assert.strictEqual(trial.requests.length, 0);
  },

  'a board in the first line of column A is read too'() {
    const trial = new Trial([]);
    trial.tabs.set('Boards', new StubTab());
    trial.write('Boards', [['lever:example-co']]);
    assert.strictEqual(trial.run().length, 2);
  },

  'two runs at the same time are not possible'() {
    const trial = new Trial();
    trial.lockIsFree = false;
    assert.throws(() => trial.run(), /in progress/);
    assert.strictEqual(trial.requests.length, 0);
  },

  'the menu calls a function that exists'() {
    const trial = new Trial();
    trial.world.onOpen();
    assert.deepStrictEqual(trial.menu.map(([label]) => label), ['Get new jobs']);
    trial.menu.forEach(([, name]) => assert.strictEqual(typeof trial.world[name], 'function'));
  },
};

let failed = 0;
Object.entries(tests).forEach(([name, test]) => {
  try {
    test();
    console.log('ok    google-sheets: ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL  google-sheets: ' + name + '\n' + error.stack);
  }
});
process.exitCode = failed > 0 ? 1 : 0;

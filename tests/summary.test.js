/* Run with:  node tests/summary.test.js
   The job summary the browser tests write for GitHub: totals, flaky tests named with how they failed, failures, slowest tests. */
const { markdownSummary } = require('./browser/summary');
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : extra); } };

const clean = markdownSummary({ engine: 'chromium', version: '158.0', ran: 3, failed: 0, skipped: 1, flaky: [], failures: [], timings: [{ name: 'a', ms: 1200 }, { name: 'b', ms: 300 }], secs: 12.4 });
chk('says how many passed', /\*\*3 of 3 passed\*\* in 12s/.test(clean), clean);
chk('names the engine', /### Browser tests: chromium 158\.0/.test(clean));
chk('mentions skips', /1 skipped in this browser/.test(clean));
chk('no flaky or failed sections when there are none', !/Flaky/.test(clean) && !/#### Failed/.test(clean));
chk('lists the slowest first', clean.indexOf('| a | 1.2s |') > -1 && clean.indexOf('| a | 1.2s |') < clean.indexOf('| b | 0.3s |'));

const bad = markdownSummary({ engine: 'webkit', version: '26', ran: 4, failed: 1, skipped: 0,
  flaky: [{ name: 'pipe | in name', tries: 2, err: new Error('Timeout 30000ms exceeded.\nCall log: waiting for | x') }],
  failures: [{ name: 'broken', err: 'plain string failure' }], timings: [], secs: 3 });
chk('counts passed against failed', /\*\*3 of 4 passed\*\*.*\*\*1 failed\*\*.*\*\*1 flaky\*\*/.test(bad), bad);
chk('names the flaky test and how it failed', /Flaky \(failed, then passed on retry\)/.test(bad) && /Timeout 30000ms exceeded\. Call log/.test(bad));
chk('a "|" in a test name or message cannot break the table', !/\| pipe \| in name/.test(bad) && /pipe \\\| in name/.test(bad) && /waiting for \\\| x/.test(bad), bad);
chk('lists the failure', /#### Failed/.test(bad) && /\| broken \| plain string failure \|/.test(bad));
chk('no slowest section when nothing ran', !/slowest/.test(bad));
chk('ends with a newline', bad.endsWith('\n'));

console.log(failures ? failures + ' summary checks FAILED' : 'Job summary: all checks passed');
process.exit(failures ? 1 : 0);

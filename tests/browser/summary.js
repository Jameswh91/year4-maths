/* The Markdown for the GitHub job summary after a browser test run (kept apart from run.js so tests/summary.test.js can check it). */
'use strict';

/* The Markdown shown on the run's summary page: totals, any flaky tests (with how they failed), any failures, and the slowest tests. */
function markdownSummary(r) {
  const first = (err) => String(err && err.message || err).split('\n').filter(Boolean).slice(0, 2).join(' ').replace(/\|/g, '\\|').slice(0, 300);
  const lines = ['### Browser tests: ' + r.engine + ' ' + r.version, '',
    '**' + (r.ran - r.failed) + ' of ' + r.ran + ' passed** in ' + r.secs.toFixed(0) + 's' + (r.failed ? ', **' + r.failed + ' failed**' : '') + (r.flaky.length ? ', **' + r.flaky.length + ' flaky**' : '') + (r.skipped ? ', ' + r.skipped + ' skipped in this browser' : '') + '.', ''];
  if (r.flaky.length) {
    lines.push('#### Flaky (failed, then passed on retry): fix these', '', '| Test | Tries | First failure |', '|---|---|---|');
    r.flaky.forEach((f) => lines.push('| ' + f.name.replace(/\|/g, '\\|') + ' | ' + f.tries + ' | ' + first(f.err) + ' |'));
    lines.push('', 'The first failure of each is kept in the run\'s artifacts (screenshot and page HTML).', '');
  }
  if (r.failures.length) {
    lines.push('#### Failed', '', '| Test | Failure |', '|---|---|');
    r.failures.forEach((f) => lines.push('| ' + f.name.replace(/\|/g, '\\|') + ' | ' + first(f.err) + ' |'));
    lines.push('');
  }
  const slow = r.timings.slice().sort((a, b) => b.ms - a.ms).slice(0, 5);
  if (slow.length) { lines.push('<details><summary>Five slowest tests</summary>', '', '| Test | Time |', '|---|---|'); slow.forEach((t) => lines.push('| ' + t.name.replace(/\|/g, '\\|') + ' | ' + (t.ms / 1000).toFixed(1) + 's |')); lines.push('', '</details>', ''); }
  return lines.join('\n') + '\n';
}

module.exports = { markdownSummary };

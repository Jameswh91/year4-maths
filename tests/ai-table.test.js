/* Run with:  node tests/ai-table.test.js
   The README's "Where AI is and is not used" table makes promises a parent may rely on. This checks the ones the code can
   prove: the files it names exist, the page can only talk to its own site, the app code makes no network request of its
   own and names no AI service, and every row is complete and plainly worded. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : extra); } };

const readme = read('README.md');
const start = readme.indexOf('### Where AI is and is not used');
chk('the table section exists', start !== -1);
const next = readme.indexOf('\n## ', start);
const section = start === -1 ? '' : readme.slice(start, next === -1 ? undefined : next);
const priv = readme.indexOf('## Privacy');
chk('it sits inside the Privacy section', priv !== -1 && priv < start && !readme.slice(priv + 3, start).includes('\n## '));

const rows = section.split('\n').filter((l) => l.startsWith('|')).slice(2).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
chk('it has the rows (not used and used)', rows.length >= 8, rows.length);
rows.forEach((r) => {
  chk('row has four filled cells: ' + r[0], r.length === 4 && r.every((c) => c.length > 0), r.length);
  chk('row answer starts with Yes, No, Never or Drafts: ' + r[0], /^(Yes|No|Never|Drafts)/.test(r[1]), r[1]);
});
const first = (re) => rows.find((r) => re.test(r[0])) || ['', '', '', ''];
['Marking', 'Making the questions', 'figures', "child's name", 'while a child uses', 'code, tests', 'Checking', 'lesson', 'Release notes'].forEach((w) =>
  chk('has a row for: ' + w, rows.some((r) => r[0].toLowerCase().includes(w.toLowerCase()))));
const noRows = rows.filter((r) => /^(No|Never)/.test(r[1])).map((r) => r[0]);
chk('the not-used rows cover marking, questions, figures, child data and the running app', noRows.length === 5, noRows);
chk('the lesson row says no teacher has reviewed them yet', /No teacher has reviewed them yet/.test(first(/lesson/i)[3]));
chk('no em dashes in the section', !section.includes('\u2014'));

/* every file the section names exists */
const named = Array.from(new Set((section.match(/`[^`]+`/g) || []).map((x) => x.slice(1, -1)).filter((x) => /^(js\/|\.claude\/|vercel\.json|sw\.js)/.test(x))));
chk('it names files', named.length >= 5, named);
named.forEach((f) => chk('named file exists: ' + f, fs.existsSync(path.join(root, f))));

/* marking and generators are plain code */
chk('M.mark is in js/core.js', /M\.mark\s*=\s*function/.test(read('js/core.js')));
chk('the generators are in the files the table names', /gen: /.test(read('js/skills-number.js')) && /gen: /.test(read('js/skills-other.js')));
chk('the agents folder has the reviewers', ['year4-reviewer', 'claims-check', 'qe-validator'].every((a) => fs.existsSync(path.join(root, '.claude/agents', a + '.md'))));

/* the page can only talk to its own site, and the app makes no request of its own */
const csp = JSON.stringify(JSON.parse(read('vercel.json')));
chk("vercel.json has connect-src 'self'", /connect-src 'self'[;"]/.test(csp));
const jsFiles = fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js'));
const NET = /\b(fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts)/;
const LOAD = /createElement\(\s*['"](script|img|link|iframe)['"]|new Image\b|\bimport\s*\(|\.src\s*=/;
jsFiles.forEach((f) => chk('js/' + f + ' makes no network request', !NET.test(read('js/' + f))));
/* a request made by adding an element is invisible to the check above, so the one file allowed to do it is pinned down */
const loaders = jsFiles.filter((f) => LOAD.test(read('js/' + f)));
chk('only analytics.js and theme.js add an element that loads something', loaders.join() === 'analytics.js,theme.js', loaders);
const th = read('js/theme.js');
chk('theme.js only adds the site\'s own bundled reading-font stylesheet', (th.match(/createElement/g) || []).length === 1 && /\.href\s*=\s*'css\/font-readable\.css'/.test(th) && !/https?:\/\//.test(th));
const an = read('js/analytics.js');
chk('analytics.js loads only the site\'s own /_vercel/insights script', (an.match(/\.src\s*=/g) || []).length === 1 && /\.src\s*=\s*'\/_vercel\/insights\/script\.js'/.test(an));
chk('analytics.js runs only on vercel.app, and not with Do Not Track', /PUBLIC\s*=\s*\/\\\.vercel\\\.app\$\//.test(an) && /doNotTrack/.test(an));
chk('Privacy mentions the page-view count the table points to', /Anonymous visit counting on the public site only/.test(readme) && /see above/.test(section));
const AI = /\b(anthropic|openai|api\.claude|gemini|chatgpt|llm|copilot)\b/i;
['index.html', 'sw.js', 'vercel.json'].concat(jsFiles.map((f) => 'js/' + f)).forEach((f) => chk(f + ' names no AI service', !AI.test(read(f)), (read(f).match(AI) || [])[0]));
chk('no em dashes in the README or ROADMAP', !read('README.md').includes('\u2014') && !read('ROADMAP.md').includes('\u2014'));
/* the one service worker fetch is for the site's own files */
const sw = read('sw.js');
chk('sw.js only fetches the request it was given', (sw.match(/fetch\(/g) || []).length === 1 && /fetch\(req\)/.test(sw));

console.log(failures ? failures + ' FAILED' : 'AI decisions table: all checks passed');
process.exit(failures ? 1 : 0);

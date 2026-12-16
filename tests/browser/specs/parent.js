/* The grown-up's side: parent view, levels, backup and restore, learners, and what happens to old or damaged saves. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const H = require('../helpers');

const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('y4maths.v2')));

/* Practise a bit so there is something worth backing up */
async function someProgress(page, name) {
  await H.nameIs(page, name);
  await page.click('.card[data-topic="place"]');
  await page.click('#go');
  await H.playRound(page, [true, true, false, true, true, true, true, true, true, true]);
  await page.click('#home');
  await page.waitForSelector('.welcome');
}

/* Click Download backup and return the parsed file */
async function downloadBackup(page, sel) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(sel || '#bkAll')]);
  const file = await dl.path();
  return { name: dl.suggestedFilename(), text: fs.readFileSync(file, 'utf8') };
}

module.exports = (test) => {
  test('Skills tab lists all 50 skills with a level control each; changing a level sticks', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goNav(page, 'Parent view');
    assert.strictEqual(await page.locator('select[data-lvl]').count(), 50);
    assert.ok(!(await page.locator('select[data-lvl]').first().isVisible()), 'the skills are on their own tab, not on Progress');
    await H.parentTab(page, 'skills');
    assert.ok(await page.locator('select[data-lvl]').first().isVisible(), 'the table is open on the Skills tab');
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')), 'no junk text in the parent view');
    await page.selectOption('select[data-lvl] >> nth=0', '3');
    const id = await page.getAttribute('select[data-lvl] >> nth=0', 'data-lvl');
    assert.strictEqual((await store(page)).profiles[(await store(page)).current].skills[id].lvl, 3);
    await H.reload(page);
    await H.goParent(page, 'skills');
    assert.strictEqual(await page.inputValue('select[data-lvl] >> nth=0'), '3');
    await page.click('#allSkills summary');
    assert.ok(!(await page.locator('select[data-lvl]').first().isVisible()), 'the table can still be folded away');
  });

  test('progress journey opens after some practice and is honest about small samples', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goNav(page, 'Parent view');
    await page.click('#pvJourney');
    await page.waitForSelector('#app h1, #app h2');
    const body = await H.text(page, '#app');
    assert.ok(!H.BAD_TEXT.test(body), 'junk text in the journey: ' + (body.match(H.BAD_TEXT) || [])[0]);
    assert.match(body, /early indication/i, 'ten questions is too few to call a trend');
  });

  test('backup: the file is valid, named by date, and contains the learner', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goParent(page, 'settings');
    assert.match(await H.text(page, '#backupPanel'), /No backup yet/);
    const f = await downloadBackup(page);
    assert.match(f.name, /^year4-maths-backup-2026-12-02\.json$/);
    const data = JSON.parse(f.text);
    assert.ok(data.format || data.learners || data.profiles, 'recognisable backup structure: ' + Object.keys(data).join(','));
    assert.ok(f.text.includes('Mia'));
    assert.ok(!/localStorage|navCollapsed|"prefs"/.test(f.text), 'no device settings in a backup');
    assert.match(await H.text(page, '.notice'), /Backup downloaded/);
    assert.match(await H.text(page, '#backupPanel'), /Last backup/);
  });

  test('restore: preview first, then "Add" keeps what is there and renames a clash', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goParent(page, 'settings');
    const f = await downloadBackup(page);
    await page.setInputFiles('#restoreFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(f.text) });
    await page.waitForSelector('.restorebox');
    assert.match(await H.text(page, '.restorebox'), /1 learner/);
    assert.match(await H.text(page, '.restorebox'), /Mia/);
    assert.strictEqual((await store(page)).order.length, 1, 'nothing changes until she chooses');
    await page.click('#rsAdd');
    await page.waitForSelector('.notice');
    const db = await store(page);
    assert.strictEqual(db.order.length, 2);
    const names = db.order.map((id) => db.profiles[id].name);
    assert.deepStrictEqual(names.sort(), ['Mia', 'Mia (restored)']);
    // both learners are on the switcher, each with their own stars
    await H.goLearners(page);
    assert.strictEqual(await page.locator('[data-learner]').count(), 2);
  });

  test('restore: "Replace" swaps everything after a confirmation; declining changes nothing', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goParent(page, 'settings');
    const f = await downloadBackup(page);
    // add another learner so Replace has something to replace
    await H.goLearners(page);
    await page.click('#addLearner');
    await page.waitForSelector('.welcome');
    await H.nameIs(page, 'Zed');
    assert.strictEqual((await store(page)).order.length, 2);
    await H.goParent(page, 'settings');
    await page.setInputFiles('#restoreFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(f.text) });
    await page.waitForSelector('#rsReplace');
    page.dialogAnswer = false;
    await page.click('#rsReplace');
    assert.match(page.dialogs[0], /replaces everything/);
    assert.strictEqual((await store(page)).order.length, 2, 'declined: still two learners');
    page.dialogAnswer = true;
    await page.click('#rsReplace');
    await page.waitForSelector('.notice');
    const db = await store(page);
    assert.deepStrictEqual(db.order.map((id) => db.profiles[id].name), ['Mia']);
  });

  test('restore: rejects things that are not a backup, with a reason, and changes nothing', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goParent(page, 'settings');
    const before = JSON.stringify(await store(page));
    const bad = {
      'notes.json': 'hello, not json',
      'other.json': JSON.stringify({ hello: 'world' }),
      'evil.json': '{"__proto__": {"polluted": true}, "learners": [{"name": "<img src=x onerror=alert(1)>"}]}',
    };
    for (const name of Object.keys(bad)) {
      await page.setInputFiles('#restoreFile', { name, mimeType: 'application/json', buffer: Buffer.from(bad[name]) });
      await page.waitForSelector('#restoreOut .notice, #restoreOut .restorebox');
      if (await page.locator('#restoreOut .restorebox').count()) {
        // if a file is accepted it must have been cleaned: no markup survives into the preview
        assert.strictEqual(await page.locator('#restoreOut img').count(), 0, name + ': markup was not escaped');
        await page.click('#rsCancel');
      } else {
        assert.ok(await page.locator('#restoreOut .notice.bad[role=alert]').count(), name + ' should be refused with a reason');
      }
      assert.strictEqual(await page.evaluate(() => ({}).polluted), undefined, 'prototype was not polluted');
    }
    assert.strictEqual(JSON.stringify(await store(page)), before, 'nothing was changed');
    // and a file that is too big is turned away without being read
    await page.setInputFiles('#restoreFile', { name: 'huge.json', mimeType: 'application/json', buffer: Buffer.alloc(5 * 1024 * 1024 + 10, 32) });
    await page.waitForSelector('#restoreOut .notice.bad');
    assert.match(await H.text(page, '#restoreOut'), /too big/);
  });

  test('learners: a second learner has their own progress; switching keeps both', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    const miaStars = (await H.text(page, '#nav .nme small')).match(/(\d+) stars/)[1];
    await H.goLearners(page);
    await page.click('#addLearner');
    await H.nameIs(page, 'Zed');
    assert.match(await H.text(page, '#nav .nme small'), /^0 stars/);
    await H.goLearners(page);
    await page.locator('[data-learner]', { hasText: 'Mia' }).click();
    await page.waitForSelector('.welcome h1:has-text("Hi Mia")');
    assert.match(await H.text(page, '#nav .nme small'), new RegExp('^' + miaStars + ' stars'));
  });

  test('an old single-learner save (v1) is migrated and keeps its progress', async ({ open, url }) => {
    const v1 = JSON.stringify({ name: 'Olly', stars: 7, skills: { 'add-column': { lvl: 2, n: 8, c: 6, streak: 1, recent: [1, 1, 0, 1, 1] } } });
    const page = await open({ storage: { 'y4maths.v1': v1 } });
    await H.load(page, url);
    assert.match(await H.text(page, '.welcome h1'), /Hi Olly/);
    assert.match(await H.text(page, '#nav .nme small'), /^7 stars/);
    const db = await store(page);
    assert.strictEqual(db.v, 2, 'rewritten in the new format straight away');
    assert.ok(db.profiles[db.current].hist, 'gets a progress history seeded from its old totals');
  });

  test('a damaged save does not break the site: it starts fresh', async ({ open, url }) => {
    for (const junk of ['{not json', 'null', '[]', '{"profiles":{},"order":[]}', '{"profiles":{"a":null},"order":["a"],"current":"a"}']) {
      const page = await open({ storage: { 'y4maths.v2': junk } });
      await H.load(page, url);
      assert.strictEqual(await page.locator('.card[data-topic]').count(), 8, 'home draws for save ' + junk);
      await page.click('.card[data-topic="place"]');
      await page.click('#go');
      await H.answer(page, true);
    }
  });

  test('stored names are never run as HTML', async ({ open, url }) => {
    const prof = { name: '<img src=x onerror="window.__pwned=1">', skills: {} };
    const page = await open({ storage: { 'y4maths.v2': H.seedDB(prof) } });
    await H.load(page, url);
    await H.goNav(page, 'Parent view');
    await H.goNav(page, 'Home');
    assert.strictEqual(await page.evaluate(() => window.__pwned), undefined);
    assert.strictEqual(await page.locator('#app img[src="x"], #nav img[src="x"]').count(), 0);
  });

  test('reset progress asks first and then clears the learner', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goParent(page, 'settings');
    page.dialogAnswer = false;
    await page.click('#reset');
    assert.ok((await store(page)).profiles[(await store(page)).current].stars > 0, 'declined: stars kept');
    page.dialogAnswer = true;
    await page.click('#reset');
    await page.waitForFunction(() => { const d = JSON.parse(localStorage.getItem('y4maths.v2')); return d.profiles[d.current].stars === 0; });
  });

  /* ---------- the three tabs ---------- */
  const ids = (page, tab) => page.$$eval('#ppanel-' + tab + ' > .panel, #ppanel-' + tab + ' > details.panel', (els) => els.map((el) => el.id));

  test('tabs: the Parent view opens on Progress; the other two panels are hidden until chosen', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goNav(page, 'Parent view');
    assert.deepStrictEqual(await page.$$eval('[role=tab]', (t) => t.map((x) => x.textContent.trim())), ['Progress', 'Skills', 'Settings']);
    assert.strictEqual(await page.getAttribute('#ptab-progress', 'aria-selected'), 'true');
    assert.ok(await page.locator('#ppanel-progress').isVisible());
    assert.ok(!(await page.locator('#ppanel-skills').isVisible()) && !(await page.locator('#ppanel-settings').isVisible()));
    await page.click('#ptab-settings');
    assert.ok(await page.locator('#ppanel-settings').isVisible() && !(await page.locator('#ppanel-progress').isVisible()));
    // leaving and coming back starts on Progress again (it is not remembered anywhere)
    await H.goNav(page, 'Home');
    await H.goNav(page, 'Parent view');
    assert.strictEqual(await page.getAttribute('#ptab-progress', 'aria-selected'), 'true');
    // the home screen's "Change" term link goes straight to the setting
    await H.goNav(page, 'Home');
    if (await page.locator('#termChange').count()) {
      await page.click('#termChange');
      assert.strictEqual(await page.getAttribute('#ptab-settings', 'aria-selected'), 'true');
    }
  });

  test('tabs: Progress has what was asked for, in order, with "Needs most practice" at the top', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goNav(page, 'Parent view');
    const got = await ids(page, 'progress');
    const want = ['needsPanel', 'recoCard', 'weekCard', 'pathPanel', 'papersPanel', 'winsPanel', 'pairsPanel', 'daysPanel', 'mtcPanel', 'sessionsPanel', 'journeyPanel', 'reportPanel', 'coinsPanel', 'countsPanel'].filter((id) => got.includes(id));
    assert.deepStrictEqual(got, want, 'order: ' + got.join(', '));
    for (const id of ['needsPanel', 'daysPanel', 'mtcPanel', 'sessionsPanel', 'journeyPanel', 'coinsPanel', 'countsPanel']) assert.ok(got.includes(id), id + ' is on Progress');
    assert.strictEqual(got[0], 'needsPanel');
    assert.match(await H.text(page, '#mtcPanel h2'), /Times tables check/);
    // coins: one line, plus the rank line, and the reasoning is folded away
    const coins = await H.text(page, '#coinsPanel');
    assert.match(coins, /\d+ coins earned · \d+ spent in the shop · \d+ saved/);
    assert.strictEqual(await page.locator('#coinsPanel p:visible').count(), 2, 'coins line and rank line');
    assert.strictEqual(await page.locator('#ppanel-progress select, #ppanel-progress #backupPanel, #ppanel-progress #resetPanel').count(), 0, 'nothing from the other tabs');
  });

  test('tabs: Skills has all skills, then check-up results, then the review schedule', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goParent(page, 'skills');
    assert.deepStrictEqual(await ids(page, 'skills'), ['allSkills', 'diagPanel', 'reviewPanel']);
    assert.strictEqual(await page.locator('#ppanel-skills select[data-lvl]').count(), 50);
  });

  test('tabs: Settings runs learner, school term, appearance, read aloud, answering, install, backup, reported questions, and reset last and apart', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goParent(page, 'settings');
    const got = await ids(page, 'settings');
    const want = ['learnerPanel', 'termPanel', 'appearancePanel', 'readAloudPanel', 'keypadPanel', 'installPanel', 'backupPanel', 'flagsPanel', 'resetPanel'].filter((id) => got.includes(id));
    assert.deepStrictEqual(got, want, 'order: ' + got.join(', '));
    for (const id of ['learnerPanel', 'termPanel', 'appearancePanel', 'keypadPanel', 'installPanel', 'backupPanel', 'flagsPanel', 'resetPanel']) assert.ok(got.includes(id), id + ' is in Settings');
    assert.strictEqual(got[got.length - 1], 'resetPanel', 'reset is last');
    assert.strictEqual(await page.locator('#resetPanel #reset').count(), 1);
    assert.strictEqual(await page.locator('#resetPanel').evaluate((el) => el.matches('.panel.danger')), true, 'set apart in its own panel');
    const gap = await page.evaluate(() => { const r = document.getElementById('resetPanel').getBoundingClientRect(), p = document.getElementById('flagsPanel').getBoundingClientRect(); return r.top - p.bottom; });
    assert.ok(gap >= 24, 'a clear gap above reset, saw ' + gap + 'px');
    // appearance no longer carries the read-aloud rows
    assert.strictEqual(await page.locator('#appearancePanel [data-appearance="readAuto"]').count(), 0);
  });

  test('tabs: keyboard and screen readers (tab roles, arrows, Home and End, only the active tab is in the tab order)', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await H.goNav(page, 'Parent view');
    assert.strictEqual(await page.getAttribute('.ptabs', 'role'), 'tablist');
    assert.ok(await page.getAttribute('.ptabs', 'aria-label'), 'the tab list is named');
    for (const t of ['progress', 'skills', 'settings']) {
      assert.strictEqual(await page.getAttribute('#ptab-' + t, 'role'), 'tab');
      assert.strictEqual(await page.getAttribute('#ptab-' + t, 'aria-controls'), 'ppanel-' + t);
      assert.strictEqual(await page.getAttribute('#ppanel-' + t, 'role'), 'tabpanel');
      assert.strictEqual(await page.getAttribute('#ppanel-' + t, 'aria-labelledby'), 'ptab-' + t, 'a panel is named by its tab');
    }
    const roving = () => page.$$eval('[role=tab]', (t) => t.map((x) => x.tabIndex));
    const sel = () => page.$$eval('[role=tab]', (t) => t.map((x) => x.getAttribute('aria-selected')));
    assert.deepStrictEqual(await roving(), [0, -1, -1]);
    const active = () => page.evaluate(() => document.activeElement.id);
    await page.focus('#ptab-progress');
    await page.keyboard.press('ArrowRight');
    assert.strictEqual(await active(), 'ptab-skills', 'focus moves');
    assert.deepStrictEqual(await sel(), ['false', 'true', 'false'], 'and the tab is chosen');
    assert.ok(await page.locator('#ppanel-skills').isVisible());
    assert.deepStrictEqual(await roving(), [-1, 0, -1]);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    assert.strictEqual(await active(), 'ptab-progress', 'wraps round');
    await page.keyboard.press('ArrowLeft');
    assert.strictEqual(await active(), 'ptab-settings', 'wraps back');
    await page.keyboard.press('Home');
    assert.strictEqual(await active(), 'ptab-progress');
    await page.keyboard.press('End');
    assert.strictEqual(await active(), 'ptab-settings');
    assert.ok(await page.locator('#ppanel-settings').isVisible() && !(await page.locator('#ppanel-progress').isVisible()));
    // Tab leaves the tab strip for the panel, not for the next tab
    await page.keyboard.press('Tab');
    assert.strictEqual(await active(), 'ppanel-settings');
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.getElementById('ppanel-settings').contains(document.activeElement)), 'on into the settings');
    // Space and Enter also choose a tab
    await page.focus('#ptab-skills');
    await page.keyboard.press('Enter');
    assert.deepStrictEqual(await sel(), ['false', 'true', 'false']);
    // only the tab list is announced as live-quiet: switching tabs must not read a whole panel out
    assert.strictEqual(await page.getAttribute('.ppanels', 'aria-live'), 'off');
  });

  test('tabs: "How does this work?" toggles start closed and open with the keyboard', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goNav(page, 'Parent view');
    for (const tab of ['progress', 'skills', 'settings']) {
      await H.parentTab(page, tab);
      assert.ok(await page.locator('#ppanel-' + tab + ' details.how').count() >= 1, tab + ' has toggles');
      assert.strictEqual(await page.locator('#ppanel-' + tab + ' details.how[open]').count(), 0, 'closed to start with');
      assert.ok((await H.text(page, '#ppanel-' + tab + ' details.how summary')).startsWith('How does this work?'));
    }
    await H.parentTab(page, 'progress');
    const body = page.locator('#needsPanel .howbody');
    assert.ok(!(await body.isVisible()));
    await page.focus('#needsPanel summary');
    await page.keyboard.press('Enter');
    assert.ok(await body.isVisible(), 'Enter opens it');
    assert.match(await body.innerText(), /75%/);
    await page.keyboard.press('Enter');
    assert.ok(!(await body.isVisible()), 'and closes it');
  });

  test('tabs: moving between them changes nothing that is saved', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    const raw = () => page.evaluate(() => localStorage.getItem('y4maths.v2'));
    await H.goNav(page, 'Parent view');
    const before = await raw();
    for (const t of ['skills', 'settings', 'progress', 'settings', 'skills']) await H.parentTab(page, t);
    await page.click('#ptab-skills'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Home');
    await page.click('#needsPanel summary');
    assert.strictEqual(await raw(), before, 'the save is byte for byte the same');
    assert.ok(!/ptab|parentTab/i.test(before), 'no tab state in the save');
  });

  test('tabs: a change on Settings keeps you on Settings; the name and the term are saved as before', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goParent(page, 'settings');
    await page.fill('#nm', 'Mia B');
    await page.click('#saveName');
    assert.strictEqual(await page.getAttribute('#ptab-settings', 'aria-selected'), 'true');
    assert.strictEqual((await store(page)).profiles[(await store(page)).current].name, 'Mia B');
    await page.selectOption('#termSel', 'off');
    assert.strictEqual(await page.getAttribute('#ptab-settings', 'aria-selected'), 'true');
    assert.strictEqual((await store(page)).profiles[(await store(page)).current].term, 'off');
    // the number pad buttons change where they are, so keyboard focus is not thrown away
    await page.focus('[data-keypad="off"]');
    await page.keyboard.press('Enter');
    assert.strictEqual(await page.evaluate(() => document.activeElement.getAttribute('data-keypad')), 'off', 'focus stays');
    assert.strictEqual(await page.getAttribute('[data-keypad="off"]', 'aria-pressed'), 'true');
  });
};

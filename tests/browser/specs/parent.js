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
  test('parent view lists all 50 skills with a level control each; changing a level sticks', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await someProgress(page, 'Mia');
    await H.goNav(page, 'Parent view');
    assert.strictEqual(await page.locator('select[data-lvl]').count(), 50);
    assert.ok(!(await page.locator('select[data-lvl]').first().isVisible()), 'the long table starts folded away');
    await page.click('#allSkills summary');
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')), 'no junk text in the parent view');
    await page.selectOption('select[data-lvl] >> nth=0', '3');
    const id = await page.getAttribute('select[data-lvl] >> nth=0', 'data-lvl');
    assert.strictEqual((await store(page)).profiles[(await store(page)).current].skills[id].lvl, 3);
    await H.reload(page);
    await H.goNav(page, 'Parent view');
    await page.click('#allSkills summary');
    assert.strictEqual(await page.inputValue('select[data-lvl] >> nth=0'), '3');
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
    await H.goNav(page, 'Parent view');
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
    await H.goNav(page, 'Parent view');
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
    await H.goNav(page, 'Parent view');
    const f = await downloadBackup(page);
    // add another learner so Replace has something to replace
    await H.goLearners(page);
    await page.click('#addLearner');
    await page.waitForSelector('.welcome');
    await H.nameIs(page, 'Zed');
    assert.strictEqual((await store(page)).order.length, 2);
    await H.goNav(page, 'Parent view');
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
    await H.goNav(page, 'Parent view');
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
    await H.goNav(page, 'Parent view');
    page.dialogAnswer = false;
    await page.click('#reset');
    assert.ok((await store(page)).profiles[(await store(page)).current].stars > 0, 'declined: stars kept');
    page.dialogAnswer = true;
    await page.click('#reset');
    await page.waitForFunction(() => { const d = JSON.parse(localStorage.getItem('y4maths.v2')); return d.profiles[d.current].stars === 0; });
  });
};

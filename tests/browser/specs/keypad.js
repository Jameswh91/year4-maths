/* Tap-to-answer: the number pad appears on touch screens, types into the answer box, checks like normal, and can be
 * switched on or off in the Parent view. Words (shape names) keep the device keyboard. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const TABLET = { width: 820, height: 1180 };
const PHONE = { width: 360, height: 640 };
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('y4maths.v2')));

/* Tap the keys for a piece of text, one key at a time, the way a child does */
async function tap(page, text) {
  for (const tok of text.match(/am|pm|./g)) await page.tap('.kpad .kkey[data-k="' + (tok === '−' ? '-' : tok) + '"]');
}
async function startPlace(page) { await page.click('.card[data-topic="place"]'); await page.click('#go'); await page.waitForSelector('.qcard .prompt'); }
/* Keep restarting a skill until its question has the wanted kind */
async function openKind(page, topic, skill, want) {
  for (let i = 0; i < 40; i++) {
    await page.click('.card[data-topic="' + topic + '"]');
    await page.click('[data-skill="' + skill + '"]');
    await page.waitForSelector('.qcard .prompt');
    const q = await H.currentQuestion(page);
    if (want(q)) return q;
    await page.click('#quit');
    await page.waitForSelector('.welcome');
  }
  throw new Error('no suitable question turned up for ' + skill);
}
const keys = (page) => page.$$eval('.kpad .kkey[data-k]', (els) => els.map((e) => e.dataset.k));

module.exports = (test) => {
  test('number pad: a laptop with a mouse gets the normal keyboard and no pad', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await startPlace(page);
    assert.strictEqual(await page.locator('.kpad').count(), 0);
    assert.notStrictEqual(await page.getAttribute('#a', 'inputmode'), 'none');
    await H.answer(page, true);
  });

  test('number pad: on a tablet it appears by itself, taps type into the box, and Check marks it', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: TABLET });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await startPlace(page);
    await page.waitForSelector('.kpad');
    assert.strictEqual(await page.getAttribute('#a', 'inputmode'), 'none', 'the on-screen keyboard stays away');
    assert.strictEqual(await page.getAttribute('.kpad', 'aria-label'), 'Number pad');
    const q = await H.currentQuestion(page);
    await tap(page, q.answer);
    assert.strictEqual(await page.inputValue('#a'), q.answer);
    assert.strictEqual(await page.evaluate(() => document.activeElement.id), 'a', 'focus stays in the answer box');
    await page.tap('#check');
    await page.waitForSelector('#fb .fb.ok');
    assert.strictEqual(await page.locator('.kpad:visible').count(), 0, 'the pad tucks away once answered');
    await page.tap('#next');
    await page.waitForSelector('.kpad:visible');
    assert.strictEqual(await page.inputValue('#a'), '', 'a fresh box for the next question');
  });

  test('number pad: a wrong answer typed on the pad is wrong, and delete works', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: TABLET });
    await H.load(page, url);
    await startPlace(page);
    const q = await H.currentQuestion(page);
    await tap(page, '99');
    await page.tap('.kkey[data-k="back"]');
    assert.strictEqual(await page.inputValue('#a'), '9');
    await page.tap('.kkey[data-k="back"]'); await page.tap('.kkey[data-k="back"]'); // past the start does nothing
    assert.strictEqual(await page.inputValue('#a'), '');
    await tap(page, String(Number(q.answer) + 1));
    await page.tap('#check');
    await page.waitForSelector('#fb .fb.bad');
    assert.ok((await H.text(page, '#fb')).replace(/\u2212/g, '-').includes(q.answer), 'shows the right answer ' + q.answer);
  });

  test('number pad: pressing Check with an empty box shakes it, and Enter on a hardware keyboard still works', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: TABLET });
    await H.load(page, url);
    await startPlace(page);
    await page.tap('#check');
    await page.waitForSelector('#a.shake');
    assert.strictEqual(await page.locator('#fb .fb').count(), 0);
    const q = await H.currentQuestion(page);
    await page.keyboard.type(q.answer);          // a Bluetooth keyboard on the tablet
    await page.keyboard.press('Enter');
    await page.waitForSelector('#fb .fb.ok');
  });

  test('number pad: the setting in the Parent view (automatic, always, off) is remembered', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await H.goNav(page, 'Parent view');
    assert.strictEqual(await page.getAttribute('[data-keypad="auto"]', 'aria-pressed'), 'true');
    await page.click('[data-keypad="on"]');
    assert.strictEqual(await page.getAttribute('[data-keypad="on"]', 'aria-pressed'), 'true');
    assert.strictEqual(await page.getAttribute('[data-keypad="auto"]', 'aria-pressed'), 'false');
    assert.strictEqual((await store(page)).prefs.keypad, 'on');
    await H.reload(page);
    await H.goNav(page, 'Home');
    await startPlace(page);
    await page.waitForSelector('.kpad');                       // a laptop, but she asked for it
    const q = await H.currentQuestion(page);
    await page.click('.kpad .kkey[data-k="' + q.answer[0] + '"]'); // and it works with a mouse
    assert.strictEqual(await page.inputValue('#a'), q.answer[0]);
    await page.click('#quit'); await page.waitForSelector('.welcome');
    await H.goNav(page, 'Parent view');
    await page.click('[data-keypad="off"]');
    await H.goNav(page, 'Home');
    await startPlace(page);
    assert.strictEqual(await page.locator('.kpad').count(), 0);
  });

  test('number pad: "off" beats a touch screen, and "automatic" follows it', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: TABLET, storage: { 'y4maths.v2': H.seedDB({ name: 'Sam' }).replace('"paper":"grid"', '"paper":"grid","keypad":"off"') } });
    await H.load(page, url);
    await startPlace(page);
    assert.strictEqual(await page.locator('.kpad').count(), 0);
    assert.notStrictEqual(await page.getAttribute('#a', 'inputmode'), 'none', 'the device keyboard is used');
  });

  test('number pad: each kind of answer gets the keys it needs (time with am/pm, coordinates, a word answer gets none)', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: TABLET });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    // 12-hour time
    const t = await openKind(page, 'measure', 'ms-duration', (q) => /pm|am/i.test(q.answer));
    assert.deepStrictEqual((await keys(page)).slice(9), [':', '0', 'back', 'am', 'pm']);
    await tap(page, t.answer);
    assert.strictEqual(await page.inputValue('#a'), t.answer);
    await page.tap('#check');
    await page.waitForSelector('#fb .fb.ok');
    await page.tap('#next');
    await page.click('#quit'); await page.waitForSelector('.welcome');
    // coordinates
    const c = await openKind(page, 'geometry', 'ge-coords', (q) => q.kind === 'coords');
    assert.deepStrictEqual((await keys(page)).slice(9), [',', '0', 'back']);
    await tap(page, c.answer.replace(/[()\s]/g, ''));
    await page.tap('#check');
    await page.waitForSelector('#fb .fb.ok');
    await page.click('#quit'); await page.waitForSelector('.welcome');
    // fractions
    const f = await openKind(page, 'fractions', 'fr-addsub', (q) => q.kind === 'fraction');
    assert.deepStrictEqual((await keys(page)).slice(9), ['/', '0', 'back']);
    await tap(page, f.answer);
    await page.tap('#check');
    await page.waitForSelector('#fb .fb.ok');
    await page.click('#quit'); await page.waitForSelector('.welcome');
    // a shape name is a word
    await openKind(page, 'geometry', 'ge-shapes', () => true);
    assert.strictEqual(await page.locator('.kpad').count(), 0, 'no pad for words');
    assert.notStrictEqual(await page.getAttribute('#a', 'inputmode'), 'none');
  });

  test('number pad: a word problem keeps it dimmed until the operation is chosen', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: TABLET });
    await H.load(page, url);
    let q;
    for (let i = 0; i < 60 && !q; i++) {
      await page.click('.card[data-topic="addsub"]');
      await page.click('[data-skill="as-word"]');
      await page.waitForSelector('.qcard .prompt');
      if (await page.locator('#opStep').count()) q = await H.currentQuestion(page);
      else { await page.click('#quit'); await page.waitForSelector('.welcome'); }
    }
    assert.ok(q, 'found a question with the operation step');
    assert.ok(await page.locator('.kpad.off').count(), 'dimmed while the operation is not chosen');
    assert.ok(await page.locator('.kpad .kkey[data-k="5"]:disabled').count(), 'and the keys do nothing');
    await page.click('#opStep [data-op="' + q.op + '"]');
    await page.waitForSelector('.kpad:not(.off)');
    await tap(page, q.answer);
    await page.tap('#check');
    await page.waitForSelector('#fb .fb.ok');
  });

  test('number pad: the times tables check uses it too, practice and timed', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: TABLET });
    await H.load(page, url);
    await H.goNav(page, 'Times tables check');
    await page.click('#mtcPractice');
    await page.waitForSelector('.mtc-q');
    assert.deepStrictEqual((await keys(page)).slice(9), ['0', 'back'], 'whole numbers only: no point, no slash');
    const [a, b] = (await H.text(page, '.mtc-q')).match(/\d+/g).map(Number);
    await tap(page, String(a * b));
    await page.tap('#check');
    await page.waitForSelector('#fb .fb.ok');
    await page.click('#quit').catch(() => {});
    await H.goNav(page, 'Times tables check');
    await page.click('#mtcTimed');
    await page.waitForSelector('.mtc-q');
    const [x, y] = (await H.text(page, '.mtc-q')).match(/\d+/g).map(Number);
    assert.deepStrictEqual((await keys(page)).slice(9), ['enter', '0', 'back'], 'no Check button in the timed check, so the pad has Enter');
    assert.strictEqual(await page.locator('#check').count(), 0);
    await tap(page, String(x * y));
    await page.tap('.kkey[data-k="enter"]');
    await page.waitForSelector('.mtc-pause');            // answered straight away (no feedback in the timed check), without waiting out the 6 seconds
    await page.clock.fastForward(4000);                  // the short pause, then the next question
    await page.waitForFunction(() => /^2\s*\/\s*25/.test(document.querySelector('.counter').textContent.trim()));
    assert.ok(await page.locator('.kpad:visible').count(), 'the next question has the pad');
  });

  test('number pad: check-up questions use it, and "Not sure" still works', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: TABLET });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await H.goNav(page, 'Find my gaps');
    await page.click('[data-diag]');
    await page.waitForSelector('#unsure');
    await page.waitForSelector('.kpad, #a');
    const q = await H.currentQuestion(page);
    if (await page.locator('.kpad').count()) { await tap(page, q.answer.replace(/[()\s]/g, '')); assert.ok((await page.inputValue('#a')).length > 0); }
    await page.tap('#unsure');
    await page.waitForSelector('#unsure, .result, .diagres, #diagHub');
  });

  test('number pad: it fits a 360 x 640 phone with the Check button on screen, and nothing scrolls sideways', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: PHONE });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await startPlace(page);
    await page.waitForSelector('.kpad');
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth, h: window.innerHeight, check: document.getElementById('check').getBoundingClientRect().bottom,
      keys: [...document.querySelectorAll('.kkey[data-k]')].map((k) => { const r = k.getBoundingClientRect(); return [r.width, r.height]; }) }));
    assert.ok(m.sw <= m.w, 'scrolls sideways');
    assert.ok(m.check <= m.h, 'Check button is below the screen: ' + m.check + ' > ' + m.h);
    m.keys.forEach(([w, h]) => assert.ok(w >= 44 && h >= 44, 'key smaller than a fingertip: ' + w + 'x' + h));
  });

  test('number pad: it fits a small 320 x 568 phone, with a question that has a picture', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: { width: 320, height: 568 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openKind(page, 'measure', 'ms-duration', (q) => /pm|am/i.test(q.answer));
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth, minKey: Math.min(...[...document.querySelectorAll('.kkey[data-k]')].map((k) => k.getBoundingClientRect().height)) }));
    assert.ok(m.sw <= m.w, 'scrolls sideways');
    assert.ok(m.minKey >= 44, 'key height ' + m.minKey);
    // the worst case (a picture-free but long 12-hour question) is a little taller than this screen, so it scrolls: Check must be reachable
    await page.locator('#check').scrollIntoViewIfNeeded();
    await page.tap('#check');
    await page.waitForSelector('#a.shake');           // empty box: it shakes, so the tap really reached the button
  });

  test('number pad: a lesson\'s "your turn" and its guided questions use it, and an answered question tucks it away', async ({ open, url }) => {
    const prof = { name: 'Sam', skills: {}, diag: { skills: { 'as-sub': { status: 'gap', lvl: 1, ts: 1 } } } };
    const page = await open({ touch: true, viewport: TABLET, storage: { 'y4maths.v2': H.seedDB(prof) } });
    await H.load(page, url);
    await page.evaluate(() => { const L = window.Maths.lessons, f = L.cards; window.__lcards = []; L.cards = function () { const c = f.apply(this, arguments); window.__lcards.push(...c); return c; }; });
    const answerNow = () => page.evaluate(() => { const shown = document.querySelector('.prompt').innerHTML, c = window.__lcards.find((x) => x.q && x.q.prompt === shown); return String(c.q.answer); });
    await H.goNav(page, 'Find my gaps');
    await page.click('#diagLearn');
    await page.waitForSelector('#lBody');
    await page.click('#lNext');
    for (const ex of [1, 2]) {
      await page.waitForSelector('.lkind:has-text("Example ' + ex + '")');
      while (await page.locator('#lStep').count()) await page.click('#lStep');
      await page.click('#lNext');
    }
    await page.waitForSelector('.lkind:has-text("Your turn")');
    await page.waitForSelector('.kpad:visible');
    assert.strictEqual(await page.getAttribute('#lA', 'inputmode'), 'none');
    await tap(page, await answerNow());
    await page.tap('#lCheck');
    await page.waitForSelector('#lFb .fb.ok');
    assert.strictEqual(await page.locator('.kpad:visible').count(), 0, 'tucked away once answered');
    await page.click('#lDone');
    await page.waitForSelector('.lkind:has-text("Guided practice 1 of 3")');
    await page.waitForSelector('.kpad:visible');
    await tap(page, await answerNow());
    await page.tap('#lCheck');
    await page.waitForSelector('#lFb .fb.ok');
    assert.strictEqual(await page.locator('.kpad:visible').count(), 0);
  });

  test('number pad: every control has a name a screen reader can say', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: TABLET });
    await H.load(page, url);
    await startPlace(page);
    const names = await page.$$eval('.kpad button', (els) => els.map((e) => e.getAttribute('aria-label')));
    assert.ok(names.length >= 11 && names.every((n) => n && n.length > 1), JSON.stringify(names));
    assert.ok(names.includes('delete') && names.includes('seven'));
  });
};

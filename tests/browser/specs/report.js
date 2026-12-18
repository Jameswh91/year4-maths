/* The printable one-page report for parents' evening. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

/* A learner with a few weeks of history: 7 skills that moved up and 6 that are stuck, so every list hits its limit */
async function seedRich(page, url, opts) {
  opts = opts || {};
  await H.load(page, url);
  const ids = (await H.allSkills(page)).slice(0, 13).map((s) => s.id);
  const days = {};
  const put = (d, id, e) => { (days[d] = days[d] || {})[id] = Object.assign({ sn: 0, sc: 0, l0: 1, l: 1 }, e); };
  const skills = {}, base = {};
  ids.forEach((id, i) => {
    const moved = i < 7;
    skills[id] = { lvl: moved ? 2 : 1, n: 12, c: moved ? 10 : 3, streak: 0, recent: [] };
    if (moved) { put('2026-11-10', id, { n: 5, c: 2 }); put('2026-11-24', id, { n: 6, c: 5, l: 2 }); }
    else { put('2026-11-20', id, { n: 4, c: 1 }); put('2026-11-27', id, { n: 4, c: 1 }); }
    base[id] = { status: 'building', lvl: 1, day: '2026-11-05' };
  });
  const db = JSON.parse(H.seedDB({ name: opts.name || 'Mia', skills, hist: { v: 1, start: '2026-11-01', seed: {}, base, days } }));
  if (opts.size) db.prefs.textSize = opts.size;
  await page.evaluate(([json]) => localStorage.setItem('y4maths.v2', json), [JSON.stringify(db)]);
  await H.reload(page);
}

const openReport = async (page) => {
  await H.goNav(page, 'Parent view');
  await page.click('#pvReport');
  await page.waitForSelector('#report');
};
const pdfPages = async (page) => (((await page.pdf({ format: 'A4', printBackground: true })).toString('latin1')).match(/\/Type\s*\/Page[^s]/g) || []).length;

module.exports = (test) => {
  test('report: shows the story on one A4 page even when every list is full', async ({ open, url, browserName }) => {
    const page = await open();
    await seedRich(page, url);
    await openReport(page);
    const body = await H.text(page, '#report');
    assert.ok(!H.BAD_TEXT.test(body), 'junk text in the report: ' + (body.match(H.BAD_TEXT) || [])[0]);
    assert.match(body, /Year 4 maths: progress report/);
    assert.match(body, /Mia/);
    assert.match(body, /2 December 2026/);
    assert.match(body, /What has moved/);
    assert.match(body, /What is stuck/);
    assert.match(body, /Suggested next step/);
    assert.match(body, /And 2 more/, 'lists are capped and say how many are left out');
    assert.match(body, /early indication/i);
    assert.strictEqual(await page.locator('#report .jtable').count(), 0, 'the report has no folded-away table (it would not print)');
    assert.strictEqual(await page.locator('#report button').count(), 0, 'nothing to click on the paper');
    await page.emulateMedia({ media: 'print' });
    assert.ok(!(await page.locator('#nav').isVisible()), 'the menu is not printed');
    assert.ok(!(await page.locator('.reportbar').isVisible()), 'the buttons are not printed');
    // page.pdf() exists only in Chromium; the layout checks above still run in every engine
    if (browserName === 'chromium') assert.strictEqual(await pdfPages(page), 1, 'the report is one page');
  });

  test('report: opens from the journey and the Parent view, prints, and is named for the learner', async ({ open, url }) => {
    const page = await open();
    await seedRich(page, url);
    await H.goNav(page, 'Parent view');
    await page.click('#pvJourney');
    await page.click('#jReport');
    await page.waitForSelector('#report');
    await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
    await page.click('#rPrint');
    assert.strictEqual(await page.evaluate(() => window.__printed), 1);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    assert.strictEqual(await page.title(), 'Mia - Year 4 maths progress report - 2026-12-02');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    assert.strictEqual(await page.title(), 'Year 4 Maths Practice', 'the page title comes back after printing');
    await page.click('#back');
    await page.waitForSelector('#journeyHead');
  });

  test('report: nothing scrolls sideways at 320px at any text size', async ({ open, url }) => {
    for (const size of ['normal', 'large', 'larger']) {
      const page = await open({ viewport: { width: 320, height: 640 } }); // not touch: a mobile viewport grows to fit its content and would hide the overflow
      // the text size is a saved preference that theme.js reads on load; the long name is what the 30-letter field allows
      await seedRich(page, url, { size, name: 'Wolfeschlegelsteinhausenberg' });
      assert.strictEqual(await page.evaluate(() => document.documentElement.getAttribute('data-size')), size);
      await H.goNav(page, 'Parent view');
      // At Larger text on a phone these buttons are thousands of pixels down the page, and WebKit under load sometimes lost a scrolled-to
      // pointer click, so use the keyboard (focus scrolls to it, Enter presses it)
      await page.focus('#pvJourney'); await page.keyboard.press('Enter');
      await page.focus('#jReport'); await page.keyboard.press('Enter');
      await page.waitForSelector('#report');
      const o = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth, r: document.querySelector('#report').getBoundingClientRect().width }));
      assert.ok(o.s <= o.w, `text size ${size}: page is ${o.s}px wide in a ${o.w}px window (report ${Math.round(o.r)}px)`);
    }
  });

  test('report: fits a phone screen and has nothing to report before practice', async ({ open, url }) => {
    const page = await open({ viewport: { width: 320, height: 700 } });
    await seedRich(page, url);
    await openReport(page);
    const o = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
    assert.ok(o.s <= o.w, 'report fits at 320px');
    const fresh = await open();
    await H.load(fresh, url);
    await H.nameIs(fresh, 'Zed');
    await H.goNav(fresh, 'Parent view');
    assert.strictEqual(await fresh.locator('#pvReport').count(), 0, 'no report button before anything is recorded');
    await fresh.click('#pvJourney');
    await fresh.waitForSelector('#journeyHead');
    assert.strictEqual(await fresh.locator('#jReport').count(), 0);
  });
};

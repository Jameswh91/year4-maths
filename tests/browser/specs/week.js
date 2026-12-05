/* The weekly summary for the parent: a card in the Parent view, copy as text, and a one-page print. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

/* "Today" in these tests is Wed 2 Dec 2026. A learner with a week to talk about:
   A: stuck (2 of 8 right in the last three weeks), practised this week and last
   B: moved up a level on Mon 30 Nov
   C: had a mini-lesson on Sun 29 Nov
   and two times tables rounds this week. */
async function seed(page, url, extra) {
  await H.load(page, url);
  const all = await H.allSkills(page);
  const topic = all[0].topic, [A, B, C] = all.filter((s) => s.topic === topic).slice(0, 3);
  const days = {};
  const put = (d, id, e) => { (days[d] = days[d] || {})[id] = Object.assign({ n: 0, c: 0, sn: 0, sc: 0, l0: 1, l: 1 }, e); };
  put('2026-11-27', A.id, { n: 4, c: 1 }); put('2026-12-01', A.id, { n: 4, c: 1 });  // A: 8 questions in the 3 weeks, 2 right
  put('2026-11-30', B.id, { n: 6, c: 6, l0: 1, l: 2 });                                // B moved up
  put('2026-11-29', C.id, { ls: 1 });                                                  // C: a lesson
  put('2026-11-23', B.id, { n: 10, c: 5 });                                            // the week before
  const ts = (d, h) => new Date(d + 'T' + h + ':00').getTime();
  const prof = Object.assign({
    name: 'Mia',
    skills: { [A.id]: { lvl: 1, n: 8, c: 2, streak: 0, recent: [0, 0, 0, 1, 0, 0, 1, 0] }, [B.id]: { lvl: 2, n: 16, c: 11, streak: 0, recent: [1, 1, 1, 1, 1, 1] } },
    hist: { v: 1, start: '2026-11-01', seed: {}, base: {}, days },
    mtc: { history: [{ ts: ts('2026-12-01', '16'), mode: 'practice', focus: false, go: true, score: 12, total: 14 }, { ts: ts('2026-11-28', '10'), mode: 'practice', focus: false, go: true, score: 9, total: 10 }], facts: { '2x3': { n: 3, c: 3, recent: [1, 1, 1], t: [1500, 1500, 1500] } } },
  }, extra || {});
  await page.evaluate(([db]) => localStorage.setItem('y4maths.v2', db), [H.seedDB(prof)]);
  await H.reload(page);
  return { A, B, C, topic };
}
const openParent = (page) => H.goNav(page, 'Parent view');

module.exports = (test) => {
  test('this week: a new learner gets an honest, short card', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openParent(page);
    const card = await H.text(page, '#weekCard');
    assert.match(card, /^Mia's week/);
    assert.match(card, /No practice was recorded in the last 7 days/);
    assert.match(card, /Nothing moved up this week/);
    assert.match(card, /Nothing stands out/);
    assert.ok(!/NaN|undefined|null/.test(card), 'no junk: ' + card);
    assert.strictEqual(await page.locator('#wkCopy').count(), 1);
  });

  test('this week: what she practised, what clicked, tables and one thing to try together (with an idea away from the screen)', async ({ open, url }) => {
    const page = await open();
    const { A, B, C, topic } = await seed(page, url);
    await openParent(page);
    const card = await H.text(page, '#weekCard');
    assert.match(card, /Practised on 4 of the last 7 days, answering 14 questions first time with 57% right/, card);
    assert.match(card, /up from 50% the week before/, 'compared with the week before: ' + card);
    assert.match(card, /Most practice: /);
    assert.ok(card.includes(B.name + ': moved up from Level 1 to Level 2') || card.includes('moved up from Level 1 to Level 2'), 'the level-up is there: ' + card);
    assert.match(card, /finished a mini-lesson/);
    assert.match(card, /Times tables: 2 rounds this week, and 2 of 121 squares fast now/);
    assert.match(card, new RegExp('One thing to try together'));
    assert.ok(card.includes(A.name) && /2 of 8 right first time over the last 3 weeks/.test(card), 'the stuck skill and its evidence: ' + card);
    const ideas = await page.evaluate((t) => window.Maths.together.IDEAS[t].map((i) => i.title), topic);
    assert.ok(ideas.some((t) => card.includes('Away from the screen: ' + t)), 'an idea for that topic: ' + card);
    assert.match(card, /early indication/, 'only 14 questions, so it says so');
    // it sits straight after "Recommended next" (which follows "Needs most practice") and does not repeat its button
    const order = await page.$$eval('#ppanel-progress > .panel', (els) => els.slice(0, 3).map((e) => e.id));
    assert.deepStrictEqual(order, ['needsPanel', 'recoCard', 'weekCard']);
    assert.strictEqual(await page.locator('#wkPractise').count(), 0);
  });

  test('this week: Copy as text puts exactly what is shown on the clipboard', async ({ open, url, browserName }) => {
    if (browserName !== 'chromium') return; // clipboard permissions are granted differently in other engines
    const page = await open();
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await seed(page, url);
    await openParent(page);
    await page.click('#wkCopy');
    await page.waitForFunction(() => /Copied/.test(document.querySelector('#wkMsg').textContent));
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    const lines = clip.split('\n');
    assert.match(lines[0], /^Mia's week \(26 Nov to 2 Dec\)$/);
    assert.ok(lines.includes('What clicked') && lines.includes('One thing to try together'));
    assert.ok(lines.some((l) => /^- .*moved up from Level 1 to Level 2/.test(l)), clip);
    assert.ok(lines.some((l) => /^Away from the screen, ".+": /.test(l)), clip);
    // every sentence on the card is in what was copied
    const card = await H.text(page, '#weekCard');
    for (const bit of [lines[2].slice(0, 40), 'Times tables: 2 rounds this week']) assert.ok(card.includes(bit) && clip.includes(bit), bit);
    assert.ok(!/<|&amp;/.test(clip), 'plain text, no markup');
  });

  test('this week: if the browser will not copy, the text is shown ready to copy by hand', async ({ open, url }) => {
    const page = await open();
    await seed(page, url);
    await openParent(page);
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }); });
    await page.click('#wkCopy');
    await page.waitForSelector('#wkMsg textarea');
    assert.match(await page.inputValue('#wkMsg textarea'), /^Mia's week/);
  });

  test('this week: the printable page is the same summary, and fits one A4 page', async ({ open, url, browserName }) => {
    const page = await open();
    await seed(page, url);
    await openParent(page);
    await page.click('#wkPrint');
    await page.waitForSelector('#weekReport');
    const t = await H.text(page, '#weekReport');
    assert.match(t, /Year 4 maths: Mia's week/);
    assert.match(t, /Practised on 4 of the last 7 days/);
    assert.match(t, /Away from the screen/);
    assert.strictEqual(await page.locator('#weekReport .btn').count(), 0, 'no buttons on the paper');
    assert.ok(await page.locator('.noprint .btn').count() >= 1, 'the print button is on screen only');
    if (browserName === 'chromium') {
      const pages = (((await page.pdf({ format: 'A4', printBackground: true })).toString('latin1')).match(/\/Type\s*\/Page[^s]/g) || []).length;
      assert.strictEqual(pages, 1, 'one page');
    }
    await page.click('#back');
    await page.waitForSelector('#weekCard');
  });

  test('this week: it is readable in both themes and fits a 320px phone', async ({ open, url }) => {
    for (const scheme of ['light', 'dark']) {
      const page = await open({ colorScheme: scheme });
      await seed(page, url);
      await openParent(page);
      const bad = await H.lowContrast(page, '#weekCard *');
      assert.deepStrictEqual(bad, [], scheme + ' card: ' + bad.join('; '));
      await page.click('#wkPrint'); await page.waitForSelector('#weekReport');
      const bad2 = await H.lowContrast(page, '#weekReport *');
      assert.deepStrictEqual(bad2, [], scheme + ' print page: ' + bad2.join('; '));
    }
    const phone = await open({ viewport: { width: 320, height: 640 }, touch: true });
    await seed(phone, url);
    await phone.click('#menuBtn'); await phone.click('#nav [data-go="parent"]');
    await phone.waitForSelector('#weekCard');
    const o = await phone.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
    assert.ok(o.s <= o.w, 'no sideways scroll on the card (' + o.s + ' > ' + o.w + ')');
    await phone.click('#wkPrint'); await phone.waitForSelector('#weekReport');
    const o2 = await phone.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
    assert.ok(o2.s <= o2.w, 'no sideways scroll on the page (' + o2.s + ' > ' + o2.w + ')');
  });

  test('this week: it is only in the Parent view, never on her own screens', async ({ open, url }) => {
    const page = await open();
    await seed(page, url);
    for (const label of ['Home', 'Times tables', 'Trophies']) {
      await H.goNav(page, label);
      assert.strictEqual(await page.locator('#weekCard').count(), 0, label);
      assert.ok(!/Away from the screen|One thing to try together/.test(await H.text(page, '#app')), label);
    }
  });
};

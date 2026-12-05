/* The recommendation card at the top of the Parent view. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const seed = (page, prof) => page.evaluate(([db]) => localStorage.setItem('y4maths.v2', db), [H.seedDB(prof)]);

module.exports = (test) => {
  test('recommendation: a stuck skill shows its evidence on top of the Parent view, matches the journey, and starts practice', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const ids = (await H.allSkills(page)).slice(0, 2).map((s) => s.id);
    const days = {}, skills = {};
    ids.forEach((id) => {
      skills[id] = { lvl: 1, n: 8, c: 2, streak: 0, recent: [] };
      ['2026-11-25', '2026-11-30'].forEach((d) => { (days[d] = days[d] || {})[id] = { n: 4, c: 1, sn: 2, sc: 1, l0: 1, l: 1 }; });
    });
    await seed(page, { name: 'Mia', skills, hist: { v: 1, start: '2026-11-01', seed: {}, base: {}, days } });
    await H.reload(page);
    await H.goNav(page, 'Parent view');
    const card = await H.text(page, '#recoCard');
    assert.match(card, /Recommended next/);
    assert.match(card, /2 of 8 right first time over the last 3 weeks/);
    assert.match(card, /2 of 4 right after a worked example/, 'help figures are shown too');
    assert.match(card, /early indication/, 'eight questions is a small sample');
    assert.ok(!H.BAD_TEXT.test(card));
    const panels = await page.$$eval('#ppanel-progress > .panel', (els) => els.map((el) => el.id));
    assert.deepStrictEqual(panels.slice(0, 2), ['needsPanel', 'recoCard'], 'it comes straight after "Needs most practice", at the top of Progress');
    await page.click('#pvJourney');
    const next = await H.text(page, '.panel:has(h2:has-text("What to do next"))');
    const strip = (t) => t.replace(/Recommended next|What to do next|Practise this skill/g, '').trim();
    assert.strictEqual(strip(next), strip(card), 'the journey and the Parent view recommend the same thing, in the same words');
    await page.click('#back');
    const name = (await page.locator('#recoCard b').first().innerText()).trim();
    await page.click('#pvReco');
    await page.waitForSelector('#a');
    const q = await H.currentQuestion(page);
    const skill = (await H.allSkills(page)).find((s) => s.id === q.skill);
    assert.strictEqual(skill.name, name, 'the round is on the recommended skill');
  });

  test('recommendation: a check-up gap she has not practised is suggested; a new learner gets no card', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Zed');
    await H.goNav(page, 'Parent view');
    assert.strictEqual(await page.locator('#recoCard').count(), 0, 'nothing is invented before there is evidence');
    const id = (await H.allSkills(page))[3].id;
    await seed(page, { name: 'Sam', skills: {}, diag: { skills: { [id]: { status: 'gap', lvl: 1, ts: 1 } } } });
    await H.reload(page);
    await H.goNav(page, 'Parent view');
    assert.match(await H.text(page, '#recoCard'), /was marked Practise next in the check-up/);
    await page.setViewportSize({ width: 320, height: 700 });
    const o = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
    assert.ok(o.s <= o.w, 'fits at 320px');
  });
};

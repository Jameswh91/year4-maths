/* The progress journey as a story you can open up: skills secure (start vs now), topics, skills, milestones. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

/* Three skills in the first topic with known histories:
   A: a gap at the first check-up, now secure from practice, and moved up a level on 24 Nov
   B: secure at the first check-up and still secure (check-up only)
   C: stuck (2 of 8 right, over two days in the last 3 weeks) */
async function seed(page, url) {
  await H.load(page, url);
  const all = await H.allSkills(page);
  const topic = all[0].topic, [A, B, C] = all.filter((s) => s.topic === topic).slice(0, 3);
  const put = (days, d, id, e) => { (days[d] = days[d] || {})[id] = Object.assign({ n: 0, c: 0, sn: 0, sc: 0, l0: 1, l: 1 }, e); };
  const days = {};
  put(days, '2026-11-05', A.id, { st: 'gap' }); put(days, '2026-11-05', B.id, { st: 'secure', l0: 2, l: 2 }); put(days, '2026-11-05', C.id, { st: 'building' });
  put(days, '2026-11-10', A.id, { n: 5, c: 2 }); put(days, '2026-11-24', A.id, { n: 6, c: 5, l: 2 });
  put(days, '2026-11-20', C.id, { n: 4, c: 1 }); put(days, '2026-11-27', C.id, { n: 4, c: 1 });
  const base = { [A.id]: { status: 'gap', lvl: 1, day: '2026-11-05' }, [B.id]: { status: 'secure', lvl: 2, day: '2026-11-05' }, [C.id]: { status: 'building', lvl: 1, day: '2026-11-05' } };
  const prof = {
    name: 'Mia',
    skills: {
      [A.id]: { lvl: 2, n: 11, c: 7, streak: 0, recent: [0, 1, 1, 1, 1, 1, 0, 1, 1, 1] },
      [C.id]: { lvl: 1, n: 8, c: 2, streak: 0, recent: [0, 0, 0, 1, 0, 0, 1, 0] },
    },
    diag: { skills: { [A.id]: { status: 'gap', lvl: 1, ts: 1 }, [B.id]: { status: 'secure', lvl: 2, ts: 1 }, [C.id]: { status: 'building', lvl: 1, ts: 1 } } },
    hist: { v: 1, start: '2026-11-01', seed: {}, base, days },
  };
  await page.evaluate(([db]) => localStorage.setItem('y4maths.v2', db), [H.seedDB(prof)]);
  await H.reload(page);
  return { A, B, C, topic };
}
const openJourney = async (page) => {
  await H.goNav(page, 'Parent view');
  await page.click('#pvJourney');
  await page.waitForSelector('#journeyHero');
};
const sideways = (page) => page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));

module.exports = (test) => {
  test('journey: the headline counts skills secure now against the start, and every topic has a card', async ({ open, url }) => {
    const page = await open();
    await seed(page, url);
    await openJourney(page);
    const hero = await H.text(page, '#journeyHero');
    assert.match(hero, /2 of 50 skills secure/);
    assert.match(hero, /\+1 up from 1 at the start/);
    assert.match(hero, /At the start 1 secure/);
    assert.match(hero, /Now 2 secure/);
    assert.match(hero, /Not tried yet/);
    assert.strictEqual(await page.locator('#journeyHero .sbar').count(), 2, 'one bar for the start and one for now');
    assert.match(await page.getAttribute('#journeyHero .sbar >> nth=1', 'aria-label'), /^Now: .*Secure/, 'the bar says what it shows without colour');
    assert.strictEqual(await page.locator('.jtopic').count(), 8);
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')), 'no junk text');
    assert.match(await H.text(page, '#winsPanel'), /Moved up to Level 2 in .* 24 Nov/, 'a level-up is a milestone');
    // positive lead: the wins come before what is stuck
    const order = await page.$$eval('#app .panel h2', (hs) => hs.map((h) => h.textContent));
    assert.ok(order.indexOf('Milestones') < order.indexOf('What is stuck'), order.join(' | '));
    assert.ok(order.indexOf('How many skills are secure') === 0, 'the headline comes first');
  });

  test('journey: topic, then skill, then back again; Practise this skill starts a round on it', async ({ open, url }) => {
    const page = await open();
    const { A, C, topic } = await seed(page, url);
    await openJourney(page);
    await page.click('[data-jtopic="' + topic + '"]');
    await page.waitForSelector('#topicHero');
    assert.match(await H.text(page, '#topicHero'), /2 of \d+ skills secure/);
    assert.match(await H.text(page, '#topicHero'), /up from 1 at the start/);
    const rowA = await H.text(page, '[data-jskill="' + A.id + '"]');
    assert.match(rowA, /Practise next.*Secure/, 'start and now on the row');
    assert.match(rowA, /64% right first time \(11 questions\)/);
    assert.match(await H.text(page, '[data-jskill="' + C.id + '"]'), /stuck/);
    assert.match(await H.text(page, '#topicWins'), /Moved up to Level 2/);
    await page.click('[data-jskill="' + A.id + '"]');
    await page.waitForSelector('#skillHead');
    const head = await H.text(page, '#skillHead');
    assert.match(head, /At the start.*Practise next.*Now.*Secure/i);
    assert.match(head, /Level 1.*Level 2/);
    const prac = await H.text(page, '#skillPractice');
    assert.match(prac, /7 of 11 right first time/);
    assert.match(prac, /Last 3 weeks: 5 of 6/);
    assert.match(await H.text(page, '#skillWins'), /Moved up to Level 2 · 24 Nov/);
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')), 'no junk text on the skill page');
    await page.click('#skillDays summary');
    assert.match(await H.text(page, '#skillDays'), /24 Nov\s+5 of 6\s+Level 1 → 2/);
    await page.click('#back');
    await page.waitForSelector('#topicHero');
    await page.click('#back');
    await page.waitForSelector('#journeyHero');
    // a skill opened from the overview goes back to the overview
    await page.click('#winsPanel [data-jskill]');
    await page.waitForSelector('#skillHead');
    await page.click('#back');
    await page.waitForSelector('#journeyHero');
    // practise from the skill page
    await page.click('[data-jtopic="' + topic + '"]');
    await page.click('[data-jskill="' + A.id + '"]');
    await page.click('#jsPractise');
    await page.waitForSelector('#a');
    assert.strictEqual((await H.currentQuestion(page)).skill, A.id, 'the round is on that skill');
  });

  test('journey: a stuck skill says so and gets a tip; a skill with no practice says so and invents nothing', async ({ open, url }) => {
    const page = await open();
    const { C, B, topic } = await seed(page, url);
    await openJourney(page);
    await page.click('[data-jtopic="' + topic + '"]');
    await page.click('[data-jskill="' + C.id + '"]');
    await page.waitForSelector('#skillHead');
    const prac = await H.text(page, '#skillPractice');
    assert.match(prac, /2 of 8 right first time/);
    assert.match(prac, /stuck/);
    assert.match(prac, /early indication/, 'eight questions is a small sample');
    await page.click('#back');
    await page.click('[data-jskill="' + B.id + '"]');
    await page.waitForSelector('#skillHead');
    assert.match(await H.text(page, '#skillPractice'), /No practice on this skill has been recorded/);
    assert.strictEqual(await page.locator('#skillPractice .jchart').count(), 0, 'no empty chart');
    assert.strictEqual(await page.locator('#skillWins').count(), 1);
    assert.match(await H.text(page, '#skillWins'), /Nothing yet/);
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')));
  });

  test('journey: a new learner sees an honest empty state, and every screen still opens', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openJourney(page);
    const hero = await H.text(page, '#journeyHero');
    assert.match(hero, /0 of 50 skills secure/);
    assert.ok(!/up from|down from/.test(hero), 'no trend to claim');
    assert.match(await H.text(page, '#winsPanel'), /Nothing yet/);
    await page.click('.jtopic >> nth=0');
    await page.waitForSelector('#topicHero');
    assert.match(await H.text(page, '#topicSkills'), /no practice recorded yet/);
    await page.click('.jrow >> nth=0');
    await page.waitForSelector('#skillHead');
    assert.match(await H.text(page, '#skillHead'), /Not tried yet/);
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')));
    assert.deepStrictEqual(page.errors, []);
  });

  for (const [label, viewport, size] of [['phone (360)', { width: 360, height: 740 }], ['small phone (320) at Larger text', { width: 320, height: 640 }, 'larger']]) {
    test('journey: nothing runs off the side on a ' + label, async ({ open, url }) => {
      const page = await open({ viewport });
      const { A, topic } = await seed(page, url);
      if (size) await page.evaluate((s) => document.documentElement.setAttribute('data-size', s), size);
      await openJourney(page);
      let o = await sideways(page); assert.ok(o.s <= o.w, 'overview ' + o.s + ' > ' + o.w);
      await page.click('[data-jtopic="' + topic + '"]');
      o = await sideways(page); assert.ok(o.s <= o.w, 'topic ' + o.s + ' > ' + o.w);
      await page.click('[data-jskill="' + A.id + '"]');
      o = await sideways(page); assert.ok(o.s <= o.w, 'skill ' + o.s + ' > ' + o.w);
      await page.click('#skillDays summary');
      o = await sideways(page); assert.ok(o.s <= o.w, 'skill, day by day ' + o.s + ' > ' + o.w);
    });
  }

  for (const colorScheme of ['light', 'dark']) {
    test('journey: text on the overview, topic and skill pages is readable (' + colorScheme + ')', async ({ open, url }) => {
      const page = await open({ colorScheme });
      const { A, topic } = await seed(page, url);
      await openJourney(page);
      const bad = [];
      const scan = async (where) => { for (const m of await H.lowContrast(page)) bad.push(where + ': ' + m); };
      await scan('overview');
      await page.click('[data-jtopic="' + topic + '"]'); await scan('topic');
      await page.click('[data-jskill="' + A.id + '"]'); await scan('skill');
      assert.deepStrictEqual(bad, []);
    });
  }

  test('report: leads with skills secure now against the start, by topic, and still fits one page', async ({ open, url, browserName }) => {
    const page = await open();
    await seed(page, url);
    await openJourney(page);
    await page.click('#jReport');
    await page.waitForSelector('#report');
    const body = await H.text(page, '#report');
    assert.match(body, /2 of 50 skills secure, up from 1 at the start/);
    assert.match(body, /By topic: skills secure, at the start and now/);
    assert.strictEqual(await page.locator('#report .jtopic, #report button').count(), 0, 'nothing to click on paper');
    assert.strictEqual(await page.locator('#report tbody tr').count(), 8, 'a row per topic');
    assert.ok(!H.BAD_TEXT.test(body));
    await page.emulateMedia({ media: 'print' });
    if (browserName === 'chromium') {
      const pages = (((await page.pdf({ format: 'A4', printBackground: true })).toString('latin1')).match(/\/Type\s*\/Page[^s]/g) || []).length;
      assert.strictEqual(pages, 1, 'the report is one page');
    }
  });
};

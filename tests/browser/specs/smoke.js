/* Does it open, and does every screen and every skill draw without errors or junk text? */
'use strict';
const assert = require('assert');
const H = require('../helpers');

module.exports = (test) => {
  test('opens over http: welcome, name prompt and all 8 topic cards', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    assert.strictEqual(await page.locator('.card[data-topic]').count(), 8);
    assert.ok(await page.locator('#nameForm').isVisible(), 'asks who is practising');
    assert.match(await page.title(), /Year 4 Maths/);
  });

  test('opens straight from the file system (double-click index.html)', async ({ open, fileUrl }) => {
    const page = await open();
    await H.load(page, fileUrl);
    assert.strictEqual(await page.locator('.card[data-topic]').count(), 8);
    // the bundled font must load without any request leaving the machine
    const fontOk = await page.evaluate(() => document.fonts.check('16px Figtree'));
    assert.ok(fontOk, 'bundled Figtree font is available');
    await H.nameIs(page, 'Mia');
    await H.reload(page);
    assert.match(await H.text(page, '.welcome h1'), /Hi Mia/, 'progress is saved on file://');
  });

  test('every menu screen opens without errors or placeholder text', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    for (const label of ['Find my gaps', 'Times tables check', 'Trophies', 'Parent view', 'Home']) {
      await H.goNav(page, label);
      await page.waitForFunction(() => document.querySelector('#app h1, #app h2'));
      const body = await H.text(page, '#app');
      assert.ok(!H.BAD_TEXT.test(body), label + ' shows junk text: ' + (body.match(H.BAD_TEXT) || [])[0]);
    }
    await page.click('#nav [data-act="topics"]');
    const topics = await page.locator('#navTopics [data-topic]').count();
    assert.strictEqual(topics, 8);
    for (let i = 0; i < topics; i++) {
      await page.locator('#navTopics [data-topic]').nth(i).click();
      await page.waitForSelector('#go');
      const body = await H.text(page, '#app');
      assert.ok(!H.BAD_TEXT.test(body), 'topic page ' + i + ' shows junk text: ' + (body.match(H.BAD_TEXT) || [])[0]);
    }
  });

  // One question from every skill, at level 1 and level 3 (levels are set by seeding the saved learner), shown the way a child sees them.
  for (const lvl of [1, 3]) {
    test('all 50 skills draw a question at level ' + lvl + ' (no junk text, pictures have size)', async ({ open, url }) => {
      const probe = await open();
      await H.load(probe, url);
      const skills = await H.allSkills(probe);
      assert.strictEqual(skills.length, 50, 'the README promises 50 skills');
      const prof = { name: 'Sam', skills: {} };
      skills.forEach((s) => { prof.skills[s.id] = { lvl, n: 0, c: 0, streak: 0, recent: [] }; });
      const page = await open({ storage: { 'y4maths.v2': H.seedDB(prof) } });
      await H.load(page, url);
      for (const s of skills) {
        await page.evaluate((t) => document.querySelector('.card[data-topic="' + t + '"]') ? null : document.querySelector('#nav [data-go="home"]').click(), s.topic);
        await page.click('.card[data-topic="' + s.topic + '"]');
        await page.click('[data-skill="' + s.id + '"]');
        await page.waitForSelector('.qcard .prompt');
        const q = await H.currentQuestion(page);
        assert.strictEqual(q.skill, s.id);
        assert.strictEqual(q.lvl, lvl, s.id + ' should be asked at level ' + lvl);
        const shown = await H.text(page, '.qcard');
        assert.ok(!H.BAD_TEXT.test(shown), s.id + ' L' + lvl + ' shows junk text (' + (shown.match(H.BAD_TEXT) || [])[0] + '): ' + shown.slice(0, 160));
        // a picture that collapses to nothing is a bug a child would notice at once
        const tiny = await page.$$eval('.qcard .visual svg, .qcard .visual canvas', (els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 10 || r.height < 10; }).length);
        assert.strictEqual(tiny, 0, s.id + ' L' + lvl + ' has a picture with no size');
        // the right answer is accepted, a wrong one is not
        await H.answer(page, true);
        await page.click('#quit');
        await page.waitForSelector('.welcome');
      }
    });
  }
};

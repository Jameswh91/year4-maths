/* Phone and tablet layouts, the sidebar, and basic accessibility. A child will often use this on a tablet or phone. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const SIZES = { 'small phone (320)': { width: 320, height: 640 }, 'phone (375)': { width: 375, height: 667 }, 'tablet (768)': { width: 768, height: 1024 }, 'laptop (1280)': { width: 1280, height: 800 } };
const overflow = (page) => page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth }));

/* Anything focusable or clickable with no name for a screen reader */
const unnamed = (page) => page.evaluate(() => {
  const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim() || (el.id && document.querySelector('label[for="' + el.id + '"]') ? 'x' : '');
  return [...document.querySelectorAll('button, [role=button], input:not([type=hidden]), select, a[href]')]
    .filter((el) => el.offsetParent !== null && !name(el))
    .map((el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className ? '.' + String(el.className).split(' ')[0] : ''));
});

module.exports = (test) => {
  for (const [label, viewport] of Object.entries(SIZES)) {
    test('no sideways scrolling on any key screen: ' + label, async ({ open, url }) => {
      const page = await open({ viewport });
      await H.load(page, url);
      await H.nameIs(page, 'Mia');
      const check = async (where) => { const o = await overflow(page); assert.ok(o.scrollW <= o.innerW, where + ' scrolls sideways (' + o.scrollW + ' > ' + o.innerW + ')'); };
      await check('home');
      await page.click('.card[data-topic="geometry"]');
      await check('topic page');
      await page.click('#go');
      await check('question');
      await H.answer(page, false);
      await check('feedback with worked steps');
      await page.click('#quit');
      await H.goNav(page, 'Find my gaps'); await check('check-up hub');
      await H.goNav(page, 'Times tables check'); await check('times tables home');
      await H.goNav(page, 'Trophies'); await check('trophies');
      await H.goNav(page, 'My character'); await check('my character');
      await page.click('[data-tab="top"]'); await check('my character, tops');
      await page.click('[data-tab="me"]'); await check('my character, me');
      await H.goNav(page, 'Parent view'); await check('parent view');
      await page.click('#pvJourney'); await check('progress journey');
    });
  }

  test('every question picture fits its card on a small phone', async ({ open, url }) => {
    const probe = await open();
    await H.load(probe, url);
    const skills = await H.allSkills(probe);
    const prof = { name: 'Sam', skills: {} };
    skills.forEach((s) => { prof.skills[s.id] = { lvl: 3, n: 0, c: 0, streak: 0, recent: [] }; });
    const page = await open({ viewport: SIZES['small phone (320)'], storage: { 'y4maths.v2': H.seedDB(prof) } });
    await H.load(page, url);
    for (const s of skills) {
      await page.evaluate((t) => document.querySelector('.card[data-topic="' + t + '"]') ? null : document.querySelector('#menuBtn').click(), s.topic);
      if (!(await page.locator('.card[data-topic="' + s.topic + '"]').count())) { await page.click('#nav [data-go="home"]'); }
      await page.click('.card[data-topic="' + s.topic + '"]');
      await page.click('[data-skill="' + s.id + '"]');
      await page.waitForSelector('.qcard .prompt');
      const o = await overflow(page);
      assert.ok(o.scrollW <= o.innerW, s.id + ' makes the page scroll sideways at 320px (' + o.scrollW + ' > ' + o.innerW + ')');
      await page.click('#quit');
      await page.waitForSelector('.welcome');
    }
  });

  test('phone: the menu slides out, navigates, and closes again', async ({ open, url }) => {
    const page = await open({ viewport: SIZES['phone (375)'] });
    await H.load(page, url);
    assert.ok(!(await H.navShown(page)), 'menu is off screen at first');
    assert.strictEqual(await page.getAttribute('#menuBtn', 'aria-expanded'), 'false');
    await page.click('#menuBtn');
    await page.waitForFunction(() => document.getElementById('menuBtn').getAttribute('aria-expanded') === 'true');
    await page.waitForTimeout(400); // the slide-in animation
    assert.ok(await H.navShown(page), 'menu slides in');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    assert.ok(!(await H.navShown(page)), 'Escape closes it');
    await page.click('#menuBtn');
    await page.waitForTimeout(400);
    await page.click('#nav [data-go="parent"]');
    await page.waitForSelector('#backupPanel');
    await page.waitForTimeout(400);
    assert.ok(!(await H.navShown(page)), 'choosing an item closes it');
  });

  test('the sidebar is hidden during a round so the question has the whole screen', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    assert.ok(await page.locator('#nav').isVisible());
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    assert.ok(!(await page.locator('#nav').isVisible()), 'hidden while playing');
    await page.click('#quit');
    assert.ok(await page.locator('#nav').isVisible(), 'back afterwards');
  });

  test('sidebar: folds to icons and remembers it; topics unfold; no scrolling on a 600px-tall window', async ({ open, url }) => {
    const page = await open({ viewport: { width: 1280, height: 600 } });
    await H.load(page, url);
    const navScrolls = () => page.evaluate(() => { const s = document.querySelector('.snav'); return s.scrollHeight > s.clientHeight + 1; });
    assert.ok(!(await navScrolls()), 'topics folded: no scrolling');
    assert.strictEqual(await page.locator('#navTopics').count(), 0, 'topics start folded');
    await page.click('#nav [data-act="topics"]');
    assert.strictEqual(await page.locator('#navTopics [data-topic]').count(), 8);
    await page.click('#navToggle');
    assert.ok(await page.evaluate(() => document.getElementById('shell').classList.contains('collapsed')));
    await H.reload(page);
    assert.ok(await page.evaluate(() => document.getElementById('shell').classList.contains('collapsed')), 'remembered after a reload');
    assert.strictEqual(await page.getAttribute('#navToggle', 'aria-label'), 'Expand menu');
  });

  test('keyboard only: a child can answer a question without the mouse', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    assert.strictEqual(await page.evaluate(() => document.activeElement.id), 'a', 'the answer box has focus');
    const q = await H.currentQuestion(page);
    await page.keyboard.type(String(q.answer));
    await page.keyboard.press('Enter');
    await page.waitForSelector('#fb .fb.ok');
    await page.waitForFunction(() => document.activeElement.id === 'next');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('.counter').textContent.includes('2'));
    assert.strictEqual(await page.evaluate(() => document.activeElement.id), 'a', 'focus returns to the answer box');
  });

  test('every button and field on the main screens has a name a screen reader can read', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    const problems = [];
    const scan = async (where) => { (await unnamed(page)).forEach((p) => problems.push(where + ': ' + p)); };
    await scan('home');
    await page.click('.card[data-topic="place"]'); await scan('topic');
    await page.click('#go'); await scan('question');
    await H.answer(page, false); await scan('feedback');
    await page.click('#quit');
    for (const label of ['Find my gaps', 'Times tables check', 'Trophies', 'My character', 'Parent view']) { await H.goNav(page, label); await scan(label); }
    assert.deepStrictEqual(problems, [], 'unnamed controls');
  });

  test('reduced motion is respected (no looping animation on the home screen)', async ({ open, url }) => {
    const page = await open({ reducedMotion: 'reduce' });
    await H.load(page, url);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity).length);
    assert.strictEqual(running, 0, 'infinite animations while reduced motion is on');
  });
};

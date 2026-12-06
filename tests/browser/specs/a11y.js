/* Accessibility: axe-core over every main screen, in both themes and on a phone. A failure names the rule, the element and the
   screen. The contrast scan (tests/browser/specs/theme.js) still runs as well; axe also checks names, roles, labels, landmarks,
   focus and the rest of WCAG 2.x level A and AA. Anything that cannot be fixed goes in KNOWN, with the reason, so it is a
   decision someone made and not something nobody noticed. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

/* rule + element -> why it is allowed. Empty on purpose: add to it only with a reason, and look at it again each term. */
const KNOWN = [];
const isKnown = (v) => KNOWN.some((k) => k.rule === v.rule && (!k.where || v.where.includes(k.where)));

// Place value is secure, so its checkpoint is open and the topic page and the path show both states
const PLACE = ['pv-digit', 'pv-partition', 'pv-moreless', 'pv-round', 'pv-order', 'pv-roman', 'pv-negative', 'pv-count'];
const prof = { name: 'Mia', skills: {}, stars: 40, coins: 120 };
PLACE.forEach((id) => { prof.skills[id] = { lvl: 2, n: 10, c: 9, streak: 3, recent: [1, 1, 1, 1, 1, 1, 1, 1, 1, 0] }; });

/* Visit each screen and scan it. Returns the violations, each tagged with the screen it was on. */
async function tour(page, label) {
  const found = [];
  const scan = async (where) => { for (const v of await H.axeViolations(page)) if (!isKnown(v)) found.push(Object.assign({ screen: label + ' / ' + where }, v)); };
  const go = async (g) => { await page.evaluate((g) => document.querySelector('#nav [data-go="' + g + '"]').click(), g); await page.waitForTimeout(150); };
  const openAll = () => page.evaluate(() => document.querySelectorAll('#app details').forEach((d) => { d.open = true; }));
  await scan('home');
  for (const g of ['today', 'diag', 'tables', 'trophies', 'shop', 'profiles']) { await go(g); await scan(g); }
  await go('tables'); await page.click('#checkGo'); await page.waitForTimeout(150); await scan('times tables check');
  // Quick facts: its page, a question, the answer shown after a miss, and the results
  const factAnswer = () => page.evaluate(() => { const m = document.querySelector('.mtc-q').textContent.match(/(\d+)\s*([+−×÷])\s*(\d+)/); const a = +m[1], b = +m[3]; return { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[m[2]]; });
  await go('fluency'); await scan('quick facts');
  await page.click('#fl-mix'); await page.waitForSelector('.mtc-q'); await scan('a quick facts question');
  await page.fill('#a', String((await factAnswer()) + 1)); await page.press('#a', 'Enter'); await page.waitForSelector('#next'); await scan('quick facts, a wrong answer');
  await page.click('#next');
  for (let i = 0; i < 14 && !(await page.locator('.result').count()); i++) { await page.fill('#a', String(await factAnswer())); await page.press('#a', 'Enter'); }
  await page.waitForSelector('.result'); await scan('quick facts results');
  // Skill check: the topic page with a check offered, a check question and its results (a pass, then a come-back check waiting)
  await go('home'); await page.click('.card[data-topic="place"]'); await page.waitForSelector('#go');
  if (await page.locator('[data-win]').count()) {
    await scan('a topic page with a skill check');
    await page.click('[data-win]'); await page.waitForSelector('.qcard .prompt'); await scan('a skill check question');
    for (let i = 0; i < 5; i++) await page.click('#skip');
    await page.waitForSelector('.result'); await scan('skill check results');
  }
  // Fact and story: the topic page, a fact, a story with its operation step, the picture after a wrong operation, and the results
  await go('home'); await page.click('.card[data-topic="muldiv"]'); await page.waitForSelector('#pairTopic'); await scan('the times and divide topic page');
  await page.click('#pairTopic'); await page.waitForSelector('.qcard .prompt'); await scan('a fact and story: the fact');
  await page.fill('#a', '1'); await page.click('#check'); await page.waitForSelector('#next'); await page.click('#next');
  await page.waitForSelector('#opStep'); await scan('a fact and story: the story');
  await page.click('#opStep .opbtn:not(.ok)'); await page.waitForSelector('#opFb .opmsg'); await scan('a fact and story: after choosing');
  await page.click('#quit').catch(() => {});
  // My path: the trail, a topic with its checkpoint open, and the marks after a checkpoint
  await go('path'); await page.waitForSelector('#pathTrail'); await scan('my path');
  await page.click('[data-topicgo="place"]'); await page.waitForSelector('#cpCard'); await scan('a topic page with its checkpoint');
  await page.click('#cpGo'); await page.waitForSelector('.qcard .prompt'); await scan('a checkpoint question');
  for (let i = 0; i < 10; i++) await page.click('#skip');
  await page.waitForSelector('.result'); await scan('checkpoint results');
  // Practice papers: the ladders, a question, and the marks and review afterwards
  await go('papers'); await page.waitForSelector('#papers-arith'); await scan('practice papers');
  await page.click('[data-paper="arith"][data-step="1"]'); await page.waitForSelector('.qcard .prompt'); await scan('a practice paper question');
  for (let i = 0; i < 10; i++) await page.click('#skip');
  await page.waitForSelector('.result'); await scan('practice paper results');
  await go('parent');
  for (const tab of ['progress', 'skills', 'settings']) { await H.parentTab(page, tab); await openAll(); await scan('parent view, ' + tab); }
  await H.parentTab(page, 'progress');
  await page.click('#pvJourney'); await page.waitForTimeout(150); await scan('progress journey');
  await go('home'); await page.click('.card[data-topic="fractions"]'); await page.waitForSelector('#go'); await scan('topic page');
  await page.click('#go'); await page.waitForSelector('.qcard .prompt'); await scan('a question');
  await H.answer(page, false); await scan('feedback after a wrong answer');
  await page.click('#next').catch(() => {});
  await page.click('#quit').catch(() => {});
  return found;
}
const report = (found) => found.map((v) => v.screen + ': [' + v.impact + '] ' + v.rule + ' on ' + v.where + ' (' + v.help + ')').join('\n    ');

module.exports = (test) => {
  for (const colorScheme of ['light', 'dark']) {
    test('accessibility (axe, WCAG A and AA): every main screen, ' + colorScheme + ' theme', async ({ open, url }) => {
      const page = await open({ colorScheme, storage: { 'y4maths.v2': H.seedDB(prof) } });
      await H.load(page, url);
      const found = await tour(page, colorScheme);
      assert.deepStrictEqual(found, [], 'accessibility problems:\n    ' + report(found));
    });
  }

  test('accessibility (axe, WCAG A and AA): the main screens on a phone', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: { width: 390, height: 844 }, storage: { 'y4maths.v2': H.seedDB(prof) } });
    await H.load(page, url);
    // on a phone the menu is closed until opened; the tour's clicks go through the menu items directly
    const found = [];
    const scan = async (where) => { for (const v of await H.axeViolations(page)) if (!isKnown(v)) found.push(Object.assign({ screen: 'phone / ' + where }, v)); };
    await scan('home');
    await page.click('#menuBtn'); await page.waitForTimeout(250); await scan('menu open');
    await page.keyboard.press('Escape').catch(() => {});
    await page.evaluate(() => document.querySelector('#nav [data-go="parent"]').click());
    await page.waitForSelector('#ptab-progress'); await scan('parent view');
    await page.evaluate(() => document.querySelector('#nav [data-go="home"]').click());
    await page.waitForSelector('.card[data-topic="fractions"]');
    await page.click('.card[data-topic="fractions"]'); await page.click('#go'); await page.waitForSelector('.qcard .prompt');
    await scan('a question (touch: number pad shown)');
    assert.deepStrictEqual(found, [], 'accessibility problems:\n    ' + report(found));
  });

  test('accessibility (axe): a lesson page, a check-up question and the results screen', async ({ open, url }) => {
    const weakProf = { name: 'Sam', skills: {}, diag: { skills: { 'as-add': { status: 'gap', lvl: 1, ts: 1 } } } };
    const page = await open({ storage: { 'y4maths.v2': H.seedDB(weakProf) } });
    await H.load(page, url);
    const found = [];
    const scan = async (where) => { for (const v of await H.axeViolations(page)) if (!isKnown(v)) found.push(Object.assign({ screen: where }, v)); };
    await H.goNav(page, 'Find my gaps');
    await page.click('#diagLearn'); await page.waitForSelector('#lBody'); await scan('lesson idea');
    await page.click('#lNext'); await page.click('#lStep'); await scan('lesson example');
    await page.click('#quit'); // the lesson asks first
    await page.waitForSelector('[data-diag]'); await page.click('[data-diag]'); await page.waitForSelector('#a'); await scan('check-up question');
    await page.click('#quit').catch(() => {});
    await H.goNav(page, 'Home').catch(() => {});
    await page.click('.card[data-topic="place"]'); await page.click('#go'); await page.waitForSelector('.counter');
    await H.playRound(page, Array(10).fill(true)); await scan('results');
    assert.deepStrictEqual(found, [], 'accessibility problems:\n    ' + report(found));
  });

  test('accessibility (axe): the check itself works: it flags a picture with no description and a button with no name', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    assert.deepStrictEqual(await H.axeViolations(page), [], 'the welcome screen is clean to start with');
    await page.evaluate(() => { document.getElementById('app').insertAdjacentHTML('beforeend', '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" id="x1"><button id="x2"></button>'); });
    const rules = (await H.axeViolations(page)).map((v) => v.rule).sort();
    assert.ok(rules.includes('image-alt') && rules.includes('button-name'), 'axe should flag both, saw: ' + rules.join(', '));
  });
};

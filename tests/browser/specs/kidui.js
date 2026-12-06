/* What a child sees first: one big way to start, plain words for how a skill is going, her character made up front,
   bigger questions on a big screen and no "1 stars". */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const stored = (page) => page.evaluate(() => { const db = JSON.parse(localStorage.getItem('y4maths.v2')); return db.profiles[db.current]; });
const PHONE = { viewport: { width: 390, height: 844 }, touch: true };

module.exports = (test) => {
  test('home: a new learner gets one big button (Find my gaps); the other ways to start are tucked under "More ways to play"', async ({ open, url }) => {
    const page = await open(PHONE);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    assert.strictEqual(await page.locator('.hero').count(), 1, 'one big button');
    assert.match(await H.text(page, '.hero'), /Find my gaps/);
    assert.strictEqual(await page.locator('#moreWays').evaluate((d) => d.open), false, 'the rest start closed');
    assert.ok(!(await page.locator('#mixed').isVisible()), 'Mixed practice is hidden until opened');
    await page.click('#moreWays summary');
    for (const id of ['#todayTile', '#mtc', '#weak', '#mixed']) assert.ok(await page.locator(id).isVisible(), id + ' is under More ways to play');
    assert.strictEqual(await page.locator('#diagTile').count(), 0, 'Find my gaps is not shown twice');
  });

  test('home: once she has finished a round the big button is Today\'s practice, and Find my gaps moves under More ways', async ({ open, url }) => {
    const page = await open(PHONE);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.playRound(page, Array(10).fill(true));
    await H.goNav(page, 'Home');
    assert.match(await H.text(page, '.hero'), /Today's practice/);
    await page.click('#moreWays summary');
    assert.ok(await page.locator('#diagTile').isVisible(), 'Find my gaps is still one tap away');
    assert.strictEqual(await page.locator('#todayTile').count(), 0, "Today's practice is not shown twice");
    await page.click('.hero');
    await page.waitForSelector('#todayPlan');
    assert.strictEqual(await page.locator('.qcard .prompt').count(), 0, 'it opens on a preview, not straight into a question');
    await page.click('#todayStart');
    await page.waitForSelector('.qcard .prompt');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*10/);
  });

  test("Today's practice previews the skills and why each was picked, and Start plays exactly that mix", async ({ open, url }) => {
    const page = await open(PHONE);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.playRound(page, [true, true, true, true, true, false, false, false, false, false]);
    await H.goNav(page, 'Home');
    await page.click('.hero');
    await page.waitForSelector('#todayPlan');
    const names = await page.locator('.planitem b').allTextContents();
    const ids = await page.locator('.planitem').evaluateAll((els) => els.map((e) => e.dataset.skill));
    const counts = (await page.locator('.planq').allTextContents()).map((t) => parseInt(t, 10));
    assert.ok(names.length >= 2, 'a mix of skills is listed, saw ' + names.length);
    assert.strictEqual(counts.reduce((a, b) => a + b, 0), 10, 'the question counts add up to the round');
    assert.match(await H.text(page, '#todayPlan h2'), /10 questions/);
    for (const r of await page.locator('.planitem small').allTextContents()) assert.ok(r.length > 15, 'every skill says why: ' + r);
    assert.match(await H.text(page, '#todayPlan'), /You practised this (earlier today|yesterday|\d+ days ago)/, 'it says when she last did the skill');
    await page.click('#todayBack');
    await page.waitForSelector('.welcome');
    await page.click('.hero');
    await page.waitForSelector('#todayPlan');
    await page.click('#todayStart');
    await page.waitForSelector('.qcard .prompt');
    assert.ok(ids.includes((await H.currentQuestion(page)).skill), 'the first question is one of the skills that was listed');
  });

  test('home: the topic cards are short (no blurb) and the page has no long explanations', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    assert.strictEqual(await page.locator('.card[data-topic] p').count(), 0, 'cards carry a title and progress only');
    assert.ok((await H.text(page, '.welcome')).length < 40, 'the welcome is a few words');
  });

  test('topic page: each skill says New, Getting there or Got it (no percentages, levels or red)', async ({ open, url }) => {
    const probe = await open();
    await H.load(probe, url);
    const all = await H.allSkills(probe);
    const topic = all[0].topic, [A, B, C, D] = all.filter((s) => s.topic === topic);
    const prof = {
      name: 'Mia',
      skills: {
        [A.id]: { lvl: 2, n: 10, c: 8, streak: 0, recent: [0, 1, 1, 1, 1, 1, 0, 1, 1, 1] }, // secure from practice
        [C.id]: { lvl: 1, n: 8, c: 2, streak: 0, recent: [0, 0, 0, 1, 0, 0, 1, 0] },         // stuck
      },
      diag: { skills: { [B.id]: { status: 'secure', lvl: 2, ts: 1 } } },                       // secure from a check-up only
    };
    const page = await open({ storage: { 'y4maths.v2': H.seedDB(prof) } });
    await H.load(page, url);
    await page.click('.card[data-topic="' + topic + '"]');
    const word = (s) => H.text(page, '.skill:has([data-skill="' + s.id + '"]) .mast');
    assert.strictEqual(await word(A), 'Got it');
    assert.strictEqual(await word(B), 'Got it');
    assert.strictEqual(await word(C), 'Getting there');
    assert.strictEqual(await word(D), 'New');
    assert.strictEqual(await page.locator('.skill .pill, .skill .pips').count(), 0, 'no percentage pills or level bars');
    assert.ok(!/%|Practise next|Level \d/.test(await H.text(page, '.panel')), 'no percentages, red verdicts or levels on her page');
    assert.strictEqual(await page.locator('.skill button[data-skill]').count(), all.filter((s) => s.topic === topic).length, 'every row still has its Practise button');
    // the Parent view keeps the detail
    await H.goNav(page, 'Parent view');
    assert.match(await H.text(page, '#app'), /%/, 'the Parent view still shows percentages');
  });

  test('character first: after the name she makes her character, can skip, and is not asked again', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.fill('#nm', 'Mia');
    await page.click('#nameForm button[type=submit]');
    await page.waitForSelector('#charStart');
    assert.match(await H.text(page, 'h1'), /Make your character/);
    assert.strictEqual(await page.locator('.shoptab').count(), 0, 'just the free "Me" choices, nothing to buy yet');
    assert.strictEqual(await page.locator('#back').count(), 0);
    await page.click('[data-style="2"]');
    await page.click('#charStart');
    await page.waitForSelector('.welcome h1:has-text("Hi Mia")');
    const me = await stored(page);
    assert.strictEqual(me.name, 'Mia');
    assert.strictEqual(me.avatar.look.style, 2, 'her choice was kept');
    await H.reload(page);
    assert.strictEqual(await page.locator('#charStart').count(), 0, 'not asked again');
    // later visits to My character are the normal shop
    await H.goNav(page, 'My character');
    await page.waitForSelector('.shoptab');
    assert.match(await H.text(page, 'h1'), /My character/);
  });

  test('character first: skipping the name or the character goes straight home', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('#skipName');
    await page.waitForSelector('#charSkip');
    await page.click('#charSkip');
    await page.waitForSelector('.welcome h1:has-text("Welcome")');
    assert.strictEqual(await page.locator('.hero').count(), 1);
    assert.strictEqual((await stored(page)).name, '');
  });

  test('"1 star", not "1 stars" (and "2 stars")', async ({ open, url }) => {
    for (const [n, want] of [[1, '1 star'], [2, '2 stars'], [0, '0 stars']]) {
      const page = await open();
      await H.load(page, url);
      await page.evaluate(([db]) => localStorage.setItem('y4maths.v2', db), [H.seedDB({ name: 'Mia', stars: n })]);
      await H.reload(page);
      assert.match(await H.text(page, '#nav .nme small'), new RegExp('^' + want + '\\b'), 'sidebar says ' + want);
      assert.match(await page.evaluate(() => getComputedStyle(document.querySelector('#nav .nme .sep'), '::before').content), /·/, 'the dot between stars and streak is still drawn (by CSS)');
      assert.ok(new RegExp('\\b' + want + '\\b').test(await H.text(page, '.rewardbar')), 'home says ' + want);
      await H.goNav(page, 'Trophies');
      assert.ok(new RegExp('\\b' + want + '\\b').test(await H.text(page, '.pagehead')), 'trophies says ' + want);
      await H.goNav(page, 'Parent view');
      assert.ok(new RegExp('\\b' + want + '\\b').test(await H.text(page, '#app')), 'parent view says ' + want);
      assert.ok(!/\b1 stars\b/.test(await H.text(page, '#app')), 'never "1 stars"');
    }
  });

  test('big screens: the question is big; phones keep their size', async ({ open, url }) => {
    const size = async (opts) => {
      const page = await open(opts);
      await H.load(page, url);
      await H.nameIs(page, 'Mia');
      await page.click('.card[data-topic="place"]');
      await page.click('#go');
      await page.waitForSelector('.qcard .prompt');
      return page.$eval('.qcard .prompt', (e) => parseFloat(getComputedStyle(e).fontSize));
    };
    const desk = await size();
    const phone = await size(PHONE);
    assert.ok(desk >= 36, 'on a 1280px screen the question is at least 36px, saw ' + desk);
    assert.ok(phone <= 24, 'on a phone it stays as it was, saw ' + phone);
  });

  test('big screens: the bigger pictures still fit the card at the narrowest desktop width (900px), on every skill', async ({ open, url }) => {
    const probe = await open();
    await H.load(probe, url);
    const skills = await H.allSkills(probe);
    const prof = { name: 'Sam', skills: {} };
    skills.forEach((s) => { prof.skills[s.id] = { lvl: 3, n: 0, c: 0, streak: 0, recent: [] }; });
    const page = await open({ viewport: { width: 900, height: 800 }, storage: { 'y4maths.v2': H.seedDB(prof) } });
    await H.load(page, url);
    for (const s of skills) {
      await page.evaluate((t) => document.querySelector('.card[data-topic="' + t + '"]') ? null : document.querySelector('#nav [data-go="home"]').click(), s.topic);
      await page.click('.card[data-topic="' + s.topic + '"]');
      await page.click('[data-skill="' + s.id + '"]');
      await page.waitForSelector('.qcard .prompt');
      const o = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth - window.innerWidth,
        card: document.querySelector('.qcard').scrollWidth - document.querySelector('.qcard').clientWidth,
        visual: Math.max(0, ...Array.from(document.querySelectorAll('.qcard .visual')).map((v) => v.scrollWidth - v.clientWidth)),
      }));
      assert.ok(o.page <= 0 && o.card <= 0 && o.visual <= 0, s.id + ' overflows at 900px: ' + JSON.stringify(o));
      await page.click('#quit');
      await page.waitForSelector('.welcome');
    }
  });
};

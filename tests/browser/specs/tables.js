/* The Times tables page: the map (coloured by how fast right answers are) and the 2-minute go. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const stored = (page) => page.evaluate(() => { const db = JSON.parse(localStorage.getItem('y4maths.v2')); return db.profiles[db.current]; });
/* the fact on screen, read the way a child reads it */
const fact = async (page) => {
  const [a, b] = (await page.innerText('.mtc-q')).match(/\d+/g).map(Number);
  return { a, b, key: Math.min(a, b) + 'x' + Math.max(a, b), answer: a * b };
};
const say = async (page, val) => { await page.fill('#a', String(val)); await page.press('#a', 'Enter'); };
/* answer the question on screen right, after `wait` ms of (fake) time */
const right = async (page, wait) => { const f = await fact(page); if (wait) await page.clock.fastForward(wait); await say(page, f.answer); return f; };
const cell = (page, key) => { const [a, b] = key.split('x').map(Number); return page.locator('.tmap tbody tr').nth(a - 2).locator('td').nth(b - 2); };
const bandOf = async (page, key) => ((await cell(page, key).getAttribute('class')) || '').match(/tm-(new|slow|good|fast)/)[1];
const openTables = async (page) => { await H.goNav(page, 'Times tables'); await page.waitForSelector('.tmap'); };

module.exports = (test) => {
  test('times tables: a page with the map (121 grey squares), a 2-minute go, and the 25-question check one tap away', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openTables(page);
    assert.match(await H.text(page, 'h1'), /Times tables/);
    assert.strictEqual(await page.locator('.tmap tbody td').count(), 121);
    assert.strictEqual(await page.locator('.tmap tbody td.tm-new').count(), 121, 'a new learner has no colour yet');
    assert.strictEqual(await page.locator('#goStart').count(), 1);
    assert.match(await H.text(page, '.tmap tbody tr:first-child td'), /2 times 2: Not yet/, 'squares are read out in words');
    await page.click('#checkGo');
    await page.waitForSelector('#mtcPractice');
    await page.click('#back');
    await page.waitForSelector('.tmap');
  });

  test('times tables: a right answer colours its square by how long it took; wrong answers never do', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openTables(page);
    await page.click('#goStart');
    await page.waitForSelector('.mtc-q');
    const seen = {};
    const f1 = await right(page, 0); seen[f1.key] = 'fast';            // straight away
    let f = await fact(page);
    while (seen[f.key]) { await right(page, 0); f = await fact(page); }
    await page.clock.fastForward(4500); await say(page, f.answer); seen[f.key] = 'good'; // 4.5 s: inside the check's 6 seconds
    f = await fact(page);
    while (seen[f.key]) { await right(page, 0); f = await fact(page); }
    await page.clock.fastForward(9000); await say(page, f.answer); seen[f.key] = 'slow'; // 9 s: still getting quicker
    f = await fact(page);
    while (seen[f.key]) { await right(page, 0); f = await fact(page); }
    const wrong = f.key;
    await say(page, f.answer + 1);                                      // wrong, and quick
    await page.waitForSelector('#next');
    await page.click('#next');
    await page.click('#quit');
    await page.waitForSelector('.result');
    await page.click('#home');
    await page.waitForSelector('.tmap');
    for (const k of Object.keys(seen)) assert.ok(['fast', 'good', 'slow'].includes(await bandOf(page, k)), k);
    assert.strictEqual(await bandOf(page, f1.key), 'fast');
    assert.strictEqual(await bandOf(page, Object.keys(seen).find((k) => seen[k] === 'good')), 'good');
    assert.strictEqual(await bandOf(page, Object.keys(seen).find((k) => seen[k] === 'slow')), 'slow');
    const me = await stored(page);
    if (!seen[wrong]) assert.strictEqual(await bandOf(page, wrong), 'new', 'a wrong answer does not colour the square');
    assert.strictEqual(me.mtc.facts[wrong].t, undefined, 'and no time is kept for it');
    // the square on the other side of the diagonal is the same fact, so the same colour
    const [a, b] = f1.key.split('x').map(Number);
    assert.strictEqual(await page.locator('.tmap tbody tr').nth(b - 2).locator('td').nth(a - 2).getAttribute('class'), await cell(page, f1.key).getAttribute('class'));
  });

  test('2-minute go: a wrong answer shows the answer and a trick, and the clock waits while she looks', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openTables(page);
    await page.click('#goStart');
    await page.waitForSelector('.mtc-q');
    assert.strictEqual(await H.text(page, '#goClock'), '2:00');
    const f = await fact(page);
    await say(page, f.answer + 1);
    await page.waitForSelector('#next');
    assert.match(await H.text(page, '#fb'), new RegExp(f.a + ' × ' + f.b + ' = ' + f.answer));
    assert.match(await H.text(page, '#fb'), /Memory trick/);
    const before = await H.text(page, '#goClock');
    await page.clock.fastForward(30000);
    assert.strictEqual(await H.text(page, '#goClock'), before, 'the clock does not run while she reads the answer');
    await page.click('#next');
    await page.waitForSelector('#a:not([disabled])');
    await page.clock.fastForward(30000);
    assert.notStrictEqual(await H.text(page, '#goClock'), before, 'it runs again on the next question');
  });

  test('2-minute go: it ends when the time is up, records the round, and moved squares are marked', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openTables(page);
    await page.click('#goStart');
    await page.waitForSelector('.mtc-q');
    for (let i = 0; i < 8; i++) await right(page, 0);
    await page.clock.fastForward(121000);
    await page.waitForSelector('.result');
    assert.match(await H.text(page, '.result'), /8 right/);
    assert.ok(await page.locator('.tmap td.tm-up').count() >= 1, 'squares that moved up are marked');
    assert.match(await H.text(page, '.result'), /squares? moved up/);
    const me = await stored(page);
    const last = me.mtc.history[me.mtc.history.length - 1];
    assert.deepStrictEqual([last.go, last.mode, last.score, last.total], [true, 'practice', 8, 8]);
    assert.ok(me.stars >= 1 && me.coins > 0, 'a good round earns stars and coins like any other');
    await page.click('#again');
    await page.waitForSelector('.mtc-q');
    assert.strictEqual(await H.text(page, '#goClock'), '2:00');
  });

  test('2-minute go: leaving with no answers records nothing; under half right earns no stars', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openTables(page);
    await page.click('#goStart');
    await page.waitForSelector('.mtc-q');
    await page.click('#quit');
    await page.waitForSelector('.tmap');
    assert.strictEqual((await stored(page)).mtc.history.length, 0, 'nothing answered, nothing recorded');
    await page.click('#goStart');
    await page.waitForSelector('.mtc-q');
    for (let i = 0; i < 3; i++) { const f = await fact(page); await say(page, f.answer + 1); await page.click('#next'); }
    await right(page, 0);
    await page.click('#quit');
    await page.waitForSelector('.result');
    assert.match(await H.text(page, '.result'), /No stars or coins this time/);
    assert.strictEqual((await stored(page)).stars, 0);
  });

  test('times tables: answers in the 25-question check are timed too, and the Parent view shows the map and the June note', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await H.goMtc(page);
    await page.click('#mtcPractice');
    await page.waitForSelector('.mtc-q');
    const f = await fact(page);
    await say(page, f.answer);
    const me = await stored(page);
    assert.strictEqual(me.mtc.facts[f.key].t.length, 1, 'a right answer in the check has its time kept');
    await page.click('#quit');
    await H.goNav(page, 'Parent view');
    await page.click('#mtcPanel summary');
    const panel = await H.text(page, '#mtcPanel');
    assert.match(panel, /Times tables check/);
    assert.match(panel, /squares fast/);
    assert.match(panel, /official multiplication tables check in June/);
    assert.strictEqual(await page.locator('.panel:has(.tmap) td').count() >= 121, true);
    // and it is not on her own screens
    await H.goNav(page, 'Times tables');
    assert.ok(!/June|official/.test(await H.text(page, '#app')), 'nothing about a test on her screen');
  });

  test('times tables: the map fits a 320px phone', async ({ open, url }) => {
    const page = await open({ viewport: { width: 320, height: 640 }, touch: true });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openTables(page);
    const o = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth, t: document.querySelector('.tmap').getBoundingClientRect().width, c: document.querySelector('.tmap td').getBoundingClientRect().width }));
    assert.ok(o.s <= o.w, 'no sideways scroll (' + o.s + ' > ' + o.w + ')');
    assert.ok(o.c >= 16, 'squares are big enough to see, saw ' + o.c);
    await page.click('#goStart');
    await page.waitForSelector('.mtc-q');
    assert.ok(await page.locator('.kpad').count() >= 1, 'the number pad is there on a touch screen');
    const o2 = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
    assert.ok(o2.s <= o2.w, 'the go does not scroll sideways');
  });
};

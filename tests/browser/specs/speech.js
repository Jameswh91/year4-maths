/* Read aloud. The browser's real voice cannot be heard by a test, so a stand-in records what it was asked to say. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

/* A stand-in for the browser's voice: remembers what it was asked to say and when it was stopped. */
const installVoice = (page) => page.addInitScript(() => {
  const synth = { said: [], cancelled: 0, last: null, getVoices: () => [],
    speak(u) { this.said.push({ text: u.text, rate: u.rate, lang: u.lang }); this.last = u; },
    cancel() { this.cancelled++; const u = this.last; this.last = null; if (u && u.onend) u.onend(); } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: function (text) { this.text = text; }, configurable: true });
  window.__finishSpeaking = () => { const u = synth.last; synth.last = null; if (u && u.onend) u.onend(); };
});
const said = (page) => page.evaluate(() => window.speechSynthesis.said.slice());
const cancelled = (page) => page.evaluate(() => window.speechSynthesis.cancelled);
const startPractice = async (page, topic) => { await page.click('.card[data-topic="' + (topic || 'place') + '"]'); await page.click('#go'); await page.waitForSelector('#listenBtn'); };
const prefsDB = (extra) => { const db = JSON.parse(H.seedDB({ name: 'Mia', skills: {} })); Object.assign(db.prefs, extra); return JSON.stringify(db); };

module.exports = (test) => {
  test('read aloud: the Listen button says the question in words, and Stop stops it', async ({ open, url }) => {
    const page = await open();
    await installVoice(page);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await startPractice(page, 'place');
    assert.deepStrictEqual(await said(page), [], 'nothing is read until she asks');
    assert.strictEqual(await page.getAttribute('#listenBtn', 'aria-pressed'), 'false');
    await page.click('#listenBtn');
    const [first] = await said(page);
    assert.ok(first && first.text.length > 5, 'it spoke');
    assert.strictEqual(first.lang, 'en-GB');
    assert.ok(!/[×÷−+=<>&]/.test(first.text), 'symbols are turned into words: ' + first.text);
    assert.strictEqual(await page.getAttribute('#listenBtn', 'aria-pressed'), 'true');
    assert.match(await H.text(page, '#listenBtn'), /Stop/);
    await page.click('#listenBtn');
    assert.strictEqual(await page.getAttribute('#listenBtn', 'aria-pressed'), 'false', 'pressing again stops it');
    assert.match(await H.text(page, '#listenBtn'), /Listen/);
    await page.click('#listenBtn');
    await page.evaluate(() => window.__finishSpeaking());
    assert.match(await H.text(page, '#listenBtn'), /Listen/, 'back to Listen when the voice finishes');
  });

  test('read aloud: it stops when she answers, moves on or quits', async ({ open, url }) => {
    const page = await open();
    await installVoice(page);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await startPractice(page);
    await page.click('#listenBtn');
    const before = await cancelled(page);
    await H.answer(page, true);
    assert.ok(await cancelled(page) > before, 'quiet once the answer is checked');
    assert.match(await H.text(page, '#listenBtn'), /Listen/, 'and the button says so');
    await page.click('#quit');
    assert.ok(await cancelled(page) > before);
  });

  test('read aloud: "read every question" speaks each new question, and slower speed is slower', async ({ open, url }) => {
    const db = prefsDB({ readAuto: 'on', readSpeed: 'slow' });
    const page = await open({ storage: { 'y4maths.v2': db } });
    await installVoice(page);
    await H.load(page, url);
    await startPractice(page);
    assert.strictEqual((await said(page)).length, 1, 'the first question is read without asking');
    await H.answer(page, true);
    await page.click('#next');
    await page.waitForFunction(() => window.speechSynthesis.said.length >= 2, null, { timeout: 5000 });
    const all = await said(page);
    assert.ok(all[0].rate < 0.8, 'slow rate (' + all[0].rate + ')');
    const fast = await open({ storage: { 'y4maths.v2': prefsDB({ readAuto: 'on' }) } });
    await installVoice(fast);
    await H.load(fast, url);
    await startPractice(fast);
    assert.ok((await said(fast))[0].rate > all[0].rate, 'normal is faster than slow');
  });

  test('read aloud: check-up questions have it, the times tables check does not', async ({ open, url }) => {
    const page = await open();
    await installVoice(page);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await H.goNav(page, 'Find my gaps');
    await page.click('[data-diag]');
    await page.waitForSelector('#listenBtn');
    await page.click('#listenBtn');
    assert.strictEqual((await said(page)).length, 1);
    await page.click('#quit');
    await H.goMtc(page);
    await page.click('#mtcTimed');
    await page.waitForSelector('#a, .mtc');
    assert.strictEqual(await page.locator('#listenBtn').count(), 0, 'no read aloud in the timed check');
  });

  test('read aloud: the Parent view has the settings and a sample; they are saved', async ({ open, url }) => {
    const page = await open();
    await installVoice(page);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.evaluate(() => document.querySelector('#nav [data-go="parent"]').click());
    await H.parentTab(page, 'settings');
    await page.waitForSelector('#speechTest');
    await page.click('#speechTest');
    assert.strictEqual((await said(page))[0].text, '3 times 4 equals what.');
    await page.click('[data-appearance="readAuto"][data-value="on"]');
    await page.click('[data-appearance="readSpeed"][data-value="slow"]');
    await H.reload(page);
    await page.evaluate(() => document.querySelector('#nav [data-go="parent"]').click());
    await H.parentTab(page, 'settings');
    await page.waitForSelector('#speechTest');
    assert.strictEqual(await page.getAttribute('[data-appearance="readAuto"][data-value="on"]', 'aria-pressed'), 'true');
    assert.strictEqual(await page.getAttribute('[data-appearance="readSpeed"][data-value="slow"]', 'aria-pressed'), 'true');
  });

  test('read aloud: a device with no voice shows no button and no settings, and nothing breaks', async ({ open, url }) => {
    const page = await open();
    await page.addInitScript(() => {
      Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: undefined, configurable: true });
    });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await page.waitForSelector('#flagBtn');
    assert.strictEqual(await page.locator('#listenBtn').count(), 0);
    await page.click('#quit');
    await page.evaluate(() => document.querySelector('#nav [data-go="parent"]').click());
    await H.parentTab(page, 'settings');
    await page.waitForSelector('#appearancePanel');
    assert.strictEqual(await page.locator('#speechTest, [data-appearance="readAuto"], #readAloudPanel').count(), 0);
  });

  test('read aloud: after a wrong answer Listen reads the explanation in words, never after a right one', async ({ open, url }) => {
    const page = await open();
    await installVoice(page);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await startPractice(page, 'place');
    await H.answer(page, true);
    assert.strictEqual(await page.locator('#fbListen').count(), 0, 'nothing to explain after a right answer');
    await page.click('#next');
    await H.answer(page, false);
    await page.waitForSelector('#fbListen');
    assert.strictEqual(await page.getAttribute('#fbListen', 'aria-pressed'), 'false');
    assert.deepStrictEqual(await said(page), [], 'it waits to be asked');
    await page.click('#fbListen');
    const [first] = await said(page);
    assert.match(first.text, /The answer is/, 'it reads the answer: ' + first.text);
    assert.ok(!/[×÷−+=<>&→]/.test(first.text), 'in words, no symbols: ' + first.text);
    assert.strictEqual(await page.getAttribute('#fbListen', 'aria-pressed'), 'true');
    assert.match(await H.text(page, '#fbListen'), /Stop/);
    await page.click('#fbListen');
    assert.strictEqual(await page.getAttribute('#fbListen', 'aria-pressed'), 'false', 'pressing again stops it');
    await page.click('#fbListen');
    const before = await cancelled(page);
    await page.click('#next');
    assert.ok(await cancelled(page) > before, 'quiet once she moves on');
  });

  test('read aloud: a worked place value example is read as its words, not its picture', async ({ open, url }) => {
    const page = await open();
    await installVoice(page);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    // place value more/less has worked steps (a place value chart for each); practise just that skill and miss it
    await page.click('.card[data-topic="place"]');
    await page.click('[data-skill="pv-moreless"]');
    await page.waitForSelector('#listenBtn');
    await H.answer(page, false);
    const seen = (await page.locator('.worked .wk-step').count()) > 0;
    assert.ok(seen, 'a worked example came up');
    await page.click('#fbListen');
    const [first] = await said(page);
    assert.match(first.text, /step by step/i, 'it starts with the title: ' + first.text);
    const steps = await page.locator('.worked .wk-text').allInnerTexts();
    assert.ok(steps.length >= 2);
    assert.ok(!/ones\s+tens\s+hundreds\s+thousands/.test(first.text.replace(/[,.]/g, '')), 'the chart (its column headings and counters) is not read out');
    assert.ok(!/\bO\b.*\bTh\b/.test(first.text), 'no chart headings: ' + first.text);
    assert.match(first.text, /Start with/, 'the first step is read: ' + first.text);
    assert.ok(!/place value chart/i.test(first.text), 'and not the description of the picture');
  });

  test('read aloud: a lesson page has Listen; it reads the idea, then only the steps shown so far', async ({ open, url }) => {
    const prof = { name: 'Sam', skills: {}, diag: { skills: { 'as-add': { status: 'gap', lvl: 1, ts: 1 } } } };
    const page = await open({ storage: { 'y4maths.v2': H.seedDB(prof) } });
    await installVoice(page);
    await H.load(page, url);
    await H.goNav(page, 'Find my gaps');
    await page.click('#diagLearn');
    await page.waitForSelector('#lListen');
    await page.click('#lListen');
    let all = await said(page);
    assert.match(all[0].text, /Adding with the column method/, 'the title: ' + all[0].text);
    assert.match(all[0].text, /carry/, 'and the idea');
    assert.ok(!/[×÷−+=<>&→]/.test(all[0].text), 'in words: ' + all[0].text);
    await page.click('#lNext'); // the first example, no steps yet
    await page.waitForSelector('.lkind:has-text("Example 1")');
    assert.ok(!(await page.locator('#lListen[aria-pressed="true"]').count()), 'a new page starts quiet and the button is reset');
    await page.click('#lStep'); await page.click('#lStep');
    await page.click('#lListen');
    all = await said(page);
    const two = all[all.length - 1].text;
    assert.match(two, /Example 1/);
    await page.click('#lListen'); // stop
    await page.click('#lStep');
    await page.click('#lListen');
    all = await said(page);
    assert.ok(all[all.length - 1].text.length > two.length, 'a revealed step is read too: it is read when asked, not before');
  });

  test('read aloud: no voice, no Listen on feedback or lessons', async ({ open, url }) => {
    const prof = { name: 'Sam', skills: {}, diag: { skills: { 'as-add': { status: 'gap', lvl: 1, ts: 1 } } } };
    const page = await open({ storage: { 'y4maths.v2': H.seedDB(prof) } });
    await page.addInitScript(() => {
      Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: undefined, configurable: true });
    });
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.answer(page, false);
    assert.strictEqual(await page.locator('#fbListen').count(), 0);
    await page.click('#quit');
    await H.goNav(page, 'Find my gaps');
    await page.click('#diagLearn');
    await page.waitForSelector('#lBody');
    assert.strictEqual(await page.locator('#lListen').count(), 0);
  });
};

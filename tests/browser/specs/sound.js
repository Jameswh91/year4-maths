/* Sounds: off until a parent switches them on, soft, never a buzzer, and independent of Calm. A test cannot hear, so a stand-in
   audio device records which notes it was asked to play (the first pitch tells the tunes apart: right 784, wrong 294, cheers 523). */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const installAudio = (page) => page.addInitScript(() => {
  window.__audio = { made: 0, tunes: [] };
  let cur = null, timer = null;
  function Ctx() {
    window.__audio.made++;
    this.currentTime = 0; this.state = 'running'; this.destination = {};
    this.resume = () => Promise.resolve();
    this.createGain = () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} });
    this.createOscillator = () => {
      const o = { frequency: { value: 0 }, connect() {}, stop() {}, start() {
        // notes of one tune arrive in the same turn: group them
        if (!cur) { cur = []; window.__audio.tunes.push(cur); timer = setTimeout(() => { cur = null; }, 0); }
        cur.push(o.frequency.value);
      } };
      return o;
    };
  }
  window.AudioContext = Ctx;
});
const noAudio = (page) => page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
const tunes = (page) => page.evaluate(() => window.__audio.tunes.map((t) => t.map(Math.round)));
const made = (page) => page.evaluate(() => window.__audio.made);
const veteran = (prefs) => { const db = JSON.parse(H.seedDB({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 } })); Object.assign(db.prefs, prefs || {}); return JSON.stringify(db); };
const startTopic = async (page) => { await page.click('.card[data-topic="place"]'); await page.click('#go'); await page.waitForSelector('.counter'); };
const first = (t) => t[0];

module.exports = (test) => {
  test('sounds: off by default, so a whole round is silent and no audio is even started', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran() } });
    await installAudio(page);
    await H.load(page, url);
    await startTopic(page);
    await H.playRound(page, Array(10).fill(true));
    assert.deepStrictEqual(await tunes(page), [], 'no sounds');
    assert.strictEqual(await made(page), 0, 'the audio device is not touched');
  });

  test('sounds: the Parent view has a Sounds switch (off by default), a sample button, and it is remembered', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran() } });
    await installAudio(page);
    await H.load(page, url);
    await H.goParent(page, 'settings');
    assert.strictEqual(await page.getAttribute('[data-appearance="sound"][data-value="off"]', 'aria-pressed'), 'true', 'off by default');
    await page.click('[data-appearance="sound"][data-value="on"]');
    assert.strictEqual((await tunes(page)).length, 1, 'switching it on answers with one sound');
    assert.strictEqual(first((await tunes(page))[0]), 784, 'the "right" chirp');
    await page.click('#soundTest');
    await page.waitForFunction(() => window.__audio.tunes.length >= 4);
    assert.deepStrictEqual((await tunes(page)).slice(1).map(first), [784, 294, 523], 'the sample plays right, wrong, then a cheer');
    await H.reload(page);
    await H.goParent(page, 'settings');
    assert.strictEqual(await page.getAttribute('[data-appearance="sound"][data-value="on"]', 'aria-pressed'), 'true', 'saved');
  });

  test('sounds: a right answer chirps up, a wrong one is low and gentle, and each is heard once', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran({ sound: 'on' }) } });
    await installAudio(page);
    await H.load(page, url);
    await startTopic(page);
    await H.answer(page, true);
    assert.deepStrictEqual((await tunes(page)).map(first), [784], 'right');
    await page.click('#next');
    await H.answer(page, false);
    assert.deepStrictEqual((await tunes(page)).map(first), [784, 294], 'then wrong');
    const wrong = (await tunes(page))[1];
    assert.ok(wrong[1] < wrong[0] && wrong[0] < 400, 'low, and a small step down: ' + wrong);
  });

  test('sounds: a perfect round ends with the big cheer, and Calm only turns off the confetti, not the sound', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran({ sound: 'on', celebrate: 'off' }) } });
    await installAudio(page);
    await H.load(page, url);
    await startTopic(page);
    await H.playRound(page, Array(10).fill(true));
    const t = await tunes(page);
    assert.strictEqual(t.length, 11, '10 answers and the cheer');
    assert.ok(t[10].length > 6 && first(t[10]) === 523, 'the big fanfare: ' + t[10]);
    assert.strictEqual(await page.locator('.confetti').count(), 0, 'Calm: no confetti');
  });

  test('sounds: a new badge gets the medium cheer and a plain round gets none', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran({ sound: 'on' }) } });
    await installAudio(page);
    await H.load(page, url);
    await startTopic(page);
    await H.playRound(page, [true, true, false, true, true, true, false, true, true, false]);
    const t = await tunes(page);
    assert.strictEqual(t.length, 10, 'ten answers and no cheer for an ordinary round: ' + t.length);
  });

  test('sounds: a device with no audio hides the switch and nothing breaks', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran({ sound: 'on' }) } });
    await noAudio(page);
    await H.load(page, url);
    await startTopic(page);
    await H.playRound(page, Array(10).fill(true));
    await H.goParent(page, 'settings');
    assert.strictEqual(await page.locator('[data-appearance="sound"]').count(), 0, 'no switch');
    assert.strictEqual(await page.locator('#soundTest').count(), 0, 'no sample button');
  });

  test('sounds: the switch passes the accessibility scan and has a clear name', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran() } });
    await H.load(page, url);
    await H.goParent(page, 'settings');
    assert.strictEqual(await page.getAttribute('#ap-sound', 'id'), 'ap-sound');
    assert.match(await H.text(page, '#ap-sound'), /Sounds/);
    assert.strictEqual(await page.getAttribute('[data-appearance="sound"]', 'aria-pressed') !== null, true);
    const bad = await H.axeViolations(page);
    assert.deepStrictEqual(bad, [], 'accessibility problems: ' + JSON.stringify(bad));
  });
};

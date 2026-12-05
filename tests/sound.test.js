/* Run with:  node tests/sound.test.js
   The sounds are plain data, so this checks them without a speaker: every tune exists, is short and soft, the wrong-answer sound
   is gentler than a buzzer (low and quiet), the cheers grow with the moment, and nothing plays where the device cannot. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : extra); } };
const load = () => { delete globalThis.Maths; vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'sound.js'), 'utf8'), { filename: 'sound.js' }); return globalThis.Maths.sound; };
let S = load();

chk('the five tunes exist', ['right', 'wrong', 'small', 'medium', 'big'].every((k) => S.TUNES[k] && S.TUNES[k].length), S.NAMES);
for (const name of S.NAMES) {
  const t = S.TUNES[name];
  chk(name + ': notes are in a comfortable range (200 to 2000 Hz)', t.every((x) => x.f >= 200 && x.f <= 2000), t.map((x) => x.f));
  chk(name + ': soft (no note above 0.25 before the master volume)', t.every((x) => x.g > 0 && x.g <= 0.25));
  chk(name + ': every note has a start, a length and a wave', t.every((x) => x.t >= 0 && x.d > 0 && ['sine', 'triangle'].includes(x.w)));
  chk(name + ': the master volume keeps the loudest note under 0.2', Math.max(...t.map((x) => x.g)) * S.MASTER < 0.2);
}
chk('a right answer is a quick chirp (under half a second)', S.length('right') < 0.5, S.length('right'));
chk('a wrong answer is short too (under half a second)', S.length('wrong') < 0.5, S.length('wrong'));
chk('a cheer never runs past 2 seconds', ['small', 'medium', 'big'].every((k) => S.length(k) <= 2), S.NAMES.map(S.length));
chk('the cheers grow: small < medium < big', S.length('small') < S.length('medium') && S.length('medium') < S.length('big'));
chk('right goes up, wrong goes down', S.TUNES.right[1].f > S.TUNES.right[0].f && S.TUNES.wrong[1].f < S.TUNES.wrong[0].f);
chk('wrong is lower and quieter than right (gentle, not a buzzer)', S.TUNES.wrong[0].f < S.TUNES.right[0].f && S.TUNES.wrong[0].g < S.TUNES.right[0].g);
chk('wrong stays within a tone or two (no big drop)', S.TUNES.wrong[0].f / S.TUNES.wrong[1].f < 1.3);
chk('length of an unknown tune is 0', S.length('nope') === 0);

// which celebration sizes get a sound
chk('big, medium and small each get their own tune', S.forKind('big') === 'big' && S.forKind('medium') === 'medium' && S.forKind('small') === 'small');
chk('no cheer means no sound', S.forKind(null) === null && S.forKind('x') === null && S.forKind(undefined) === null);

// nothing to play with: no AudioContext, so it says so and plays nothing
chk('in node there is no audio, so it is unsupported', S.supported() === false);
chk('playing with no audio plays nothing and does not throw', S.play('right') === 0);
chk('an unknown tune plays nothing', S.play('nope') === 0);

// a fake audio device: counts the notes it is asked for
const made = [];
class Fake {
  constructor() { this.currentTime = 1; this.state = 'suspended'; this.destination = {}; this.resumed = 0; made.push(this); }
  resume() { this.resumed++; return Promise.resolve(); }
  createOscillator() { return { frequency: {}, connect() {}, start(t) { Fake.starts.push(t); }, stop() {} }; }
  createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
}
Fake.starts = [];
globalThis.AudioContext = Fake;
S = load();
chk('with an AudioContext it is supported', S.supported() === true);
chk('nothing is made until the first sound (browsers need a tap first)', made.length === 0);
chk('a right answer schedules its notes', S.play('right') === S.TUNES.right.length);
chk('the audio context is made once and reused', made.length === 1 && S.play('wrong') === S.TUNES.wrong.length && made.length === 1);
chk('a suspended context (a locked iPad) is woken', made[0].resumed >= 1);
chk('notes start after "now", in order', Fake.starts.every((t) => t > 1));
chk('the big cheer schedules every note', S.play('big') === S.TUNES.big.length);
chk('an unknown tune still plays nothing', S.play('nope') === 0);
globalThis.document = { hidden: true };
chk('a hidden tab stays silent', S.play('right') === 0);
delete globalThis.document; delete globalThis.AudioContext;

console.log(failures ? failures + ' sound check(s) failed' : 'Sounds: all checks passed');
process.exit(failures ? 1 : 0);

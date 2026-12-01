/* "Report a problem with this question": records, a plain-text summary, and clean-up of untrusted data.
   Pure logic (no DOM) so it can be tested in node. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const F = (M.flags = {});

  F.MAX = 60;            // newest flags kept
  F.MAX_VISUAL = 12000;  // characters of picture (SVG/HTML) kept per flag
  F.REASONS = {
    answer: 'The answer looks wrong',
    unclear: 'The question is unclear',
    picture: 'The picture is wrong or unclear',
    level: 'Too easy or too hard',
    other: 'Something else',
  };

  /* HTML from a question -> readable text. Fractions become a/b and answer boxes become [ ]. */
  F.plain = function (html) {
    return String(html == null ? '' : html)
      .replace(/<span class="frac"><span>(.*?)<\/span><span>(.*?)<\/span><\/span>/g, '$1/$2')
      .replace(/<span class="box"><\/span>/g, '[ ]')
      .replace(/<br\s*\/?>/g, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ').trim();
  };

  /* What sort of picture a question has, e.g. "clock", "table" */
  F.visualKind = function (html) {
    if (!html) return '';
    const m = String(html).match(/class="viz ([a-z-]+)"/);
    if (m) return m[1];
    if (/class="picto"/.test(html)) return 'pictogram';
    if (/<table/.test(html)) return 'table';
    return 'picture';
  };

  const clean = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n) : '');
  const uidOf = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* info: { q, uid, topicTitle, skillName, level, given, answered, reason, note, answerText } */
  F.make = function (info) {
    const q = info.q || {};
    const visual = String(q.visual || '');
    return {
      id: uidOf(),
      uid: clean(String(info.uid || ''), 40),
      ts: info.ts || Date.now(),
      skill: clean(String(q.skill || ''), 40),
      skillName: clean(String(info.skillName || ''), 80),
      topic: clean(String(info.topicTitle || ''), 60),
      level: Math.max(0, Math.min(3, Math.round(Number(info.level) || 0))),
      reason: F.REASONS[info.reason] ? info.reason : 'other',
      note: clean(String(info.note || ''), 200).trim(),
      kind: clean(String(q.kind || ''), 20),
      prompt: clean(F.plain(q.prompt), 600),
      answer: clean(String(q.answer == null ? '' : q.answer), 80),
      answerText: clean(String(info.answerText || ''), 120),
      given: info.given == null ? '' : clean(String(info.given), 80),
      answered: !!info.answered,
      explain: clean(F.plain(q.explain), 700),
      visualKind: F.visualKind(visual),
      visual: visual.length <= F.MAX_VISUAL ? clean(visual, F.MAX_VISUAL) : '',
    };
  };

  /* Add a flag: flagging the same question again replaces the earlier report; only the newest MAX are kept */
  F.add = function (list, rec) {
    const out = list.filter((f) => !(rec.uid && f.uid === rec.uid));
    out.push(rec);
    return out.slice(-F.MAX);
  };

  /* Untrusted array -> clean flags (used when restoring a backup). Unknown fields are dropped. */
  F.sanitize = function (arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    arr.slice(-F.MAX).forEach((f) => {
      if (!f || typeof f !== 'object' || Array.isArray(f)) return;
      const rec = F.make({
        q: { skill: f.skill, kind: f.kind, prompt: typeof f.prompt === 'string' ? f.prompt : '', answer: f.answer, explain: typeof f.explain === 'string' ? f.explain : '', visual: typeof f.visual === 'string' ? f.visual : '' },
        uid: f.uid, ts: Number.isFinite(f.ts) ? f.ts : Date.now(), skillName: f.skillName, topicTitle: f.topic, level: f.level,
        given: f.given, answered: f.answered, reason: f.reason, note: f.note, answerText: f.answerText,
      });
      if (typeof f.id === 'string' && /^[a-z0-9]{3,30}$/i.test(f.id)) rec.id = f.id;
      out.push(rec);
    });
    return out;
  };

  /* Merge two lists, newest kept, no duplicate ids */
  F.merge = function (a, b) {
    const seen = new Set(), out = [];
    a.concat(b).forEach((f) => { if (!seen.has(f.id)) { seen.add(f.id); out.push(f); } });
    return out.sort((x, y) => x.ts - y.ts).slice(-F.MAX);
  };

  /* A readable summary to paste into a message */
  F.toText = function (flags, when) {
    const d = (when || new Date()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const lines = [`Year 4 Maths: ${flags.length} reported question${flags.length === 1 ? '' : 's'} (${d})`, ''];
    flags.forEach((f, i) => {
      lines.push(`${i + 1}. [${f.topic || '?'} > ${f.skillName || f.skill}${f.level ? ', level ' + f.level : ''}] skill id: ${f.skill}`);
      lines.push(`   Problem: ${F.REASONS[f.reason] || f.reason}${f.note ? ' | Note: ' + f.note : ''}`);
      lines.push(`   Question: ${f.prompt}${f.visualKind ? ' [picture: ' + f.visualKind + ']' : ''}`);
      lines.push(`   Expected answer: ${f.answerText || f.answer}${f.given ? '   She typed: ' + f.given : ''}${f.answered ? '' : ' (not yet answered)'}`);
      lines.push('');
    });
    return lines.join('\n').trim();
  };
})(typeof window !== 'undefined' ? window : globalThis);

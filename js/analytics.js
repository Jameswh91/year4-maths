/* Anonymous visit counting for the public site only.
 *
 * Vercel Web Analytics counts page views (how many visits, from which country, device and referring site). It sets no
 * cookies and never sees a learner's name, answers, levels or progress: this site makes no custom events, and all
 * progress stays in the browser.
 *
 * It does nothing when the page is opened from a file, from localhost or from a home-network address, so practising
 * offline makes no requests, and it respects the browser's Do Not Track setting. It is loaded last, and nothing else
 * depends on it, so if it is blocked the site works exactly as before.
 * If the site later moves to its own domain, add that hostname to PUBLIC below. */
(function () {
  'use strict';
  const PUBLIC = /\.vercel\.app$/;
  if (!/^https?:$/.test(location.protocol) || !PUBLIC.test(location.hostname)) return;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  const s = document.createElement('script');
  s.defer = true;
  s.src = '/_vercel/insights/script.js';
  document.head.appendChild(s);
})();

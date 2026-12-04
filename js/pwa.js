/* Installing and keeping the data safe: registers the offline service worker (sw.js), offers the browser's "install" prompt
 * where there is one, and asks the browser not to clear this site's storage.
 *
 * Nothing here sends anything anywhere. The service worker only saves the site's own files so it opens with no connection.
 * It needs a secure page (https or localhost), so opening index.html from a file, or from a home-network address, simply
 * carries on as before. If anything is unsupported or blocked, the site works exactly as it did. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const P = (M.pwa = {});
  let deferred = null;       // the browser's install prompt, kept until she (or a parent) chooses to use it
  let swState = 'unsupported';

  P.supported = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !!root.isSecureContext && /^https?:$/.test(root.location.protocol);

  P.register = function () {
    if (!P.supported()) return Promise.resolve(false);
    swState = 'registering';
    return navigator.serviceWorker.register('sw.js').then(() => { swState = 'ready'; return true; }, () => { swState = 'failed'; return false; });
  };

  /* Installed and opened from the home screen or app list, rather than in a browser tab */
  P.standalone = () => {
    try { return (root.matchMedia && root.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; } catch (e) { return false; }
  };

  /* iPhone and iPad have no install prompt: a parent has to use Share > Add to Home Screen. (iPadOS reports itself as a Mac with a touch screen.) */
  P.isApple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  P.canPrompt = () => !!deferred && !P.standalone();
  P.promptInstall = function () {
    if (!deferred) return Promise.resolve('unavailable');
    const d = deferred; deferred = null;
    d.prompt();
    return d.userChoice.then((c) => c.outcome, () => 'dismissed');
  };

  /* Ask the browser to keep this site's storage even when the device is short of space. Chrome and Safari decide quietly; Firefox may
     ask, so this is only called after a first finished round, never on load. Resolves to true / false / null (can't tell). */
  P.protect = function () {
    try {
      if (navigator.storage && navigator.storage.persist) return navigator.storage.persist().then((ok) => !!ok, () => null);
    } catch (e) { /* fall through */ }
    return Promise.resolve(null);
  };
  P.isProtected = function () {
    try {
      if (navigator.storage && navigator.storage.persisted) return navigator.storage.persisted().then((ok) => !!ok, () => null);
    } catch (e) { /* fall through */ }
    return Promise.resolve(null);
  };

  P.state = () => swState;

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
    root.addEventListener('appinstalled', () => { deferred = null; });
    root.addEventListener('load', () => { P.register(); });
  }
})(typeof window !== 'undefined' ? window : globalThis);

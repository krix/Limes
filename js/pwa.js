/* ============================================================
   THE LAST STRAWBERRY — PWA glue.
   Registers the service worker, offers a manual update and the
   browser install prompt. Never reloads the page by itself.
   ============================================================ */
(function (root) {
  'use strict';

  const $ = id => document.getElementById(id);
  const updateBtn = $('updateBtn');
  const installBtn = $('installBtn');

  const pwa = {
    supported: 'serviceWorker' in navigator,
    registration: null,
    updateReady: false
  };
  root.__TLS_PWA = pwa;

  let reloading = false;
  let installPrompt = null;

  function showUpdate(show) {
    pwa.updateReady = !!show;
    if (updateBtn) updateBtn.classList.toggle('is-hidden', !show);
  }

  function offerUpdate(worker) {
    if (!worker) return;
    pwa.pendingWorker = worker;
    showUpdate(true);
    if (!updateBtn || updateBtn.dataset.wired === '1') return;
    updateBtn.dataset.wired = '1';
    updateBtn.addEventListener('click', () => {
      showUpdate(false);
      reloading = true;
      try { pwa.pendingWorker.postMessage({ type: 'SKIP_WAITING' }); } catch (err) { /* ignore */ }
    });
  }

  function watchWorker(worker) {
    if (!worker) return;
    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
      offerUpdate(worker);
      return;
    }
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) {
        offerUpdate(worker);
      }
    });
  }

  function register() {
    if (!pwa.supported || !/^https?:$/.test(root.location.protocol)) return;
    navigator.serviceWorker.register('sw.js').then(registration => {
      pwa.registration = registration;

      if (navigator.serviceWorker.controller) watchWorker(registration.waiting);
      watchWorker(registration.installing);

      registration.addEventListener('updatefound', () => {
        watchWorker(registration.installing);
      });

      let lastCheck = Date.now();
      const check = () => {
        if (Date.now() - lastCheck < 10 * 60 * 1000) return;
        lastCheck = Date.now();
        registration.update().catch(() => {});
      };
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) check();
      });
    }).catch(err => {
      console.warn('[tls] service worker registration failed', err);
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!reloading) return;
      reloading = false;
      root.location.reload();
    });
  }

  function wireInstall() {
    root.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      installPrompt = event;
      if (installBtn) installBtn.hidden = false;
    });

    if (installBtn) {
      installBtn.addEventListener('click', () => {
        if (!installPrompt) {
          installBtn.hidden = true;
          return;
        }
        installBtn.hidden = true;
        installPrompt.prompt();
        const done = installPrompt.userChoice;
        installPrompt = null;
        if (done && done.catch) done.catch(() => {});
      });
    }

    root.addEventListener('appinstalled', () => {
      installPrompt = null;
      if (installBtn) installBtn.hidden = true;
    });
  }

  function start() {
    wireInstall();
    register();
  }

  if (document.readyState === 'complete') start();
  else root.addEventListener('load', start, { once: true });
})(window);

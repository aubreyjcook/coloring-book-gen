/* ============================================================
   Coloring Page Studio — consent-gated AdSense loader
   ------------------------------------------------------------
   - Shows a consent banner on first visit (GDPR / ePrivacy).
   - Loads AdSense only after the visitor accepts.
   - Does nothing while adsenseClient is the ca-pub-XXX...X
     placeholder, so the site works perfectly before you have
     an approved AdSense account.

   NOTE: this lightweight banner is a starting point. If you
   serve visitors from the EEA/UK with personalized ads, Google
   requires a certified CMP (see README.md → AdSense checklist).
   ============================================================ */
(function () {
  'use strict';

  var CFG = window.CBG_CONFIG || {};
  var KEY = 'cbg_consent_v1';
  var banner = document.getElementById('consent-banner');

  /* Resolve the client id: config first, then the first <ins> tag. */
  var client = (CFG.adsenseClient || '').trim();
  if (/x{4,}/i.test(client)) client = '';
  if (!client) {
    var firstIns = document.querySelector('ins.adsbygoogle');
    if (firstIns && firstIns.dataset.adClient && !/x{4,}/i.test(firstIns.dataset.adClient)) {
      client = firstIns.dataset.adClient;
    }
  }

  var loaded = false;

  function loadAds() {
    if (loaded || !client) return;
    loaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
    s.onerror = function () {
      if (window.console) console.warn('AdSense script could not be loaded.');
    };
    document.head.appendChild(s);
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) { /* ignore */ }
  }

  var stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) { /* ignore */ }

  if (stored === 'accepted') {
    loadAds();
  } else if (stored !== 'declined' && banner) {
    banner.hidden = false;
    var accept = document.getElementById('consent-accept');
    var decline = document.getElementById('consent-decline');
    if (accept) {
      accept.addEventListener('click', function () {
        try { localStorage.setItem(KEY, 'accepted'); } catch (e) { /* ignore */ }
        banner.hidden = true;
        loadAds();
      });
    }
    if (decline) {
      decline.addEventListener('click', function () {
        try { localStorage.setItem(KEY, 'declined'); } catch (e) { /* ignore */ }
        banner.hidden = true;
      });
    }
  }

  if (!client && window.console) {
    console.info(
      '%cColoring Page Studio: AdSense client ID is still a placeholder. ' +
      'Replace "ca-pub-XXXXXXXXXXXXXXXX" in index.html to enable ads.',
      'color:#6d4aff'
    );
  }
})();

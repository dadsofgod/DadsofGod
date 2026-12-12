/* First-visit homepage intro. Runs from the document head so the overlay
   can be up before first paint. No-JS visitors never get dog-intro-on,
   and the overlay stays display:none. */
(function () {
  var KEY = 'dogIntroSeen';
  var SAFETY_MS = 4500;

  function storageGet() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return '1';
    }
  }

  function storageSet() {
    try {
      localStorage.setItem(KEY, '1');
    } catch (e) {}
  }

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function skipQuery() {
    var search = location.search;
    if (!search || search.length < 2) return false;
    var parts = search.substring(1).split('&');
    var i, key;
    for (i = 0; i < parts.length; i++) {
      key = parts[i].split('=')[0];
      if (!key) continue;
      try {
        key = decodeURIComponent(key.replace(/\+/g, ' '));
      } catch (e) {}
      if (key.toLowerCase() === 'skipintro') return true;
    }
    return false;
  }

  function onHomepage() {
    var path = location.pathname || '/';
    return path === '/' || /\/index\.html$/i.test(path);
  }

  if (!onHomepage() || location.hash || skipQuery() || reducedMotion() || storageGet() === '1') {
    return;
  }

  document.documentElement.classList.add('dog-intro-on');
  storageSet();

  var preload = document.createElement('link');
  preload.rel = 'preload';
  preload.as = 'image';
  preload.href = 'logo.png';
  document.head.appendChild(preload);

  var finished = false;
  var started = false;
  var prepped = false;
  var safetyTimer = 0;
  var hiddenNodes = [];

  function pageFocus() {
    var page = document.querySelector('header') || document.body;
    if (page && page !== document.body && !page.hasAttribute('tabindex')) {
      page.setAttribute('tabindex', '-1');
      page.addEventListener('blur', function dropTabindex() {
        page.removeEventListener('blur', dropTabindex);
        if (page.getAttribute('tabindex') === '-1') page.removeAttribute('tabindex');
      });
    }
    if (page && page.focus) {
      try {
        page.focus({ preventScroll: true });
      } catch (e) {
        try { page.focus(); } catch (err) {}
      }
    }
  }

  function unlockScroll() {
    var root = document.documentElement;
    root.classList.remove('dog-intro-lock');
    root.classList.remove('dog-intro-on');
    root.style.paddingRight = '';
  }

  function finish() {
    var overlay, i;
    if (finished) return;
    finished = true;
    if (safetyTimer) clearTimeout(safetyTimer);
    document.removeEventListener('keydown', onKey, true);
    overlay = document.getElementById('dog-intro');
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    for (i = 0; i < hiddenNodes.length; i++) hiddenNodes[i].removeAttribute('aria-hidden');
    hiddenNodes.length = 0;
    unlockScroll();
    pageFocus();
  }

  function onKey(e) {
    var overlay = document.getElementById('dog-intro');
    var skip;
    if (!overlay) return;
    if (e.key === 'Escape' || e.key === 'Esc') {
      e.preventDefault();
      e.stopPropagation();
      finish();
      return;
    }
    if (e.key === 'Tab') {
      skip = overlay.querySelector('.dog-intro-skip');
      if (skip) {
        e.preventDefault();
        skip.focus();
      }
      return;
    }
    if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'PageUp' || e.key === 'PageDown' || e.key === 'Home' || e.key === 'End') {
      skip = overlay.querySelector('.dog-intro-skip');
      if ((e.key === ' ' || e.key === 'Spacebar') && skip && document.activeElement === skip) return;
      e.preventDefault();
    }
  }

  function lockScroll() {
    var doc = document.documentElement;
    var bar = window.innerWidth - doc.clientWidth;
    if (bar > 0) doc.style.paddingRight = bar + 'px';
    doc.classList.add('dog-intro-lock');
  }

  function begin(overlay) {
    if (started || finished) return;
    started = true;
    overlay.classList.add('is-playing');
    safetyTimer = setTimeout(finish, SAFETY_MS);
  }

  /* Drop the flat near-black matte so the shield can spin and glow
     without a rectangle. The pixels are still logo.png. */
  function knockout(img) {
    var canvas = document.createElement('canvas');
    var w = img.naturalWidth;
    var h = img.naturalHeight;
    var ctx, imageData, px, i, n, glow;
    if (!w || !h) return false;
    canvas.width = w;
    canvas.height = h;
    canvas.className = img.className;
    canvas.setAttribute('aria-hidden', 'true');
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, w, h);
    try {
      imageData = ctx.getImageData(0, 0, w, h);
    } catch (e) {
      return false;
    }
    px = imageData.data;
    i = 0;
    n = px.length;
    while (i < n) {
      glow = px[i] > px[i + 1] ? px[i] : px[i + 1];
      if (glow <= 42) px[i + 3] = 0;
      else if (glow >= 150) px[i + 3] = 255;
      else px[i + 3] = ((glow - 42) * 255 / 108) | 0;
      i += 4;
    }
    ctx.putImageData(imageData, 0, 0);
    img.parentNode.replaceChild(canvas, img);
    return true;
  }

  function arm() {
    var overlay = document.getElementById('dog-intro');
    var kids, i, skip, img, fallback;

    if (!overlay) {
      unlockScroll();
      return;
    }

    lockScroll();
    kids = document.body.children;
    for (i = 0; i < kids.length; i++) {
      if (kids[i] === overlay) continue;
      if (!kids[i].hasAttribute('aria-hidden')) {
        kids[i].setAttribute('aria-hidden', 'true');
        hiddenNodes.push(kids[i]);
      }
    }

    document.addEventListener('keydown', onKey, true);
    overlay.addEventListener('click', function () { finish(); });
    overlay.addEventListener('animationend', function (e) {
      if (e.target !== overlay) return;
      if (e.animationName === 'dog-intro-exit') finish();
    });

    skip = overlay.querySelector('.dog-intro-skip');
    if (skip) {
      try { skip.focus({ preventScroll: true }); }
      catch (err) { skip.focus(); }
    }

    img = document.createElement('img');
    img.className = 'dog-intro-logo';
    img.alt = '';
    img.width = 1058;
    img.height = 771;
    img.draggable = false;
    img.setAttribute('aria-hidden', 'true');
    img.src = 'logo.png';
    overlay.querySelector('.dog-intro-spin').appendChild(img);
    fallback = setTimeout(function () { begin(overlay); }, 900);

    function ready() {
      if (prepped || finished) return;
      prepped = true;
      clearTimeout(fallback);
      if (img && img.parentNode && img.naturalWidth) {
        try {
          if (!knockout(img)) overlay.classList.add('is-matte');
        } catch (e) {
          overlay.classList.add('is-matte');
        }
      } else {
        overlay.classList.add('is-matte');
      }
      begin(overlay);
    }

    if (!img) {
      ready();
      return;
    }
    if (img.complete && img.naturalWidth) ready();
    else {
      img.addEventListener('load', ready);
      img.addEventListener('error', ready);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm);
  else arm();
})();

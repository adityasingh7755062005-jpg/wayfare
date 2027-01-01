/* FILE: theme.js - dark/light theme switch + the circular login button.
   LOADED BY: wayfare-new/index.html, places.html, Destination.html (and register.html, which points at a path that does not exist).
   STYLES FOR THE BUTTONS: css/theme.css (sections 7 and 8).
*/
/* ======================================================================
   WAYFARE — Theme switch (dark / light)
   Include in <head> WITHOUT defer so the saved theme is applied before the
   first paint (no flash of the wrong colours).

   - Remembers the choice in localStorage ("wayfare-theme")
   - Defaults to dark (the site's original look) until the user chooses
   - Adds the toggle button to .nav-cta, or a floating one if no nav exists
   - Keeps every page / iframe in sync (storage event + postMessage)
   ====================================================================== */
(function(){
  'use strict';

  // localStorage key where the chosen theme is remembered (dark/light). 404.html reads the same key.
  var KEY  = 'wayfare-theme';
  var root = document.documentElement;
  // Browser toolbar colour per theme (the <meta name="theme-color"> tag). CHANGE: these two colours if you restyle the background.
  var META = { dark: '#08090b', light: '#f6f2ea' };

  // Reads the saved theme. Returns null if nothing saved (or storage is blocked).
  function readSaved(){
    try { var v = localStorage.getItem(KEY); return (v === 'light' || v === 'dark') ? v : null; }
    catch(e){ return null; }
  }
  // Saves the theme so the next visit/page opens in the same theme.
  function save(t){
    try { localStorage.setItem(KEY, t); } catch(e){}
  }

  // Returns the theme currently on the page: 'light' or 'dark'.
  function current(){
    return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  /* opts: animate (cross-fade), persist (save), broadcast (tell other frames) */
  // SWITCHES THE THEME: sets <html data-theme="..."> (theme.css and styles.css react to that),
  // updates the toolbar colour and the toggle button's label.
  function apply(theme, opts){
    opts = opts || {};
    theme = theme === 'light' ? 'light' : 'dark';

    if (opts.animate){
      root.classList.add('theme-anim');
      window.setTimeout(function(){ root.classList.remove('theme-anim'); }, 520);
    }

    root.setAttribute('data-theme', theme);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', META[theme]);

    var btns = document.querySelectorAll('.theme-toggle');
    for (var i = 0; i < btns.length; i++){
      btns[i].setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
      btns[i].setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
      btns[i].setAttribute('title',      theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    }

    if (opts.persist) save(theme);
    if (opts.broadcast) broadcast(theme);
  }

  /* ---------- keep parent / child frames in sync ---------- */
  // Tells the parent page and any iframes about the new theme so every frame switches together.
  function broadcast(theme){
    var msg = { type: 'wayfare-theme', theme: theme };
    try { if (window.parent && window.parent !== window) window.parent.postMessage(msg, '*'); } catch(e){}
    var frames = document.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++){
      try { frames[i].contentWindow.postMessage(msg, '*'); } catch(e){}
    }
  }

  // Another frame told us the theme changed -> apply it here too.
  window.addEventListener('message', function(e){
    var d = e.data;
    if (d && d.type === 'wayfare-theme' && (d.theme === 'light' || d.theme === 'dark')){
      if (d.theme !== current()) apply(d.theme, { animate: true, persist: true });
    }
  });

  /* another tab / frame on the same origin changed it */
  // Another browser tab changed the theme -> follow it.
  window.addEventListener('storage', function(e){
    if (e.key === KEY && (e.newValue === 'light' || e.newValue === 'dark') && e.newValue !== current()){
      apply(e.newValue, { animate: true });
    }
  });

  /* ---------- first paint: apply the saved theme immediately ---------- */
  // FIRST PAINT: apply the saved theme at once. CHANGE: 'dark' = default theme for first-time visitors (use 'light' for light).
  apply(readSaved() || 'dark');

  /* ---------- the button ---------- */
  // The sun + moon icons drawn inside the toggle button (CSS in theme.css shows the right one).
  var SVG =
    '<svg class="ico-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/>' +
      '<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
    '<svg class="ico-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

  /* ---------- the circular login button (sits right next to the theme toggle) ---------- */
  // The little person icon inside the circular LOGIN button.
  var USER_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/>' +
      '<path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg>';

  // CREATES the circular login button (class .login-toggle) and puts it right after the theme toggle.
  // Styles for it: theme.css, section 8.
  function mountLoginButton(slot, themeBtn){
    if (document.querySelector('.login-toggle')) return;

    var lb = document.createElement('button');
    lb.type = 'button';
    lb.className = 'login-toggle';
    lb.setAttribute('aria-label', 'Log in');
    lb.setAttribute('title', 'Log in');
    lb.innerHTML = USER_SVG;
    lb.addEventListener('click', function(){
      // If this page is inside transition.html (iframe), ask that page to show the login screen.
      // Otherwise (page opened alone) jump to transition.html#login.
      if (window.parent && window.parent !== window){
        window.parent.postMessage('showLogin', '*');      // transition.html shows the login page
      } else {
        window.location.href = '../transition.html#login'; // page opened on its own
      }
    });

    // Placement: login button goes right AFTER the theme button inside .nav-cta.
    slot.insertBefore(lb, themeBtn.nextSibling);
  }

  // CREATES the theme toggle button. It goes into the nav (.nav-cta) when the page has one;
  // pages without a nav get a floating button in the top-right corner.
  function mountButton(){
    if (document.querySelector('.theme-toggle')) return;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle';
    btn.innerHTML = SVG;
    btn.addEventListener('click', function(){
      apply(current() === 'light' ? 'dark' : 'light', { animate: true, persist: true, broadcast: true });
    });

    // Find the nav's right-hand area.
    var slot = document.querySelector('.nav-cta');
    if (slot){
      slot.insertBefore(btn, slot.firstChild);
      mountLoginButton(slot, btn);
    } else {
      btn.classList.add('floating');
      document.body.appendChild(btn);
    }
    apply(current());               // refresh aria-label / title on the new button
  }

  /* mark pages that have a dark hero photo behind the nav (home + destination pages) */
  // Adds class 'has-hero' to <html> on pages with a big hero photo, so theme.css keeps the nav text bright over the photo.
  function markHero(){
    if (document.querySelector('.hero, .dest-hero')) root.classList.add('has-hero');
  }

  // Run the setup once the page is ready (immediately if it already is).
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){ markHero(); mountButton(); });
  } else { markHero(); mountButton(); }

  /* tiny public hook, e.g. window.WayfareTheme.set('light') */
  // Small public helper: WayfareTheme.get() / WayfareTheme.set('light') work from the browser console.
  window.WayfareTheme = {
    get: current,
    set: function(t){ apply(t, { animate: true, persist: true, broadcast: true }); }
  };
})();
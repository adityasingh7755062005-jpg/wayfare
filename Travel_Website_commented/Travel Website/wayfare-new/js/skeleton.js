/* ======================================================================
   WAYFARE — skeleton loading screen: hide logic
   The skeleton markup + styles already exist in each page (see
   css/skeleton.css). This script just fades it out once the page has
   fully loaded, then removes it from the DOM.
   ====================================================================== */
(function(){
  'use strict';

  // Find the grey placeholder screen (the <div id="skeleton"> at the top of each page). No skeleton on the page = do nothing.
  var el = document.getElementById('skeleton');
  if (!el) return;

  // Makes sure hide() only runs once.
  var done = false;
  // Fade the skeleton out, then delete it from the page.
  function hide(){
    if (done) return;
    done = true;
    el.classList.add('skel--done');                 // CSS fades it out (.45s)
    // 700 ms = wait for the CSS fade (.45s) to finish before removing the element.
    setTimeout(function(){
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 700);
  }

  // Hide as soon as the whole page (images, fonts) has finished loading.
  if (document.readyState === 'complete') hide();
  else window.addEventListener('load', hide);

  // Never leave people staring at placeholders: after 10 s show whatever has loaded.
  // CHANGE: 10000 = 10 seconds. After this long the skeleton disappears even if the page is still loading.
  setTimeout(hide, 10000);
})();

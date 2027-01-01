/* NOTE: this file is NOT included by any page right now (nothing loads js/auth-guard.js), so it has no effect yet.
   To use it, add <script src="js/auth-guard.js"></script> to the <head> of any page that requires login.
*/
/**
 * auth-guard.js
 * Add <script src="js/auth-guard.js"></script> to the <head>
 * of any page that requires login (e.g. your plan page).
 */
(function(){
  // Read the saved account (key 'wayfare-user') from the browser's localStorage.
  var user = {};
  try{ user = JSON.parse(localStorage.getItem('wayfare-user') || '{}'); }catch(e){}

  // Rule 1: never registered -> go to the register page.
  if(!user || !user.registered){
    // Never registered — go sign up first
    // CHECK: this path is relative to the page that loads the script. 'register.html' lives in the MAIN folder,
    // so from wayfare-new/ it would need '../register.html'.
    window.location.replace('register.html');
  // Rule 2: registered but not logged in -> go to the login page.
  } else if(!user.loggedIn){
    // Registered but not logged in
    // CHECK: there is no login.html file in the project - the login page is login/index.html (shown through transition.html#login).
    window.location.replace('login.html');
  }
  // loggedIn === true → page loads normally
})();
/* FILE: wayfare-new/js/scripts.js  -  the main script for index.html, places.html and Destination.html.
   Each part first checks that its elements exist, so one file can safely serve all three pages.
   PARTS IN ORDER: nav + scroll effects, hero parallax, scroll reveal, hero search, TRIP PLANNER (data + steps + summary),
   contact form, TERRAIN / PLACES data (places.html), per-place DETAILS, Destination page.
   WHERE THE CONTENT LIVES (change things here): DATA (planner), TERRAIN_META + TERRAIN_PLACES (places lists), DESTINATION_DETAILS (place pages).
   TIP: search for CHANGE: for safe-to-edit values, CHECK: for things worth fixing later.
*/
/* ===================== WAYFARE — interaction layer ===================== */
(function(){
  'use strict';

  /* ---------- Nav: scroll state + mobile menu ---------- */
  // Grab the page elements used by the nav and scroll code (each id exists in index.html).
  var nav = document.getElementById('mainNav');
  var toggle = document.getElementById('navToggle');
  var mobileMenu = document.getElementById('mobileMenu');
  var fab = document.getElementById('fab');
  var scrollCue = document.querySelector('.scroll-cue');

  // Scroll position is stored here and handled once per animation frame (keeps scrolling smooth).
  var latestScrollY = 0;
  var scrollTicking = false;

  // Runs while scrolling:
  //  - nav gets the dark 'scrolled' background after 40px
  //  - the floating round button (fab) appears after 500px
  //  - the 'Scroll' hint fades out after 120px
  //  - the hero photo moves (parallax)
  // CHANGE: the numbers 40 / 500 / 120 to move those trigger points.
  function applyScrollState(y){
    if (nav) nav.classList.toggle('scrolled', y > 40);
    if (fab) fab.classList.toggle('show', y > 500);
    if (scrollCue) scrollCue.style.opacity = y > 120 ? '0' : '1';
    parallaxHero(y);
  }

  // Throttles scroll events so the page doesn't do extra work.
  function onScroll(){
    latestScrollY = window.scrollY || window.pageYOffset;
    if (!scrollTicking){
      scrollTicking = true;
      window.requestAnimationFrame(function(){
        applyScrollState(latestScrollY);
        scrollTicking = false;
      });
    }
  }
  // Start listening for scrolling.
  document.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // MOBILE MENU: the hamburger button opens/closes it, locks page scrolling while it is open,
  // and clicking any menu link closes it again.
  if (toggle && mobileMenu){
    toggle.addEventListener('click', function(){
      var open = mobileMenu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.style.overflow = open ? 'hidden' : '';
    });
    mobileMenu.querySelectorAll('a').forEach(function(a){
      a.addEventListener('click', function(){
        mobileMenu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
      });
    });
  }

  /* ---------- Hero parallax (scroll + mouse) ---------- */
  // HERO PARALLAX: the hero photo drifts slowly when you scroll and follows the mouse a little.
  var heroMedia = document.getElementById('heroMedia');
  var hero = document.getElementById('hero');
  var heroImg = heroMedia ? heroMedia.querySelector('img') : null;
  var mx = 0, my = 0;
  var heroRect = null;
  var heroHeight = 0;

  // Measures the hero size (also repeated when the window is resized).
  function measureHero(){
    if (!hero) return;
    heroRect = hero.getBoundingClientRect();
    heroHeight = hero.offsetHeight;
  }
  measureHero();
  window.addEventListener('resize', measureHero, { passive: true });

  function parallaxHero(y){
    if (!heroImg || !hero) return;
    if (y > heroHeight) return;
    // CHANGE: 0.35 = how fast the photo moves compared to scrolling (0 = still, 1 = same speed).
    var shift = y * 0.35;
    heroImg.style.transform = 'translate3d(' + mx + 'px,' + (shift + my) + 'px,0) scale(1.12)';
  }

  if (hero){
    var mouseTicking = false;
    hero.addEventListener('mousemove', function(e){
      if (!heroRect) measureHero();
      var px = (e.clientX - heroRect.left) / heroRect.width - 0.5;
      var py = (e.clientY - heroRect.top) / heroRect.height - 0.5;
      // CHANGE: 18 = how many pixels the photo moves with the mouse (0 = no mouse effect).
      mx = px * 18;
      my = py * 18;
      if (!mouseTicking){
        mouseTicking = true;
        window.requestAnimationFrame(function(){
          parallaxHero(latestScrollY);
          mouseTicking = false;
        });
      }
    }, { passive: true });
  }

  /* ---------- Reveal on scroll ---------- */
  // SCROLL ANIMATIONS: every element with class 'reveal' or 'reveal-scale' fades in once when it enters the screen
  // (the CSS for this is the REVEAL section in styles.css).
  var revealEls = document.querySelectorAll('.reveal, .reveal-scale');
  if ('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (entry.isIntersecting){
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    // CHANGE: 0.14 = how much of the element must be visible (14%) before it appears; -60px = starts slightly later.
    }, { threshold: 0.14, rootMargin: '0px 0px -60px 0px' });
    revealEls.forEach(function(el){ io.observe(el); });
  // Very old browsers without IntersectionObserver: just show everything.
  } else {
    revealEls.forEach(function(el){ el.classList.add('in'); });
  }

  /* ---------- Hero search (scrolls to planner, seeds country if matched) ---------- */
  // HERO SEARCH BOX: choosing a destination and pressing Search pre-selects that country in the planner and scrolls down to it.
  // (index.html also has a login check on this form - see the bottom of that file.)
  var heroSearch = document.getElementById('heroSearch');
  if (heroSearch){
    heroSearch.addEventListener('submit', function(e){
      e.preventDefault();
      var dest = document.getElementById('hsTo').value;
      // CHANGE: left side = text of the Destination dropdown (index.html #hsTo), right side = country key in DATA below.
      var map = { 'Paris, France':'france', 'Maldives':'maldives', 'Swiss Alps':'switzerland', 'Bali, Indonesia':'indonesia', 'Dubai, UAE':'uae', 'Kerala, India':'india' };
      if (map[dest]) selectCountry(map[dest]);
      document.getElementById('journey').scrollIntoView({ behavior: 'smooth' });
    });
  }

  /* ======================================================================
     INTERACTIVE PLANNER
     ====================================================================== */
  // PLANNER DATA - everything the 6-step planner offers.
  // STRUCTURE of one country: name, flag, code (used in the trip code), cities[ {id, name, sub} ], hotels{ cityId: [ {name, img, price per night} ] }, activities[ text ].
  // TO ADD A COUNTRY: copy one country block, change the key + details, and make each hotels key equal to a city id.
  // CHANGE: prices are in rupees per night (hotels).
  var DATA = {
    // Country 1: France (key 'france').
    france: {
      name: 'France', flag: '🇫🇷', code: 'FR',
      // Cities shown in step 2. 'id' links to the hotels list below; 'sub' is the small grey text.
      cities: [
        { id: 'paris', name: 'Paris', sub: 'Île-de-France' },
        { id: 'nice', name: 'Nice', sub: 'French Riviera' }
      ],
      // Hotels shown in step 3, grouped by city id. price = rupees per night.
      hotels: {
        paris: [
          { name: 'Le Marais Boutique', img: 'assets/img/destinations/paris.jpg', price: 8200 },
          { name: 'Seine View Suites', img: 'assets/img/destinations/paris.jpg', price: 14500 },
          { name: 'Montmartre Atelier', img: 'assets/img/destinations/paris.jpg', price: 6100 }
        ],
        nice: [
          { name: 'Riviera Bay Hotel', img: 'assets/img/destinations/paris.jpg', price: 9600 },
          { name: 'Vieux Nice Loft', img: 'assets/img/destinations/paris.jpg', price: 5400 }
        ]
      },
      // Activities shown in step 4 (the visitor can pick several).
      activities: ['Louvre & art walk', 'Seine river cruise', 'Café + pastry trail', 'Versailles day trip', 'Riviera coastal drive', 'Wine tasting evening']
    },
    // Country 2: Switzerland.
    switzerland: {
      name: 'Switzerland', flag: '🇨🇭', code: 'CH',
      cities: [
        { id: 'zermatt', name: 'Zermatt', sub: 'Valais Alps' },
        { id: 'lucerne', name: 'Lucerne', sub: 'Central Switzerland' }
      ],
      hotels: {
        zermatt: [
          { name: 'Matterhorn Lodge', img: 'assets/img/destinations/swiss.jpg', price: 16200 },
          { name: 'Alpine Chalet Suites', img: 'assets/img/destinations/swiss.jpg', price: 11800 },
          { name: 'Peak View Inn', img: 'assets/img/destinations/swiss.jpg', price: 8900 }
        ],
        lucerne: [
          { name: 'Lakeside Lucerne', img: 'assets/img/destinations/swiss.jpg', price: 10400 },
          { name: 'Old Town Chalet', img: 'assets/img/destinations/swiss.jpg', price: 7300 }
        ]
      },
      activities: ['Glacier Express ride', 'Cable car to the summit', 'Lake steamer cruise', 'Fondue evening', 'Alpine hiking trail', 'Old town walking tour']
    },
    // Country 3: Indonesia.
    indonesia: {
      name: 'Indonesia', flag: '🇮🇩', code: 'ID',
      cities: [
        { id: 'ubud', name: 'Ubud', sub: 'Rice terraces & temples' },
        { id: 'seminyak', name: 'Seminyak', sub: 'Beach & surf' }
      ],
      hotels: {
        ubud: [
          { name: 'Rice Terrace Villas', img: 'assets/img/destinations/bali.jpg', price: 5200 },
          { name: 'Jungle Canopy Retreat', img: 'assets/img/destinations/bali.jpg', price: 8100 },
          { name: 'Ubud Heritage Stay', img: 'assets/img/destinations/bali.jpg', price: 3600 }
        ],
        seminyak: [
          { name: 'Seminyak Beach Resort', img: 'assets/img/destinations/bali.jpg', price: 9400 },
          { name: 'Sunset Surf Villas', img: 'assets/img/destinations/bali.jpg', price: 6700 }
        ]
      },
      activities: ['Temple ceremony visit', 'Rice terrace trek', 'Surf lesson', 'Beach club sunset', 'Balinese cooking class', 'Waterfall day trip']
    },
    // Country 4: United Arab Emirates.
    uae: {
      name: 'United Arab Emirates', flag: '🇦🇪', code: 'AE',
      cities: [
        { id: 'dubai', name: 'Dubai', sub: 'Skyline & desert' },
        { id: 'abudhabi', name: 'Abu Dhabi', sub: 'Culture & coast' }
      ],
      hotels: {
        dubai: [
          { name: 'Downtown Skyline Hotel', img: 'assets/img/destinations/dubai.jpg', price: 12300 },
          { name: 'Marina Bay Suites', img: 'assets/img/destinations/dubai.jpg', price: 8800 },
          { name: 'Old Dubai Courtyard', img: 'assets/img/destinations/dubai.jpg', price: 5500 }
        ],
        abudhabi: [
          { name: 'Corniche View Hotel', img: 'assets/img/destinations/dubai.jpg', price: 9900 },
          { name: 'Desert Edge Resort', img: 'assets/img/destinations/dubai.jpg', price: 7200 }
        ]
      },
      activities: ['Desert safari + dinner', 'Burj Khalifa observation deck', 'Old Dubai souk walk', 'Yacht marina cruise', 'Louvre Abu Dhabi visit', 'Dune bashing']
    },
    // Country 5: Maldives.
    maldives: {
      name: 'Maldives', flag: '🇲🇻', code: 'MV',
      cities: [
        { id: 'male', name: 'Malé Atoll', sub: 'Overwater villas' },
        { id: 'ari', name: 'Ari Atoll', sub: 'Reefs & diving' }
      ],
      hotels: {
        male: [
          { name: 'Overwater Lagoon Villas', img: 'assets/img/destinations/maldives.jpg', price: 22000 },
          { name: 'Coral Reef Bungalows', img: 'assets/img/destinations/maldives.jpg', price: 15600 }
        ],
        ari: [
          { name: 'Whale Shark Point Resort', img: 'assets/img/destinations/maldives.jpg', price: 18400 },
          { name: 'Ari Reef Retreat', img: 'assets/img/destinations/maldives.jpg', price: 12900 }
        ]
      },
      activities: ['Snorkeling reef tour', 'Sunset dolphin cruise', 'Private sandbank picnic', 'Scuba diving session', 'Overwater spa evening']
    },
    // Country 6: India.
    india: {
      name: 'India', flag: '🇮🇳', code: 'IN',
      cities: [
        { id: 'alleppey', name: 'Alleppey', sub: 'Backwaters' },
        { id: 'munnar', name: 'Munnar', sub: 'Tea hills' }
      ],
      hotels: {
        alleppey: [
          // CHECK: image path 'destinations/kerala.jpg' - the real file is Kerala.jpg (capital K). Fine on Windows, broken on most web hosts.
          { name: 'Houseboat Heritage Stay', img: 'assets/img/destinations/kerala.jpg', price: 6800 },
          { name: 'Backwater Garden Resort', img: 'assets/img/destinations/kerala.jpg', price: 4200 }
        ],
        munnar: [
          { name: 'Tea Estate Bungalow', img: 'assets/img/destinations/kerala.jpg', price: 5100 },
          { name: 'Misty Hills Resort', img: 'assets/img/destinations/kerala.jpg', price: 3400 }
        ]
      },
      activities: ['Houseboat backwater cruise', 'Tea plantation trek', 'Ayurvedic spa session', 'Spice garden tour', 'Kathakali dance evening']
    }
  };

  // CHANGE: multiplies the flight cost for each budget tier (saver 0.7 ... luxury 1.9). Used in the summary total.
  var TIER_MULT = { saver: 0.7, comfort: 1, premium: 1.35, luxury: 1.9 };
  // Names shown for each tier.
  var TIER_LABEL = { saver: 'Saver', comfort: 'Comfort', premium: 'Premium', luxury: 'Luxury' };

  // WHAT THE VISITOR HAS CHOSEN so far (country, city, hotel index, activities, budget and tier). 'Start Over' resets it.
  var state = { country: null, city: null, hotel: null, activities: [], budget: 80000, tier: 'comfort' };
  // Which of the 6 steps is showing (0-5).
  var currentStep = 0;
  // CHANGE only if you add/remove a step in index.html (and the rail buttons).
  var TOTAL_STEPS = 6;

  // Step indicator buttons, step lines, step panels, Back/Continue buttons and the 4 card grids.
  var railSteps = document.querySelectorAll('.rail-step');
  var railLines = document.querySelectorAll('.rail-line');
  var stepPanels = document.querySelectorAll('.p-step');
  var prevBtn = document.getElementById('prevStep');
  var nextBtn = document.getElementById('nextStep');
  var countryGrid = document.getElementById('countryGrid');
  var cityGrid = document.getElementById('cityGrid');
  var hotelGrid = document.getElementById('hotelGrid');
  var activityGrid = document.getElementById('activityGrid');

  // Formats a number as rupees with Indian commas, e.g. 80000 -> ₹80,000.
  function fmtINR(n){
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }

  // STEP 1: draws one card per country in DATA. Clicking a card calls selectCountry().
  function renderCountries(){
    if (!countryGrid) return;
    countryGrid.innerHTML = '';
    Object.keys(DATA).forEach(function(key){
      var c = DATA[key];
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'choice-card' + (state.country === key ? ' selected' : '');
      el.innerHTML = '<span class="cc-check"></span><span class="cc-flag">' + c.flag + '</span><span class="cc-name">' + c.name + '</span><span class="cc-sub">' + c.cities.length + ' cities available</span>';
      el.addEventListener('click', function(){ selectCountry(key); });
      countryGrid.appendChild(el);
    });
  }

  // Saves the country, clears city/hotel, and moves to step 2.
  function selectCountry(key){
    if (!DATA[key]) return;
    state.country = key;
    state.city = null;
    state.hotel = null;
    renderCountries();
    renderCities();
    goToStep(1);
  }

  // STEP 2: draws the cities of the chosen country. Clicking one saves it and moves to step 3.
  function renderCities(){
    if (!cityGrid || !state.country) return;
    var c = DATA[state.country];
    document.getElementById('cityCountryName').textContent = c.name;
    cityGrid.innerHTML = '';
    c.cities.forEach(function(city){
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'choice-card' + (state.city === city.id ? ' selected' : '');
      el.innerHTML = '<span class="cc-check"></span><span class="cc-icon">📍</span><span class="cc-name">' + city.name + '</span><span class="cc-sub">' + city.sub + '</span>';
      el.addEventListener('click', function(){
        state.city = city.id;
        state.hotel = null;
        renderCities();
        renderHotels();
        goToStep(2);
      });
      cityGrid.appendChild(el);
    });
  }

  // STEP 3: draws the hotels of the chosen city (one per row). Clicking one selects it.
  function renderHotels(){
    if (!hotelGrid || !state.country || !state.city) return;
    var c = DATA[state.country];
    var cityObj = c.cities.filter(function(x){ return x.id === state.city; })[0];
    document.getElementById('hotelCityName').textContent = cityObj ? cityObj.name : '';
    var hotels = c.hotels[state.city] || [];
    hotelGrid.innerHTML = '';
    hotelGrid.style.gridTemplateColumns = '1fr';
    hotels.forEach(function(h, i){
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'choice-card hotel-card' + (state.hotel === i ? ' selected' : '');
      el.innerHTML = '<img src="' + h.img + '" alt="' + h.name + '" /><span class="cc-name">' + h.name + '</span><span class="price-tag">' + fmtINR(h.price) + '<br><small style="font-size:10px;color:var(--ink-50);font-family:var(--f-mono);">per night</small></span><span class="cc-check"></span>';
      el.addEventListener('click', function(){
        state.hotel = i;
        renderHotels();
      });
      hotelGrid.appendChild(el);
    });
  }

  // STEP 4: draws the activities; clicking toggles each one on/off.
  function renderActivities(){
    if (!activityGrid || !state.country) return;
    var c = DATA[state.country];
    activityGrid.innerHTML = '';
    c.activities.forEach(function(act){
      var selected = state.activities.indexOf(act) > -1;
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'choice-card' + (selected ? ' selected' : '');
      el.innerHTML = '<span class="cc-check"></span><span class="cc-icon">✦</span><span class="cc-name">' + act + '</span>';
      el.addEventListener('click', function(){
        var idx = state.activities.indexOf(act);
        if (idx > -1) state.activities.splice(idx, 1);
        else state.activities.push(act);
        renderActivities();
      });
      activityGrid.appendChild(el);
    });
  }

  /* ---------- Budget ---------- */
  var budgetSlider = document.getElementById('budgetSlider');
  var budgetOut = document.getElementById('budgetOut');
  var budgetTiers = document.querySelectorAll('.budget-tier');

  // BUDGET TIERS from the slider value. CHANGE: 60000 / 120000 / 190000 = where Saver, Comfort, Premium and Luxury start.
  function tierForValue(v){
    if (v < 60000) return 'saver';
    if (v < 120000) return 'comfort';
    if (v < 190000) return 'premium';
    return 'luxury';
  }

  // STEP 5: shows the amount, moves the slider and highlights the matching tier.
  function renderBudget(){
    if (!budgetSlider) return;
    budgetSlider.value = state.budget;
    budgetOut.textContent = Math.round(state.budget).toLocaleString('en-IN');
    state.tier = tierForValue(state.budget);
    budgetTiers.forEach(function(t){ t.classList.toggle('active', t.dataset.tier === state.tier); });
  }
  if (budgetSlider){
    budgetSlider.addEventListener('input', function(){
      state.budget = parseInt(budgetSlider.value, 10);
      renderBudget();
    });
  }
  budgetTiers.forEach(function(t){
    t.addEventListener('click', function(){
      // CHANGE: the budget set when a tier button is clicked (rupees).
      var mid = { saver: 40000, comfort: 90000, premium: 150000, luxury: 220000 };
      state.budget = mid[t.dataset.tier];
      renderBudget();
    });
  });

  /* ---------- Summary ---------- */
  // STEP 6: fills the summary ticket (route, trip code, choices, estimated total and the AI note).
  function renderSummary(){
    if (!state.country){
      return;
    }
    var c = DATA[state.country];
    var cityObj = state.city ? c.cities.filter(function(x){ return x.id === state.city; })[0] : null;
    var hotelObj = (state.city && state.hotel != null) ? (c.hotels[state.city] || [])[state.hotel] : null;

    // CHANGE: 'New Delhi' = the starting city shown in the route.
    document.getElementById('sumRoute').textContent = 'New Delhi → ' + (cityObj ? cityObj.name : c.name);
    document.getElementById('sumCode').textContent = 'WAY-' + c.code + (cityObj ? cityObj.name.slice(0,3).toUpperCase() : '');
    document.getElementById('sumCountry').textContent = c.flag + ' ' + c.name;
    document.getElementById('sumCity').textContent = cityObj ? cityObj.name : '—';
    document.getElementById('sumHotel').textContent = hotelObj ? hotelObj.name : '—';
    document.getElementById('sumActivities').textContent = state.activities.length ? (state.activities.length + ' selected') : '—';
    document.getElementById('sumTier').textContent = TIER_LABEL[state.tier] + ' · ' + fmtINR(state.budget) + '/person';

    // ESTIMATE FORMULA - CHANGE: nights = length of stay used for the hotel cost.
    var nights = 5;
    // Hotel cost = hotel price x nights (if no hotel chosen: 30% of the budget).
    var hotelCost = hotelObj ? hotelObj.price * nights : state.budget * 0.3;
    // CHANGE: 2400 = rupees added per selected activity.
    var activityCost = state.activities.length * 2400;
    // CHANGE: 22000 = base flight price, multiplied by the tier (TIER_MULT).
    var flightBase = 22000 * TIER_MULT[state.tier];
    // Estimated total per person = flight + hotel + activities.
    var total = flightBase + hotelCost + activityCost;
    document.getElementById('sumTotal').textContent = fmtINR(total) + ' est. / person';

    // Text used inside the AI note: first 3 activities, then 'and N more'.
    var actText = state.activities.length
      ? (state.activities.slice(0,3).join(', ') + (state.activities.length > 3 ? ', and ' + (state.activities.length - 3) + ' more' : ''))
      : 'a flexible, unplanned schedule';
    // THE 'AI' TRIP NOTE sentence (it is built from a template, not a real AI). CHANGE: the wording here.
    var note = 'For ' + (cityObj ? cityObj.name + ', ' + c.name : c.name) + ', a ' + nights + '-night stay at ' +
      (hotelObj ? hotelObj.name : 'a hotel in your budget tier') + ' fits comfortably inside a ' + TIER_LABEL[state.tier].toLowerCase() +
      ' budget of ' + fmtINR(state.budget) + ' per person. Your days lean toward ' + actText + '. ' +
      'Estimated total lands near ' + fmtINR(total) + ' per person, including flights, stay, and activities — adjust the budget stage any time to see it recalculate.';
    document.getElementById('aiNoteText').textContent = note;
  }

  /* ---------- Step navigation ---------- */
  // SHOWS STEP n: switches the panel, updates the step indicator, sets the button text ('Continue' / 'Start Over'),
  // fills the step's content and scrolls it into view. A step can't be opened before a country/city is chosen.
  function goToStep(n){
    n = Math.max(0, Math.min(TOTAL_STEPS - 1, n));
    if (n > 0 && !state.country){ n = 0; }
    if (n > 1 && !state.city){ n = Math.min(n, 1); }
    currentStep = n;

    stepPanels.forEach(function(p){ p.classList.toggle('active', parseInt(p.dataset.step, 10) === n); });
    railSteps.forEach(function(s, i){
      var stepNum = parseInt(s.dataset.step, 10);
      s.classList.toggle('active', stepNum === n);
      s.classList.toggle('done', stepNum < n);
    });
    railLines.forEach(function(l, i){ l.classList.toggle('done', i < n); });

    prevBtn.disabled = n === 0;
    nextBtn.textContent = n === TOTAL_STEPS - 1 ? 'Start Over' : 'Continue';

    if (n === 1) renderCities();
    if (n === 2) renderHotels();
    if (n === 3) renderActivities();
    if (n === 4) renderBudget();
    if (n === 5) renderSummary();

    document.getElementById('plannerStage').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Clicking a step in the indicator jumps there (only after a country is chosen).
  railSteps.forEach(function(s){
    s.addEventListener('click', function(){
      var n = parseInt(s.dataset.step, 10);
      if (n === 0 || state.country) goToStep(n);
    });
  });

  // CONTINUE / START OVER button. (index.html adds a login check before this runs.)
  if (nextBtn){
    nextBtn.addEventListener('click', function(){
      if (currentStep === TOTAL_STEPS - 1){
        state = { country: null, city: null, hotel: null, activities: [], budget: 80000, tier: 'comfort' };
        renderCountries();
        goToStep(0);
        return;
      }
      if (currentStep === 0 && !state.country){ return; }
      if (currentStep === 1 && !state.city){ return; }
      goToStep(currentStep + 1);
    });
  }
  // BACK button.
  if (prevBtn){
    prevBtn.addEventListener('click', function(){ goToStep(currentStep - 1); });
  }

  // First draw of the country cards when the page loads.
  renderCountries();

  /* ---------- Contact form (no backend — demo confirmation) ---------- */
  // CONTACT FORM (demo): blocks the real submit and just shows 'Message sent' after 0.7 s. To really send messages,
  // send the form data to a server here (fetch) - at the moment nothing leaves the browser.
  var contactForm = document.getElementById('contactForm');
  if (contactForm){
    contactForm.addEventListener('submit', function(e){
      e.preventDefault();
      var success = document.getElementById('submitSuccessMessage');
      var error = document.getElementById('submitErrorMessage');
      var btn = document.getElementById('submitButton');
      error.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'Sending…';
      setTimeout(function(){
        success.style.display = 'block';
        btn.disabled = false;
        btn.textContent = 'Send Message';
        contactForm.reset();
      }, 700);
    });
  }

  /* ======================================================================
     TERRAIN → PLACES  (powers places.html)
     Each of the four home-page cards — Desert, Lake, Mountain, Forest —
     links to places.html?type=<key>. Add new destinations by adding more
     objects to the matching array below; nothing else needs to change.
     ====================================================================== */
  // TERRAIN HEADERS used at the top of places.html: label, small tag, emoji icon and blurb for each terrain.
  // CHANGE: the texts. (The 4 cards on the home page are written in index.html.)
  var TERRAIN_META = {
    desert:   { label: 'Desert',   tag: 'Arid · Dunes',    icon: '🏜️', blurb: 'Golden dunes, camel safaris, and star-filled skies.' },
    lake:     { label: 'Lake',     tag: 'Still Water',     icon: '🏞️', blurb: 'Crystal-clear water framed by quiet, green shoreline.' },
    mountain: { label: 'Mountain', tag: 'High Altitude',   icon: '⛰️', blurb: 'Snow-capped peaks, hiking trails, and thin, clear air.' },
    forest:   { label: 'Forest',   tag: 'Canopy',           icon: '🌲', blurb: 'Lush trails, wildlife, and the quiet of deep green.' }
  };

  // PLACES LIST for places.html, grouped by terrain.
  // FIELDS: name, country, flag, code (airport code), rating (0-5), img (photo path), price (text), meta ('days - theme'), desc (one line).
  // TO ADD A PLACE: copy one { ... } line into the right terrain. Its detail section comes from DESTINATION_DETAILS below if the
  // name matches (slug), otherwise buildFallbackDetail() creates a simple one.
  var TERRAIN_PLACES = {
    // Desert places.
    desert: [
      { name: 'Dubai Desert', country: 'UAE', flag: '🇦🇪', code: 'DXB', rating: 4.6, img: 'assets/img/Dubai Desert.jpg', price: '₹85K', meta: '5 Days · Safari & Dunes', desc: 'Dune bashing, camel treks, and a Bedouin-style dinner under open sky.' },
      { name: 'Thar Desert', country: 'India', flag: '🇮🇳', code: 'JSA', rating: 4.7, img: 'assets/img/Thar Desert.jpg', price: '₹32K', meta: '4 Days · Safari & Culture', desc: 'Golden dunes near Jaisalmer, camel safaris, and folk music around the fire.' },
      { name: 'Sahara Fringe', country: 'Morocco', flag: '🇲🇦', code: 'RAK', rating: 4.8, img: 'assets/img/Sahara Fringe.jpg', price: '₹68K', meta: '6 Days · Dunes & Kasbahs', desc: 'Merzouga\'s red dunes, desert camps, and star-filled Saharan nights.' },
      { name: 'Wadi Rum', country: 'Jordan', flag: '🇯🇴', code: 'AQJ', rating: 4.9, img: 'assets/img/Wadi Rum Desert.jpg', price: '₹74K', meta: '5 Days · Canyons & Camps', desc: 'Martian-red sandstone valleys, jeep tours, and Bedouin desert camps.' }
    ],
    // Lake places.
    lake: [
      { name: 'Swiss Lakes', country: 'Switzerland', flag: '🇨🇭', code: 'LUC', rating: 4.9, img: 'assets/img/Swiss Lakes.jpg', price: '₹1.4L', meta: '7 Days · Alpine Waters', desc: 'Lake Lucerne\'s calm blue waters framed by snow-dusted peaks.' },
      // CHECK: image path 'destinations/kerala.jpg' - the real file is Kerala.jpg (capital K).
      { name: 'Kerala Backwaters', country: 'India', flag: '🇮🇳', code: 'COK', rating: 4.8, img: 'assets/img/destinations/kerala.jpg', price: '₹48K', meta: '4 Days · Houseboats', desc: 'Palm-lined backwaters and slow houseboat days through Alleppey.' },
      { name: 'Lake Como', country: 'Italy', flag: '🇮🇹', code: 'COM', rating: 4.9, img: 'assets/img/Lake Como.jpg', price: '₹1.2L', meta: '5 Days · Villas & Views', desc: 'Pastel villages, lakeside villas, and still water beneath green hills.' },
      { name: 'Bled Lake', country: 'Slovenia', flag: '🇸🇮', code: 'LJU', rating: 4.7, img: 'assets/img/Bled Lake.jpg', price: '₹92K', meta: '4 Days · Island & Castle', desc: 'A cliffside castle, an island church, and glass-still emerald water.' }
    ],
    // Mountain places.
    mountain: [
      { name: 'Swiss Alps', country: 'Switzerland', flag: '🇨🇭', code: 'ZRH', rating: 4.9, img: 'assets/img/Swiss Alps.jpg', price: '₹1.4L', meta: '7 Days · Peaks & Trains', desc: 'Snow-dusted peaks, alpine trains, and adventure at every elevation.' },
      { name: 'Manali Himalayas', country: 'India', flag: '🇮🇳', code: 'KUU', rating: 4.6, img: 'assets/img/Manali Himalayas.jpg', price: '₹28K', meta: '5 Days · Valleys & Trails', desc: 'Pine forests, mountain passes, and crisp Himalayan air.' },
      { name: 'Munnar Hills', country: 'India', flag: '🇮🇳', code: 'COK', rating: 4.7, img: 'assets/img/Munnar Hills.jpg', price: '₹26K', meta: '4 Days · Tea Estates', desc: 'Rolling tea plantations across the Western Ghats highlands.' },
      { name: 'Dolomites', country: 'Italy', flag: '🇮🇹', code: 'BZO', rating: 4.9, img: 'assets/img/Dolomites.jpg', price: '₹1.1L', meta: '6 Days · Via Ferrata', desc: 'Jagged limestone peaks and some of Europe\'s finest alpine hiking.' }
    ],
    // Forest places.
    forest: [
      { name: 'Bali Rainforest', country: 'Indonesia', flag: '🇮🇩', code: 'DPS', rating: 4.7, img: 'assets/img/Bali Rainforest.jpg', price: '₹72K', meta: '6 Days · Jungle & Terraces', desc: 'Rice terraces, jungle canopy, and waterfall treks around Ubud.' },
      { name: 'Western Ghats', country: 'India', flag: '🇮🇳', code: 'COK', rating: 4.6, img: 'assets/img/Western Ghats.jpg', price: '₹24K', meta: '4 Days · Wildlife & Trails', desc: 'Dense evergreen forest trails and rich biodiversity in Kerala.' },
      { name: 'Black Forest', country: 'Germany', flag: '🇩🇪', code: 'FKB', rating: 4.7, img: 'assets/img/Black Forest.jpg', price: '₹96K', meta: '5 Days · Villages & Trails', desc: 'Storybook villages tucked into dense pine and fir woodland.' },
      { name: 'Amazon Fringe', country: 'Brazil', flag: '🇧🇷', code: 'MAO', rating: 4.8, img: 'assets/img/Amazon Fringe.jpg', price: '₹1.3L', meta: '7 Days · River & Canopy', desc: 'River lodges, canopy walks, and wildlife spotting in the rainforest.' }
    ]
  };

  // HELPER FUNCTIONS: slugify (name -> link id), starIcon / starRow (draw rating stars).
  /* Turn "Dubai Desert" into "dubai-desert" — used for section ids and to
     look detail content back up by slug. */
  function slugify(name){
    return String(name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }

  function starIcon(){
    return '<svg viewBox="0 0 20 20"><path d="M10 1l2.6 5.8 6.2.6-4.7 4.2 1.4 6.2L10 14.9 4.5 17.8l1.4-6.2L1.2 7.4l6.2-.6z"/></svg>';
  }

  function starRow(rating){
    var full = Math.round(rating);
    var out = '';
    for (var i = 0; i < 5; i++){
      out += i < full
        ? '<svg viewBox="0 0 20 20" class="filled"><path d="M10 1l2.6 5.8 6.2.6-4.7 4.2 1.4 6.2L10 14.9 4.5 17.8l1.4-6.2L1.2 7.4l6.2-.6z"/></svg>'
        : '<svg viewBox="0 0 20 20" class="empty"><path d="M10 1l2.6 5.8 6.2.6-4.7 4.2 1.4 6.2L10 14.9 4.5 17.8l1.4-6.2L1.2 7.4l6.2-.6z"/></svg>';
    }
    return out;
  }

  /* ======================================================================
     PER-PLACE DEEP-DIVE CONTENT
     Curated details keyed by slug. Anything not hand-written here falls
     back to buildFallbackDetail(), which derives a reasonable set of
     details from the base TERRAIN_PLACES entry, so no place is ever left
     with an empty/incomplete section.
     ====================================================================== */
  // DETAILS PER PLACE (hand-written). The key is the place name in lowercase with dashes ('dubai-desert').
  // FIELDS: overview (paragraph), duration, bestTime, weather, budget, places[ {name, img} ], things[ text ], hotels[ {name, img, price, rating} ].
  // Places without an entry here get a simple automatic version.
  var DESTINATION_DETAILS = {
    // Place 1: Dubai Desert.
    'dubai-desert': {
      overview: 'Experience endless golden dunes, camel rides, luxury desert camps, and unforgettable sunsets. The Dubai desert sits just outside the city\'s skyline, so you can be watching dune shadows stretch across the sand by afternoon and back under neon by midnight — a rare pairing of raw wilderness and five-star polish.',
      duration: '5 Days / 4 Nights',
      bestTime: 'November – March',
      weather: '25°C – 32°C',
      budget: '₹85,000/person',
      places: [
        { name: 'Al Marmoom Desert Conservation Reserve', img: 'assets/img/places/dubai desert/Al Marmoom Desert Conservation Reserve.jpg' },
        { name: 'Dubai Desert Conservation Reserve', img: 'assets/img/places/dubai desert/Dubai Desert Conservation Reserve.jpg' },
        // CHECK: the photo file is named 'Big red dune.jpg' (small r, d). On case-sensitive hosts this image will not load.
        { name: 'Big Red Dune', img: 'assets/img/places/dubai desert/Big Red Dune.jpg' },
        { name: 'Al Qudra Lakes', img: 'assets/img/places/dubai desert/Al Qudra Lakes.jpg' },
        { name: 'Camel Farm', img: 'assets/img/places/dubai desert/Camel Farm.jpg' },
        { name: 'Fossil Rock', img: 'assets/img/places/dubai desert/Fossil Rock.jpg' },
        { name: 'Love Lake', img: 'assets/img/places/dubai desert/Love Lake.jpg' },
        // CHECK: the photo file is named 'Bedouin desert camps.jpg' (lowercase d/c, plural). Case-sensitive hosts will not find it.
        { name: 'Bedouin Desert Camp', img: 'assets/img/places/dubai desert/Bedouin Desert Camps.jpg' }
      ],
      things: ['Camel Safari', 'Quad Biking', 'Sandboarding', 'Hot Air Balloon', 'BBQ Dinner', 'Falcon Show', 'Stargazing', 'Belly Dance Show'],
      hotels: [
        { name: 'Al Maha Desert Resort', img: 'assets/img/places/dubai desert/Al maha desert resort.jpg', price: '₹18,500/night', rating: 4.9 },
        { name: 'Bab Al Shams Resort & Spa', img: 'assets/img/places/dubai desert/Bab Al Shams Resort & Spa.jpg', price: '₹12,200/night', rating: 4.7 }
      ]
    },
    // Place 2: Thar Desert.
    'thar-desert': {
      overview: 'Golden dunes near Jaisalmer, camel safaris, and folk music around the fire. The Thar is India\'s great desert theatre — sandstone forts rising out of the dunes by day, and Rajasthani ballads carrying across the camp by night.',
      duration: '4 Days / 3 Nights',
      bestTime: 'October – February',
      weather: '15°C – 28°C',
      budget: '₹32,000/person',
      places: [
        { name: 'Sam Sand Dunes', img: 'assets/img/places/thar-desert/Sam Sand Dunes.jpg' },
        { name: 'Jaisalmer Fort', img: 'assets/img/places/thar-desert/Jaisalmer Fort.jpg' },
        { name: 'Khuri Village', img: 'assets/img/places/thar-desert/Khuri Village.jpg' },
        { name: 'Desert National Park', img: 'assets/img/places/thar-desert/Desert National Park.jpg' },
        { name: 'Kuldhara Ghost Village', img: 'assets/img/places/thar-desert/Kuldhara Ghost Village.jpg' },
        { name: 'Patwon Ki Haveli', img: 'assets/img/places/thar-desert/Patwon Ki Haveli.jpg' }
      ],
      things: ['Camel Safari', 'Jeep Dune Bashing', 'Folk Music Night', 'Turban Tying', 'Stargazing', 'Puppet Show'],
      hotels: [
        { name: 'Suryagarh Jaisalmer', img: 'assets/img/places/thar-desert/Suryagarh Jaisalmer.jpg', price: '₹9,800/night', rating: 4.8 },
        { name: 'Damodra Desert Camp', img: 'assets/img/places/thar-desert/Damodra Desert Camp.jpg', price: '₹4,200/night', rating: 4.5 }
      ]
    },
    // Place 3: Sahara Fringe.
    'sahara-fringe': {
      overview: 'Merzouga\'s red dunes, desert camps, and star-filled Saharan nights. This is the Sahara at its most cinematic — towering red-gold dunes near the Algerian border, reached by camel caravan at sunset.',
      duration: '6 Days / 5 Nights',
      bestTime: 'October – April',
      weather: '18°C – 30°C',
      budget: '₹68,000/person',
      places: [
        { name: 'Erg Chebbi Dunes', img: 'assets/img/places/sahara-fringe/Erg Chebbi Dunes.jpg' },
        { name: 'Merzouga Village', img: 'assets/img/places/sahara-fringe/Merzouga Village.jpg' },
        { name: 'Khamlia Village', img: 'assets/img/places/sahara-fringe/Khamlia Village.jpg' },
        { name: 'Dayet Srji Lake', img: 'assets/img/places/sahara-fringe/Dayet Srji Lake.jpg' },
        { name: 'Todra Gorge', img: 'assets/img/places/sahara-fringe/Todra Gorge.jpg' },
        { name: 'Rissani Market', img: 'assets/img/places/sahara-fringe/Rissani Market.jpg' }
      ],
      things: ['Camel Trek at Sunset', 'Sandboarding', 'Gnawa Music Night', 'Berber Tea Ceremony', 'Stargazing', 'Quad Biking'],
      hotels: [
        { name: 'Erg Chebbi Luxury Camp', img: 'assets/img/places/sahara-fringe/Merzouga Village.jpg', price: '₹8,600/night', rating: 4.8 },
        { name: 'Kasbah Hotel Xaluca', img: 'assets/img/places/sahara-fringe/Kasbah Hotel Xaluca.jpg', price: '₹6,100/night', rating: 4.6 }
      ]
    },
    // Place 4: Wadi Rum.
    'wadi-rum': {
      overview: 'Martian-red sandstone valleys, jeep tours, and Bedouin desert camps. Wadi Rum\'s towering rock formations and rust-colored sand have made it a filming ground for Mars itself — expect vast silence and dramatic light.',
      duration: '5 Days / 4 Nights',
      bestTime: 'March – May, September – November',
      weather: '20°C – 34°C',
      budget: '₹74,000/person',
      places: [
        { name: 'Jebel Khazali Canyon', img: 'assets/img/places/wadi-rum/jebel-khazali.jpg' },
        { name: 'Lawrence\'s Spring', img: 'assets/img/places/wadi-rum/lawrences-spring.jpg' },
        { name: 'Um Fruth Rock Bridge', img: 'assets/img/places/wadi-rum/um-fruth-bridge.jpg' },
        { name: 'Red Sand Dune', img: 'assets/img/places/wadi-rum/red-sand-dune.jpg' },
        { name: 'Seven Pillers of Wisdom', img: 'assets/img/places/wadi-rum/Seven Pillers of Wisdom.jpg' },
        { name: 'Nabatean Temple', img: 'assets/img/places/wadi-rum/nabatean-temple.jpg' }
      ],
      things: ['4x4 Jeep Safari', 'Rock Climbing', 'Camel Trek', 'Bedouin Tea Evening', 'Stargazing', 'Hot Air Balloon'],
      hotels: [
        // CHECK: hotel-sun-city.jpg and hotel-rum-stars.jpg (next line) are not in assets/img/places/wadi-rum/ yet - add the photos or change the paths.
        { name: 'Sun City Camp', img: 'assets/img/places/wadi-rum/hotel-sun-city.jpg', price: '₹7,400/night', rating: 4.9 },
        { name: 'Rum Stars Camp', img: 'assets/img/places/wadi-rum/hotel-rum-stars.jpg', price: '₹5,200/night', rating: 4.6 }
      ]
    }
  };

  /* Fallback for places without hand-written detail content yet —
     generates a coherent set of sections from the base TERRAIN_PLACES entry.
     Uses the destination's own photo for each fallback tile since no
     dedicated sub-images exist yet — replace with real photos once you
     add hand-written DESTINATION_DETAILS entries for these places. */
  // (see the note above) Builds a basic detail set for any place without hand-written details.
  function buildFallbackDetail(place){
    return {
      overview: place.desc + ' A full itinerary is being finalized for ' + place.name + ' — reach out and our planners can tailor one for you today.',
      duration: place.meta.split('·')[0].trim(),
      bestTime: 'Year-round, best in shoulder seasons',
      weather: 'Varies by season',
      budget: place.price + '/person',
      places: [
        { name: place.name + ' Viewpoint', img: place.img },
        { name: 'Local Village Walk', img: place.img },
        { name: 'Scenic Overlook', img: place.img },
        { name: 'Heritage Site Nearby', img: place.img }
      ],
      things: ['Guided Tour', 'Photography Walk', 'Local Cuisine Tasting', 'Sunset Viewing'],
      hotels: [{ name: 'Recommended Stay Near ' + place.name, img: place.img, price: place.price + '-range/night', rating: place.rating }]
    };
  }

  /* Google Maps embed (no API key required) centered on the place + country. */
  function mapEmbedUrl(place){
    var q = encodeURIComponent(place.name + ', ' + place.country);
    return 'https://www.google.com/maps?q=' + q + '&output=embed';
  }

  /* Builds one full stacked info section for a single place: banner,
     overview + quick facts, places to visit, things to do, hotels, map. */
  // Builds the full HTML section for ONE place on places.html:
  // banner -> overview + quick facts -> places to visit -> things to do -> hotels -> map -> 'Plan This Trip' button.
  function placeDetailBlock(place, type){
    var slug = slugify(place.name);
    var detail = DESTINATION_DETAILS[slug] || buildFallbackDetail(place);

    // Photo tiles for 'Places You Can Visit'.
    var placesHtml = detail.places.map(function(p){
      var name = typeof p === 'string' ? p : p.name;
      var img = (typeof p === 'object' && p.img) ? p.img : place.img;
      return '<div class="dp-tile"><div class="dp-photo"><img src="' + img + '" alt="' + name + '" loading="lazy" /></div><span class="dp-name">' + name + '</span></div>';
    }).join('');

    // Pills for 'Things To Do'.
    var thingsHtml = detail.things.map(function(t){
      return '<span class="dt-pill">' + t + '</span>';
    }).join('');

    // Hotel rows (picture, name, stars, price).
    var hotelsHtml = detail.hotels.map(function(h){
      var hImg = h.img || place.img;
      return '<div class="dh-card"><img src="' + hImg + '" alt="' + h.name + '" />' +
        '<div class="dh-body"><h4>' + h.name + '</h4><div class="dh-stars">' + starRow(h.rating) + '<span>' + h.rating + '</span></div></div>' +
        '<div class="dh-price">' + h.price + '</div></div>';
    }).join('');

    // The page HTML for this place. CHANGE: headings like 'Places You Can Visit', 'Things To Do', 'Hotels To Stay', 'Travel Map'
    // and the 'Plan This Trip' button text are written right here.
    return '' +
      '<article class="place-block" id="place-' + slug + '">' +
        '<div class="place-banner">' +
          '<img src="' + place.img + '" alt="' + place.name + '" loading="lazy" />' +
          '<div class="place-banner-inner">' +
            '<div class="place-banner-name">' +
              '<h2>' + place.name + '</h2>' +
              '<div class="place-banner-meta">' +
                '<span>' + place.flag + ' ' + place.country + '</span><span>•</span>' +
                '<span class="dest-stars">' + starRow(place.rating) + '</span><span>' + place.rating + '</span><span>•</span>' +
                '<span>' + place.meta + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="place-banner-price"><span class="amt">' + place.price + '</span><small>per person</small></div>' +
          '</div>' +
        '</div>' +

        '<div class="place-overview-grid">' +
          '<div class="place-overview"><span class="eyebrow">Overview</span><p>' + detail.overview + '</p></div>' +
          '<div class="dest-facts">' +
            '<div class="df-item"><dt>Trip Duration</dt><dd>' + detail.duration + '</dd></div>' +
            '<div class="df-item"><dt>Approx. Budget</dt><dd>' + detail.budget + '</dd></div>' +
            '<div class="df-item"><dt>Weather</dt><dd>' + detail.weather + '</dd></div>' +
            '<div class="df-item"><dt>Best Time to Visit</dt><dd>' + detail.bestTime + '</dd></div>' +
          '</div>' +
        '</div>' +

        '<div class="place-sub"><h3>Places You Can Visit</h3><div class="dest-places-grid">' + placesHtml + '</div></div>' +
        '<div class="place-sub"><h3>Things To Do</h3><div class="dest-things-list">' + thingsHtml + '</div></div>' +
        '<div class="place-sub"><h3>Hotels To Stay</h3><div class="dest-hotels-list">' + hotelsHtml + '</div></div>' +
        '<div class="place-sub"><h3>Travel Map</h3><div class="place-map"><iframe src="' + mapEmbedUrl(place) + '" loading="lazy" title="Map of ' + place.name + '"></iframe></div></div>' +

        '<a class="btn btn-brass" href="index.html#journey">Plan This Trip</a>' +
      '</article>';
  }

  // PLACES PAGE: only runs on places.html (where #placesGrid exists).
  var placesGrid = document.getElementById('placesGrid');
  if (placesGrid){
    var params = new URLSearchParams(window.location.search);
    // Reads ?type=... from the address; unknown or missing -> 'desert'.
    var initialType = params.get('type');
    if (!TERRAIN_META[initialType]) initialType = 'desert';

    var placesHeading = document.getElementById('placesHeading');
    var placesIcon = document.getElementById('placesIcon');
    var placesTag = document.getElementById('placesTag');
    var placesBlurb = document.getElementById('placesBlurb');
    var placesCount = document.getElementById('placesCount');
    var placesEmpty = document.getElementById('placesEmpty');
    var placesJump = document.getElementById('placesJump');
    var tabButtons = document.querySelectorAll('.places-tab');

    // Fills the whole page for one terrain: header texts, tab highlight, count line, jump chips and every place section.
    function renderPlaces(type){
      var meta = TERRAIN_META[type];
      var list = TERRAIN_PLACES[type] || [];

      if (placesHeading) placesHeading.textContent = meta.label + ' Destinations';
      if (placesIcon) placesIcon.textContent = meta.icon;
      if (placesTag) placesTag.textContent = meta.tag;
      if (placesBlurb) placesBlurb.textContent = meta.blurb;
      document.title = meta.label + ' Destinations — Wayfare';

      tabButtons.forEach(function(btn){ btn.classList.toggle('active', btn.dataset.type === type); });

      if (placesCount) placesCount.innerHTML = '<strong>' + list.length + '</strong> ' + (list.length === 1 ? 'place' : 'places') + ' with full trip details for ' + meta.label.toLowerCase() + ' terrain';

      if (placesJump){
        placesJump.innerHTML = list.map(function(p){
          return '<a class="jump-chip" href="#place-' + slugify(p.name) + '">' + p.name + '</a>';
        }).join('');
      }

      placesGrid.innerHTML = list.map(function(p){ return placeDetailBlock(p, type); }).join('');
      if (placesEmpty) placesEmpty.style.display = list.length ? 'none' : 'block';

      // Updates the address bar (?type=...) without reloading, so the link can be shared/bookmarked.
      var url = new URL(window.location.href);
      url.searchParams.set('type', type);
      window.history.replaceState({}, '', url);
    }

    // Clicking a terrain tab redraws the page for that terrain.
    tabButtons.forEach(function(btn){
      btn.addEventListener('click', function(){ renderPlaces(btn.dataset.type); });
    });

    // First draw when the page opens.
    renderPlaces(initialType);
  }

  /* ======================================================================
     DESTINATION DETAIL PAGE  (destination.html?id=<slug>)
     Kept for direct/bookmarked links to a single place's deep-dive. The
     main flow now happens on places.html (stacked sections above), but
     this page still works standalone if linked to directly.
     ====================================================================== */
  // Looks through every terrain for the place whose slug matches; returns the place and its terrain, or null.
  function findPlaceBySlug(slug){
    var terrains = Object.keys(TERRAIN_PLACES);
    for (var i = 0; i < terrains.length; i++){
      var type = terrains[i];
      var list = TERRAIN_PLACES[type];
      for (var j = 0; j < list.length; j++){
        if (slugify(list[j].name) === slug){
          return { place: list[j], type: type };
        }
      }
    }
    return null;
  }

  // DESTINATION PAGE: only runs on Destination.html. Reads ?id=<slug>.
  var destRoot = document.getElementById('destRoot');
  if (destRoot){
    var dParams = new URLSearchParams(window.location.search);
    var slug = dParams.get('id') || '';
    var found = findPlaceBySlug(slug);

    if (!found){
      // unknown destination id -> show the 404 page
      // Unknown id -> show the 404 page.
      window.location.replace('../404.html');
    } else {
      var place = found.place;
      var detail = DESTINATION_DETAILS[slugify(place.name)] || buildFallbackDetail(place);
      renderDestinationPage(place, found.type, detail);
    }
  }

  // Writes the place's data into the elements of Destination.html (hero, facts, places, things, hotels, gallery, book band).
  function renderDestinationPage(place, type, detail){
    document.title = place.name + ' — Wayfare';

    var backLink = document.getElementById('destBack');
    if (backLink) backLink.href = 'places.html?type=' + type;

    document.getElementById('destHeroImg').src = place.img;
    document.getElementById('destHeroImg').alt = place.name;
    document.getElementById('destName').textContent = place.name;
    document.getElementById('destCountry').textContent = place.flag + ' ' + place.country;
    document.getElementById('destStars').innerHTML = starRow(place.rating);
    document.getElementById('destRating').textContent = place.rating;
    document.getElementById('destMeta').textContent = place.meta;

    document.getElementById('destOverview').textContent = detail.overview;

    document.getElementById('factDuration').textContent = detail.duration;
    document.getElementById('factBudget').textContent = detail.budget;
    document.getElementById('factWeather').textContent = detail.weather;
    document.getElementById('factBestTime').textContent = detail.bestTime;

    var placesEl = document.getElementById('destPlaces');
    placesEl.innerHTML = detail.places.map(function(p){
      var name = typeof p === 'string' ? p : p.name;
      var img = (typeof p === 'object' && p.img) ? p.img : place.img;
      return '<div class="dp-tile"><div class="dp-photo"><img src="' + img + '" alt="' + name + '" loading="lazy" /></div><span class="dp-name">' + name + '</span></div>';
    }).join('');

    var thingsEl = document.getElementById('destThings');
    thingsEl.innerHTML = detail.things.map(function(t){
      return '<span class="dt-pill">' + t + '</span>';
    }).join('');

    var hotelsEl = document.getElementById('destHotels');
    hotelsEl.innerHTML = detail.hotels.map(function(h){
      var hImg = h.img || place.img;
      return '<div class="dh-card"><img src="' + hImg + '" alt="' + h.name + '" />' +
        '<div class="dh-body"><h4>' + h.name + '</h4><div class="dh-stars">' + starRow(h.rating) + '<span>' + h.rating + '</span></div></div>' +
        '<div class="dh-price">' + h.price + '</div></div>';
    }).join('');

    var galleryEl = document.getElementById('destGallery');
    // CHANGE: add more image paths to this list to get more photos in the gallery.
    var galleryImgs = [place.img];
    galleryEl.innerHTML = galleryImgs.map(function(src){
      return '<div class="dg-tile"><img src="' + src + '" alt="' + place.name + '" loading="lazy" /></div>';
    }).join('');

    document.getElementById('destBookName').textContent = place.name;
    document.getElementById('destBookPrice').textContent = detail.budget;
  }

})();
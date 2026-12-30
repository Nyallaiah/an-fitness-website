const app = document.querySelector("#app");
const nav = document.querySelector("#mainNav");
const menuButton = document.querySelector("#menuButton");
const authModal = document.querySelector("#authModal");
const authForm = document.querySelector("#authForm");
const toast = document.querySelector("#toast");

const defaultState = {
  user: null,
  goal: "Muscle Building",
  water: 5,
  referralGroupSize: 1,
  tracking: { attendance: 18, workouts: 12, calories: 3450, steps: 58420, weight: 72.4 },
  workout: { exercise: "Bench Press", sets: 3, reps: 10, rest: 60 },
  history: [
    { exercise: "Bench Press", weight: 60, sets: 3, reps: 10, date: "Today" },
    { exercise: "Squats", weight: 80, sets: 4, reps: 8, date: "Yesterday" },
    { exercise: "Deadlift", weight: 90, sets: 3, reps: 6, date: "2 days ago" }
  ]
};

let state = loadState();
let timerSeconds = 0;
let timerInterval = null;
let timerRunning = false;
let alarmContext = null;
let alarmInterval = null;
let alarmActive = false;
let alarmOscillators = new Set();
let voiceRecognition = null;
let voiceListening = false;
let voiceRetryTimeout = null;
let voiceNetworkRetries = 0;
let paymentStream = null;
let paymentScanFrame = null;
let paymentDetector = null;
const paymentApiBase = window.location.hostname === "localhost" ? "http://localhost:3000" : "";

function loadState() {
  try {
    return { ...defaultState, ...JSON.parse(localStorage.getItem("pulsefit-state") || "{}") };
  } catch {
    return defaultState;
  }
}

function saveState() {
  localStorage.setItem("pulsefit-state", JSON.stringify(state));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toast.classList.remove("show"), 2600);
}

function setPage(page) {
  stopPaymentScanner();
  const pages = {
    home: homePage,
    workout: workoutPage,
    diet: dietPage,
    tracking: trackingPage,
    suggestions: suggestionsPage,
    offers: offersPage,
    payment: paymentPage,
    "payment-result": paymentPage,
    admin: adminPage
  };
  const render = pages[page] || homePage;
  app.innerHTML = render();
  document.querySelectorAll(".main-nav a").forEach(link => link.classList.toggle("active", link.dataset.page === page));
  nav.classList.remove("open");
  menuButton.setAttribute("aria-expanded", "false");
  window.scrollTo({ top: 0, behavior: "smooth" });
  bindPage(page);
}

function homePage() {
  return `
  <div class="page">
    <section class="container hero">
      <div>
        <p class="eyebrow">BUILD YOUR STRONGEST SELF</p>
        <h1>TRAIN SMARTER.<br><span>LIVE STRONGER.</span></h1>
        <p class="hero-copy">Everything you need for a stronger, healthier life — intelligent workouts, personalized nutrition, progress tracking and expert support in one place.</p>
        <div class="hero-actions">
          <button class="button" data-action="join">Start Your Journey</button>
          <button class="button button-outline" data-action="go-workout">Explore Workouts</button>
        </div>
        <div class="hero-stats">
          <div><strong>2K+</strong><span>Active Members</span></div>
          <div><strong>15+</strong><span>Expert Trainers</span></div>
          <div><strong>98%</strong><span>Goal Success</span></div>
        </div>
      </div>
      <div class="hero-visual" aria-label="Modern gym illustration">
        <div class="floating-card one"><strong>12 Day</strong><span>Workout streak</span></div>
        <div class="floating-card two"><strong>82%</strong><span>Weekly goal</span></div>
      </div>
    </section>

    <section class="section section-soft">
      <div class="container">
        <div class="section-heading">
          <div><p class="eyebrow">WHY AN FITNESS</p><h2>Everything for your fitness journey</h2></div>
          <p>Smart tools and real support, designed to make progress simple and sustainable.</p>
        </div>
        <div class="cards">
          ${featureCard("⌁", "Smart Workouts", "Build sessions, configure rests and receive timely reminders.")}
          ${featureCard("◉", "Diet & Nutrition", "Personal daily plans matched to your fitness goal.")}
          ${featureCard("↗", "Progress Tracking", "Attendance, weight, calories, steps and weekly reports.")}
          ${featureCard("✦", "Weight Suggestions", "Performance-aware next-step guidance, never forced progression.")}
          ${featureCard("♙", "Expert Guidance", "Trainer-supported plans and personal fitness goals.")}
          ${featureCard("◎", "Member Dashboard", "Your complete fitness profile in one secure place.")}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-heading">
          <div><p class="eyebrow">MEMBERSHIP</p><h2>Plans that fit your goals</h2></div>
          <p>Start with a plan, upgrade anytime and get access to all smart fitness tools.</p>
        </div>
        <div class="cards">
          ${planCard("Standard", "₹700", "Gym access, workout timer, basic tracking", false)}
          ${planCard("Pro", "₹1,799", "Everything in Standard, diet plans, smart suggestions", true)}
          ${planCard("Elite", "₹2,999", "Everything in Pro, personal trainer and priority support", false)}
        </div>
        <div class="referral-feature">
          <div><p class="eyebrow">5-PERSON REFERRAL GROUP</p><h3>Bring your fitness group</h3><p>When 5 people join together — including you — every member pays only ₹600 per month.</p></div>
          <div class="referral-prices"><span>Standard <strong>₹700</strong></span><span>Group rate <strong>₹600</strong></span></div>
        </div>
      </div>
    </section>
  </div>`;
}

function featureCard(icon, title, text) {
  return `<article class="card"><div class="icon-box">${icon}</div><h3>${title}</h3><p>${text}</p></article>`;
}

function planCard(name, price, text, featured) {
  return `<article class="card plan-card ${featured ? "featured" : ""}">
    <h3>${name}</h3><div class="price">${price}<small>/month</small></div>
    <ul class="feature-list"><li>${text}</li><li>Mobile dashboard</li><li>Progress reports</li></ul>
    <button class="button button-full" data-action="join">Choose ${name}</button>
  </article>`;
}

function workoutPage() {
  const exercises = [
    ["Bench Press", "Chest • 3-4 sets"], ["Squats", "Legs • 4 sets"], ["Deadlift", "Back • 3 sets"],
    ["Shoulder Press", "Shoulders • 3 sets"], ["Bicep Curl", "Arms • 3 sets"], ["Plank", "Core • 3 rounds"]
  ];
  return `
  <div class="page">
    <header class="page-header"><div class="container"><p class="eyebrow">SMART WORKOUT</p><h1>Build your session</h1><p>Choose an exercise, set your targets and let AN Fitness remind you when to move.</p></div></header>
    <section class="dashboard"><div class="container dashboard-grid">
      <aside class="panel">
        <h3>Exercises</h3>
        <div class="exercise-list">${exercises.map((e, i) => `<div class="exercise-item ${i === 0 ? "active" : ""}" data-exercise="${e[0]}"><span>${i % 2 ? "◆" : "●"}</span><div><strong>${e[0]}</strong><small>${e[1]}</small></div></div>`).join("")}</div>
      </aside>
      <div>
        <div class="panel" style="margin-bottom:24px">
          <h3>Workout Configuration</h3>
          <div class="form-row">
            <div class="form-field"><label>Selected exercise</label><input id="exerciseName" value="${state.workout.exercise}" readonly></div>
            <div class="form-field"><label>Set gap alarm</label><input id="restSeconds" type="number" value="60" readonly aria-label="60-second set gap alarm"></div>
            <div class="form-field"><label>Sets</label><input id="setCount" type="number" min="1" max="10" value="${state.workout.sets}"></div>
            <div class="form-field"><label>Reps per set</label><input id="repCount" type="number" min="1" max="50" value="${state.workout.reps}"></div>
          </div>
          <button class="button" id="saveWorkout" style="margin-top:18px">Save Workout Plan</button>
        </div>
        <div class="panel timer">
          <p class="timer-status" id="timerStatus">Ready for set 1</p>
          <div class="timer-value" id="timerValue">00:00</div>
          <p id="timerDetail">${state.workout.sets} sets × ${state.workout.reps} reps • 60s set gap</p>
          <p class="timer-status" id="voiceStatus">Voice control: say "dismiss" or "stop alarm"</p>
          <div class="timer-actions">
            <button class="button" id="startTimer">Start 60-Second Alarm</button>
            <button class="button button-outline" id="resetTimer">Reset</button>
            <button class="button button-outline hidden" id="dismissAlarm">Dismiss Alarm</button>
          </div>
        </div>
      </div>
    </div></section>
  </div>`;
}

function dietPage() {
  const goals = ["Bulking", "Lean Bulking", "Cutting", "Fat Loss", "Cardio Fitness", "Muscle Building"];
  const plans = {
    "Bulking": { calories: 3100, protein: 170, carbs: 410, fats: 95, meals: ["Oats, eggs, banana, peanut butter", "Chicken rice bowl, yogurt", "Paneer pasta, vegetables, avocado"] },
    "Lean Bulking": { calories: 2800, protein: 160, carbs: 350, fats: 85, meals: ["Oats, whey, berries", "Turkey rice bowl, salad", "Salmon, sweet potato, greens"] },
    "Cutting": { calories: 2200, protein: 170, carbs: 220, fats: 65, meals: ["Egg whites, toast, fruit", "Grilled chicken, quinoa, salad", "Fish, vegetables, brown rice"] },
    "Fat Loss": { calories: 2000, protein: 150, carbs: 190, fats: 60, meals: ["Greek yogurt, oats, berries", "Chicken salad with whole grains", "Dal, vegetables, roti"] },
    "Cardio Fitness": { calories: 2400, protein: 140, carbs: 320, fats: 70, meals: ["Oats, banana, low-fat milk", "Rice, beans, grilled chicken", "Pasta, vegetables, lean protein"] },
    "Muscle Building": { calories: 2700, protein: 180, carbs: 330, fats: 80, meals: ["Oats, eggs, whey, banana", "Chicken, rice, vegetables", "Paneer, roti, dal, salad"] }
  };
  const plan = plans[state.goal] || plans["Muscle Building"];
  return `
  <div class="page"><header class="page-header"><div class="container"><p class="eyebrow">FOOD & DIET</p><h1>Your goal. Your nutrition.</h1><p>Select a fitness goal to receive a practical daily meal and macro plan.</p></div></header>
  <section class="dashboard"><div class="container">
    <div class="panel" style="margin-bottom:24px"><h3>Select your primary goal</h3><div class="goal-grid">${goals.map(g => `<button class="goal-button ${g === state.goal ? "active" : ""}" data-goal="${g}">${g}</button>`).join("")}</div></div>
    <div class="metric-grid">
      <div class="card metric"><span>Daily Calories</span><strong>${plan.calories}</strong><small>kcal target</small></div>
      <div class="card metric"><span>Protein</span><strong>${plan.protein}g</strong><small>daily target</small></div>
      <div class="card metric"><span>Carbohydrates</span><strong>${plan.carbs}g</strong><small>daily target</small></div>
      <div class="card metric"><span>Fats</span><strong>${plan.fats}g</strong><small>daily target</small></div>
    </div>
    <div class="meal-grid">
      ${["Breakfast", "Lunch", "Dinner"].map((m, i) => `<article class="card meal-card"><span class="meal-time">${m}</span><h3>${plan.meals[i]}</h3><div class="macro-bar"><div><strong>${Math.round(plan.protein / 3)}g</strong><span>Protein</span></div><div><strong>${Math.round(plan.carbs / 3)}g</strong><span>Carbs</span></div><div><strong>${Math.round(plan.fats / 3)}g</strong><span>Fats</span></div></div></article>`).join("")}
    </div>
    <div class="panel" style="margin-top:24px"><h3>Daily water intake</h3><p>Stay hydrated — target 8 glasses.</p><div class="progress-track"><span id="waterProgress" style="width:${state.water / 8 * 100}%"></span></div><strong id="waterText">${state.water} / 8 glasses</strong><div class="water-glasses">${Array.from({ length: 8 }, (_, i) => `<button class="water-glass ${i < state.water ? "full" : ""}" data-water="${i + 1}" aria-label="Set ${i + 1} glasses"></button>`).join("")}</div></div>
  </div></section></div>`;
}

function trackingPage() {
  const t = state.tracking;
  return `
  <div class="page"><header class="page-header"><div class="container"><p class="eyebrow">DAILY FITNESS</p><h1>Your progress at a glance</h1><p>Log the essentials and review how your consistency builds results.</p></div></header>
  <section class="dashboard"><div class="container">
    <div class="metric-grid">
      ${metric("Gym Attendance", t.attendance, "days this month")}
      ${metric("Workouts", t.workouts, "completed")}
      ${metric("Calories Burned", t.calories.toLocaleString(), "kcal")}
      ${metric("Steps", t.steps.toLocaleString(), "this month")}
    </div>
    <div class="dashboard-grid">
      <div class="panel"><h3>Update today's tracking</h3><div class="control-stack">
        <div class="form-field"><label>Current weight (kg)</label><input id="trackWeight" type="number" step=".1" value="${t.weight}"></div>
        <div class="form-field"><label>Calories burned today</label><input id="trackCalories" type="number" value="420"></div>
        <div class="form-field"><label>Steps today</label><input id="trackSteps" type="number" value="7200"></div>
        <button class="button" id="saveTracking">Save Daily Entry</button>
      </div></div>
      <div class="panel"><div class="report-tabs"><button class="report-tab active" data-report="weekly">Weekly</button><button class="report-tab" data-report="monthly">Monthly</button></div><h3 id="reportTitle">Weekly activity</h3><div class="chart" id="reportChart">${[48,72,54,86,68,92,76].map((h,i) => `<div class="chart-bar" style="height:${h}%"><span>${["M","T","W","T","F","S","S"][i]}</span></div>`).join("")}</div></div>
    </div>
  </div></section></div>`;
}

function metric(label, value, detail) {
  return `<div class="card metric"><span>${label}</span><strong>${value}</strong><small>${detail}</small></div>`;
}

function suggestionsPage() {
  const recent = state.history[0];
  return `
  <div class="page"><header class="page-header"><div class="container"><p class="eyebrow">SMART SUGGESTIONS</p><h1>Progress with purpose</h1><p>Guidance based on your history, recovery and goals — never automatic forced progression.</p></div></header>
  <section class="dashboard"><div class="container dashboard-grid">
    <aside class="panel"><h3>Your current profile</h3><div class="control-stack"><div class="form-field"><label>Body weight (kg)</label><input id="currentWeight" type="number" step=".1" value="${state.tracking.weight}"></div><div class="form-field"><label>Fitness goal</label><select id="profileGoal">${["Muscle Building","Fat Loss","Strength","Cardio Fitness"].map(g => `<option ${g === state.goal ? "selected" : ""}>${g}</option>`).join("")}</select></div><div class="form-field"><label>Recovery status</label><select id="recoveryStatus"><option>Well recovered</option><option>Moderately recovered</option><option>Need more rest</option></select></div><button class="button" id="updateSuggestions">Update Suggestions</button></div></aside>
    <div>
      <div class="suggestion-hero"><p class="eyebrow" style="color:#fff">NEXT WORKOUT GUIDANCE</p><h3>Maintain form and listen to recovery</h3><p>For ${recent.exercise}, your latest session was ${recent.weight}kg for ${recent.sets} × ${recent.reps}. Consider a small 2–5% increase only when every rep feels controlled.</p></div>
      <h3 style="margin-top:28px">Exercise-wise suggestions</h3>
      <div class="suggestion-list">
        ${suggestionItem("Bench Press", "Latest: 60kg • 3 × 10", "Try 62.5kg if form is strong")}
        ${suggestionItem("Squats", "Latest: 80kg • 4 × 8", "Maintain 80kg; focus on depth")}
        ${suggestionItem("Deadlift", "Latest: 90kg • 3 × 6", "Rest or repeat 90kg")}
      </div>
      <div class="panel" style="margin-top:24px"><h3>Weight history</h3><div class="table-wrap"><table><thead><tr><th>Exercise</th><th>Weight</th><th>Sets × Reps</th><th>Date</th></tr></thead><tbody>${state.history.map(h => `<tr><td>${h.exercise}</td><td>${h.weight} kg</td><td>${h.sets} × ${h.reps}</td><td>${h.date}</td></tr>`).join("")}</tbody></table></div></div>
    </div>
  </div></section></div>`;
}

function suggestionItem(name, latest, suggestion) {
  return `<div class="suggestion-item"><div class="icon-box">↗</div><div><strong>${name}</strong><small>${latest}</small></div><span class="tag">${suggestion}</span></div>`;
}

function offersPage() {
  const groupSize = state.referralGroupSize || 1;
  const eligible = groupSize === 5;
  const monthlyFee = eligible ? 600 : 700;
  return `
  <div class="page"><header class="page-header"><div class="container"><p class="eyebrow">OFFERS & DISCOUNTS</p><h1>More fitness. Less cost.</h1><p>Limited-time offers for new members, referrals and monthly plans.</p></div></header>
  <section class="dashboard"><div class="container">
    <div class="offer-banner"><div><h3>New Member Special</h3><p>Get 30% off your first 3 months and a complimentary fitness assessment.</p></div><div class="coupon">NEW30</div></div>
    <div class="panel referral-calculator" style="margin-top:24px">
      <div><p class="eyebrow">5-PERSON GROUP OFFER</p><h3>Check your monthly member fee</h3><p>Choose the number of people in your group, including you. A complete 5-person group gets ₹600 per person every month.</p></div>
      <div class="referral-control">
        <label for="referralGroupSize">People in group (including you): <strong id="groupSizeValue">${groupSize}</strong></label>
        <input id="referralGroupSize" type="range" min="1" max="5" step="1" value="${groupSize}">
        <div class="referral-result">
          <span>Monthly fee per member</span><strong id="monthlyFee">₹${monthlyFee}</strong>
          <small id="referralStatus">${eligible ? "Group offer active — ₹100 saved per member" : `${5 - groupSize} more ${5 - groupSize === 1 ? "person" : "people"} needed for ₹600 rate`}</small>
        </div>
      </div>
    </div>
    <div class="offer-grid" style="margin-top:24px">
      ${offerCard("Festival Offer", "25%", "Use FEST25 • Valid until 31 Dec")}
      ${offerCard("Referral Reward", "₹500", "Refer a friend and earn credit")}
      ${offerCard("Monthly Pro", "15%", "Use MONTHLY15 • Valid until 15 Jan")}
    </div>
  </div></section></div>`;
}

function paymentPage() {
  return `
  <div class="page"><header class="page-header"><div class="container"><p class="eyebrow">SECURE PAYMENT</p><h1>Pay for your membership</h1><p>Choose a payment option and scan a merchant UPI QR code with your live camera.</p></div></header>
  <section class="dashboard"><div class="container">
    <div class="payment-methods">
      <button class="payment-method active" data-payment-method="PhonePe"><span class="payment-logo phonepe">P</span><strong>PhonePe</strong><small>UPI / gateway checkout</small></button>
      <button class="payment-method" data-payment-method="Paytm"><span class="payment-logo paytm">P</span><strong>Paytm</strong><small>UPI app via gateway checkout</small></button>
      <button class="payment-method" data-payment-method="RuPay"><span class="payment-logo rupay">R</span><strong>RuPay</strong><small>Card network via gateway checkout</small></button>
    </div>
    <div class="payment-grid">
      <div class="panel">
        <h3>Pay membership with PhonePe checkout</h3>
        <div class="form-field"><label for="paymentAmount">Amount (₹)</label><input id="paymentAmount" type="number" min="1" step=".01" value="700"></div>
        <button class="button button-full" id="createPhonePePayment" style="margin-top:16px">Continue to Secure Checkout</button>
        <p class="payment-note">The gateway checkout will show the payment methods available to your merchant account. Paytm UPI and RuPay card availability depends on gateway configuration.</p>
      </div>
      <div class="panel merchant-qr-panel">
        <h3>Gym merchant QR</h3>
        <div class="merchant-qr-wrap"><img id="merchantQrImage" alt="AN Fitness merchant QR code"><span id="merchantQrStatus">Loading merchant QR...</span></div>
        <p class="payment-note">Customers can scan this QR from their UPI app. For official PhonePe merchant QR, set MERCHANT_QR_IMAGE_URL to the dashboard-provided image URL.</p>
      </div>
    </div>
    <div class="payment-grid">
      <div class="panel scanner-panel">
        <div class="section-heading"><div><p class="eyebrow">LIVE QR SCANNER</p><h3>Scan a UPI QR code</h3></div></div>
        <div class="scanner-stage">
          <video id="paymentVideo" autoplay muted playsinline></video>
          <div class="scanner-frame" aria-hidden="true"></div>
          <div class="scanner-placeholder" id="scannerPlaceholder"><strong>Camera is off</strong><span>Allow camera access to scan a QR code in real time.</span></div>
        </div>
        <div class="scanner-actions">
          <button class="button" id="startPaymentScanner">Start Live Scanner</button>
          <button class="button button-outline hidden" id="stopPaymentScanner">Stop Scanner</button>
        </div>
        <p class="scanner-status" id="scannerStatus">Selected payment option: PhonePe</p>
        <p class="payment-note">Camera scanning reads a UPI QR code locally. A real transaction requires a merchant payment gateway and merchant credentials.</p>
      </div>
      <div class="panel">
        <h3>Detected payment</h3>
        <div class="payment-result" id="paymentResult">
          <span>No QR code detected</span>
          <small>Point your camera at a merchant UPI QR code. The detected payment URI will appear here.</small>
        </div>
        <button class="button button-full hidden" id="openPaymentApp">Open Payment App</button>
        <div class="form-field manual-upi">
          <label for="manualUpiUri">Or paste a UPI payment URI</label>
          <input id="manualUpiUri" type="text" placeholder="upi://pay?pa=...&pn=...">
        </div>
        <button class="button button-outline button-full" id="useManualUpi">Use This URI</button>
      </div>
    </div>
  </div></section></div>`;
}

function offerCard(title, discount, detail) {
  return `<article class="card offer-card"><h3>${title}</h3><div class="discount">${discount}</div><p>${detail}</p><button class="button button-outline" data-action="copy-coupon">Copy Coupon</button></article>`;
}

function adminPage() {
  return `
  <div class="page"><header class="page-header"><div class="container"><p class="eyebrow">ADMIN CONTROL</p><h1>Gym management dashboard</h1><p>Manage members, trainers, plans, attendance, payments and reports.</p></div></header>
  <section class="dashboard"><div class="container">
    <div class="admin-grid">
      ${adminStat("Active Members", "1,248")} ${adminStat("Monthly Revenue", "₹8.4L")} ${adminStat("Attendance Today", "186")} ${adminStat("Pending Payments", "23")}
    </div>
    <div class="admin-actions">
      <button class="button" data-admin="member">+ Add Member</button><button class="button button-outline" data-admin="trainer">Naheed & Abdul</button><button class="button button-outline" data-admin="diet">Diet Plans</button><button class="button button-outline" data-admin="workout">Workout Plans</button><button class="button button-outline" data-admin="payments">Payments</button><button class="button button-outline" data-admin="offers">Offers</button>
    </div>
    <div class="panel"><div class="section-heading"><div><h3>Recent members</h3><p>Latest member activity and membership status.</p></div></div><div class="table-wrap"><table><thead><tr><th>Member</th><th>Plan</th><th>Trainer</th><th>Attendance</th><th>Status</th></tr></thead><tbody>
      ${adminRow("Arjun Rao","Elite","Naheed","24 days","Active")}
      ${adminRow("Priya Shah","Pro","Abdul","19 days","Active")}
    </tbody></table></div></div>
  </div></section></div>`;
}

function adminStat(label, value) {
  return `<div class="card admin-stat"><span>${label}</span><strong>${value}</strong></div>`;
}

function adminRow(name, plan, trainer, attendance, status) {
  return `<tr><td><strong>${name}</strong></td><td>${plan}</td><td>${trainer}</td><td>${attendance}</td><td><span class="status">${status}</span></td></tr>`;
}

function bindPage(page) {
  app.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => {
    const action = button.dataset.action;
    if (action === "join") openAuth("signup");
    if (action === "go-workout") location.hash = "workout";
    if (action === "copy-coupon") {
      navigator.clipboard?.writeText("NEW30");
      showToast("Coupon NEW30 copied");
    }
  }));

  if (page === "workout") bindWorkout();
  if (page === "diet") bindDiet();
  if (page === "tracking") bindTracking();
  if (page === "suggestions") bindSuggestions();
  if (page === "offers") bindOffers();
  if (page === "payment") bindPayment();
  if (page === "admin") {
    app.querySelectorAll("[data-admin]").forEach(button => button.addEventListener("click", () => showToast(`${button.textContent.trim()} panel opened`)));
  }

  function bindPayment() {
    app.querySelectorAll("[data-payment-method]").forEach(button => button.addEventListener("click", () => {
      app.querySelectorAll("[data-payment-method]").forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      document.querySelector("#scannerStatus").textContent = `Selected payment option: ${button.dataset.paymentMethod}`;
      showToast(`${button.dataset.paymentMethod} selected`);
    }));
    document.querySelector("#startPaymentScanner").addEventListener("click", startPaymentScanner);
    document.querySelector("#stopPaymentScanner").addEventListener("click", stopPaymentScanner);
    document.querySelector("#useManualUpi").addEventListener("click", () => {
      const uri = document.querySelector("#manualUpiUri").value.trim();
      if (uri) showDetectedPayment(uri);
      else showToast("Paste a UPI payment URI first");
    });
    document.querySelector("#openPaymentApp").addEventListener("click", () => {
      const uri = document.querySelector("#openPaymentApp").dataset.uri;
      if (uri) window.location.href = uri;
    });
    document.querySelector("#createPhonePePayment").addEventListener("click", createPhonePePayment);
    loadMerchantQr();
    const orderId = new URLSearchParams(location.search).get("orderId");
    if (location.hash === "#payment-result" && orderId) checkPhonePeStatus(orderId);
  }

  async function createPhonePePayment() {
    const amount = document.querySelector("#paymentAmount").value;
    const method = document.querySelector(".payment-method.active")?.dataset.paymentMethod || "PhonePe";
    const button = document.querySelector("#createPhonePePayment");
    button.disabled = true;
    button.textContent = "Creating secure checkout...";
    try {
      const response = await fetch(`${paymentApiBase}/api/payments/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, method })
      });
      const data = await response.json();
      if (!response.ok || !data.redirectUrl) throw new Error(data.error || "Could not create checkout.");
      window.location.href = data.redirectUrl;
    } catch (error) {
      showToast(error.message);
      button.disabled = false;
      button.textContent = "Continue to Secure Checkout";
    }
  }

  async function checkPhonePeStatus(orderId) {
    const status = document.querySelector("#scannerStatus");
    status.textContent = "Checking payment status...";
    try {
      const response = await fetch(`${paymentApiBase}/api/payments/status/${encodeURIComponent(orderId)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not check payment.");
      status.textContent = `Payment status: ${data.state || data.status || "Unknown"}`;
      showToast(`Payment status: ${data.state || data.status || "Unknown"}`);
    } catch (error) {
      status.textContent = "Could not verify payment status.";
      showToast(error.message);
    }
  }

  async function loadMerchantQr() {
    const image = document.querySelector("#merchantQrImage");
    const status = document.querySelector("#merchantQrStatus");
    try {
      const response = await fetch(`${paymentApiBase}/api/merchant-qr`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Merchant QR unavailable.");
      if (data.qrImageUrl) image.src = data.qrImageUrl;
      else if (data.upiUri) image.src = `${paymentApiBase}/api/merchant-qr.png`;
      else throw new Error("Configure MERCHANT_QR_IMAGE_URL or MERCHANT_UPI_VPA in .env.");
      image.classList.add("ready");
      status.classList.add("hidden");
    } catch (error) {
      status.textContent = error.message;
    }
  }

  async function startPaymentScanner() {
    const status = document.querySelector("#scannerStatus");
    if (!navigator.mediaDevices?.getUserMedia) {
      status.textContent = "Camera access is not available in this browser.";
      showToast("Camera access is not supported");
      return;
    }
    if (!("BarcodeDetector" in window)) {
      status.textContent = "Live QR detection is not supported in this browser. Use the manual UPI URI option.";
      showToast("Live QR detection is not supported");
      return;
    }
    try {
      paymentDetector = new BarcodeDetector({ formats: ["qr_code"] });
      paymentStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });
      const video = document.querySelector("#paymentVideo");
      video.srcObject = paymentStream;
      await video.play();
      document.querySelector("#scannerPlaceholder").classList.add("hidden");
      document.querySelector("#startPaymentScanner").classList.add("hidden");
      document.querySelector("#stopPaymentScanner").classList.remove("hidden");
      status.textContent = "Camera live — point it at a UPI QR code.";
      scanPaymentFrame();
    } catch (error) {
      status.textContent = "Camera permission was denied or the camera is unavailable.";
      showToast("Camera could not start");
    }
  }

  async function scanPaymentFrame() {
    const video = document.querySelector("#paymentVideo");
    if (!video || !paymentDetector || !paymentStream) return;
    try {
      const codes = await paymentDetector.detect(video);
      const value = codes.find(code => code.rawValue)?.rawValue;
      if (value) {
        showDetectedPayment(value);
        stopPaymentScanner();
        return;
      }
    } catch {
      // A frame can be unavailable while the camera is starting.
    }
    paymentScanFrame = requestAnimationFrame(scanPaymentFrame);
  }

  function showDetectedPayment(value) {
    const result = document.querySelector("#paymentResult");
    const openButton = document.querySelector("#openPaymentApp");
    if (!result || !openButton) return;
    if (!/^upi:\/\/pay\?/i.test(value)) {
      result.innerHTML = `<span>QR code detected</span><small>${escapeHtml(value)}</small>`;
      openButton.classList.add("hidden");
      showToast("Detected QR is not a UPI payment URI");
      return;
    }
    const uri = new URL(value);
    const payee = uri.searchParams.get("pn") || uri.searchParams.get("pa") || "Merchant";
    const amount = uri.searchParams.get("am");
    result.innerHTML = `<span>${escapeHtml(payee)}</span><small>${amount ? `Amount: ₹${escapeHtml(amount)} • ` : ""}UPI payment URI detected</small>`;
    openButton.dataset.uri = value;
    openButton.classList.remove("hidden");
    document.querySelector("#scannerStatus").textContent = "UPI payment URI detected.";
    showToast("UPI QR code detected");
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function bindOffers() {
    const range = document.querySelector("#referralGroupSize");
    if (!range) return;
    range.addEventListener("input", () => {
      const groupSize = Number(range.value);
      const eligible = groupSize === 5;
      state.referralGroupSize = groupSize;
      saveState();
      document.querySelector("#groupSizeValue").textContent = groupSize;
      document.querySelector("#monthlyFee").textContent = eligible ? "₹600" : "₹700";
      document.querySelector("#referralStatus").textContent = eligible
        ? "Group offer active — ₹100 saved per member"
        : `${5 - groupSize} more ${5 - groupSize === 1 ? "person" : "people"} needed for ₹600 rate`;
    });
  }
}

function stopPaymentScanner() {
  cancelAnimationFrame(paymentScanFrame);
  paymentScanFrame = null;
  if (paymentStream) paymentStream.getTracks().forEach(track => track.stop());
  paymentStream = null;
  paymentDetector = null;
  const video = document.querySelector("#paymentVideo");
  if (video) video.srcObject = null;
  const startButton = document.querySelector("#startPaymentScanner");
  const stopButton = document.querySelector("#stopPaymentScanner");
  const placeholder = document.querySelector("#scannerPlaceholder");
  if (startButton) startButton.classList.remove("hidden");
  if (stopButton) stopButton.classList.add("hidden");
  if (placeholder) placeholder.classList.remove("hidden");
}

function bindWorkout() {
  app.querySelectorAll(".exercise-item").forEach(item => item.addEventListener("click", () => {
    app.querySelectorAll(".exercise-item").forEach(e => e.classList.remove("active"));
    item.classList.add("active");
    document.querySelector("#exerciseName").value = item.dataset.exercise;
  }));
  document.querySelector("#saveWorkout").addEventListener("click", () => {
    state.workout = {
      exercise: document.querySelector("#exerciseName").value,
      sets: Number(document.querySelector("#setCount").value),
      reps: Number(document.querySelector("#repCount").value),
      rest: 60
    };
    saveState();
    document.querySelector("#timerDetail").textContent = `${state.workout.sets} sets × ${state.workout.reps} reps • 60s set gap`;
    showToast("Workout plan saved");
  });
  document.querySelector("#startTimer").addEventListener("click", startTimer);
  document.querySelector("#resetTimer").addEventListener("click", resetTimer);
  document.querySelector("#dismissAlarm").addEventListener("click", () => {
    stopRepeatingAlarm();
    document.querySelector("#timerStatus").textContent = "Alarm dismissed — ready for your next set";
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const confirmation = new SpeechSynthesisUtterance("Alarm dismissed");
      confirmation.lang = "en-IN";
      window.speechSynthesis.speak(confirmation);
    }
    showToast("Alarm dismissed");
  });
}

function startTimer() {
  if (timerRunning) return;
  stopRepeatingAlarm();
  timerSeconds = 60;
  timerRunning = true;
  document.querySelector("#timerStatus").textContent = "60-second set gap running";
  document.querySelector("#startTimer").textContent = "Alarm Running...";
  document.querySelector("#dismissAlarm").classList.add("hidden");
  prepareAlarm();
  startVoiceAssistant();
  updateTimerDisplay();
  timerInterval = setInterval(() => {
    timerSeconds--;
    updateTimerDisplay();
    if (timerSeconds <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;
      document.querySelector("#timerStatus").textContent = "Rest complete — ready for your next set!";
      document.querySelector("#startTimer").textContent = "Start 60-Second Alarm";
      startRepeatingAlarm();
      showToast("Rest complete! Start your next set.");
      if ("Notification" in window && Notification.permission === "granted") new Notification("AN Fitness", { body: "Rest complete — ready for your next set!" });
    }

  }, 1000);
}

function prepareAlarm() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    showToast("Browser audio alarm is unavailable");
    return;
  }
  if (!alarmContext) alarmContext = new AudioContextClass();
  alarmContext.resume().catch(() => showToast("Audio alarm could not start"));
}

function playAlarm() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!alarmContext) alarmContext = new AudioContextClass();
  alarmContext.resume().then(() => {
    const compressor = alarmContext.createDynamicsCompressor();
    const masterGain = alarmContext.createGain();
    const filter = alarmContext.createBiquadFilter();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 7;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;
    masterGain.gain.value = 0.62;
    filter.type = "lowpass";
    filter.frequency.value = 3200;
    filter.Q.value = 1.2;
    masterGain.connect(filter);
    filter.connect(compressor);
    compressor.connect(alarmContext.destination);

    const playTone = (delay, frequency, duration = 0.25, waveType = "sine") => {
      const start = alarmContext.currentTime + delay;
      const layers = [
        { multiplier: 1, gain: 0.34, type: waveType },
        { multiplier: 2, gain: 0.11, type: "triangle" },
        { multiplier: 0.5, gain: 0.15, type: "sine" }
      ];
      layers.forEach(layer => {
        const oscillator = alarmContext.createOscillator();
        const gain = alarmContext.createGain();
        oscillator.type = layer.type;
        oscillator.frequency.value = frequency * layer.multiplier;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(layer.gain, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.connect(gain);
        gain.connect(masterGain);
        alarmOscillators.add(oscillator);
        oscillator.onended = () => alarmOscillators.delete(oscillator);
        oscillator.start(start);
        oscillator.stop(start + duration + 0.02);
      });
    };
    playTone(0, 523.25, 0.22, "triangle");
    playTone(0.24, 659.25, 0.22, "triangle");
    playTone(0.48, 783.99, 0.22, "triangle");
    playTone(0.72, 1046.50, 0.42, "square");
    playTone(1.18, 783.99, 0.22, "triangle");
    playTone(1.42, 1046.50, 0.22, "triangle");
    playTone(1.66, 1318.51, 0.55, "sine");
  }).catch(() => showToast("Audio alarm could not start"));
}

function startRepeatingAlarm() {
  if (alarmActive) return;
  alarmActive = true;
  const dismissButton = document.querySelector("#dismissAlarm");
  if (dismissButton) dismissButton.classList.remove("hidden");
  document.querySelector("#globalDismissAlarm").classList.remove("hidden");
  playAlarm();
  alarmInterval = setInterval(playAlarm, 2600);
  startVoiceAssistant();
}

function startVoiceAssistant() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const voiceStatus = document.querySelector("#voiceStatus");
  if (voiceRecognition) return;
  if (!SpeechRecognition) {
    if (voiceStatus) voiceStatus.textContent = "Voice control unavailable in this browser";
    showToast("Voice control unavailable — use Dismiss Alarm");
    return;
  }

  voiceRecognition = new SpeechRecognition();
  voiceListening = true;
  voiceRecognition.continuous = true;
  voiceRecognition.interimResults = false;
  voiceRecognition.lang = "en-US";
  if ("processLocally" in voiceRecognition) voiceRecognition.processLocally = true;
  voiceRecognition.onstart = () => {
    voiceNetworkRetries = 0;
    if (voiceStatus) voiceStatus.textContent = 'Listening — say "dismiss" or "stop alarm"';
  };
  voiceRecognition.onresult = event => {
    const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase().trim();
    if (alarmActive && /(\bdismiss\b|\bstop\b.*\b(?:alarm|alaram)\b|\bcancel\b.*\b(?:alarm|alaram)\b)/.test(transcript)) {
      dismissAlarmFromVoice();
    }
  };
  voiceRecognition.onend = () => {
    if (voiceListening && voiceRecognition) {
      try {
        voiceRecognition.start();
      } catch {
        showToast("Voice listening restarted slowly");
      }
    }
  };
  voiceRecognition.onerror = event => {
    if (event.error === "network") {
      if (voiceStatus) voiceStatus.textContent = "Voice network unavailable — retrying";
      retryVoiceAssistant();
    } else if (event.error === "not-allowed") {
      if (voiceStatus) voiceStatus.textContent = "Microphone permission needed";
      showToast("Allow microphone access to use voice dismissal");
    } else if (event.error !== "no-speech" && event.error !== "aborted") {
      showToast(`Voice control error: ${event.error}`);
    }
  };

  try {
    voiceRecognition.start();
  } catch {
    voiceListening = false;
    showToast("Voice listening could not start");
  }
}

function retryVoiceAssistant() {
  clearTimeout(voiceRetryTimeout);
  voiceListening = false;
  if (voiceRecognition) {
    voiceRecognition.onend = null;
    voiceRecognition.onerror = null;
    try {
      voiceRecognition.stop();
    } catch {
      // Recognition may already have stopped.
    }
    voiceRecognition = null;
  }

  if (voiceNetworkRetries >= 3) {
    const voiceStatus = document.querySelector("#voiceStatus");
    if (voiceStatus) voiceStatus.textContent = "Voice network unavailable — use Dismiss Alarm";
    showToast("Voice service unavailable — use Dismiss Alarm");
    return;
  }

  voiceNetworkRetries++;
  voiceRetryTimeout = setTimeout(() => {
    if (timerRunning || alarmActive) startVoiceAssistant();
  }, 3000);
}

function dismissAlarmFromVoice() {
  stopRepeatingAlarm();
  const status = document.querySelector("#timerStatus");
  if (status) status.textContent = "Alarm dismissed by voice";
  showToast("Alarm dismissed by voice");
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const confirmation = new SpeechSynthesisUtterance("Alarm dismissed");
    confirmation.lang = "en-IN";
    confirmation.rate = 1.05;
    window.speechSynthesis.speak(confirmation);
  }
}

function stopRepeatingAlarm() {
  clearInterval(alarmInterval);
  alarmInterval = null;
  alarmActive = false;
  alarmOscillators.forEach(oscillator => {
    try {
      oscillator.stop();
    } catch {
      // The oscillator may already have completed.
    }
  });
  alarmOscillators.clear();
  clearTimeout(voiceRetryTimeout);
  voiceRetryTimeout = null;
  voiceNetworkRetries = 0;
  voiceListening = false;
  if (voiceRecognition) {
    voiceRecognition.onend = null;
    try {
      voiceRecognition.stop();
    } catch {
      // Recognition may already have stopped.
    }
    voiceRecognition = null;
  }
  const dismissButton = document.querySelector("#dismissAlarm");
  if (dismissButton) dismissButton.classList.add("hidden");
  document.querySelector("#globalDismissAlarm").classList.add("hidden");
}

function updateTimerDisplay() {
  const min = Math.floor(timerSeconds / 60).toString().padStart(2, "0");
  const sec = (timerSeconds % 60).toString().padStart(2, "0");
  document.querySelector("#timerValue").textContent = `${min}:${sec}`;
}

function resetTimer() {
  clearInterval(timerInterval);
  stopRepeatingAlarm();
  timerRunning = false;
  timerSeconds = 0;
  document.querySelector("#timerValue").textContent = "00:00";
  document.querySelector("#timerStatus").textContent = "Ready for set 1";
  document.querySelector("#startTimer").textContent = "Start 60-Second Alarm";
}

function bindDiet() {
  app.querySelectorAll("[data-goal]").forEach(button => button.addEventListener("click", () => {
    state.goal = button.dataset.goal;
    saveState();
    setPage("diet");
  }));
  app.querySelectorAll("[data-water]").forEach(button => button.addEventListener("click", () => {
    state.water = Number(button.dataset.water);
    saveState();
    document.querySelectorAll(".water-glass").forEach((g,i) => g.classList.toggle("full", i < state.water));
    document.querySelector("#waterProgress").style.width = `${state.water / 8 * 100}%`;
    document.querySelector("#waterText").textContent = `${state.water} / 8 glasses`;
  }));
}

function bindTracking() {
  document.querySelector("#saveTracking").addEventListener("click", () => {
    state.tracking.weight = Number(document.querySelector("#trackWeight").value);
    state.tracking.calories += Number(document.querySelector("#trackCalories").value);
    state.tracking.steps += Number(document.querySelector("#trackSteps").value);
    saveState();
    showToast("Daily tracking saved");
  });
  app.querySelectorAll("[data-report]").forEach(button => button.addEventListener("click", () => {
    app.querySelectorAll("[data-report]").forEach(b => b.classList.remove("active"));
    button.classList.add("active");
    const monthly = button.dataset.report === "monthly";
    document.querySelector("#reportTitle").textContent = monthly ? "Monthly activity" : "Weekly activity";
    const values = monthly ? [52,68,61,78,74,88,82,91,76,84,93,86] : [48,72,54,86,68,92,76];
    document.querySelector("#reportChart").innerHTML = values.map((h,i) => `<div class="chart-bar" style="height:${h}%"><span>${monthly ? i + 1 : ["M","T","W","T","F","S","S"][i]}</span></div>`).join("");
  }));
}

function bindSuggestions() {
  document.querySelector("#updateSuggestions").addEventListener("click", () => {
    state.tracking.weight = Number(document.querySelector("#currentWeight").value);
    state.goal = document.querySelector("#profileGoal").value;
    saveState();
    showToast("Suggestions updated from your profile");
  });
}

function openAuth(mode = "login") {
  authModal.showModal();
  setAuthMode(mode);
}

function setAuthMode(mode) {
  document.querySelectorAll(".auth-tab").forEach(t => t.classList.toggle("active", t.dataset.auth === mode));
  document.querySelector(".signup-only").classList.toggle("hidden", mode !== "signup");
  document.querySelector("#authTitle").textContent = mode === "signup" ? "Create your account" : "Welcome back";
  document.querySelector("#authSubtitle").textContent = mode === "signup" ? "Start building a stronger version of you." : "Continue your fitness journey.";
  document.querySelector("#authSubmit").textContent = mode === "signup" ? "Create Account" : "Login";
  document.querySelector("#forgotButton").classList.toggle("hidden", mode === "signup");
  authForm.dataset.mode = mode;
}

document.querySelectorAll(".auth-tab").forEach(tab => tab.addEventListener("click", () => setAuthMode(tab.dataset.auth)));
document.querySelector("#modalClose").addEventListener("click", () => authModal.close());
document.querySelector("#loginButton").addEventListener("click", () => openAuth("login"));
document.querySelector("#joinButton").addEventListener("click", () => openAuth("signup"));
document.querySelector("#paymentHeaderButton").addEventListener("click", () => {
  location.hash = "payment";
});
document.querySelector("#forgotButton").addEventListener("click", () => showToast("Password reset link would be sent to your email"));
document.querySelector("#globalDismissAlarm").addEventListener("click", () => {
  stopRepeatingAlarm();
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const confirmation = new SpeechSynthesisUtterance("Alarm dismissed");
    confirmation.lang = "en-IN";
    window.speechSynthesis.speak(confirmation);
  }
  showToast("Alarm dismissed");
});
authForm.addEventListener("submit", event => {
  event.preventDefault();
  const mode = authForm.dataset.mode || "login";
  state.user = { name: document.querySelector("#authName").value || "AN Fitness Member", email: document.querySelector("#authEmail").value };
  saveState();
  authModal.close();
  showToast(mode === "signup" ? "Account created successfully" : "Logged in successfully");
  document.querySelector("#loginButton").textContent = state.user.name.split(" ")[0];
});

document.querySelector("#themeButton").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("pulsefit-theme", document.body.classList.contains("dark") ? "dark" : "light");
});
menuButton.addEventListener("click", () => {
  nav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", nav.classList.contains("open"));
});
document.querySelectorAll(".main-nav a").forEach(link => link.addEventListener("click", event => {
  event.preventDefault();
  location.hash = link.dataset.page;
}));

window.addEventListener("hashchange", () => setPage(location.hash.slice(1) || "home"));
if (localStorage.getItem("pulsefit-theme") === "dark") document.body.classList.add("dark");
if (state.user) document.querySelector("#loginButton").textContent = state.user.name.split(" ")[0];
setPage(location.hash.slice(1) || "home");

if ("Notification" in window && Notification.permission === "default") {
  document.addEventListener("click", () => Notification.requestPermission(), { once: true });
}

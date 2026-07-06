console.log("REIA loaded");

// =====================
// 1. SAFE HELPERS
// =====================
function safe(v) {
  return isNaN(v) || v === null || v === undefined ? 0 : v;
}

// =====================
// 2. PRICE
// =====================
function extractPrice() {
  const text = document.body.innerText;
  const match = text.match(/\$[\d,]{6,}/);
  return match ? parseInt(match[0].replace(/[^\d]/g, "")) : 0;
}

// =====================
// 3. COST EXTRACTION (IMPORTANT - RESTORED)
// =====================
function getValue(type) {
  const html = document.documentElement.innerHTML;

  // Find the JSON object containing the requested type
  const regex = new RegExp(
    `\\{[^{}]*"type":"${type}"[^{}]*\\}`,
    "g"
  );

  const match = html.match(regex);

  if (!match || match.length === 0) {
    console.log(`REIA: ${type} not found`);
    return 0;
  }

  try {
    const obj = JSON.parse(match[0]);
    return obj.amount || 0;
  } catch (e) {
    console.error("REIA JSON parse error:", e);
    return 0;
  }
}

function extractCosts() {
  return {
    tax: getValue("property_tax"),
    insurance: getValue("home_insurance"),
    hoa: getValue("hoa_fees"),
    mortgageInsurance: getValue("mortgage_insurance")
  };
}

// =====================
// 4. MODEL (STABLE)
// =====================
function calculate(price, rent, mgmtPct) {
  const c = extractCosts();

  const mgmtFee = rent * (mgmtPct / 100);
  const maintenance = rent * 0.08;
  const vacancy = rent * 0.05;

  const totalMonthlyCost =
    safe(c.tax) +
    safe(c.insurance) +
    safe(c.hoa) +
    safe(c.mortgageInsurance) +
    mgmtFee;

  const cashFlow = rent - totalMonthlyCost;
  const annual = cashFlow * 12;

  const roi = price ? annual / price : 0;

  return {
    price,
    rent,
    mgmtPct,
    breakdown: c,
    totalMonthlyCost,
    cashFlow,
    roi,
    mgmtFee
  };
}

// =====================
// 5. UI (SLIDERS + COSTS TOGETHER)
// =====================
function render(price) {
  const box = document.createElement("div");
  box.id = "reia-box";

  box.style = `
    position: fixed;
    top: 120px;
    right: 20px;
    width: 380px;
    background: white;
    border: 1px solid #ddd;
    padding: 12px;
    z-index: 999999;
    font-family: Arial;
    border-radius: 10px;
    box-shadow: 0 10px 20px rgba(0,0,0,0.15);
  `;

  const state = {
    price: price,
    rent: price * 0.01,
    mgmt: 10
  };

  box.innerHTML = `
    <div style="font-weight:700">REIA (Ver stable) <br>Good deal ROI >= 5%</div>

    <hr/>

    <div style="margin-top:10px;">
  <b>Price:</b> $<span id="priceLabel"></span>
      <input
        id="priceSlider"
        type="range"
        min="50000"
        max="1500000"
        step="2500"
      />
    </div>

    <div style="margin-top:10px;">
      <b>Rent:</b> $<span id="rentLabel"></span>
      <input id="rentSlider" type="range" min="500" max="10000" step="50">
    </div>

    <div style="margin-top:10px;">
      <b>Mgmt %:</b> <span id="mgmtLabel"></span>%
      <input id="mgmtSlider" type="range" min="0" max="80" step="1">
    </div>

    <hr/>

    <div id="costs"></div>

    <hr/>

    <div id="output"></div>
  `;

  function recalc() {
    const r = calculate(state.price, state.rent, state.mgmt);

    const c = r.breakdown;

    box.querySelector("#priceLabel").innerText =
      state.price.toLocaleString();

    box.querySelector("#rentLabel").innerText =
      state.rent.toLocaleString();

    box.querySelector("#mgmtLabel").innerText =
      state.mgmt;

    // COSTS (RESTORED - THIS WAS YOUR ISSUE)
    box.querySelector("#costs").innerHTML = `
      <div><b>Costs</b></div>
      <div>Property Tax: $${safe(c.tax)}</div>
      <div>Home insurance: $${safe(c.insurance)}</div>
      <div>HOA fees: $${safe(c.hoa)}</div>
      <div>Management fee: $${r.mgmtFee.toFixed(0)}</div>
    `;

    box.querySelector("#output").innerHTML = `
      <div><b>Total Cost:</b> $${r.totalMonthlyCost.toFixed(0)}</div>
      <div><b>Cash Flow:</b> $${r.cashFlow.toFixed(0)}</div>
      <div><b>ROI:</b> ${(r.roi * 100).toFixed(2)}%</div>

      <div style="margin-top:10px;font-weight:700">
        ${r.roi >= 0.05 ? "🟢 GOOD DEAL (>=5%)" : "🔴 BAD DEAL"}
      </div>
    `;
  }

  const priceSlider = box.querySelector("#priceSlider");
  const rentSlider = box.querySelector("#rentSlider");
  const mgmtSlider = box.querySelector("#mgmtSlider");

  priceSlider.value = state.price;
  rentSlider.value = state.rent;
  mgmtSlider.value = state.mgmt;

  priceSlider.addEventListener("input", (e) => {
    state.price = parseInt(e.target.value);

    // optional but recommended:
    state.rent = state.price * 0.01;

    recalc();
  });

  rentSlider.addEventListener("input", e => {
    state.rent = parseInt(e.target.value);
    recalc();
  });

  mgmtSlider.addEventListener("input", e => {
    state.mgmt = parseInt(e.target.value);
    recalc();
  });

  document.body.appendChild(box);
  recalc();
}

// =====================
// 6. RUN
// =====================
let lastPrice = null;

function run() {
  const price = extractPrice();
  if (!price) return;

  // avoid re-rendering same state repeatedly
  if (price === lastPrice) return;
  lastPrice = price;

  // remove old panel if exists
  const old = document.getElementById("reia-box");
  if (old) old.remove();

  render(price);
}

run();


const observer = new MutationObserver(() => {
  run();
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});

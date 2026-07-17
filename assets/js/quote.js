(() => {
  const CONFIG = window.HML_CONFIG || {};
  const JOBS = window.HML_JOBS || {};
  const BASE = window.HML_SITE_BASE || "";
  const ATTENDANCE_CHARGE = Number(CONFIG.attendanceCharge || 75);
  const $ = (selector) => document.querySelector(selector);
  let draft = null;
  let selectedRoute = "";

  document.addEventListener("DOMContentLoaded", () => {
    try {
      draft = JSON.parse(localStorage.getItem("hmlQuoteDraft") || "null");
    } catch {
      draft = null;
    }

    document.querySelectorAll("[data-route]").forEach((button) => {
      button.addEventListener("click", () => chooseRoute(button.dataset.route));
    });
    ["#confirm-accuracy", "#confirm-attendance", "#confirm-terms"].forEach((selector) => {
      $(selector)?.addEventListener("change", updateActions);
    });
    $("#quote-book")?.addEventListener("click", continueToBooking);
    $("#quote-pay")?.addEventListener("click", startCheckout);
    render();
  });

  function render() {
    if (!draft?.estimate || !Array.isArray(draft.jobs)) return;

    const estimate = draft.estimate;
    $("#quote-reference").textContent = draft.reference || estimate.reference || "";

    $("#quote-jobs").innerHTML = draft.jobs.map((row) => {
      const job = JOBS[row.id] || { name: row.id };
      const material = row.materials || {};
      const product = material.productName || "";
      const source = sourceLabel(material.source);
      const productLink = validUrl(material.productUrl)
        ? `<a class="quote-product-link" href="${escapeAttribute(material.productUrl)}" target="_blank" rel="noopener">Open selected product</a>`
        : "";
      const price = material.source === "product_link" && Number(material.unitPrice)
        ? `<p><strong>Product price checked:</strong> £${money(material.unitPrice)}${material.retailer ? ` from ${escapeHtml(material.retailer)}` : ""}</p>`
        : "";
      const checked = material.productCheckedAt
        ? `<p class="small-print">Page checked ${new Date(material.productCheckedAt).toLocaleString("en-GB")}. Retailer price and availability can change before the order is placed.</p>`
        : "";
      return `<div class="quote-job"><h3>${row.qty} × ${escapeHtml(job.name)}</h3>${source ? `<p><strong>Item:</strong> ${escapeHtml(source)}</p>` : ""}${product ? `<p>${escapeHtml(product)}</p>` : ""}${price}${productLink}${checked}</div>`;
    }).join("");

    const details = [];
    if (draft.common?.postcode) details.push(["Postcode", draft.common.postcode]);
    if (draft.common?.accessLabel) details.push(["Access", draft.common.accessLabel]);
    if (draft.common?.parkingLabel) details.push(["Parking", draft.common.parkingLabel]);
    if (draft.common?.urgencyLabel) details.push(["Timing", draft.common.urgencyLabel]);
    $("#quote-details").innerHTML = details.map(([label, value]) => `<div class="summary-line"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");

    const fixedButton = $("#route-fixed");
    if (!estimate.fixedReady) {
      fixedButton.disabled = true;
      fixedButton.classList.add("disabled");
      $("#fixed-unavailable").textContent = estimate.review
        ? "A fixed price is not available because one or more details require checking. You can still book the estimated-price visit."
        : "A fixed price is not available until all essential product, access, parking and compatibility details are confirmed.";
    } else {
      fixedButton.disabled = false;
      fixedButton.classList.remove("disabled");
      $("#fixed-unavailable").textContent = "The fixed price applies only to the listed scope and confirmed assumptions.";
    }

    $("#quote-lines").innerHTML = [
      ["Labour", `£${money(estimate.labour)}`],
      ["Consumables", `£${money(estimate.consumablesLow)}–£${money(estimate.consumablesHigh)}`],
      ["Selected products", `£${money(estimate.suppliedItemsLow)}–£${money(estimate.suppliedItemsHigh)}`],
      ["Delivery and handling", `£${money((estimate.deliveryLow || 0) + (estimate.handlingLow || 0))}–£${money((estimate.deliveryHigh || 0) + (estimate.handlingHigh || 0))}`],
      ["Travel and parking", `£${money((estimate.travel || 0) + (estimate.parkingLow || 0))}–£${money((estimate.travel || 0) + (estimate.parkingHigh || 0))}`]
    ].map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("");

    const notice = $("#quote-notice");
    if (estimate.unsafe) {
      notice.className = "notice danger";
      notice.textContent = "The information includes a safety concern. This cannot be accepted as a normal fixed-price job online.";
      $("#route-fixed").disabled = true;
      $("#route-estimate").disabled = true;
    } else if (estimate.review) {
      notice.className = "notice warning";
      notice.textContent = "The work or product compatibility needs on-site assessment. The £75 estimated-price route is available.";
    } else if (estimate.fixedReady) {
      notice.className = "notice success";
      notice.textContent = "The details are complete enough to offer both a fixed price and an estimated-price visit. Choose the route that matches how certain you are.";
    } else {
      notice.className = "notice";
      notice.textContent = "This remains a guide because one or more details are uncertain. Choose the estimated-price visit or return to the helper to add more information.";
    }

    renderUnselectedTotal();
    updateActions();
  }

  function chooseRoute(route) {
    if (!draft?.estimate || draft.estimate.unsafe) return;
    if (route === "fixed" && !draft.estimate.fixedReady) return;
    selectedRoute = route;
    draft.quoteRoute = route;

    document.querySelectorAll(".quote-route").forEach((button) => {
      button.classList.toggle("selected", button.dataset.route === route);
    });
    $("#quote-confirmations").classList.remove("hidden");
    $("#accuracy-check-wrap").classList.toggle("hidden", route !== "fixed");
    if (route !== "fixed") $("#confirm-accuracy").checked = false;

    const chargeText = route === "fixed"
      ? `I understand that if materially inaccurate or incomplete information, an incompatible selected item or undisclosed site conditions prevent completion within the fixed scope, a revised quote may be offered. If I decline it after attendance, the unused balance will be refunded less the £${ATTENDANCE_CHARGE} attendance and assessment charge. The deduction does not apply where the issue was caused by Handy-Man London.`
      : `I understand that £${ATTENDANCE_CHARGE} is charged for attendance and assessment and is credited towards the work if I accept the price and proceed. Additional work will not be carried out without agreement.`;
    $("#attendance-check-text").textContent = chargeText;
    $("#route-legal-summary").textContent = route === "fixed"
      ? `Fixed price: the total is binding only for the exact scope, selected product and assumptions listed. If the actual job matches the confirmed information, ordinary estimating risk remains with Handy-Man London.`
      : `Estimated range: the final price depends on what is found on site. You will be told the price before additional work proceeds.`;

    renderSelectedTotal();
    updateActions();
  }

  function renderUnselectedTotal() {
    const estimate = draft?.estimate;
    if (!estimate) return;
    const total = $("#quote-total");
    total.className = "quote-total";
    total.innerHTML = `<small>Choose a booking route</small><strong>£${money(estimate.low)}–£${money(estimate.high)}</strong><span>${formatTime(estimate.minutes)} expected visit time</span>`;
    const status = $("#quote-status");
    status.textContent = estimate.fixedReady ? "Fixed or estimated" : estimate.review ? "Review required" : "Guide estimate";
    status.className = "quote-status" + (estimate.review ? " review" : "");
  }

  function renderSelectedTotal() {
    const estimate = draft.estimate;
    const total = $("#quote-total");
    const status = $("#quote-status");

    if (selectedRoute === "fixed") {
      total.className = "quote-total fixed";
      total.innerHTML = `<small>Fixed price</small><strong>£${money(estimate.fixedTotal)}</strong><span>Full amount payable when secure payment is activated · ${formatTime(estimate.minutes)} expected visit time</span>`;
      status.textContent = "Fixed price selected";
      status.className = "quote-status fixed";
    } else {
      total.className = "quote-total";
      total.innerHTML = `<small>Attendance and assessment</small><strong>£${money(ATTENDANCE_CHARGE)}</strong><span>Estimated total £${money(estimate.low)}–£${money(estimate.high)} · £${money(ATTENDANCE_CHARGE)} credited if the work proceeds</span>`;
      status.textContent = "Estimated range selected";
      status.className = "quote-status";
    }
  }

  function confirmationsComplete() {
    if (!selectedRoute) return false;
    if (!$("#confirm-attendance").checked || !$("#confirm-terms").checked) return false;
    if (selectedRoute === "fixed" && !$("#confirm-accuracy").checked) return false;
    return true;
  }

  function updateActions() {
    const ready = confirmationsComplete();
    const book = $("#quote-book");
    book.disabled = !ready;

    const pay = $("#quote-pay");
    pay.hidden = !(ready && CONFIG.checkoutApi);
    $("#payment-note").textContent = !selectedRoute
      ? "Choose a quote option and accept the terms before continuing."
      : !ready
      ? "Tick the confirmations above to continue."
      : CONFIG.checkoutApi
      ? "Secure payment is available for the selected route."
      : "Payment is not active yet. Your selected route will carry into the booking page.";
  }

  function buildBookingDraft() {
    const amountDue = selectedRoute === "fixed"
      ? Number(draft.estimate.fixedTotal || 0)
      : ATTENDANCE_CHARGE;
    return {
      description: draft.description,
      jobs: draft.jobs,
      postcode: draft.common?.postcode || "",
      parking: draft.common?.parking || "unknown",
      access: draft.common?.access || "",
      estimate: draft.estimate,
      quoteReference: draft.reference,
      quoteRoute: selectedRoute,
      amountDue,
      attendanceCharge: ATTENDANCE_CHARGE,
      confirmations: {
        accuracy: selectedRoute === "fixed" ? $("#confirm-accuracy").checked : null,
        attendanceTerms: $("#confirm-attendance").checked,
        terms: $("#confirm-terms").checked,
        acceptedAt: new Date().toISOString()
      },
      materials: draft.jobs.map((job) => ({ id: job.id, materials: job.materials || {} })),
      answers: { common: draft.common || {}, jobs: draft.jobs },
      createdAt: draft.createdAt || new Date().toISOString()
    };
  }

  function continueToBooking() {
    if (!confirmationsComplete()) return;
    localStorage.setItem("hmlBookingDraft", JSON.stringify(buildBookingDraft()));
    location.href = BASE + "/booking.html";
  }

  async function startCheckout() {
    if (!confirmationsComplete() || !CONFIG.checkoutApi) return;
    const button = $("#quote-pay");
    button.disabled = true;
    button.textContent = "Opening secure payment…";
    try {
      const response = await fetch(CONFIG.checkoutApi, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ quote: { ...draft, ...buildBookingDraft() } })
      });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Payment unavailable");
      location.href = data.url;
    } catch {
      button.disabled = false;
      button.textContent = "Pay securely";
      const notice = $("#quote-notice");
      notice.className = "notice warning";
      notice.textContent = "Secure payment is temporarily unavailable. Nothing has been charged.";
    }
  }

  function sourceLabel(source) {
    return ({
      owned: "Already owned by customer",
      product_link: "Selected from the customer’s retailer link and included in the quote"
    })[source] || "";
  }

  function validUrl(value) {
    return /^https?:\/\//i.test(String(value || ""));
  }

  function money(value) {
    const number = Number(value || 0);
    return Number.isInteger(number) ? String(number) : number.toFixed(2);
  }

  function formatTime(minutes) {
    const mins = Number(minutes || 0);
    if (mins < 60) return `${mins} minutes`;
    const hours = Math.floor(mins / 60);
    const remainder = mins % 60;
    return `${hours} hr${hours === 1 ? "" : "s"}${remainder ? ` ${remainder} min` : ""}`;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);
  }

  function escapeAttribute(value) {
    return escapeHtml(value);
  }
})();

(() => {
  const CONFIG = window.HML_CONFIG || {};
  const JOBS = window.HML_JOBS || {};
  const BASE = window.HML_SITE_BASE || "";
  const $ = (selector) => document.querySelector(selector);
  let draft = null;

  document.addEventListener("DOMContentLoaded", () => {
    try {
      draft = JSON.parse(localStorage.getItem("hmlQuoteDraft") || "null");
    } catch {
      draft = null;
    }

    render();
    $("#quote-book")?.addEventListener("click", continueToBooking);
    $("#quote-pay")?.addEventListener("click", startCheckout);
  });

  function render() {
    if (!draft?.estimate || !Array.isArray(draft.jobs)) return;

    const estimate = draft.estimate;
    $("#quote-reference").textContent = draft.reference || estimate.reference || "";

    const status = $("#quote-status");
    status.textContent = estimate.fixedReady
      ? "Fixed quote ready"
      : estimate.review
      ? "Review required"
      : "Guide estimate";
    status.className =
      "quote-status " + (estimate.fixedReady ? "fixed" : estimate.review ? "review" : "");

    $("#quote-jobs").innerHTML = draft.jobs.map((row) => {
      const job = JOBS[row.id] || { name: row.id };
      const material = row.materials || {};
      const product = material.productName || material.preference || "";
      const source = sourceLabel(material.source);
      const productLink = validUrl(material.productUrl)
        ? `<a class="quote-product-link" href="${escapeHtml(material.productUrl)}" target="_blank" rel="noopener">Open selected product</a>`
        : "";
      return `<div class="quote-job"><h3>${row.qty} × ${escapeHtml(job.name)}</h3>${source ? `<p><strong>Item:</strong> ${escapeHtml(source)}</p>` : ""}${product ? `<p>${escapeHtml(product)}</p>` : ""}${productLink}</div>`;
    }).join("");

    const details = [];
    if (draft.common?.postcode) details.push(["Postcode", draft.common.postcode]);
    if (draft.common?.accessLabel) details.push(["Access", draft.common.accessLabel]);
    if (draft.common?.parkingLabel) details.push(["Parking", draft.common.parkingLabel]);
    if (draft.common?.urgencyLabel) details.push(["Timing", draft.common.urgencyLabel]);
    $("#quote-details").innerHTML = details.map(([label, value]) => `<div class="summary-line"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");

    const total = $("#quote-total");
    total.className = "quote-total" + (estimate.fixedReady ? " fixed" : "");
    total.innerHTML = estimate.fixedReady
      ? `<small>Fixed total</small><strong>£${money(estimate.fixedTotal)}</strong><span>${formatTime(estimate.minutes)} expected visit time</span>`
      : `<small>${estimate.review ? "Review required" : "Guide estimate"}</small><strong>£${money(estimate.low)}–£${money(estimate.high)}</strong><span>${formatTime(estimate.minutes)} expected visit time</span>`;

    $("#quote-lines").innerHTML = [
      ["Labour", `£${money(estimate.labour)}`],
      ["Consumables", `£${money(estimate.consumablesLow)}–£${money(estimate.consumablesHigh)}`],
      ["Supplied items", `£${money(estimate.suppliedItemsLow)}–£${money(estimate.suppliedItemsHigh)}`],
      ["Delivery and handling", `£${money((estimate.deliveryLow || 0) + (estimate.handlingLow || 0))}–£${money((estimate.deliveryHigh || 0) + (estimate.handlingHigh || 0))}`],
      ["Travel and parking", `£${money((estimate.travel || 0) + (estimate.parkingLow || 0))}–£${money((estimate.travel || 0) + (estimate.parkingHigh || 0))}`]
    ].map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("");

    const notice = $("#quote-notice");
    if (estimate.unsafe) {
      notice.className = "notice danger";
      notice.textContent = "The information includes a safety concern. This cannot be accepted and paid as a normal fixed job online.";
    } else if (estimate.review) {
      notice.className = "notice warning";
      notice.textContent = "The work or product compatibility needs checking before the price can be fixed.";
    } else if (estimate.fixedReady) {
      notice.className = "notice success";
      notice.textContent = "The supplied details are complete enough to prepare a fixed quote. The booking retains the selected items and full breakdown.";
    } else {
      notice.className = "notice";
      notice.textContent = "This remains a guide because one or more product, compatibility, access or parking details are still uncertain.";
    }

    const pay = $("#quote-pay");
    if (estimate.fixedReady && CONFIG.checkoutApi) {
      pay.hidden = false;
      $("#payment-note").textContent = "Payment is processed securely by Stripe. The quote reference is included with the payment.";
    }
  }

  function continueToBooking() {
    if (!draft) return;
    localStorage.setItem(
      "hmlBookingDraft",
      JSON.stringify({
        description: draft.description,
        jobs: draft.jobs,
        postcode: draft.common?.postcode || "",
        parking: draft.common?.parking || "unknown",
        access: draft.common?.access || "",
        estimate: draft.estimate,
        quoteReference: draft.reference,
        materials: draft.jobs.map((job) => ({ id: job.id, materials: job.materials || {} })),
        answers: { common: draft.common || {}, jobs: draft.jobs },
        createdAt: draft.createdAt || new Date().toISOString()
      })
    );
    location.href = BASE + "/booking.html";
  }

  async function startCheckout() {
    if (!draft?.estimate?.fixedReady || !CONFIG.checkoutApi) return;
    const button = $("#quote-pay");
    button.disabled = true;
    button.textContent = "Opening secure payment…";
    try {
      const response = await fetch(CONFIG.checkoutApi, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ quote: draft })
      });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Payment unavailable");
      location.href = data.url;
    } catch (error) {
      button.disabled = false;
      button.textContent = "Pay securely";
      const notice = $("#quote-notice");
      notice.className = "notice warning";
      notice.textContent = "Secure payment is temporarily unavailable. The quote has not been charged.";
    }
  }

  function sourceLabel(source) {
    return ({
      owned: "Already owned by customer",
      customer_selected: "Customer-selected and purchased separately",
      business_exact: "Exact item supplied by Handy-Man London",
      business_choose: "Handy-Man London to help choose and supply",
      not_required: "No main item required"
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
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]);
  }
})();

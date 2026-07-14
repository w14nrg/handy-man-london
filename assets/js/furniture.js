(() => {
  const D = window.HML_DATA;
  const state = { items: {}, postcode: null, borough: null, distanceKm: null, parking: "unknown", stairs: "none", packaging: "customer" };

  document.addEventListener("DOMContentLoaded", () => {
    buildItems();
    bindFilters();
    bindOptions();
    bindPostcode();
    calculate();
  });

  function buildItems(filter = "") {
    const list = document.querySelector("#furniture-list");
    list.innerHTML = "";
    D.furniture.filter(item => `${item.name} ${item.group}`.toLowerCase().includes(filter.toLowerCase())).forEach(item => {
      const row = document.createElement("div");
      row.className = "furniture-item";
      row.innerHTML = `
        <div><strong>${item.name}</strong><small>${item.group} · about ${window.HML.formatMinutes(item.minutes)} each</small></div>
        <label class="item-meta"><input type="checkbox" data-wall="${item.id}" ${state.items[item.id]?.wall ? "checked" : ""}> Wall secure</label>
        <input class="input qty" type="number" min="0" max="20" value="${state.items[item.id]?.qty || 0}" aria-label="Quantity of ${item.name}" data-qty="${item.id}">`;
      list.appendChild(row);
    });
    list.querySelectorAll("[data-qty]").forEach(input => input.addEventListener("input", () => {
      const id = input.dataset.qty;
      state.items[id] = state.items[id] || { qty: 0, wall: false };
      state.items[id].qty = Math.max(0, Math.min(20, Number(input.value) || 0));
      calculate();
    }));
    list.querySelectorAll("[data-wall]").forEach(input => input.addEventListener("change", () => {
      const id = input.dataset.wall;
      state.items[id] = state.items[id] || { qty: 0, wall: false };
      state.items[id].wall = input.checked;
      calculate();
    }));
  }

  function bindFilters() {
    const search = document.querySelector("#furniture-search");
    search.addEventListener("input", () => buildItems(search.value));
  }

  function bindOptions() {
    document.querySelector("#stairs").addEventListener("change", e => { state.stairs = e.target.value; calculate(); });
    document.querySelector("#packaging").addEventListener("change", e => { state.packaging = e.target.value; calculate(); });
    document.querySelectorAll("input[name='furniture-parking']").forEach(input => input.addEventListener("change", () => { state.parking = input.value; calculate(); }));
  }

  function bindPostcode() {
    const btn = document.querySelector("#furniture-postcode-btn");
    const input = document.querySelector("#furniture-postcode");
    const result = document.querySelector("#furniture-postcode-result");
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try {
        const response = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(input.value.trim())}`);
        if (!response.ok) throw new Error();
        const data = (await response.json()).result;
        state.postcode = data.postcode;
        state.borough = D.boroughs[data.admin_district] || { core: false, unsupported: true, travel: 35, parkingHourly: [3,8], name: data.admin_district };
        state.distanceKm = haversine(D.config.dispatchPoint.lat, D.config.dispatchPoint.lng, data.latitude, data.longitude);
        result.className = "notice success";
        result.textContent = `${data.postcode}: ${state.borough.name}. ${state.borough.core ? "Core service area." : "Extended quote area."}`;
      } catch {
        result.className = "notice";
        result.textContent = "Postcode could not be confirmed.";
      } finally {
        btn.disabled = false;
        calculate();
      }
    });
  }

  function calculate() {
    let minutes = 0;
    let itemCount = 0;
    const selected = [];
    D.furniture.forEach(item => {
      const entry = state.items[item.id];
      if (!entry?.qty) return;
      itemCount += entry.qty;
      let itemMinutes = item.minutes * entry.qty;
      if (entry.qty > 1) itemMinutes -= item.minutes * .12 * (entry.qty - 1);
      if (entry.wall) itemMinutes += item.wallFix * entry.qty;
      minutes += itemMinutes;
      selected.push(`${entry.qty} × ${item.name}${entry.wall ? " + wall securing" : ""}`);
    });
    if (state.stairs === "one") minutes += 20;
    if (state.stairs === "many") minutes += 45;
    if (state.packaging === "remove") minutes += 25 + itemCount * 4;
    minutes = Math.round(minutes / 5) * 5;

    let labour = minutes ? labourForMinutes(Math.max(45, minutes)) : 0;
    const travel = state.borough?.travel || 0;
    const hours = Math.max(1, Math.ceil((minutes + 30) / 60));
    const rates = state.borough?.parkingHourly || [3,8];
    const parking = ["driveway", "permit"].includes(state.parking) ? { low: 0, high: 0 } : { low: round5(rates[0] * hours), high: round5(rates[1] * hours + (state.parking === "unknown" ? 5 : 0)) };
    const packagingCost = state.packaging === "remove" ? Math.max(15, itemCount * 6) : 0;
    const low = minutes ? round5(labour * .92 + travel + parking.low + packagingCost) : 0;
    const high = minutes ? round5(labour * 1.12 + travel + parking.high + packagingCost) : 0;

    text("#furniture-count", itemCount ? `${itemCount} item${itemCount === 1 ? "" : "s"}` : "No items");
    text("#furniture-time", minutes ? window.HML.formatMinutes(minutes) : "—");
    text("#furniture-price", minutes ? `£${low}–£${high}` : "£0");
    text("#furniture-area", state.borough?.name || "Postcode needed");
    const summary = document.querySelector("#furniture-summary");
    summary.innerHTML = selected.length ? selected.map(x => `<li>${x}</li>`).join("") : "<li>Add furniture from the list.</li>";
    const whatsapp = document.querySelector("#furniture-whatsapp");
    const message = `Furniture assembly estimate request\n\n${selected.join("\n")}\nPostcode: ${state.postcode || "Not entered"}\nExpected time: ${minutes ? window.HML.formatMinutes(minutes) : "Pending"}\nEstimate: £${low}–£${high}\n\nPlease confirm a fixed price and availability.`;
    whatsapp.href = `${D.config.whatsappHref.replace(/\/$/, "")}?text=${encodeURIComponent(message)}`;
  }

  function labourForMinutes(minutes) {
    if (minutes <= 60) return D.config.firstHour;
    if (minutes <= 240) return Math.min(D.config.firstHour + Math.ceil((minutes - 60) / 30) * D.config.additionalHalfHour, D.config.halfDay);
    if (minutes <= 480) return D.config.fullDay;
    return D.config.fullDay + Math.ceil((minutes - 480) / 30) * D.config.additionalHalfHour;
  }
  function text(s, v) { const el = document.querySelector(s); if (el) el.textContent = v; }
  function round5(v) { return Math.max(0, Math.round(v / 5) * 5); }
  function haversine(lat1, lon1, lat2, lon2) { const r = x => x*Math.PI/180, R=6371, dLat=r(lat2-lat1), dLon=r(lon2-lon1); const a=Math.sin(dLat/2)**2+Math.cos(r(lat1))*Math.cos(r(lat2))*Math.sin(dLon/2)**2; return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a)); }
})();

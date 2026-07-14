(() => {
  const D = window.HML_DATA;
  const state = { items: {}, postcode: null, borough: null, distanceKm: null, parking: "unknown" };

  document.addEventListener("DOMContentLoaded", () => {
    buildList();
    bindPostcode();
    document.querySelectorAll("input[name='multi-parking']").forEach(el => el.addEventListener("change", () => { state.parking = el.value; calculate(); }));
    calculate();
  });

  function buildList() {
    const wrap = document.querySelector("#multi-job-list");
    const grouped = {};
    Object.entries(D.jobs).forEach(([id, job]) => {
      grouped[job.category] = grouped[job.category] || [];
      grouped[job.category].push({ id, job });
    });
    D.categories.forEach(cat => {
      if (!grouped[cat.id]) return;
      const section = document.createElement("section");
      section.className = "card";
      section.innerHTML = `<h2>${cat.name}</h2><div class="item-list"></div>`;
      const list = section.querySelector(".item-list");
      grouped[cat.id].forEach(({ id, job }) => {
        const row = document.createElement("div");
        row.className = "furniture-item";
        row.innerHTML = `<div><strong>${job.name}</strong><small>Starting model: ${window.HML.formatMinutes(job.baseMinutes)}</small></div><span class="item-meta">Quantity</span><input class="input qty" type="number" min="0" max="20" value="0" data-multi-qty="${id}" aria-label="Quantity for ${job.name}">`;
        list.appendChild(row);
      });
      wrap.appendChild(section);
    });
    wrap.querySelectorAll("[data-multi-qty]").forEach(input => input.addEventListener("input", () => {
      const id = input.dataset.multiQty;
      state.items[id] = Math.max(0, Math.min(20, Number(input.value) || 0));
      calculate();
    }));
  }

  function bindPostcode() {
    const btn = document.querySelector("#multi-postcode-btn");
    const input = document.querySelector("#multi-postcode");
    const result = document.querySelector("#multi-postcode-result");
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try {
        const response = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(input.value.trim())}`);
        if (!response.ok) throw new Error();
        const data = (await response.json()).result;
        state.postcode = data.postcode;
        state.borough = D.boroughs[data.admin_district] || { core: false, unsupported: true, travel: 35, parkingHourly: [3,8], name: data.admin_district || "Outside core area" };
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
    let rawMinutes = 0, materialLow = 0, materialHigh = 0, count = 0, distinct = 0;
    const selected = [];
    Object.entries(state.items).forEach(([id, qty]) => {
      if (!qty || !D.jobs[id]) return;
      const job = D.jobs[id];
      distinct += 1;
      count += qty;
      let mins = job.baseMinutes + Math.max(0, qty - 1) * (job.extraItemMinutes || job.baseMinutes * .72);
      rawMinutes += mins;
      materialLow += job.materialLow * qty;
      materialHigh += job.materialHigh * qty;
      selected.push(`${qty} × ${job.name}`);
    });

    // Shared setup and travel improves efficiency, but allow transitions between different tasks.
    const efficiency = distinct > 1 ? Math.min(45, (distinct - 1) * 10) : 0;
    const minutes = rawMinutes ? Math.max(60, Math.round((rawMinutes - efficiency) / 5) * 5) : 0;
    const labour = minutes ? labourForMinutes(minutes) : 0;
    const travel = state.borough?.travel || 0;
    const rates = state.borough?.parkingHourly || [3,8];
    const hours = Math.max(1, Math.ceil((minutes + 30) / 60));
    const parking = ["driveway","permit"].includes(state.parking) ? {low:0,high:0} : {low:round5(rates[0]*hours), high:round5(rates[1]*hours + (state.parking === "unknown" ? 5 : 0))};
    const low = minutes ? round5(labour*.92 + materialLow + travel + parking.low) : 0;
    const high = minutes ? round5(labour*1.12 + materialHigh + travel + parking.high) : 0;

    text("#multi-count", count ? `${count} task${count===1?"":"s"}` : "No tasks");
    text("#multi-time", minutes ? window.HML.formatMinutes(minutes) : "—");
    text("#multi-price", minutes ? `£${low}–£${high}` : "£0");
    text("#multi-area", state.borough?.name || "Postcode needed");
    text("#multi-saving", distinct > 1 ? `About ${efficiency} minutes of duplicated setup removed` : "Add different jobs to combine the visit");
    document.querySelector("#multi-summary").innerHTML = selected.length ? selected.map(x => `<li>${x}</li>`).join("") : "<li>Add jobs from the list.</li>";
    const message = `Multi-job handyman estimate request\n\n${selected.join("\n")}\nPostcode: ${state.postcode || "Not entered"}\nExpected visit: ${minutes ? window.HML.formatMinutes(minutes) : "Pending"}\nEstimate: £${low}–£${high}\n\nPlease review the list and confirm a quotation.`;
    document.querySelector("#multi-whatsapp").href = `${D.config.whatsappHref.replace(/\/$/,"")}?text=${encodeURIComponent(message)}`;
  }

  function labourForMinutes(minutes) {
    if (minutes <= 60) return D.config.firstHour;
    if (minutes <= 240) return Math.min(D.config.firstHour + Math.ceil((minutes-60)/30)*D.config.additionalHalfHour, D.config.halfDay);
    if (minutes <= 480) return D.config.fullDay;
    return D.config.fullDay + Math.ceil((minutes-480)/30)*D.config.additionalHalfHour;
  }
  function text(sel,val){ const el=document.querySelector(sel); if(el) el.textContent=val; }
  function round5(v){ return Math.max(0,Math.round(v/5)*5); }
  function haversine(lat1,lon1,lat2,lon2){const r=x=>x*Math.PI/180,R=6371,dLat=r(lat2-lat1),dLon=r(lon2-lon1);const a=Math.sin(dLat/2)**2+Math.cos(r(lat1))*Math.cos(r(lat2))*Math.sin(dLon/2)**2;return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));}
})();

(() => {
  const D = window.HML_DATA;
  const state = {
    step: 1,
    selectedJobId: null,
    description: "",
    answers: {},
    postcode: null,
    borough: null,
    distanceKm: null,
    parking: "unknown",
    schedule: "standard",
    result: null
  };

  const questionBank = {
    access: {
      label: "How easy is access to the fittings?",
      type: "select",
      options: [["easy", "Easy — clear and visible"], ["normal", "Normal domestic access"], ["restricted", "Restricted — pedestal, tight unit or awkward position"]]
    },
    supply: {
      label: "Who is supplying the main item?",
      type: "select",
      options: [["customer", "I already have the replacement"], ["business", "Handy-Man London to supply it"], ["unknown", "I need advice"]]
    },
    isolation: {
      label: "Are there working isolation valves?",
      type: "select",
      options: [["yes", "Yes"], ["unknown", "Not sure"], ["no", "No or they do not work"]]
    },
    quantity: {
      label: "How many of this job?",
      type: "number",
      min: 1,
      max: 20,
      value: 1
    },
    urgency: {
      label: "When is the work needed?",
      type: "select",
      options: [["standard", "Standard appointment"], ["urgent", "Urgent / same or next day"], ["evening", "Evening or Saturday"]]
    },
    disposal: {
      label: "Should we remove the old item?",
      type: "select",
      options: [["no", "No"], ["yes", "Yes"], ["unknown", "Not sure"]]
    },
    cistern: {
      label: "What type of cistern is it?",
      type: "select",
      options: [["visible", "Visible ceramic or plastic cistern"], ["unit", "Inside an accessible furniture unit"], ["concealed", "Concealed behind a panel or tiles"], ["unknown", "Not sure"]]
    },
    length: {
      label: "Approximate total length involved",
      type: "select",
      options: [["small", "Up to 2 metres"], ["medium", "2–5 metres"], ["large", "More than 5 metres"]]
    },
    condition: {
      label: "What is the current condition?",
      type: "select",
      options: [["good", "Mostly sound — local repair"], ["average", "Noticeably worn or damaged"], ["poor", "Heavy mould, damage or failed previous repair"]]
    },
    area: {
      label: "Approximate repair or work area",
      type: "select",
      options: [["tiny", "A few small spots / under 0.25m²"], ["small", "Up to 1m²"], ["medium", "1–3m²"], ["large", "More than 3m²"]]
    },
    pattern: {
      label: "Tile pattern",
      type: "select",
      options: [["straight", "Straight lay"], ["brick", "Brick bond"], ["complex", "Herringbone, mosaic or complex pattern"]]
    },
    wall: {
      label: "What type of wall is it?",
      type: "select",
      options: [["masonry", "Brick or masonry"], ["stud", "Plasterboard / stud wall"], ["tile", "Tiled wall"], ["unknown", "Not sure"]]
    },
    size: {
      label: "Approximate size",
      type: "select",
      options: [["small", "Small — up to 43 inches"], ["medium", "Medium — 44–65 inches"], ["large", "Large — over 65 inches"]]
    },
    cables: {
      label: "Cable finish required",
      type: "select",
      options: [["surface", "Standard surface cable tidy"], ["none", "No cable work"], ["conceal", "Conceal cables in wall or trunking"]]
    },
    weight: {
      label: "Approximate item weight",
      type: "select",
      options: [["light", "Under 10kg"], ["medium", "10–25kg"], ["heavy", "Over 25kg"]]
    },
    doorIssue: {
      label: "What is the door doing?",
      type: "select",
      options: [["hinge", "Dropped or loose at hinges"], ["scrape", "Scraping or sticking"], ["latch", "Latch does not line up"], ["unknown", "Not sure"]]
    },
    finish: {
      label: "What finish is required?",
      type: "select",
      options: [["repair", "Repair only"], ["touchup", "Repair and local touch-up"], ["full", "Prepare and fully decorate the area"]]
    },
    furniture: {
      label: "Furniture size",
      type: "select",
      options: [["small", "Small item — chair, bedside table, small shelf"], ["medium", "Medium — desk, chest, bookcase"], ["large", "Large — bed, wardrobe, sofa"], ["pax", "PAX or multi-unit wardrobe system"]]
    },
    wallFix: {
      label: "Does it require securing to a wall?",
      type: "select",
      options: [["no", "No"], ["yes", "Yes"], ["unknown", "Not sure"]]
    },
    jobCount: {
      label: "How many separate tasks are on the list?",
      type: "number",
      min: 1,
      max: 30,
      value: 4
    }
  };

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    bindNavigation();
    buildJobSelect();
    readQuery();
    bindPredictor();
    bindPostcode();
    bindParking();
    updateSummary();
  }

  function bindNavigation() {
    document.querySelectorAll("[data-next]").forEach(btn => btn.addEventListener("click", () => {
      if (validateStep(state.step)) showStep(Math.min(5, state.step + 1));
    }));
    document.querySelectorAll("[data-back]").forEach(btn => btn.addEventListener("click", () => showStep(Math.max(1, state.step - 1))));
  }

  function showStep(step) {
    state.step = step;
    document.querySelectorAll(".planner-panel").forEach(panel => panel.classList.toggle("active", Number(panel.dataset.panel) === step));
    document.querySelectorAll(".progress-step").forEach((el, i) => el.classList.toggle("active", i + 1 <= step));
    if (step === 5) calculate();
    window.scrollTo({ top: document.querySelector(".planner-shell").offsetTop - 80, behavior: "smooth" });
  }

  function buildJobSelect() {
    const select = document.querySelector("#job-select");
    const grouped = {};
    Object.entries(D.jobs).forEach(([id, job]) => {
      grouped[job.category] = grouped[job.category] || [];
      grouped[job.category].push({ id, job });
    });
    D.categories.forEach(cat => {
      if (!grouped[cat.id]) return;
      const optgroup = document.createElement("optgroup");
      optgroup.label = cat.name;
      grouped[cat.id].forEach(({ id, job }) => {
        const option = document.createElement("option");
        option.value = id;
        option.textContent = job.name;
        optgroup.appendChild(option);
      });
      select.appendChild(optgroup);
    });
    select.addEventListener("change", () => selectJob(select.value));
  }

  function readQuery() {
    const params = new URLSearchParams(location.search);
    const description = params.get("description");
    const job = params.get("job");
    if (description) {
      state.description = description;
      document.querySelector("#job-description").value = description;
    }
    if (job && D.jobs[job]) {
      document.querySelector("#job-select").value = job;
      selectJob(job);
    }
  }

  function bindPredictor() {
    const input = document.querySelector("#job-description");
    const btn = document.querySelector("#predict-job");
    const box = document.querySelector("#predict-result");
    btn.addEventListener("click", () => {
      state.description = input.value.trim();
      const match = window.HML.matchJob(state.description);
      if (match) {
        selectJob(match.id);
        document.querySelector("#job-select").value = match.id;
        box.innerHTML = `<strong>I think this is: ${match.job.name}</strong><span>Starting time model: ${window.HML.formatMinutes(match.job.baseMinutes)}. Confirm the job or choose another below.</span>`;
      } else {
        box.innerHTML = `<strong>I could not confidently classify that yet.</strong><span>Choose the closest job below. A future secure AI connection can ask conversational follow-up questions for unusual work.</span>`;
      }
      box.classList.add("show");
    });
  }

  function selectJob(id) {
    if (!D.jobs[id]) return;
    state.selectedJobId = id;
    state.answers = {};
    const job = D.jobs[id];
    document.querySelector("#selected-job-name").textContent = job.name;
    renderQuestions(job.questions);
    updateSummary();
  }

  function renderQuestions(keys) {
    const wrap = document.querySelector("#dynamic-questions");
    wrap.innerHTML = "";
    keys.forEach(key => {
      const q = questionBank[key];
      if (!q) return;
      const field = document.createElement("div");
      field.className = "field";
      const label = document.createElement("label");
      label.htmlFor = `q-${key}`;
      label.textContent = q.label;
      field.appendChild(label);
      let input;
      if (q.type === "number") {
        input = document.createElement("input");
        input.type = "number";
        input.min = q.min;
        input.max = q.max;
        input.value = q.value;
        state.answers[key] = Number(q.value);
      } else {
        input = document.createElement("select");
        q.options.forEach(([value, text]) => {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = text;
          input.appendChild(option);
        });
        state.answers[key] = q.options[0][0];
      }
      input.id = `q-${key}`;
      input.className = q.type === "number" ? "input" : "select";
      input.addEventListener("change", () => {
        state.answers[key] = q.type === "number" ? Math.max(q.min, Math.min(q.max, Number(input.value) || q.min)) : input.value;
        if (key === "urgency") state.schedule = input.value;
        updateSummary();
      });
      field.appendChild(input);
      wrap.appendChild(field);
    });
  }

  function bindPostcode() {
    const input = document.querySelector("#postcode");
    const btn = document.querySelector("#check-postcode");
    const result = document.querySelector("#postcode-result");
    btn.addEventListener("click", async () => {
      const postcode = input.value.trim();
      if (!postcode) return;
      btn.disabled = true;
      btn.textContent = "Checking…";
      result.className = "notice";
      result.textContent = "Checking postcode and local service band…";
      try {
        const response = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}`);
        if (!response.ok) throw new Error("Postcode not found");
        const data = (await response.json()).result;
        const borough = D.boroughs[data.admin_district];
        const distanceKm = haversine(D.config.dispatchPoint.lat, D.config.dispatchPoint.lng, data.latitude, data.longitude);
        state.postcode = data.postcode;
        state.borough = borough ? { ...borough, raw: data.admin_district } : { core: false, unsupported: true, travel: 35, parkingHourly: [3, 8], name: data.admin_district || "Outside core area", raw: data.admin_district };
        state.distanceKm = distanceKm;
        if (borough) {
          result.className = "notice success";
          result.innerHTML = `<strong>${data.postcode} — ${borough.name}</strong><br>${borough.core ? "Core service area" : "Extended quote area"}. Approximate local travel band: ${distanceKm.toFixed(1)} km from our West London dispatch area.`;
        } else {
          result.className = "notice";
          result.innerHTML = `<strong>${data.postcode} is outside the current automatic service area.</strong><br>We can still collect the job details for manual review, but the instant result will include an outside-area allowance.`;
        }
      } catch (err) {
        state.postcode = null;
        state.borough = null;
        result.className = "notice";
        result.textContent = "That postcode could not be confirmed. Check the spelling and try again.";
      } finally {
        btn.disabled = false;
        btn.textContent = "Check postcode";
        updateSummary();
      }
    });
  }

  function bindParking() {
    document.querySelectorAll("input[name='parking']").forEach(input => input.addEventListener("change", () => {
      state.parking = input.value;
      updateSummary();
    }));
  }

  function validateStep(step) {
    if (step === 1 && !state.selectedJobId) {
      alert("Choose a job or use the predictor first.");
      return false;
    }
    if (step === 3 && !state.postcode) {
      alert("Please check the job postcode before continuing.");
      return false;
    }
    return true;
  }

  function calculate() {
    const job = D.jobs[state.selectedJobId];
    if (!job) return;
    const a = state.answers;
    const qty = Math.max(1, Number(a.quantity || a.jobCount || 1));
    let minutes = job.baseMinutes;

    if (qty > 1) {
      minutes += job.extraItemMinutes ? job.extraItemMinutes * (qty - 1) : job.baseMinutes * .72 * (qty - 1);
    }

    const timeMods = [];
    if (a.access === "easy") { minutes *= .9; timeMods.push("easy access"); }
    if (a.access === "restricted") { minutes *= 1.35; timeMods.push("restricted access"); }
    if (a.isolation === "unknown") minutes += 15;
    if (a.isolation === "no") { minutes += 45; timeMods.push("isolation work"); }
    if (a.cistern === "unit") minutes += 25;
    if (a.cistern === "concealed") { minutes += 75; timeMods.push("concealed cistern access"); }
    if (a.condition === "average") minutes *= 1.18;
    if (a.condition === "poor") { minutes *= 1.45; timeMods.push("poor existing condition"); }
    if (a.area === "small") minutes *= 1.1;
    if (a.area === "medium") minutes *= 1.65;
    if (a.area === "large") minutes *= 2.5;
    if (a.pattern === "brick") minutes *= 1.12;
    if (a.pattern === "complex") minutes *= 1.45;
    if (a.wall === "tile") minutes += 25;
    if (a.wall === "unknown") minutes += 10;
    if (a.size === "large") minutes += 35;
    if (a.cables === "surface") minutes += 20;
    if (a.cables === "conceal") minutes += 120;
    if (a.weight === "heavy") minutes += 35;
    if (a.doorIssue === "latch") minutes += 20;
    if (a.finish === "touchup") minutes += 75;
    if (a.finish === "full") minutes += 180;
    if (a.furniture === "medium") minutes += 25;
    if (a.furniture === "large") minutes += 80;
    if (a.furniture === "pax") minutes += 150;
    if (a.wallFix === "yes") minutes += 25 * qty;
    if (a.length === "medium") minutes *= 1.25;
    if (a.length === "large") minutes *= 1.65;
    if (a.disposal === "yes") minutes += 20;

    minutes = Math.max(45, Math.round(minutes / 5) * 5);

    let labour = labourForMinutes(minutes);
    const schedule = a.urgency || state.schedule;
    if (schedule === "urgent") labour *= D.config.urgentMultiplier;
    if (schedule === "evening") labour *= D.config.eveningMultiplier;

    let materialLow = job.materialLow * qty;
    let materialHigh = job.materialHigh * qty;
    if (a.supply === "business" || a.supply === "unknown") {
      materialLow += job.suppliedItemLow * qty;
      materialHigh += job.suppliedItemHigh * qty;
      materialLow *= 1 + D.config.materialHandlingPercent / 100;
      materialHigh *= 1 + D.config.materialHandlingPercent / 100;
    }
    if (a.disposal === "yes") { materialLow += 15 * qty; materialHigh += 35 * qty; }

    const travel = calculateTravel();
    const parking = calculateParking(minutes);
    const low = round5((labour * .92) + materialLow + travel + parking.low);
    const high = round5((labour * 1.12) + materialHigh + travel + parking.high);

    let confidence = "High";
    if (!state.borough || state.borough.unsupported || ["unknown", "poor", "conceal", "restricted", "concealed"].some(v => Object.values(a).includes(v))) confidence = "Medium";
    if (state.borough?.unsupported || minutes > 600) confidence = "Review required";

    state.result = { minutes, labour: round5(labour), materialLow: round5(materialLow), materialHigh: round5(materialHigh), travel, parking, low, high, confidence, timeMods };
    renderResult(job);
    updateSummary();
  }

  function labourForMinutes(minutes) {
    if (minutes <= 60) return D.config.firstHour;
    if (minutes <= 240) {
      const timed = D.config.firstHour + Math.ceil((minutes - 60) / 30) * D.config.additionalHalfHour;
      return Math.min(timed, D.config.halfDay);
    }
    if (minutes <= 480) return D.config.fullDay;
    return D.config.fullDay + Math.ceil((minutes - 480) / 30) * D.config.additionalHalfHour;
  }

  function calculateTravel() {
    if (!state.borough) return 0;
    let travel = state.borough.travel || 0;
    if (state.distanceKm > 9) travel += Math.ceil((state.distanceKm - 9) / 3) * 5;
    return round5(travel);
  }

  function calculateParking(minutes) {
    if (["driveway", "permit"].includes(state.parking)) return { low: 0, high: 0 };
    const rates = state.borough?.parkingHourly || [3, 8];
    const chargeableHours = Math.max(1, Math.ceil((minutes + 30) / 60));
    if (state.parking === "paid") return { low: round5(rates[0] * chargeableHours), high: round5(rates[1] * chargeableHours) };
    if (state.parking === "loading") return { low: round5(rates[0] * Math.max(1, chargeableHours - 1)), high: round5(rates[1] * chargeableHours) };
    return { low: round5(rates[0] * chargeableHours), high: round5(rates[1] * chargeableHours + 5) };
  }

  function renderResult(job) {
    const r = state.result;
    const assumptions = [...job.assumptions];
    if (state.parking === "unknown") assumptions.push("Parking is estimated and charged at cost where applicable");
    if (state.borough?.unsupported) assumptions.push("The postcode is outside the automatic service area and requires confirmation");
    document.querySelector("#final-result").innerHTML = `
      <div class="result-box">
        <div class="result-head">
          <small>${state.postcode || "Postcode pending"} · ${state.borough?.name || "Area pending"}</small>
          <h3>${job.name}</h3>
        </div>
        <div class="result-body">
          <table class="cost-table">
            <tr><td>Expected working time</td><td>${window.HML.formatMinutes(r.minutes)}</td></tr>
            <tr><td>Labour and visit</td><td>about £${r.labour}</td></tr>
            <tr><td>Materials / consumables</td><td>£${r.materialLow}–£${r.materialHigh}</td></tr>
            <tr><td>Local travel allowance</td><td>${r.travel ? `£${r.travel}` : "Included"}</td></tr>
            <tr><td>Estimated parking</td><td>£${r.parking.low}–£${r.parking.high}</td></tr>
            <tr><td>Instant estimate</td><td>£${r.low}–£${r.high}</td></tr>
          </table>
          <p><strong>Estimate confidence: ${r.confidence}</strong></p>
          <ul class="assumptions">${assumptions.map(x => `<li>${x}</li>`).join("")}</ul>
          <div class="planner-nav">
            <button class="btn btn-secondary" type="button" onclick="window.print()">Print / save</button>
            <a class="btn btn-primary" href="${buildWhatsApp(job)}" target="_blank" rel="noopener">Send job by WhatsApp</a>
          </div>
        </div>
      </div>`;
  }

  function buildWhatsApp(job) {
    const r = state.result;
    const text = `Handy-Man London estimate request\n\nJob: ${job.name}\nDescription: ${state.description || "Not supplied"}\nPostcode: ${state.postcode}\nArea: ${state.borough?.name}\nExpected time: ${window.HML.formatMinutes(r.minutes)}\nEstimate: £${r.low}–£${r.high}\nConfidence: ${r.confidence}\n\nPlease confirm availability and a fixed quotation.`;
    const base = D.config.whatsappHref.replace(/\/$/, "");
    return `${base}?text=${encodeURIComponent(text)}`;
  }

  function updateSummary() {
    const job = state.selectedJobId ? D.jobs[state.selectedJobId] : null;
    setText("#sum-job", job ? job.name : "Not selected");
    setText("#sum-area", state.borough ? state.borough.name : "Postcode needed");
    setText("#sum-distance", state.distanceKm == null ? "—" : `${state.distanceKm.toFixed(1)} km band`);
    if (state.result) {
      setText("#sum-time", window.HML.formatMinutes(state.result.minutes));
      setText("#sum-price", `£${state.result.low}–£${state.result.high}`);
      setText("#sum-confidence", `${state.result.confidence} confidence`);
    } else {
      setText("#sum-time", job ? window.HML.formatMinutes(job.baseMinutes) + "+" : "—");
      setText("#sum-price", "Complete details");
      setText("#sum-confidence", "Estimate building");
    }
  }

  function setText(selector, text) {
    const el = document.querySelector(selector);
    if (el) el.textContent = text;
  }

  function haversine(lat1, lon1, lat2, lon2) {
    const toRad = v => v * Math.PI / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat/2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon/2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }

  function round5(value) { return Math.max(0, Math.round(value / 5) * 5); }
})();

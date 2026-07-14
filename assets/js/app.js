(() => {
  const D = window.HML_DATA;

  document.addEventListener("DOMContentLoaded", () => {
    const toggle = document.querySelector(".menu-toggle");
    const nav = document.querySelector(".nav");
    if (toggle && nav) toggle.addEventListener("click", () => nav.classList.toggle("open"));

    document.querySelectorAll("[data-year]").forEach(el => el.textContent = new Date().getFullYear());

    const quickInput = document.querySelector("#quick-job-description");
    const quickButton = document.querySelector("#quick-predict");
    const quickResult = document.querySelector("#quick-result");
    if (quickInput && quickButton) {
      quickButton.addEventListener("click", () => {
        const result = matchJob(quickInput.value);
        if (!quickInput.value.trim()) return;
        if (result) {
          quickResult.innerHTML = `<strong>Likely job: ${result.job.name}</strong><span>Typical working time before access adjustments: ${formatMinutes(result.job.baseMinutes)}. Open the planner for a postcode-based estimate.</span><a class="btn btn-primary btn-sm" href="planner.html?job=${encodeURIComponent(result.id)}&description=${encodeURIComponent(quickInput.value)}">Build estimate</a>`;
        } else {
          quickResult.innerHTML = `<strong>We need a little more detail.</strong><span>Open the planner and describe the fault, the item involved and what you want done. You can also choose a category manually.</span><a class="btn btn-primary btn-sm" href="planner.html?description=${encodeURIComponent(quickInput.value)}">Open job planner</a>`;
        }
        quickResult.classList.add("show");
      });
    }

    document.querySelectorAll("[data-example]").forEach(button => {
      button.addEventListener("click", () => {
        if (quickInput) {
          quickInput.value = button.dataset.example;
          quickInput.focus();
        }
      });
    });
  });

  function matchJob(text) {
    const clean = String(text || "").toLowerCase().replace(/[^a-z0-9\s'-]/g, " ");
    let best = null;
    Object.entries(D.jobs).forEach(([id, job]) => {
      let score = 0;
      job.aliases.forEach(alias => {
        if (clean.includes(alias)) score += alias.split(" ").length * 3;
        alias.split(" ").forEach(word => { if (word.length > 3 && clean.includes(word)) score += 1; });
      });
      if (!best || score > best.score) best = { id, job, score };
    });
    return best && best.score >= 3 ? best : null;
  }

  function formatMinutes(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    if (!hours) return `${mins} minutes`;
    if (!mins) return `${hours} hour${hours === 1 ? "" : "s"}`;
    return `${hours} hr ${mins} min`;
  }

  window.HML = { matchJob, formatMinutes };
})();

(() => {
  const CONFIG = window.HML_CONFIG || {};
  const BASE = window.HML_SITE_BASE || "";

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-year]").forEach((node) => {
      node.textContent = new Date().getFullYear();
    });

    const toggle = document.querySelector(".menu-toggle");
    const nav = document.querySelector(".nav");
    if (toggle && nav) {
      toggle.addEventListener("click", () => nav.classList.toggle("open"));
    }

    setupContact();
    setupSearch();
    addPricingNotice();

    document.querySelectorAll("[data-example]").forEach((button) => {
      button.addEventListener("click", () => {
        const input = document.querySelector("#hero-job");
        if (!input) return;
        input.value = button.dataset.example || "";
        input.focus();
      });
    });
  });

  function setupContact() {
    const whatsapp = (CONFIG.whatsapp || "").replace(/\D/g, "");
    document.querySelectorAll("[data-whatsapp]").forEach((link) => {
      if (!whatsapp) {
        link.hidden = true;
        return;
      }
      link.hidden = false;
      link.href = `https://wa.me/${whatsapp}`;
    });

    document.querySelectorAll("[data-phone]").forEach((link) => {
      if (!CONFIG.phone) {
        link.hidden = true;
        return;
      }
      link.hidden = false;
      link.href = `tel:${CONFIG.phone.replace(/\s/g, "")}`;
    });
  }

  function addPricingNotice() {
    if (document.querySelector(".site-pricing-notice")) return;
    const footer = document.querySelector(".site-footer");
    if (!footer) return;

    const charge = Number(CONFIG.attendanceCharge || 75);
    const section = document.createElement("section");
    section.className = "site-pricing-notice";
    section.innerHTML = `
      <div class="container">
        <strong>Important information about AI estimates and fixed prices</strong>
        <p>Online prices are based on the information, measurements, photographs and product details supplied by the customer. A fixed price applies only to the exact work, products and assumptions listed in the final quote. If materially inaccurate or incomplete information, an incompatible customer-selected item or undisclosed site conditions prevent the booked work being completed within that scope, a revised quote may be offered. If it is declined after attendance, the unused balance is refunded less the disclosed £${charge} attendance and assessment charge. This deduction does not apply where the problem was caused by our error or a failure to provide the agreed service with reasonable care and skill.</p>
        <a href="${BASE}/terms.html">Read the estimate and booking terms</a>
      </div>`;
    footer.before(section);
  }

  function setupSearch() {
    document.querySelectorAll("[data-site-search]").forEach((input) => {
      const box = input.parentElement?.querySelector(".search-results");
      if (!box) return;

      input.addEventListener("input", () => {
        const query = input.value.toLowerCase().trim();
        if (query.length < 2) {
          box.classList.remove("show");
          return;
        }

        const rows = [];
        Object.values(window.HML_JOBS || {}).forEach((job) => {
          const aliases = Array.isArray(job.aliases) ? job.aliases : [];
          if ((job.name + " " + aliases.join(" ")).toLowerCase().includes(query)) {
            rows.push(`<a href="${BASE}/services/${job.id}.html"><strong>${escapeHtml(job.name)}</strong><small>Service</small></a>`);
          }
        });

        Object.entries(CONFIG.coverage || {}).forEach(([postcode, names]) => {
          if ((postcode + " " + names.join(" ")).toLowerCase().includes(query)) {
            rows.push(`<a href="${BASE}/areas/${postcode.toLowerCase()}.html"><strong>${postcode}</strong><small>${escapeHtml(names.join(", "))}</small></a>`);
          }
        });

        Object.entries(CONFIG.locations || {}).forEach(([name, meta]) => {
          if ((name + " " + meta.postcodes.join(" ")).toLowerCase().includes(query)) {
            rows.push(`<a href="${BASE}/areas/${meta.slug}.html"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(meta.postcodes.join(" · "))}</small></a>`);
          }
        });

        box.innerHTML = rows.slice(0, 10).join("") ||
          "<a><strong>No close match</strong><small>Try a job or postcode</small></a>";
        box.classList.add("show");
      });

      document.addEventListener("click", (event) => {
        if (!input.parentElement.contains(event.target)) box.classList.remove("show");
      });
    });
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]);
  }

  window.HML = { esc: escapeHtml };
})();

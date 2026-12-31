(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // Mobile nav
  const toggle = $("mobile-toggle");
  const nav = $("nav-menu");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
    });

    nav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
      });
    });
  }

  // Dispatch ledger scenarios (simulated preview data)
  const LEDGERS = {
    emergency: {
      code: "ENTRY // 01 · AFTER-HOURS NO-COOL",
      timing: "PICKUP 0.4s · TOTAL 2.1s",
      title: "AC blowing warm air; homeowner requests morning tech",
      summary: "Caller reports indoor temperature at 82°F with outside unit humming. Slot held and tech brief prepared.",
      steps: [
        ["INBOUND", "Answered immediately without hold music"],
        ["TRIAGE", "Captured address, symptom, and urgency level"],
        ["CALENDAR", "Held 7:30 AM–9:00 AM service window"],
        ["DISPATCH", "Sent structured summary to on-call tech & CRM"]
      ]
    },
    overflow: {
      code: "ENTRY // 02 · PEAK-HOUR OVERFLOW",
      timing: "PICKUP 0.3s · TOTAL 1.8s",
      title: "Under-sink leak reported while lines are busy",
      summary: "Shutoff valve confirmed closed; afternoon plumbing slot suggested and logged for dispatch.",
      steps: [
        ["INBOUND", "Picked up overflow line on first ring"],
        ["TRIAGE", "Confirmed water shutoff and leak location"],
        ["CALENDAR", "Matched open 1:00 PM–3:00 PM window"],
        ["DISPATCH", "Queued job note for plumbing dispatcher"]
      ]
    },
    maintenance: {
      code: "ENTRY // 03 · TUNE-UP & QUOTE LEAD",
      timing: "PICKUP 0.4s · TOTAL 2.3s",
      title: "Seasonal tune-up and system check request",
      summary: "Routine maintenance lead qualified with preferred day and contact details ready for CRM.",
      steps: [
        ["INBOUND", "Greeted caller and captured contact info"],
        ["TRIAGE", "Identified routine maintenance request"],
        ["CALENDAR", "Proposed Thursday morning availability"],
        ["DISPATCH", "Logged lead details for follow-up & scheduling"]
      ]
    }
  };

  const rows = document.querySelectorAll(".ledger-row");
  function selectLedger(key) {
    const item = LEDGERS[key] || LEDGERS.emergency;
    rows.forEach((btn) => {
      const active = btn.dataset.scenario === key;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if ($("sheet-code")) $("sheet-code").textContent = item.code;
    if ($("sheet-timing")) $("sheet-timing").textContent = item.timing;
    if ($("sheet-title")) $("sheet-title").textContent = item.title;
    if ($("sheet-summary")) $("sheet-summary").textContent = item.summary;

    const stepsEl = $("sheet-steps");
    if (stepsEl) {
      stepsEl.replaceChildren();
      item.steps.forEach(([stage, detail]) => {
        const row = document.createElement("div");
        const label = document.createElement("span");
        label.textContent = stage;
        const text = document.createElement("strong");
        text.textContent = detail;
        row.append(label, text);
        stepsEl.append(row);
      });
    }
  }

  rows.forEach((btn) => {
    btn.addEventListener("click", () => selectLedger(btn.dataset.scenario));
  });
  selectLedger("emergency");

  // ROI estimator
  const callsInput = $("missed-calls");
  const ticketInput = $("ticket-value");
  function updateRoi() {
    if (!callsInput || !ticketInput) return;
    const calls = Number(callsInput.value);
    const ticket = Number(ticketInput.value);
    const monthly = Math.round(calls * 4.33 * ticket * 0.45);
    const annual = monthly * 12;

    if ($("missed-calls-val")) $("missed-calls-val").textContent = `${calls} ${calls === 1 ? "call" : "calls"}`;
    if ($("ticket-value-val")) $("ticket-value-val").textContent = `$${ticket.toLocaleString("en-US")}`;
    if ($("roi-monthly")) {
      $("roi-monthly").replaceChildren(
        document.createTextNode(`$${monthly.toLocaleString("en-US")}`),
        Object.assign(document.createElement("span"), { textContent: "/mo" })
      );
    }
    if ($("roi-annual")) $("roi-annual").textContent = `$${annual.toLocaleString("en-US")} / year illustrative`;
  }

  [callsInput, ticketInput].forEach((el) => {
    if (el) el.addEventListener("input", updateRoi);
  });
  updateRoi();

  // Same-origin Cloudflare Pages Function -> Make.com webhook -> HubSpot CRM
  const LEAD_ENDPOINT = "/api/lead";
  const form = $("contact");
  const feedback = $("form-feedback");

  if (form && feedback) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;

      const data = Object.fromEntries(new FormData(form).entries());
      const payload = {
        name: String(data.name || "").trim(),
        business: String(data.business || "").trim(),
        email: String(data.email || "").trim(),
        service: String(data.service || "").trim(),
        notes: String(data.notes || "").trim(),
        website: String(data.website || "").trim(),
      };

      if (!payload.name || !payload.business || !payload.email || !payload.service) {
        feedback.textContent = "Please complete all required fields.";
        feedback.classList.add("is-error");
        return;
      }

      const btn = form.querySelector('button[type="submit"]');
      const prevText = btn ? btn.textContent : "";
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Sending…";
      }
      feedback.textContent = "";
      feedback.classList.remove("is-error");

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15_000);

      try {
        const res = await fetch(LEAD_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        let result = null;
        try {
          result = await res.json();
        } catch (_parseErr) {
          result = null;
        }

        if (!res.ok || !result || result.ok !== true) {
          const message =
            result && typeof result.error === "string" && result.error.trim()
              ? result.error.trim()
              : !res.ok
                ? `Request failed (HTTP ${res.status}).`
                : "Unexpected response from lead endpoint.";
          throw new Error(message);
        }

        feedback.textContent = "Sent — your inquiry has been delivered to the workflow.";
        form.reset();
      } catch (err) {
        feedback.textContent =
          err && err.name === "AbortError"
            ? "Request timed out. Please try again."
            : err instanceof Error && err.message
              ? err.message
              : "Could not send right now. Please try again.";
        feedback.classList.add("is-error");
      } finally {
        clearTimeout(timeoutId);
        if (btn) {
          btn.disabled = false;
          btn.textContent = prevText;
        }
      }
    });
  }

  if ($("current-year")) {
    $("current-year").textContent = String(new Date().getFullYear());
  }
})();
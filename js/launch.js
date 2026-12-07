/* ==========================================================================
   launch.js — the waitlist and the feedback form.

   These give the launch real numbers: how many people want more (waitlist
   sign-ups) and how useful they found their plan (1–5 ratings + comments).

   Privacy rule: we only ever send an email address (waitlist), a rating and
   comment (feedback), the personality type, and how the visitor found us.
   Never income, debt, savings or the user's name.
   ========================================================================== */

const backendReady = () => Boolean(BACKEND.url && BACKEND.key);

// ---- Where did this visitor come from? ---------------------------------------
// Links you post can end in ?ref=instagram, ?ref=reddit, etc. (or utm_source=...).
// We remember it for this visit so sign-ups can be counted by channel.
const SOURCE = (() => {
  const q = new URLSearchParams(location.search);
  const raw = q.get("ref") || q.get("utm_source") || sessionStorage.getItem("fp-source") || "direct";
  const clean = raw.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "direct";
  try { sessionStorage.setItem("fp-source", clean); } catch (e) { /* ignore */ }
  return clean;
})();

// Send one row to a Supabase table using its REST API (no library needed).
async function insertRow(table, row) {
  const res = await fetch(`${BACKEND.url}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: BACKEND.key,                // tells Supabase which project + that we're a public visitor
      "Content-Type": "application/json",
      Prefer: "return=minimal",          // don't send the row back (we can't read it anyway)
    },
    body: JSON.stringify(row),
  });
  if (res.status === 409) return "duplicate";  // that email is already on the list
  if (!res.ok) throw new Error(`Save failed (${res.status})`);
  return "ok";
}

const currentPersona = () => (state.result && state.result.persona) || null;

// ---- Waitlist -------------------------------------------------------------------
function setupWaitlist() {
  $$(".waitlist").forEach(box => {
    box.hidden = !backendReady();
    const f = box.querySelector("form"), msg = box.querySelector(".wl-msg");
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const email = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Please enter a valid email."; msg.className = "wl-msg bad"; return; }
      f.querySelector("button").disabled = true;
      try {
        const r = await insertRow("waitlist", { email, persona: currentPersona(), source: SOURCE });
        msg.textContent = r === "duplicate" ? "You're already on the list. 👍" : "You're on the list! We'll email you in about 3 months for a check-in.";
        msg.className = "wl-msg good";
        f.reset();
        try { localStorage.setItem("fp-joined", "1"); } catch (e2) { /* ignore */ }
      } catch (err) {
        msg.textContent = "Something went wrong. Please try again in a minute.";
        msg.className = "wl-msg bad";
      }
      f.querySelector("button").disabled = false;
    });
  });
}

// ---- Feedback ---------------------------------------------------------------------
function setupFeedback() {
  const btn = $("#fb-open"), panel = $("#fb-panel"), f = $("#fb-form"), msg = $("#fb-msg");
  btn.hidden = !backendReady();
  let rating = 0;

  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; if (!panel.hidden) f.querySelector(".fb-star").focus(); });
  $("#fb-close").addEventListener("click", () => { panel.hidden = true; });

  f.querySelectorAll(".fb-star").forEach(s => s.addEventListener("click", () => {
    rating = +s.dataset.v;
    f.querySelectorAll(".fb-star").forEach(x => x.classList.toggle("on", +x.dataset.v <= rating));
  }));

  f.addEventListener("submit", async e => {
    e.preventDefault();
    if (!rating) { msg.textContent = "Tap a rating first."; msg.className = "wl-msg bad"; return; }
    f.querySelector("button[type=submit]").disabled = true;
    try {
      await insertRow("feedback", {
        rating, message: f.message.value.trim().slice(0, 1000) || null,
        persona: currentPersona(), step: String(state.step), source: SOURCE,
      });
      msg.textContent = "Thank you! This genuinely helps.";
      msg.className = "wl-msg good";
      f.reset(); rating = 0;
      f.querySelectorAll(".fb-star").forEach(x => x.classList.remove("on"));
      setTimeout(() => { panel.hidden = true; msg.textContent = ""; }, 1800);
    } catch (err) {
      msg.textContent = "Something went wrong. Please try again.";
      msg.className = "wl-msg bad";
    }
    f.querySelector("button[type=submit]").disabled = false;
  });
}

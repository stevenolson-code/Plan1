/* ==========================================================================
   share.js — the shareable "money personality" card.

   Why this exists: it's FirstStep's built-in growth loop. A user who shares
   their personality brings friends to take the quiz, and the link carries
   ?ref=share so we can count how many visits came from shares.

   Privacy rule: the card and link only ever show the personality type.
   Never income, debt, savings, or the user's name.
   ========================================================================== */

// One-line "brag" for each personality, written to be shareable
const SHARE_LINES = {
  steady:  "I have a system and I stick to it.",
  fomo:    "I love the thrill of growing my money. (I'm working on my FOMO.)",
  worrier: "I protect what I have. (I'm working on letting it grow.)",
  avoider: "I'd rather not look. (I'm working on it, one check-in at a time.)",
};

function shareLink(personaKey) {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("ref", "share");
  url.searchParams.set("p", personaKey);
  return url.toString();
}

// Draw the card on a <canvas>: an invisible drawing surface the browser can
// turn into a PNG image. 1080 x 1350 is the portrait size Instagram uses.
async function drawShareCard(personaKey) {
  const persona = PERSONAS[personaKey];
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const font = (weight, size) => `${weight} ${size}px Inter, system-ui, -apple-system, "Segoe UI", sans-serif`;

  // Background: the same navy gradient as the personality card on the site
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#0f172a"); g.addColorStop(1, "#1e293b");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // Soft green glow in the corner
  const glow = ctx.createRadialGradient(W, 0, 0, W, 0, 700);
  glow.addColorStop(0, "rgba(94,234,212,.18)"); glow.addColorStop(1, "rgba(94,234,212,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.fillStyle = "#5eead4";
  ctx.font = font(700, 40);
  ctx.fillText("MY MONEY PERSONALITY", W / 2, 220);

  // The personality's line icon, drawn from the same SVG path the site uses
  ctx.fillStyle = "rgba(255,255,255,.06)";
  roundRect(ctx, W / 2 - 130, 290, 260, 260, 60); ctx.fill();
  ctx.save();
  ctx.translate(W / 2 - 84, 336); ctx.scale(7, 7);       // 24px icon grid -> 168px
  ctx.strokeStyle = "#5eead4"; ctx.lineWidth = 1.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.stroke(new Path2D(ICON_PATHS[persona.icon]));
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.font = font(800, 96);
  ctx.fillText(persona.name, W / 2, 690);

  ctx.fillStyle = "#e8eef5";
  ctx.font = font(500, 46);
  wrapText(ctx, SHARE_LINES[personaKey], W / 2, 800, 860, 62);

  // Bias pill
  const bias = persona.bias.replace("Watch out for: ", "Blind spot: ");
  ctx.font = font(600, 36);
  const bw = ctx.measureText(bias).width + 72;
  ctx.fillStyle = "rgba(255,255,255,.1)";
  roundRect(ctx, (W - bw) / 2, 960, bw, 76, 38); ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText(bias, W / 2, 1011);

  // Footer: the call to action
  ctx.fillStyle = "#ffffff";
  ctx.font = font(800, 52);
  ctx.fillText("What's yours?", W / 2, 1180);
  ctx.fillStyle = "#b5c3d3";
  ctx.font = font(500, 36);
  ctx.fillText("Take the 5-minute FirstStep quiz", W / 2, 1240);
  ctx.fillStyle = "#5eead4";
  ctx.font = font(700, 34);
  ctx.fillText(location.host + location.pathname.replace(/index\.html$/, ""), W / 2, 1296);

  return c;
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(" ");
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lineH; }
    else line = test;
  }
  ctx.fillText(line, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- The share panel under the personality card -------------------------------
async function openSharePanel() {
  const key = state.result.persona;
  const panel = $("#share-panel");
  const canvas = await drawShareCard(key);
  const blob = await new Promise(res => canvas.toBlob(res, "image/png"));
  const file = new File([blob], `firststep-${key}.png`, { type: "image/png" });
  const link = shareLink(key);
  const text = `I got ${PERSONAS[key].name} on FirstStep. What's your money personality?`;

  $("#share-img").src = URL.createObjectURL(blob);
  $("#share-link").value = link;
  panel.hidden = false;

  // Phones can hand the image straight to Instagram, Messages, etc. (Web Share API).
  // Laptops usually can't, so we offer download + copy link instead.
  const canShareFile = navigator.canShare && navigator.canShare({ files: [file] });
  $("#share-native").hidden = !canShareFile;
  $("#share-native").onclick = () => navigator.share({ files: [file], text, url: link }).catch(() => {});
  $("#share-download").onclick = () => {
    const a = document.createElement("a");
    a.href = $("#share-img").src; a.download = file.name; a.click();
  };
  $("#share-copy").onclick = async () => {
    try { await navigator.clipboard.writeText(`${text} ${link}`); $("#share-copy").textContent = "Copied!"; }
    catch (e) { $("#share-link").select(); $("#share-copy").textContent = "Press Ctrl/Cmd + C"; }
    setTimeout(() => { $("#share-copy").textContent = "Copy link"; }, 2000);
  };
  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ---- Arriving from a friend's link: ?ref=share&p=fomo ---------------------------
function showReferralBanner() {
  const key = new URLSearchParams(location.search).get("p");
  if (!key || !PERSONAS[key]) return; // only accept our own 4 keys, never raw text
  const p = PERSONAS[key];
  $("#ref-banner").textContent = `A friend got ${p.name}. Take the quiz to find your money personality.`;
  $("#ref-banner").hidden = false;
}

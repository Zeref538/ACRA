/* ACRA case study: view toggle, theme, contents rail, border glow, dot field. */
/* ---------- controls ---------- */
const root = document.documentElement;
function setView(v) {
  root.dataset.view = v;
  document.getElementById("m-plain").setAttribute("aria-pressed", v === "plain");
  document.getElementById("m-expert").setAttribute("aria-pressed", v === "expert");
  try { localStorage.setItem("acra-view", v); } catch (e) {}
}
document.getElementById("m-plain").addEventListener("click", () => setView("plain"));
document.getElementById("m-expert").addEventListener("click", () => setView("expert"));

document.getElementById("theme").addEventListener("click", () => {
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const cur = root.dataset.theme || (dark ? "dark" : "light");
  const next = cur === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try { localStorage.setItem("acra-theme", next); } catch (e) {}
});

try {
  const v = localStorage.getItem("acra-view"); if (v) setView(v);
  const t = localStorage.getItem("acra-theme"); if (t) root.dataset.theme = t;
} catch (e) {}

// Chapter rail: built from each section's label, current one highlighted.
(() => {
  const rail = document.querySelector(".rail");
  const secs = [...document.querySelectorAll("main section[id]")];
  const links = secs.map(sec => {
    const no = sec.querySelector(".console-head .step-no");
    const title = sec.querySelector(".console-head .caps");
    if (!no || !title) return null;
    const a = document.createElement("a");
    a.href = "#" + sec.id;
    a.innerHTML = `<span>${no.textContent.trim()}</span>${title.textContent.trim()}`;
    rail.appendChild(a);
    return [sec, a];
  }).filter(Boolean);
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(([sec, a]) => a.setAttribute("aria-current", sec === e.target));
  }), { rootMargin: "-45% 0px -50% 0px" });
  links.forEach(([sec]) => io.observe(sec));
})();

// Border glow: same maths as the portfolio's BorderGlow.jsx, one listener for every card.
document.querySelectorAll(".console").forEach(card => {
  card.prepend(Object.assign(document.createElement("span"), { className: "edge-light" }));
  card.addEventListener("pointermove", e => {
    const r = card.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    // 0 at the centre, 1 on the edge, whichever edge is nearer in proportion
    const edge = Math.min(Math.max(Math.abs(dx) / (r.width / 2), Math.abs(dy) / (r.height / 2)), 1);
    let angle = Math.atan2(dy, dx) * 180 / Math.PI + 90;
    if (angle < 0) angle += 360;
    card.style.setProperty("--edge", (edge * 100).toFixed(1));
    card.style.setProperty("--angle", angle.toFixed(1) + "deg");
  });
});

// Dot field: a grid of dots that grow, turn plum and lean toward the pointer.
// Same approach as the portfolio's ParticleField.jsx; sleeps when the pointer is still.
(() => {
  const canvas = document.querySelector(".dot-field");
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(devicePixelRatio || 1, 2), GAP = 22, RADIUS = 140;
  let dots = [], mouse = { x: -9999, y: -9999 }, raf = null, idle = 0, colours;
  const readColours = () => {
    const cs = getComputedStyle(document.documentElement);
    colours = { dot: cs.getPropertyValue("--dot").trim() || "rgba(28,25,23,.13)",
                hot: cs.getPropertyValue("--proj").trim() || "#7d3a99" };
  };
  const build = () => {
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = [];
    for (let x = GAP / 2; x < innerWidth; x += GAP)
      for (let y = GAP / 2; y < innerHeight; y += GAP) dots.push({ ox: x, oy: y, x, y });
  };
  const draw = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    let moving = false;
    for (const d of dots) {
      const dx = mouse.x - d.ox, dy = mouse.y - d.oy, dist = Math.hypot(dx, dy);
      const t = dist < RADIUS ? 1 - dist / RADIUS : 0;           // 0 far away, 1 under the pointer
      const tx = d.ox + dx * 0.08 * t, ty = d.oy + dy * 0.08 * t;
      d.x += (tx - d.x) * 0.2; d.y += (ty - d.y) * 0.2;
      if (Math.abs(tx - d.x) > 0.05 || Math.abs(ty - d.y) > 0.05) moving = true;
      const size = 2 + t * 2;
      ctx.globalAlpha = t ? 0.35 + t * 0.65 : 1;
      ctx.fillStyle = t ? colours.hot : colours.dot;
      ctx.beginPath(); ctx.arc(d.x, d.y, size / 2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    idle = mouse.x === -9999 && !moving ? idle + 1 : 0;
    raf = idle > 30 ? null : requestAnimationFrame(draw);
  };
  const wake = () => { if (raf === null) raf = requestAnimationFrame(draw); };
  readColours(); build(); draw();
  addEventListener("resize", () => { build(); wake(); });
  // theme switch changes the colours: re-read them
  new MutationObserver(() => { readColours(); wake(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;   // static dots only
  addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; wake(); }, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
})();

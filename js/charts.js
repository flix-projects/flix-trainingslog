// =========================================================================
// 9. TOOLTIPS, TOASTS & CHARTS
// =========================================================================
const tooltipEl = document.getElementById("chart-tooltip");
let _tooltipAnchor = null;
function showTooltip(evt, html, anchorEl = null) {
  _tooltipAnchor = anchorEl;
  tooltipEl.innerHTML = html;
  tooltipEl.classList.add("visible");
  moveTooltip(evt, anchorEl);
}
function toggleTooltip(evt, html, anchorEl) {
  if (_tooltipAnchor === anchorEl && tooltipEl.classList.contains("visible")) {
    hideTooltip();
  } else {
    showTooltip(evt, html, anchorEl);
  }
}
function moveTooltip(evt, anchorEl = null) {
  const r = tooltipEl.getBoundingClientRect();
  let cx = evt?.clientX, cy = evt?.clientY;
  if ((!cx && !cy) && anchorEl) {
    const ar = anchorEl.getBoundingClientRect();
    cx = ar.left + ar.width / 2;
    cy = ar.top + ar.height / 2;
  }
  let left = (cx || 0) + 14, top = (cy || 0) - r.height - 10;
  if (left + r.width > window.innerWidth - 12) left = (cx || 0) - r.width - 14;
  if (top < 12) top = (cy || 0) + 14;
  tooltipEl.style.left = `${Math.max(12, Math.min(window.innerWidth - r.width - 12, left))}px`;
  tooltipEl.style.top = `${Math.max(12, top)}px`;
}
function hideTooltip() { _tooltipAnchor = null; tooltipEl.classList.remove("visible"); }
document.addEventListener("pointerdown", e => {
  if (!e.target.closest || !e.target.closest(".hm-part, .hit-ov, .hit-run")) {
    hideTooltip();
  }
});

function showToast(title, body = "", opts = {}) {
  const stack = document.getElementById("toast-stack");
  const el = document.createElement("div");
  el.className = "toast-card pointer-events-auto rounded-xl px-3.5 py-2.5 text-xs space-y-1.5";
  el.innerHTML = `<div class="font-semibold">${esc(title)}</div>${body ? `<div class="leading-snug" style="color:var(--ui-muted);">${esc(body)}</div>` : ""}`;
  if (opts.actionLabel && typeof opts.onAction === "function") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-action px-2.5 py-1 text-xs cursor-pointer mt-1";
    btn.textContent = opts.actionLabel;
    btn.addEventListener("click", () => { opts.onAction(); el.remove(); });
    el.appendChild(btn);
  }
  stack.appendChild(el);
  if (!opts.sticky) {
    setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity 200ms"; setTimeout(() => el.remove(), 220); }, opts.duration || 4200);
  }
}

let observers = [];
function clearObservers() { observers.forEach(o => o.disconnect()); observers = []; }
function observeResize(el, cb) {
  if (!el || typeof ResizeObserver === "undefined") return;
  let lastW = el.clientWidth;
  const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - lastW) > 4) { lastW = el.clientWidth; cb(); } });
  ro.observe(el); observers.push(ro);
}

function drawOverloadChart(el, entries) {
  if (!entries || !entries.length) { el.innerHTML = `<div class="py-10 text-center text-xs" style="color:var(--ui-muted);">Übung wählen</div>`; return; }
  const w = Math.max(280, Math.floor(el.clientWidth || 480)), h = 225;
  const pad = { top: 26, right: 18, bottom: 32, left: 52 };
  const plotW = w - pad.left - pad.right, plotH = h - pad.top - pad.bottom;
  const vals = entries.map(e => state.gymMetric === "volume" ? e.volume : state.gymMetric === "maxWeight" ? e.maxWeight : e.e1rm);
  const minR = Math.min(...vals), maxR = Math.max(...vals), sp = Math.max(maxR - minR, maxR * 0.25, 5);
  const yMin = Math.max(0, Math.floor((minR - sp * 0.35) / 5) * 5), yMax = Math.ceil((maxR + sp * 0.25) / 5) * 5;
  const xF = i => entries.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (entries.length - 1)) * plotW;
  const yF = v => pad.top + plotH - ((v - yMin) / Math.max(1, yMax - yMin)) * plotH;

  let svg = "";
  for (let i = 0; i <= 4; i++) {
    const val = yMin + (i / 4) * (yMax - yMin), y = yF(val);
    svg += `<line x1="${pad.left}" y1="${y}" x2="${w - pad.right}" y2="${y}" stroke="var(--ui-border)" stroke-dasharray="${i === 0 ? "" : "3 3"}" />`;
    svg += `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="var(--ui-muted)" class="tabular-nums">${state.gymMetric === "volume" ? nfInt.format(val) : `${nf1.format(val)} kg`}</text>`;
  }
  if (entries.length > 1) {
    const pts = entries.map((_, i) => `${xF(i)},${yF(vals[i])}`).join(" ");
    svg += `<polygon points="${xF(0)},${pad.top + plotH} ${pts} ${xF(entries.length - 1)},${pad.top + plotH}" fill="var(--d-gym)" fill-opacity="0.14" />`;
    svg += `<polyline fill="none" stroke="var(--d-gym)" stroke-width="2.75" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />`;
  }
  entries.forEach((e, i) => {
    const x = xF(i), y = yF(vals[i]);
    const lbl = state.gymMetric === "volume" ? `${nfInt.format(vals[i])} kg` : `${nf1.format(vals[i])} kg`;
    svg += `<circle cx="${x}" cy="${y}" r="5.5" fill="var(--ui-card)" stroke="var(--d-gym)" stroke-width="2.5" />`;
    svg += `<text x="${x}" y="${Math.max(14, y - 10)}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ui-text)" class="tabular-nums">${lbl}</text>`;
    svg += `<text x="${x}" y="${h - 8}" text-anchor="middle" font-size="12" fill="var(--ui-muted)" class="tabular-nums">${fmtShortDate(e.datum)}</text>`;
    svg += `<rect class="hit-ov cursor-pointer" data-idx="${i}" x="${x - 36}" y="${pad.top}" width="72" height="${plotH}" fill="transparent" />`;
  });
  el.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="block w-full overflow-visible">${svg}</svg>`;
  el.querySelectorAll(".hit-ov").forEach(n => {
    const e = entries[Number(n.dataset.idx)];
    const html = `<div class="font-semibold">${esc(e.name)} · ${fmtDate(e.datum)}</div><div class="mt-0.5" style="color:var(--ui-muted);">${esc(e.saetze.join(" · "))}</div><div class="tabular-nums mt-1">Vol: <strong>${nfInt.format(e.volume)} kg</strong> · 1RM: <strong>${nf1.format(e.e1rm)} kg</strong></div>`;
    n.addEventListener("mouseenter", ev => showTooltip(ev, html));
    n.addEventListener("mousemove", moveTooltip);
    n.addEventListener("mouseleave", hideTooltip);
    n.addEventListener("click", ev => { ev.stopPropagation(); toggleTooltip(ev, html, n); });
  });
}

function drawRunChart(el, runs) {
  const sorted = [...runs].sort((a, b) => a.datum.localeCompare(b.datum));
  if (!sorted.length) { el.innerHTML = `<div class="py-10 text-center text-xs" style="color:var(--ui-muted);">Keine Läufe in diesem Filter.</div>`; return; }
  const w = Math.max(280, Math.floor(el.clientWidth || 480)), h = 230;
  const mode = state.runChartMode;
  const pad = { top: 22, right: mode === "pace_hr" ? 44 : 18, bottom: 32, left: 48 };
  const plotW = w - pad.left - pad.right, plotH = h - pad.top - pad.bottom;
  const xF = i => sorted.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (sorted.length - 1)) * plotW;

  let svg = "";
  if (mode === "pace_hr") {
    const paces = sorted.map(r => r.pace_sec || 330);
    const hrs = sorted.map(r => r.puls_avg_bpm || 0).filter(Boolean);
    const minP = Math.floor((Math.min(...paces) - 20) / 15) * 15, maxP = Math.ceil((Math.max(...paces) + 20) / 15) * 15;
    const minH = hrs.length ? Math.floor((Math.min(...hrs) - 8) / 5) * 5 : 120, maxH = hrs.length ? Math.ceil((Math.max(...hrs) + 8) / 5) * 5 : 165;
    const yP = p => pad.top + ((p - minP) / Math.max(1, maxP - minP)) * plotH;
    const yH = hr => pad.top + plotH - ((hr - minH) / Math.max(1, maxH - minH)) * plotH;

    for (let i = 0; i <= 4; i++) {
      const f = i / 4, y = pad.top + f * plotH;
      svg += `<line x1="${pad.left}" y1="${y}" x2="${w - pad.right}" y2="${y}" stroke="var(--ui-border)" stroke-dasharray="${i === 4 ? "" : "3 3"}" />`;
      svg += `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="var(--ui-muted)" class="tabular-nums">${fmtPace(minP + f * (maxP - minP))}</text>`;
      svg += `<text x="${w - pad.right + 8}" y="${y + 4}" text-anchor="start" font-size="12" fill="var(--d-gym)" class="tabular-nums">${Math.round(maxH - f * (maxH - minH))}</text>`;
    }
    if (sorted.length > 1) {
      svg += `<polyline fill="none" stroke="var(--ui-border-strong)" stroke-width="2" stroke-linejoin="round" points="${sorted.map((r, i) => `${xF(i)},${yP(r.pace_sec)}`).join(" ")}" />`;
      const hrPts = sorted.map((r, i) => r.puls_avg_bpm ? `${xF(i)},${yH(r.puls_avg_bpm)}` : null).filter(Boolean).join(" ");
      if (hrPts) svg += `<polyline fill="none" stroke="var(--d-gym)" stroke-width="1.8" stroke-dasharray="4 4" stroke-linejoin="round" points="${hrPts}" />`;
    }
    sorted.forEach((r, i) => {
      const x = xF(i);
      const col = r.mit_hund ? "var(--d-run-dog)" : "var(--d-run-solo)";
      svg += `<circle cx="${x}" cy="${yP(r.pace_sec)}" r="6" fill="var(--ui-card)" stroke="${col}" stroke-width="3" />`;
      if (r.puls_avg_bpm) svg += `<circle cx="${x}" cy="${yH(r.puls_avg_bpm)}" r="4" fill="var(--d-gym)" stroke="var(--ui-card)" stroke-width="1.5" />`;
      if (sorted.length <= 6 || i % Math.ceil(sorted.length / 5) === 0 || i === sorted.length - 1) svg += `<text x="${x}" y="${h - 8}" text-anchor="middle" font-size="12" fill="var(--ui-muted)" class="tabular-nums">${fmtShortDate(r.datum)}</text>`;
      const hw = sorted.length === 1 ? plotW : plotW / Math.max(1, sorted.length - 1);
      svg += `<rect class="hit-run cursor-pointer" data-idx="${i}" x="${x - hw / 2}" y="${pad.top}" width="${hw}" height="${plotH}" fill="transparent" />`;
    });
  } else {
    const vals = sorted.map(r => r.efficiency_factor || 0), valid = vals.filter(v => v > 0);
    const minE = valid.length ? Math.floor((Math.min(...valid) - 0.1) * 10) / 10 : 1.0, maxE = valid.length ? Math.ceil((Math.max(...valid) + 0.1) * 10) / 10 : 1.5;
    const yE = v => pad.top + plotH - ((v - minE) / Math.max(0.1, maxE - minE)) * plotH;
    for (let i = 0; i <= 4; i++) {
      const val = minE + (i / 4) * (maxE - minE), y = yE(val);
      svg += `<line x1="${pad.left}" y1="${y}" x2="${w - pad.right}" y2="${y}" stroke="var(--ui-border)" stroke-dasharray="${i === 0 ? "" : "3 3"}" />`;
      svg += `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="var(--ui-muted)" class="tabular-nums">${nf2.format(val)}</text>`;
    }
    if (sorted.length > 1) {
      const pts = sorted.map((_, i) => `${xF(i)},${yE(vals[i])}`).join(" ");
      svg += `<polygon points="${xF(0)},${pad.top + plotH} ${pts} ${xF(sorted.length - 1)},${pad.top + plotH}" fill="var(--d-run-solo)" fill-opacity="0.14" />`;
      svg += `<polyline fill="none" stroke="var(--d-run-solo)" stroke-width="2.5" stroke-linejoin="round" points="${pts}" />`;
    }
    sorted.forEach((r, i) => {
      const x = xF(i), col = r.mit_hund ? "var(--d-run-dog)" : "var(--d-run-solo)";
      svg += `<circle cx="${x}" cy="${yE(vals[i])}" r="5.5" fill="var(--ui-card)" stroke="${col}" stroke-width="2.8" />`;
      svg += `<text x="${x}" y="${h - 8}" text-anchor="middle" font-size="12" fill="var(--ui-muted)" class="tabular-nums">${fmtShortDate(r.datum)}</text>`;
      const hw = sorted.length === 1 ? plotW : plotW / Math.max(1, sorted.length - 1);
      svg += `<rect class="hit-run cursor-pointer" data-idx="${i}" x="${x - hw / 2}" y="${pad.top}" width="${hw}" height="${plotH}" fill="transparent" />`;
    });
  }
  el.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="block w-full overflow-visible">${svg}</svg>`;
  el.querySelectorAll(".hit-run").forEach(n => {
    const r = sorted[Number(n.dataset.idx)];
    const html = `<div class="font-semibold">${esc(r.typ)} · ${fmtDate(r.datum)}</div><div class="font-medium mt-0.5" style="color:${r.mit_hund ? "var(--d-run-dog)" : "var(--d-run-solo)"};">${r.mit_hund ? "Mit Hund" : "Ohne Hund"} · ${esc(r.effect_label || "")}</div><div class="tabular-nums mt-0.5">${nf2.format(r.distanz_km)} km · ${esc(r.pace_min_km)} /km${r.puls_avg_bpm ? ` · ${r.puls_avg_bpm} bpm` : ""}</div>`;
    n.addEventListener("mouseenter", e => showTooltip(e, html));
    n.addEventListener("mousemove", moveTooltip);
    n.addEventListener("mouseleave", hideTooltip);
    n.addEventListener("click", e => { e.stopPropagation(); toggleTooltip(e, html, n); });
  });
}


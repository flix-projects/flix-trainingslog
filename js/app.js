// =========================================================================
// 10. MAIN VIEWS
// =========================================================================
function updateChrome() {
  const p = state.db.profile || {};
  const hist = Array.isArray(p.vo2max_history) ? p.vo2max_history : [];
  let trendHtml = "";
  if (hist.length >= 2) {
    const diff = hist[hist.length - 1].value - hist[hist.length - 2].value;
    if (diff > 0) trendHtml = ` <span style="color:var(--d-football);">▲</span>`;
    else if (diff < 0) trendHtml = ` <span style="color:var(--d-run-dog);">▼</span>`;
  }
  document.getElementById("hdr-vo2").innerHTML = `VO₂max ${p.garmin_vo2max || "–"}${trendHtml} <span style="opacity:0.65;">✎</span>`;
  const unread = state.db.insights.filter(i => !i.is_read).length;
  ["desk-unread", "mob-unread"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = String(unread);
    el.classList.toggle("hidden", unread === 0);
  });
  document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === state.activeTab ? "true" : "false"));
  document.getElementById("exercise-datalist").innerHTML = state.db.exercises.map(e => `<option value="${esc(e.name)}"></option>`).join("");
  document.getElementById("run-type-datalist").innerHTML = state.db.trainingTypes.filter(t => t.category === "running").map(t => `<option value="${esc(t.name)}"></option>`).join("");
  document.getElementById("other-type-datalist").innerHTML = state.db.trainingTypes.filter(t => t.category !== "running").map(t => `<option value="${esc(t.name)}"></option>`).join("");
}

function render() {
  clearObservers();
  hideTooltip();
  updateChrome();
  const root = document.getElementById("app-main");
  if (state.activeTab === "today") renderToday(root);
  else if (state.activeTab === "progress") renderProgress(root);
  else if (state.activeTab === "coach") renderCoach(root);
  else if (state.activeTab === "catalog") renderCatalog(root);
}

// -------------------------------------------------------------------------
// TAB 1: HEUTE & ÜBERSICHT
// -------------------------------------------------------------------------
function renderToday(root) {
  const recs = getSmartRecommendations();
  const topRec = recs[0];
  const altRecs = recs.slice(1, 3);
  const pr = computePersonalRecords();
  const weekly = computeWeeklyProgress();

  const runsAsc = [...state.db.runs].sort((a, b) => a.datum.localeCompare(b.datum));
  const totalKm = runsAsc.reduce((a, r) => a + r.distanz_km, 0);
  const dogCount = runsAsc.filter(r => r.mit_hund).length;
  const soloCount = runsAsc.length - dogCount;
  const paceSpark = buildSparklineSvg(runsAsc.map(r => r.pace_sec), "var(--d-run-dog)", true);
  const body14 = computeAggregateMuscleLoads("14d");

  const allFeed = getUnifiedFeed();
  const matchesFeedFilter = item => {
    if (state.feedFilter === "all") return true;
    if (state.feedFilter === "run") return item.cat === "run";
    if (state.feedFilter === "gym") return item.cat === "gym";
    if (state.feedFilter === "football") return item.isFootball;
    return item.cat === "other" && !item.isFootball;
  };
  const filteredFeed = allFeed.filter(matchesFeedFilter);
  const visibleFeed = state.showAllFeed ? filteredFeed : filteredFeed.slice(0, 7);
  const feedCounts = {
    all: allFeed.length,
    run: allFeed.filter(i => i.cat === "run").length,
    gym: allFeed.filter(i => i.cat === "gym").length,
    football: allFeed.filter(i => i.isFootball).length,
    other: allFeed.filter(i => i.cat === "other" && !i.isFootball).length
  };

  root.innerHTML = `
    <!-- 1. COACH EMPFEHLUNG (Preserved & Styled) -->
    <section class="rounded-2xl border p-4 sm:p-5 space-y-3.5 ${topRec.tint}">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="${topRec.pill} px-2.5 py-1 rounded-full text-xs font-semibold">${esc(topRec.tag)}</span>
        <span class="text-xs" style="color:var(--ui-muted);">Empfehlung auf Basis deiner letzten Einheiten</span>
      </div>
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div class="space-y-1 min-w-0">
          <h2 class="text-base sm:text-lg font-bold tracking-tight">${esc(topRec.title)}</h2>
          <p class="text-xs sm:text-sm leading-relaxed max-w-2xl" style="color:var(--ui-muted);">${esc(topRec.reason)}</p>
        </div>
        <button type="button" id="btn-top-rec" class="btn-action px-4 py-2.5 text-xs shrink-0 cursor-pointer w-full sm:w-auto">${esc(topRec.cta)} →</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5" style="border-top:1px solid var(--ui-border);">
        ${altRecs.map((r, i) => `
          <button type="button" data-alt-rec="${i}" class="ui-card text-left p-3 hover:opacity-95 transition flex items-center justify-between gap-3 cursor-pointer">
            <div class="min-w-0">
              <div class="text-xs font-semibold truncate">${esc(r.title)}</div>
              <div class="text-xs truncate mt-0.5" style="color:var(--ui-muted);">${esc(r.tag)}</div>
            </div>
            <span class="text-xs font-semibold shrink-0" style="color:var(--d-club-blue);">${esc(r.cta)}</span>
          </button>
        `).join("")}
      </div>
    </section>

    <!-- 1b. WOCHENZIELE (ab Montag) -->
    <section class="ui-card p-3.5 sm:p-4 space-y-2.5">
      <div class="flex items-center justify-between gap-2 text-xs">
        <span class="font-bold">Diese Woche <span class="font-normal" style="color:var(--ui-muted);">(ab ${fmtShortDate(weekly.monISO)})</span></span>
        <span class="tabular-nums" style="color:var(--ui-muted);">${weekly.totalSessions} ${weekly.totalSessions === 1 ? "Einheit" : "Einheiten"}</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
        <div class="space-y-1">
          <div class="flex justify-between">
            <span style="color:var(--ui-muted);">Lauf-Ziel</span>
            <span class="font-semibold">${nf1.format(weekly.km)} / ${nf1.format(weekly.kmGoal)} km (${weekly.kmPct}%)</span>
          </div>
          <div class="h-2 w-full rounded-full overflow-hidden" style="background:var(--ui-subtle);">
            <div class="h-full rounded-full transition glow-run-dog" style="width:${weekly.kmPct}%; background:var(--d-run-dog);"></div>
          </div>
        </div>
        <div class="space-y-1">
          <div class="flex justify-between">
            <span style="color:var(--ui-muted);">Gym-Ziel</span>
            <span class="font-semibold">${weekly.gymCount} / ${weekly.gymGoal} Einheiten (${weekly.gymPct}%)</span>
          </div>
          <div class="h-2 w-full rounded-full overflow-hidden" style="background:var(--ui-subtle);">
            <div class="h-full rounded-full transition glow-gym" style="width:${weekly.gymPct}%; background:var(--d-gym);"></div>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. PROGRESSION, MUSKEL-HEATMAP & BESTWERTE -->
    <section class="space-y-2.5">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-bold tracking-tight">Fortschritt, Körper &amp; Bestwerte</h2>
        <button type="button" data-jump="progress" class="text-xs font-semibold hover:underline cursor-pointer" style="color:var(--d-club-blue);">Alle PRs &amp; Charts →</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <!-- Laufen mit/ohne Hund -->
        <button type="button" data-jump-prog="running" class="ui-card card-tint-run-dog text-left p-4 cursor-pointer flex flex-col justify-between">
          <div class="flex items-center justify-between gap-2">
            <span class="pill-run-dog inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold">${iconDog("w-3.5 h-3.5")} Laufen</span>
            ${paceSpark}
          </div>
          <div class="mt-3">
            <div class="flex items-baseline gap-2 tabular-nums">
              <span class="text-2xl font-bold">${nf1.format(totalKm)} km</span>
              <span class="text-xs" style="color:var(--ui-muted);">${dogCount}× Hund · ${soloCount}× Solo</span>
            </div>
            <div class="text-xs mt-1.5 flex flex-wrap gap-1.5 tabular-nums">
              ${pr.running.fastestRun ? `<span class="pill-pr px-2 py-0.5 rounded-full font-semibold">PR ${esc(pr.running.fastestRun.pace_min_km)} /km</span>` : ""}
              ${pr.running.longestRun ? `<span style="color:var(--ui-muted);">Max ${nf2.format(pr.running.longestRun.distanz_km)} km</span>` : ""}
            </div>
          </div>
        </button>

        <!-- Körper-Heatmap 14 Tage & Gym -->
        <button type="button" data-jump-prog="heatmap" class="ui-card card-tint-gym text-left p-4 cursor-pointer flex items-center justify-between gap-2.5">
          <div class="min-w-0 space-y-2">
            <span class="pill-gym inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold">Körper · 14 Tage</span>
            <div class="tabular-nums">
              <div class="text-base font-bold leading-snug">Muskel-Heatmap</div>
              <div class="text-xs mt-0.5 truncate" style="color:var(--ui-muted);">
                ${pr.gym.bestCindy ? `Cindy ${pr.gym.bestCindy.rounds} R.` : `${state.db.gymWorkouts.length} Gym-Einheiten`}${pr.gym.exercisePrs[0] ? ` · ${esc(pr.gym.exercisePrs[0].family)} ${nf1.format(pr.gym.exercisePrs[0].bestWt.maxWeight)} kg` : ""}
              </div>
            </div>
          </div>
          <div class="shrink-0">${buildBodyHeatmapSvg(body14.loads, { compact: true, width: 72, height: 64 })}</div>
        </button>

        <!-- Fußball & Vereins-Status -->
        <button type="button" id="card-football-quick" class="ui-card card-tint-football text-left p-4 cursor-pointer flex flex-col justify-between">
          <div class="flex items-center justify-between gap-2">
            <span class="pill-football px-2.5 py-0.5 rounded-full text-xs font-semibold">Fußball</span>
            ${renderClubCrestHtml(30)}
          </div>
          <div class="mt-2.5">
            <div class="flex items-baseline gap-2 tabular-nums">
              <span class="text-xl font-bold">${pr.football.totals.matches} Spiele</span>
              <span class="text-xs" style="color:var(--ui-muted);">${pr.football.totals.trainings} Trainings</span>
            </div>
            <div class="text-xs mt-1 tabular-nums" style="color:var(--ui-muted);">
              ${pr.football.totals.matches > 0
                ? `${pr.football.totals.totalMinutes}' · <strong style="color:var(--ui-text);">${pr.football.totals.totalGoals}T / ${pr.football.totals.totalAssists}A</strong>`
                : `Tippen für Training oder Spiel-Log`}
            </div>
          </div>
        </button>
      </div>
    </section>

    <!-- 3. UNIFIED ACTIVITY CARDS (Historie & Filter) -->
    <section class="space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-bold tracking-tight">Einheiten &amp; Historie (${filteredFeed.length})</h2>
        ${buildHeatLegendHtml()}
      </div>

      ${allFeed.length > 0 ? `
        <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 text-xs">
          ${[
            { id: "all", label: `Alle (${feedCounts.all})` },
            { id: "run", label: `Laufen (${feedCounts.run})` },
            { id: "gym", label: `Gym (${feedCounts.gym})` },
            { id: "football", label: `Fußball (${feedCounts.football})` },
            { id: "other", label: `Weitere (${feedCounts.other})` }
          ].filter(f => f.id === "all" || feedCounts[f.id] > 0).map(f => `
            <button type="button" data-ff="${f.id}" class="px-3 py-1.5 rounded-full border whitespace-nowrap cursor-pointer" style="${state.feedFilter === f.id ? "background:var(--d-action); color:var(--d-action-fg); border-color:transparent; font-weight:600;" : "background:var(--ui-card); color:var(--ui-muted); border-color:var(--ui-border);"}">${f.label}</button>
          `).join("")}
        </div>
      ` : ""}

      <div class="space-y-2.5">
        ${allFeed.length === 0 ? `
          <div class="ui-card p-5 text-center space-y-3">
            <div class="text-sm font-bold">Noch keine Einheiten gespeichert</div>
            <p class="text-xs max-w-md mx-auto leading-relaxed" style="color:var(--ui-muted);">
              Deine Daten liegen privat lokal auf diesem Gerät. Starte direkt mit deiner ersten Einheit oder importiere dein persönliches JSON-Backup (inkl. Profil &amp; Vereinslogo).
            </p>
            <div class="flex flex-wrap justify-center gap-2 pt-1">
              <button type="button" id="btn-empty-log" class="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer" style="background:var(--d-gym); color:var(--d-gym-fg);">Erste Einheit erfassen</button>
              <button type="button" id="btn-empty-import" class="btn-secondary px-4 py-2.5 text-xs cursor-pointer">JSON-Backup importieren</button>
            </div>
          </div>
        ` : visibleFeed.length === 0 ? `
          <div class="ui-card p-5 text-center text-xs" style="color:var(--ui-muted);">Keine Einheiten in dieser Kategorie.</div>
        ` : visibleFeed.map(item => {
          const isOpen = state.expandedSessionKey === item.key;
          const ins = state.db.insights.find(i => i.source_type === item.cat && i.source_id === item.id);
          const topMuscles = Object.entries(item.muscles).filter(([, v]) => v > 0.25).sort((a, b) => b[1] - a[1]).slice(0, 4);
          const cardTintClass = item.cat === "run"
            ? (item.isDogRun ? "card-tint-run-dog" : "card-tint-run-solo")
            : item.isFootball
              ? "card-tint-football"
              : "card-tint-gym";

          return `
            <article class="ui-card ${cardTintClass} overflow-hidden transition" style="${item.isMatch ? "border-color: color-mix(in srgb, var(--d-club-blue) 50%, var(--ui-border));" : ""}">
              <button type="button" data-toggle-key="${item.key}" class="w-full text-left p-3.5 sm:p-4 flex items-center gap-3 cursor-pointer transition" style="background:transparent;">
                <!-- Schmale farbige Disziplin-Leiste -->
                <span class="w-1.5 self-stretch rounded-full shrink-0" style="background:${item.isMatch ? "linear-gradient(180deg, var(--d-club-blue) 0%, var(--d-football) 100%)" : item.accent};"></span>

                <div class="flex-1 min-w-0 space-y-1.5">
                  <!-- Top Meta Row: Badges & Datum -->
                  <div class="flex flex-wrap items-center gap-1.5">
                    ${item.isFootball ? renderClubCrestHtml(22) : ""}
                    ${item.cat === "run" ? `
                      <span class="${item.pill} inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold">
                        ${item.isDogRun ? iconDog("w-3.5 h-3.5") : iconRunner("w-3.5 h-3.5")}
                        <span>${item.isPicoFree ? "Sportplatz · Pico frei" : item.isDogRun ? "Mit Hund" : "Ohne Hund"}</span>
                      </span>
                      ${item.isIntervalRun ? `<span class="pill-run-solo px-2 py-0.5 rounded-full text-xs font-semibold">Intervalle</span>` : ""}
                    ` : item.isMatch ? `
                      <span class="pill-club px-2 py-0.5 rounded-full text-xs font-semibold">Spiel</span>
                    ` : item.isFTraining ? `
                      <span class="pill-football px-2 py-0.5 rounded-full text-xs font-semibold">Training</span>
                    ` : `
                      <span class="${item.pill} px-2 py-0.5 rounded-full text-xs font-semibold">${item.isCindy ? "Homeworkout" : item.cat === "gym" ? "Gym" : "Training"}</span>
                    `}
                    ${item.prs.slice(0, 1).map(p => `<span class="pill-pr px-2 py-0.5 rounded-full text-xs font-bold">${esc(p)}</span>`).join("")}
                    <span class="text-xs tabular-nums" style="color:var(--ui-muted);">${fmtRelativeDay(item.datum)}</span>
                  </div>

                  <!-- Title + Große Hauptmetriken -->
                  <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span class="text-base sm:text-lg font-bold tabular-nums">${esc(item.headline)}</span>
                    ${item.secondaryMetric ? `<span class="text-sm font-semibold tabular-nums" style="color:${item.accent};">${esc(item.secondaryMetric)}</span>` : ""}
                    <span class="text-sm font-medium truncate" style="color:var(--ui-text);">· ${esc(item.title)}</span>
                  </div>

                  <!-- Zusatz-Tags & Trainingseffekt -->
                  <div class="text-xs truncate tabular-nums" style="color:var(--ui-muted);">
                    ${esc(item.sub)} · <span style="color:var(--ui-text);">${esc(item.effect)}</span>
                  </div>
                </div>

                <!-- Muskelgruppen-Mini-Heatmap rechts -->
                <div class="flex flex-col items-center shrink-0 gap-0.5" title="Beanspruchte Muskelgruppen">
                  ${buildBodyHeatmapSvg(item.muscles, { compact: true, width: 68, height: 60 })}
                  <span class="text-xs" style="color:var(--ui-faint);">${isOpen ? "▲" : "▼"}</span>
                </div>
              </button>

              ${isOpen ? `
                <div class="px-4 pb-4 pt-3.5 space-y-3.5 text-xs" style="background:var(--ui-subtle); border-top:1px solid var(--ui-border);">
                  <div class="ui-card p-3 flex flex-col sm:flex-row items-center sm:items-start gap-4">
                    <div class="shrink-0">${buildBodyHeatmapSvg(item.muscles, { compact: false, interactive: true, width: 174, height: 162 })}</div>
                    <div class="flex-1 w-full space-y-2.5 min-w-0">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="font-semibold">Beanspruchte Muskeln</span>
                        ${buildHeatLegendHtml()}
                      </div>
                      <div class="space-y-1.5">
                        ${topMuscles.map(([k, v]) => `
                          <div class="grid grid-cols-12 items-center gap-2">
                            <span class="col-span-5 truncate">${esc(MUSCLE_META[k]?.label || k)}</span>
                            <div class="col-span-5 h-2 rounded-full overflow-hidden" style="background:var(--ui-subtle);">
                              <div class="h-full rounded-full" style="width:${Math.round(v * 100)}%; background:${heatColor(v)};"></div>
                            </div>
                            <span class="col-span-2 text-right tabular-nums" style="color:var(--ui-muted);">${heatIntensityLabel(v).split(" ")[0]}</span>
                          </div>
                        `).join("")}
                      </div>
                      ${ins ? `
                        <div class="pt-2 space-y-1" style="border-top:1px solid var(--ui-border);">
                          <p style="color:var(--ui-muted);">${esc(ins.summary)}</p>
                          <p><strong>Tipp:</strong> <span style="color:var(--ui-muted);">${esc(ins.recommendation)}</span></p>
                        </div>
                      ` : ""}
                    </div>
                  </div>

                  ${item.cat === "gym" ? `
                    <div class="space-y-1.5">
                      ${item.raw.uebungen.map(u => `
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <span class="font-medium inline-flex items-center gap-1.5">
                            <span>${esc(u.name)}</span>
                            ${u.entry_type === "cardio" ? `<span class="pill-gym px-1.5 py-0.5 rounded text-xs font-semibold">Ergo</span>` : ""}
                          </span>
                          <span class="tabular-nums" style="color:var(--ui-muted);">${u.entry_type === "cardio" ? esc(formatCardioSummary(u)) : esc((u.saetze || []).join(" · "))}</span>
                        </div>
                      `).join("")}
                      ${item.note ? `<div class="pt-1" style="color:var(--ui-muted);">Notiz: ${esc(item.note)}</div>` : ""}
                    </div>
                  ` : item.isMatch ? `
                    <div class="space-y-2">
                      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
                        <div class="ui-card p-2.5"><div style="color:var(--ui-muted);">Gegner</div><div class="font-semibold mt-0.5">${esc(item.raw.opponent || "–")}${item.raw.opponent_rank ? ` (Pl. ${esc(item.raw.opponent_rank)})` : ""}</div></div>
                        <div class="ui-card p-2.5"><div style="color:var(--ui-muted);">Einsatz</div><div class="font-semibold mt-0.5">${item.raw.minutes_played ?? 0} min · ${item.raw.goals || 0}T / ${item.raw.assists || 0}A</div></div>
                        <div class="ui-card p-2.5"><div style="color:var(--ui-muted);">Einsch. Gegner</div><div class="font-semibold mt-0.5">${esc(item.raw.opponent_rating || "–")}</div></div>
                        <div class="ui-card p-2.5"><div style="color:var(--ui-muted);">Eigene Leistung</div><div class="font-semibold mt-0.5">${esc(item.raw.own_rating || "–")}</div></div>
                      </div>
                      ${item.note ? `<div style="color:var(--ui-muted);">Notiz: ${esc(item.note)}</div>` : ""}
                    </div>
                  ` : item.cat === "run" ? `
                    <div class="space-y-2">
                      ${item.raw.structure ? `
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 tabular-nums">
                          ${item.raw.structure.warmup ? `<div class="ui-card p-2.5"><div style="color:var(--ui-muted);">Einlaufen</div><div class="font-semibold mt-0.5">${esc(item.raw.structure.warmup)}</div></div>` : ""}
                          ${item.raw.structure.intervals ? `<div class="ui-card p-2.5" style="border-color:color-mix(in srgb, var(--d-run-solo) 45%, var(--ui-border));"><div style="color:var(--d-run-solo);" class="font-semibold">Intervalle</div><div class="font-bold mt-0.5">${esc(`${item.raw.structure.intervals.reps || ""}×${item.raw.structure.intervals.work || ""}${item.raw.structure.intervals.pace ? ` @ ${item.raw.structure.intervals.pace}` : ""}`)}</div>${item.raw.structure.intervals.rest ? `<div style="color:var(--ui-muted);">Pause: ${esc(item.raw.structure.intervals.rest)}</div>` : ""}</div>` : ""}
                          ${item.raw.structure.cooldown ? `<div class="ui-card p-2.5"><div style="color:var(--ui-muted);">Auslaufen</div><div class="font-semibold mt-0.5">${esc(item.raw.structure.cooldown)}</div></div>` : ""}
                        </div>
                      ` : ""}
                      <div class="flex flex-wrap gap-2" style="color:var(--ui-muted);">
                        <span>Art: <strong style="color:var(--ui-text);">${esc(item.runKindLabel)}</strong></span>
                        <span>· Ort: <strong style="color:var(--ui-text);">${esc(item.surfaceLabel)}</strong></span>
                        ${item.raw.vo2max ? `<span>· Garmin VO₂max: <strong style="color:var(--d-run-solo);">${item.raw.vo2max}</strong></span>` : ""}
                      </div>
                      ${item.note ? `<div style="color:var(--ui-muted);">Notiz: ${esc(item.note)}</div>` : ""}
                    </div>
                  ` : (item.note ? `<div style="color:var(--ui-muted);">Notiz: ${esc(item.note)}</div>` : "")}

                  <div class="flex justify-end gap-3 pt-1">
                    <button type="button" data-edit-cat="${item.cat}" data-edit-id="${item.id}" class="btn-edit-entry font-semibold cursor-pointer" style="color:var(--d-club-blue);">Bearbeiten</button>
                    <button type="button" data-del-cat="${item.cat}" data-del-id="${item.id}" class="btn-del-entry font-semibold cursor-pointer" style="color:var(--d-danger);">Löschen</button>
                  </div>
                </div>
              ` : ""}
            </article>
          `;
        }).join("")}
      </div>

      ${filteredFeed.length > 7 ? `
        <button type="button" id="btn-toggle-all-feed" class="btn-secondary w-full py-2.5 text-xs cursor-pointer">
          ${state.showAllFeed ? "Nur letzte 7 anzeigen" : `Alle ${filteredFeed.length} Einheiten anzeigen`}
        </button>
      ` : ""}
    </section>
  `;

  document.getElementById("btn-top-rec").addEventListener("click", topRec.action);
  const emptyLogBtn = document.getElementById("btn-empty-log");
  if (emptyLogBtn) emptyLogBtn.addEventListener("click", () => openQuickLog("picker"));
  const emptyImportBtn = document.getElementById("btn-empty-import");
  if (emptyImportBtn) emptyImportBtn.addEventListener("click", openSyncModal);
  const toggleAllBtn = document.getElementById("btn-toggle-all-feed");
  if (toggleAllBtn) toggleAllBtn.addEventListener("click", () => { state.showAllFeed = !state.showAllFeed; render(); });
  root.querySelectorAll("[data-ff]").forEach(b => b.addEventListener("click", () => { state.feedFilter = b.dataset.ff; state.showAllFeed = false; render(); }));
  root.querySelectorAll("[data-alt-rec]").forEach(b => b.addEventListener("click", () => altRecs[Number(b.dataset.altRec)].action()));
  root.querySelectorAll("[data-jump]").forEach(b => b.addEventListener("click", () => { state.activeTab = b.dataset.jump; render(); }));
  root.querySelectorAll("[data-jump-prog]").forEach(b => b.addEventListener("click", () => { state.activeTab = "progress"; state.progressView = b.dataset.jumpProg; render(); }));
  document.getElementById("card-football-quick").addEventListener("click", () => openQuickLog("football_match"));
  root.querySelectorAll("[data-toggle-key]").forEach(b => b.addEventListener("click", () => {
    state.expandedSessionKey = state.expandedSessionKey === b.dataset.toggleKey ? null : b.dataset.toggleKey;
    render();
  }));
  wireBodyHeatmapTooltips(root);
  wireEditDelete(root);
}

// -------------------------------------------------------------------------
// TAB 2: FORTSCHRITT & BESTWERTE (PRs, Körper-Heatmap, Overload, Laufen)
// -------------------------------------------------------------------------
function renderProgress(root) {
  const pr = computePersonalRecords();
  const fams = getExerciseFamilies();
  if (!state.selectedFamily || !fams.some(f => f.family === state.selectedFamily)) state.selectedFamily = fams[0]?.family || null;
  const activeFam = fams.find(f => f.family === state.selectedFamily);
  const entries = activeFam ? activeFam.entries : [];
  const agg = computeAggregateMuscleLoads(state.heatmapRange);
  const rankedMuscles = Object.entries(agg.loads).sort((a, b) => b[1] - a[1]);

  const filteredRuns = state.runDogFilter === "all"
    ? state.db.runs
    : state.db.runs.filter(r => state.runDogFilter === "dog" ? r.mit_hund : !r.mit_hund);

  root.innerHTML = `
    <div class="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
      <div class="inline-flex p-1 rounded-xl text-xs whitespace-nowrap" style="background:var(--ui-subtle); border:1px solid var(--ui-border);">
        ${[
          { id: "prs", label: "Bestwerte (PRs)" },
          { id: "heatmap", label: "Körper-Heatmap" },
          { id: "overload", label: "Kraft-Overload" },
          { id: "running", label: "Laufen & Hund" }
        ].map(v => `<button type="button" data-pv="${v.id}" class="px-3 py-2 rounded-lg cursor-pointer ${state.progressView === v.id ? "font-semibold" : ""}" style="${state.progressView === v.id ? "background:var(--ui-card); color:var(--ui-text); box-shadow:var(--ui-shadow);" : "color:var(--ui-muted);"}">${v.label}</button>`).join("")}
      </div>
    </div>

    ${state.progressView === "prs" ? `
      <!-- BESTWERTE / PERSONAL RECORDS -->
      <div class="space-y-4">
        <!-- Running PRs -->
        <section class="ui-card p-4 sm:p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold">Lauf-Bestwerte</h2>
            <span class="pill-pr px-2 py-0.5 rounded-full text-xs font-bold">PRs</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
            ${pr.running.longestRun ? `
              <div class="ui-subtle rounded-xl p-3.5 space-y-1.5">
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span style="color:var(--ui-muted);">Längste Distanz</span>
                  <span class="${pr.running.longestRun.mit_hund ? "pill-run-dog" : "pill-run-solo"} inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold">${pr.running.longestRun.mit_hund ? iconDog("w-3 h-3") : iconRunner("w-3 h-3")} ${pr.running.longestRun.mit_hund ? "Mit Hund" : "Ohne Hund"}</span>
                </div>
                <div class="text-2xl font-bold">${nf2.format(pr.running.longestRun.distanz_km)} km</div>
                <div class="text-xs" style="color:var(--ui-muted);">${fmtDate(pr.running.longestRun.datum)} · ${esc(pr.running.longestRun.pace_min_km)} /km</div>
              </div>
            ` : ""}
            ${pr.running.fastestRun ? `
              <div class="ui-subtle rounded-xl p-3.5 space-y-1.5">
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span style="color:var(--ui-muted);">Schnellste Pace</span>
                  <span class="${pr.running.fastestRun.mit_hund ? "pill-run-dog" : "pill-run-solo"} inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold">${pr.running.fastestRun.mit_hund ? iconDog("w-3 h-3") : iconRunner("w-3 h-3")} ${pr.running.fastestRun.mit_hund ? "Mit Hund" : "Ohne Hund"}</span>
                </div>
                <div class="text-2xl font-bold">${esc(pr.running.fastestRun.pace_min_km)} <span class="text-sm font-normal" style="color:var(--ui-muted);">/km</span></div>
                <div class="text-xs" style="color:var(--ui-muted);">${fmtDate(pr.running.fastestRun.datum)} · ${nf2.format(pr.running.fastestRun.distanz_km)} km</div>
              </div>
            ` : ""}
            ${pr.running.fastestDogRun ? `
              <div class="ui-subtle rounded-xl p-3.5 space-y-1.5">
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span style="color:var(--ui-muted);">Bestzeit mit Hund</span>
                  <span class="pill-run-dog inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold">${iconDog("w-3 h-3")} Mit Hund</span>
                </div>
                <div class="text-2xl font-bold">${esc(pr.running.fastestDogRun.pace_min_km)} <span class="text-sm font-normal" style="color:var(--ui-muted);">/km</span></div>
                <div class="text-xs" style="color:var(--ui-muted);">${fmtDate(pr.running.fastestDogRun.datum)} · ${nf2.format(pr.running.fastestDogRun.distanz_km)} km</div>
              </div>
            ` : ""}
          </div>
        </section>

        <!-- Fußball PRs & Saison -->
        <section class="ui-card p-4 sm:p-5 space-y-3" style="border-color: color-mix(in srgb, var(--d-club-blue) 40%, var(--ui-border));">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              ${renderClubCrestHtml(28)}
              <div>
                <h2 class="text-sm font-bold">Fußball · Saison &amp; Bestwerte</h2>
                <p class="text-xs" style="color:var(--ui-muted);">${esc(state.db.profile?.club_name || DEFAULT_CLUB_NAME)}</p>
              </div>
            </div>
            <button type="button" id="btn-pr-log-match" class="btn-secondary px-3 py-1.5 text-xs cursor-pointer">+ Spiel loggen</button>
          </div>
          ${pr.football.totals.matches > 0 ? `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums text-xs">
              <div class="ui-subtle rounded-xl p-3"><div style="color:var(--ui-muted);">Spiele / Min.</div><div class="text-lg font-bold mt-0.5">${pr.football.totals.matches} · ${pr.football.totals.totalMinutes}'</div></div>
              <div class="ui-subtle rounded-xl p-3"><div style="color:var(--ui-muted);">Tore / Assists</div><div class="text-lg font-bold mt-0.5">${pr.football.totals.totalGoals}T · ${pr.football.totals.totalAssists}A</div></div>
              <div class="ui-subtle rounded-xl p-3"><div style="color:var(--ui-muted);">Meiste Minuten</div><div class="text-lg font-bold mt-0.5">${pr.football.mostMinutesMatch?.minutes_played || 0}'</div><div class="truncate" style="color:var(--ui-muted);">vs. ${esc(pr.football.mostMinutesMatch?.opponent || "–")}</div></div>
              <div class="ui-subtle rounded-xl p-3"><div style="color:var(--ui-muted);">Bestes Spiel (T/A)</div><div class="text-lg font-bold mt-0.5">${pr.football.mostGoalsMatch ? `${pr.football.mostGoalsMatch.goals} Tore` : pr.football.mostAssistsMatch ? `${pr.football.mostAssistsMatch.assists} Assists` : "–"}</div></div>
            </div>
          ` : `
            <div class="ui-subtle rounded-xl p-4 text-xs flex flex-wrap items-center justify-between gap-2">
              <span style="color:var(--ui-muted);">Noch kein Spiel erfasst (${pr.football.totals.trainings} Trainings). Sobald du dein erstes Spiel loggst, erscheinen hier Minuten-, Tor- &amp; Assist-Bestwerte.</span>
            </div>
          `}
        </section>

        <!-- Gym & Homeworkout PRs (Interaktiv mit Ziel & Historie) -->
        <section class="ui-card p-4 sm:p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold">Gym &amp; Homeworkout Bestwerte</h2>
              <p class="text-xs" style="color:var(--ui-muted);">Tippe auf eine Übung für Satz-Historie, Zielgewicht &amp; Gym-Start</p>
            </div>
            <span class="pill-gym px-2.5 py-0.5 rounded-full text-xs font-semibold">${pr.gym.exercisePrs.length} Übungen</span>
          </div>
          ${pr.gym.bestCindy ? `
            <div class="tint-gym border rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <div>
                <span class="pill-pr px-2 py-0.5 rounded-full text-xs font-bold">PR · Homeworkout</span>
                <div class="text-sm font-bold mt-1">Cindy (20 min AMRAP): ${pr.gym.bestCindy.rounds} Runden (${pr.gym.bestCindy.total_reps || 300} Wdh.)</div>
                <div class="text-xs" style="color:var(--ui-muted);">${fmtDate(pr.gym.bestCindy.datum)} · ${esc(pr.gym.bestCindy.scaling || "mit Band")}</div>
              </div>
              <button type="button" id="btn-pr-cindy" class="btn-secondary px-3 py-1.5 text-xs cursor-pointer">Neue Runde</button>
            </div>
          ` : ""}
          ${(() => {
            const plans = computeExerciseCoachPlans();
            if (!plans.length) return `<div class="ui-subtle rounded-xl p-4 text-xs text-center" style="color:var(--ui-muted);">Noch keine Kraftübungen erfasst.</div>`;
            return `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 tabular-nums">
                ${plans.map(pl => {
                  const isOpen = state.expandedPrFamily === pl.family;
                  const spark = buildSparklineSvg(pl.sparkValues, "var(--d-gym)", false);
                  return `
                    <div class="ui-subtle rounded-xl overflow-hidden transition ${isOpen ? "sm:col-span-2" : ""}" style="${isOpen ? "border-color:color-mix(in srgb, var(--d-gym) 50%, var(--ui-border)); box-shadow:var(--glow-gym);" : ""}">
                      <button type="button" data-pr-fam="${esc(pl.family)}" class="w-full text-left p-3 flex items-center justify-between gap-2.5 cursor-pointer">
                        <div class="min-w-0 space-y-1">
                          <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-xs font-bold truncate">${esc(pl.family)}</span>
                            <span class="${pl.statusPill} px-2 py-0.5 rounded-full text-xs font-semibold">${esc(pl.statusLabel)}</span>
                          </div>
                          <div class="text-xs truncate" style="color:var(--ui-muted);">
                            Zuletzt (${fmtShortDate(pl.latest.datum)}): <strong style="color:var(--ui-text);">${esc(pl.latestCompact)}</strong>
                          </div>
                          <div class="text-xs truncate" style="color:var(--d-gym);">
                            Ziel: ${esc(pl.actionTitle)}
                          </div>
                        </div>
                        <div class="flex flex-col items-end gap-1 shrink-0">
                          <div class="text-base font-bold" style="color:var(--d-gym);">${nf1.format(pl.bestWt.maxWeight)} kg</div>
                          ${spark || `<div class="text-xs" style="color:var(--ui-muted);">e1RM ${nf1.format(pl.bestE1rm.e1rm)} kg</div>`}
                        </div>
                      </button>
                      ${isOpen ? `
                        <div class="px-3.5 pb-3.5 pt-2.5 space-y-3 text-xs" style="background:var(--ui-card); border-top:1px solid var(--ui-border);">
                          <div class="grid grid-cols-3 gap-2 text-center">
                            <div class="ui-subtle rounded-lg p-2"><div style="color:var(--ui-muted);">Bestes kg</div><div class="font-bold mt-0.5">${nf1.format(pl.bestWt.maxWeight)} kg</div></div>
                            <div class="ui-subtle rounded-lg p-2"><div style="color:var(--ui-muted);">Bestes Vol.</div><div class="font-bold mt-0.5">${nfInt.format(pl.bestVol.volume)} kg</div></div>
                            <div class="ui-subtle rounded-lg p-2"><div style="color:var(--ui-muted);">Bestes 1RM</div><div class="font-bold mt-0.5">${nf1.format(pl.bestE1rm.e1rm)} kg</div></div>
                          </div>
                          <div class="ui-subtle rounded-xl p-2.5 space-y-1">
                            <div class="font-semibold" style="color:var(--d-gym);">Coach-Plan fürs nächste Mal</div>
                            <div>${esc(pl.actionTitle)}</div>
                            <div style="color:var(--ui-muted);">${esc(pl.actionReason)}</div>
                          </div>
                          <div class="space-y-1">
                            <div class="font-semibold" style="color:var(--ui-muted);">Letzte Einheiten (${pl.sessions})</div>
                            ${[...pl.entries].reverse().slice(0, 5).map(e => `
                              <div class="flex flex-wrap items-center justify-between gap-2 py-1" style="border-bottom:1px solid var(--ui-border);">
                                <span class="font-medium">${fmtDate(e.datum)}</span>
                                <span style="color:var(--ui-muted);">${esc((e.saetze || []).join(" · "))}</span>
                              </div>
                            `).join("")}
                          </div>
                          <div class="flex flex-wrap justify-end gap-2 pt-1">
                            <button type="button" data-pr-chart="${esc(pl.family)}" class="btn-secondary px-3 py-1.5 text-xs cursor-pointer">Overload-Chart →</button>
                            <button type="button" data-pr-start="${esc(pl.family)}" class="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer glow-gym" style="background:var(--d-gym); color:var(--d-gym-fg);">Mit Ziel im Gym starten</button>
                          </div>
                        </div>
                      ` : ""}
                    </div>
                  `;
                }).join("")}
              </div>
            `;
          })()}
        </section>
      </div>
    ` : state.progressView === "heatmap" ? `
      <section class="ui-card p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold">Körper-Belastungs-Heatmap</h2>
            <p class="text-xs" style="color:var(--ui-muted);">${agg.sessionCount} Einheiten ausgewertet · Hovern/Tippen auf Muskelgruppen</p>
          </div>
          <div class="inline-flex rounded-lg p-0.5 text-xs" style="background:var(--ui-subtle); border:1px solid var(--ui-border);">
            ${[{ id: "7d", l: "7 Tage" }, { id: "14d", l: "14 Tage" }, { id: "all", l: "Gesamt" }].map(r =>
              `<button type="button" data-hmr="${r.id}" class="px-2.5 py-1 rounded-md cursor-pointer ${state.heatmapRange === r.id ? "font-semibold" : ""}" style="${state.heatmapRange === r.id ? "background:var(--ui-card); color:var(--ui-text);" : "color:var(--ui-muted);"}">${r.l}</button>`
            ).join("")}
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div class="md:col-span-6 ui-subtle rounded-2xl p-4 flex flex-col items-center gap-3">
            ${buildBodyHeatmapSvg(agg.loads, { compact: false, interactive: true, width: 252, height: 236 })}
            <div class="w-full max-w-[220px]">${buildHeatLegendHtml()}</div>
          </div>
          <div class="md:col-span-6 space-y-2.5">
            ${rankedMuscles.map(([key, val]) => `
              <div class="space-y-1">
                <div class="flex justify-between text-xs">
                  <span class="font-medium">${esc(MUSCLE_META[key]?.label || key)}</span>
                  <span class="tabular-nums" style="color:var(--ui-muted);">${heatIntensityLabel(val)}${val > 0 ? ` · ${Math.round(val * 100)}%` : ""}</span>
                </div>
                <div class="h-2.5 w-full rounded-full overflow-hidden" style="background:var(--ui-subtle);">
                  <div class="h-full rounded-full" style="width:${Math.max(val > 0 ? 6 : 0, Math.round(val * 100))}%; background:${heatColor(val)};"></div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      </section>
    ` : state.progressView === "overload" ? `
      <section class="ui-card p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold">Progressive Overload</h2>
            <p class="text-xs" style="color:var(--ui-muted);">Kraftentwicklung je Übung</p>
          </div>
          <div class="inline-flex rounded-lg p-0.5 text-xs" style="background:var(--ui-subtle); border:1px solid var(--ui-border);">
            ${[{ id: "volume", l: "Volumen" }, { id: "maxWeight", l: "Top-kg" }, { id: "e1rm", l: "1RM" }].map(m =>
              `<button type="button" data-gm="${m.id}" class="px-2.5 py-1 rounded-md cursor-pointer ${state.gymMetric === m.id ? "font-semibold" : ""}" style="${state.gymMetric === m.id ? "background:var(--ui-card); color:var(--ui-text);" : "color:var(--ui-muted);"}">${m.l}</button>`
            ).join("")}
          </div>
        </div>
        <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          ${fams.map(f => `<button type="button" data-fam="${esc(f.family)}" class="px-3 py-1.5 rounded-full text-xs border whitespace-nowrap cursor-pointer" style="${f.family === state.selectedFamily ? "background:var(--d-gym); color:var(--d-gym-fg); border-color:transparent; font-weight:600;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">${esc(f.family)} (${f.entries.length})</button>`).join("")}
        </div>
        <div id="prog-ov-chart" class="w-full min-w-0"></div>
      </section>
    ` : `
      <section class="ui-card p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5 text-xs">
            ${[
              { id: "all", l: `Alle (${state.db.runs.length})` },
              { id: "dog", l: `Mit Hund (${state.db.runs.filter(r => r.mit_hund).length})` },
              { id: "solo", l: `Ohne Hund (${state.db.runs.filter(r => !r.mit_hund).length})` }
            ].map(f => `<button type="button" data-rdf="${f.id}" class="px-3 py-1.5 rounded-full border cursor-pointer" style="${state.runDogFilter === f.id ? `background:${f.id === "solo" ? "var(--d-run-solo)" : f.id === "dog" ? "var(--d-run-dog)" : "var(--d-action)"}; color:${f.id === "all" ? "var(--d-action-fg)" : "#fff"}; border-color:transparent; font-weight:600;` : "background:var(--ui-subtle); color:var(--ui-muted); border-color:var(--ui-border);"}">${f.l}</button>`).join("")}
          </div>
          <div class="inline-flex rounded-lg p-0.5 text-xs" style="background:var(--ui-subtle); border:1px solid var(--ui-border);">
            <button type="button" data-rcm="pace_hr" class="px-2.5 py-1 rounded-md cursor-pointer" style="${state.runChartMode === "pace_hr" ? "background:var(--ui-card); color:var(--ui-text); font-weight:600;" : "color:var(--ui-muted);"}">Pace &amp; Puls</button>
            <button type="button" data-rcm="efficiency" class="px-2.5 py-1 rounded-md cursor-pointer" style="${state.runChartMode === "efficiency" ? "background:var(--ui-card); color:var(--ui-text); font-weight:600;" : "color:var(--ui-muted);"}">Effizienz</button>
          </div>
        </div>
        <div id="prog-run-chart" class="w-full min-w-0"></div>
        <div class="flex flex-wrap gap-4 pt-2 text-xs" style="border-top:1px solid var(--ui-border); color:var(--ui-muted);">
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:var(--d-run-dog);"></span>Mit Hund</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:var(--d-run-solo);"></span>Ohne Hund / Sportplatz</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:var(--d-gym);"></span>Ø Puls (bpm)</span>
        </div>
      </section>

      <!-- VO2max Verlauf -->
      <section class="ui-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold">Garmin VO₂max Verlauf</h2>
            <p class="text-xs" style="color:var(--ui-muted);">Aktuell: <strong style="color:var(--d-run-solo);">${state.db.profile?.garmin_vo2max || "–"}</strong></p>
          </div>
          <button type="button" id="btn-prog-vo2-edit" class="btn-secondary px-3 py-1.5 text-xs cursor-pointer">VO₂max aktualisieren</button>
        </div>
        ${(state.db.profile?.vo2max_history || []).length ? `
          <div class="flex flex-wrap gap-1.5 tabular-nums text-xs">
            ${[...state.db.profile.vo2max_history].reverse().slice(0, 8).map(h => `
              <span class="ui-subtle px-2.5 py-1 rounded-lg"><strong>${h.value}</strong> <span style="color:var(--ui-muted);">· ${fmtShortDate(h.datum)}</span></span>
            `).join("")}
          </div>
        ` : `<div class="text-xs" style="color:var(--ui-muted);">Noch kein Verlauf – tippe oben auf VO₂max, um deinen aktuellen Uhr-Wert zu speichern.</div>`}
      </section>
    `}
  `;

  root.querySelectorAll("[data-pv]").forEach(b => b.addEventListener("click", () => { state.progressView = b.dataset.pv; render(); }));
  root.querySelectorAll("[data-hmr]").forEach(b => b.addEventListener("click", () => { state.heatmapRange = b.dataset.hmr; render(); }));
  root.querySelectorAll("[data-gm]").forEach(b => b.addEventListener("click", () => { state.gymMetric = b.dataset.gm; render(); }));
  root.querySelectorAll("[data-fam]").forEach(b => b.addEventListener("click", () => { state.selectedFamily = b.dataset.fam; render(); }));
  root.querySelectorAll("[data-rdf]").forEach(b => b.addEventListener("click", () => { state.runDogFilter = b.dataset.rdf; render(); }));
  root.querySelectorAll("[data-rcm]").forEach(b => b.addEventListener("click", () => { state.runChartMode = b.dataset.rcm; render(); }));
  root.querySelectorAll("[data-pr-fam]").forEach(b => b.addEventListener("click", () => {
    state.expandedPrFamily = state.expandedPrFamily === b.dataset.prFam ? null : b.dataset.prFam;
    render();
  }));
  root.querySelectorAll("[data-pr-chart]").forEach(b => b.addEventListener("click", () => {
    state.selectedFamily = b.dataset.prChart;
    state.progressView = "overload";
    render();
  }));
  root.querySelectorAll("[data-pr-start]").forEach(b => b.addEventListener("click", () => {
    const plan = computeExerciseCoachPlans().find(p => p.family === b.dataset.prStart);
    if (!plan) return;
    openQuickLog("gym", null, null, [{ name: plan.latestName, kind: "strength", saetze: plan.nextDraftSets.map(s => ({ ...s })) }]);
  }));
  const vo2EditBtn = document.getElementById("btn-prog-vo2-edit");
  if (vo2EditBtn) vo2EditBtn.addEventListener("click", openVo2Modal);
  const bm = document.getElementById("btn-pr-log-match"); if (bm) bm.addEventListener("click", () => openQuickLog("football_match"));
  const bc = document.getElementById("btn-pr-cindy"); if (bc) bc.addEventListener("click", () => openQuickLog("cindy"));

  if (state.progressView === "heatmap") wireBodyHeatmapTooltips(root);
  else if (state.progressView === "overload") { const c = document.getElementById("prog-ov-chart"); drawOverloadChart(c, entries); observeResize(c, () => drawOverloadChart(c, entries)); }
  else if (state.progressView === "running") { const c = document.getElementById("prog-run-chart"); drawRunChart(c, filteredRuns); observeResize(c, () => drawRunChart(c, filteredRuns)); }
}

// -------------------------------------------------------------------------
// TAB 3: AKTIONS-COACH, ÜBUNGS-ZIELE & UPDATES
// -------------------------------------------------------------------------
function renderCoach(root) {
  const unread = state.db.insights.filter(i => !i.is_read).length;
  const items = state.db.insights.filter(i => state.coachFilter === "unread" ? !i.is_read : true);
  const p = state.db.profile;
  const plans = computeExerciseCoachPlans();
  const readiness = computeMuscleReadiness();

  root.innerHTML = `
    <!-- 1. KONKRETE ÜBUNGS-EMPFEHLUNGEN FÜRS NÄCHSTE GYM -->
    <section class="ui-card p-4 sm:p-5 space-y-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-bold">Dein nächstes Gym · Konkrete Zielgewichte</h2>
          <p class="text-xs" style="color:var(--ui-muted);">Direkt aus deinen letzten Sätzen berechnet – mit 1 Tap ins Live-Workout übernehmen</p>
        </div>
        <span class="pill-gym px-2.5 py-0.5 rounded-full text-xs font-semibold">${plans.length} Übungen</span>
      </div>
      ${plans.length ? `
        <div class="space-y-2.5 tabular-nums">
          ${plans.map(pl => `
            <div class="ui-subtle rounded-xl p-3 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span class="text-xs font-bold truncate">${esc(pl.family)}</span>
                  <span class="${pl.statusPill} px-2 py-0.5 rounded-full text-xs font-semibold">${esc(pl.statusLabel)}</span>
                  <span class="text-xs" style="color:var(--ui-muted);">· ${esc(pl.muscleGroup)}</span>
                </div>
                <span class="text-xs" style="color:var(--ui-muted);">Zuletzt ${fmtRelativeDay(pl.latest.datum)}</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                <div style="color:var(--ui-muted);">Letztes Mal: <strong style="color:var(--ui-text);">${esc(pl.latestCompact)}</strong></div>
                <div style="color:var(--d-gym);"><strong>Nächstes Ziel:</strong> ${esc(pl.actionTitle)}</div>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5" style="border-top:1px solid var(--ui-border);">
                <span class="text-xs" style="color:var(--ui-muted);">${esc(pl.actionReason)}</span>
                <div class="flex gap-1.5 shrink-0">
                  <button type="button" data-coach-chart="${esc(pl.family)}" class="btn-secondary px-2.5 py-1 text-xs cursor-pointer">Verlauf</button>
                  <button type="button" data-coach-start="${esc(pl.family)}" class="px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer" style="background:var(--d-gym); color:var(--d-gym-fg);">Mit Ziel starten</button>
                </div>
              </div>
            </div>
          `).join("")}
        </div>
      ` : `
        <div class="ui-subtle rounded-xl p-4 text-xs text-center" style="color:var(--ui-muted);">Sobald du dein erstes Gym-Workout erfasst hast, berechnet der Coach hier konkrete Zielgewichte je Übung.</div>
      `}
    </section>

    <!-- 2. MUSKEL-BEREITSCHAFT (72h READINESS) -->
    <section class="ui-card p-4 sm:p-5 space-y-3">
      <div>
        <h2 class="text-sm font-bold">Muskel-Bereitschaft (letzte 72h)</h2>
        <p class="text-xs mt-0.5 leading-relaxed" style="color:var(--ui-muted);">${esc(readiness.headline)}</p>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
        ${readiness.groups.map(g => `
          <div class="ui-subtle rounded-xl px-3 py-2 flex items-center justify-between gap-2">
            <span class="truncate font-medium">${esc(g.name.split(" (")[0])}</span>
            <span class="inline-flex items-center gap-1 font-semibold shrink-0" style="color:${g.color};">
              <span class="w-2 h-2 rounded-full" style="background:${g.color};"></span>
              ${esc(g.label)}
            </span>
          </div>
        `).join("")}
      </div>
    </section>

    <!-- 3. COACH-RICHTWERTE & WOCHENZIELE -->
    <section class="ui-card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-bold">Coach-Richtwerte &amp; Wochenziele</h2>
        <button type="button" id="btn-coach-vo2-modal" class="text-xs font-semibold hover:underline cursor-pointer" style="color:var(--d-run-solo);">VO₂max-Verlauf (${(p.vo2max_history || []).length}) →</button>
      </div>
      <form id="form-zones" class="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end">
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Zone 2 max</label><input name="hr_zone2_max" type="number" value="${p.hr_zone2_max || 138}" class="field-input tabular-nums text-xs" /></div>
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Schwelle ab</label><input name="hr_threshold_min" type="number" value="${p.hr_threshold_min || 147}" class="field-input tabular-nums text-xs" /></div>
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">VO₂max</label><input name="garmin_vo2max" type="number" value="${p.garmin_vo2max || ""}" placeholder="54" class="field-input tabular-nums text-xs" /></div>
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Wochenziel km</label><input name="weekly_km_goal" type="number" step="0.5" min="1" value="${p.weekly_km_goal ?? 15}" class="field-input tabular-nums text-xs" /></div>
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Wochenziel Gym</label><input name="weekly_gym_goal" type="number" min="1" max="14" value="${p.weekly_gym_goal ?? 2}" class="field-input tabular-nums text-xs" /></div>
        <div class="col-span-2 sm:col-span-5 flex justify-end"><button type="submit" class="btn-action px-4 py-2 text-xs cursor-pointer">Speichern</button></div>
      </form>
    </section>

    <!-- 4. EINHEITEN-FEEDBACK PROTOKOLL (Einklappbar) -->
    <section class="ui-card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button type="button" id="btn-toggle-coach-feed" class="text-sm font-bold flex items-center gap-2 cursor-pointer">
          <span>Einheiten-Feedback (${state.db.insights.length}${unread ? ` · ${unread} neu` : ""})</span>
          <span class="text-xs" style="color:var(--ui-muted);">${state.showCoachFeed || unread > 0 ? "▲" : "▼"}</span>
        </button>
        ${unread ? `<button type="button" id="btn-mark-all" class="btn-secondary px-3 py-1.5 text-xs cursor-pointer">Alle gelesen</button>` : ""}
      </div>
      ${(state.showCoachFeed || unread > 0) ? `
        <div class="flex gap-1.5 text-xs">
          <button type="button" data-cf="all" class="px-3 py-1 rounded-full border cursor-pointer" style="${state.coachFilter === "all" ? "background:var(--d-action); color:var(--d-action-fg); border-color:transparent; font-weight:600;" : "background:var(--ui-subtle); color:var(--ui-muted); border-color:var(--ui-border);"}">Alle (${state.db.insights.length})</button>
          <button type="button" data-cf="unread" class="px-3 py-1 rounded-full border cursor-pointer" style="${state.coachFilter === "unread" ? "background:var(--d-action); color:var(--d-action-fg); border-color:transparent; font-weight:600;" : "background:var(--ui-subtle); color:var(--ui-muted); border-color:var(--ui-border);"}">Ungelesen (${unread})</button>
        </div>
        <div class="space-y-2.5">
          ${items.map(ins => {
            const pill = ins.source_type === "run" ? "pill-run-dog" : ins.source_type === "gym" ? "pill-gym" : "pill-football";
            return `
              <article class="ui-subtle rounded-xl p-3.5 space-y-2" style="${ins.is_read ? "" : "border-color:var(--d-gym);"}">
                <div class="flex items-center justify-between gap-2">
                  <span class="${pill} px-2.5 py-0.5 rounded-full text-xs font-semibold">${esc(ins.effect_badge)}</span>
                  <div class="flex items-center gap-2 text-xs" style="color:var(--ui-muted);">
                    <span class="tabular-nums">${fmtRelativeDay(ins.event_date)}</span>
                    ${!ins.is_read ? `<button type="button" data-rid="${ins.id}" class="btn-read font-bold cursor-pointer" style="color:var(--d-club-blue);">✓</button>` : ""}
                  </div>
                </div>
                <h3 class="text-xs font-bold">${esc(ins.title)}</h3>
                <p class="text-xs leading-relaxed" style="color:var(--ui-muted);">${esc(ins.summary)}</p>
                <div class="text-xs"><strong style="color:var(--ui-text);">Tipp:</strong> <span style="color:var(--ui-muted);">${esc(ins.recommendation)}</span></div>
              </article>
            `;
          }).join("")}
        </div>
      ` : ""}
    </section>
  `;

  root.querySelectorAll("[data-coach-chart]").forEach(b => b.addEventListener("click", () => {
    state.activeTab = "progress";
    state.progressView = "overload";
    state.selectedFamily = b.dataset.coachChart;
    render();
  }));
  root.querySelectorAll("[data-coach-start]").forEach(b => b.addEventListener("click", () => {
    const plan = plans.find(pl => pl.family === b.dataset.coachStart);
    if (!plan) return;
    openQuickLog("gym", null, null, [{ name: plan.latestName, kind: "strength", saetze: plan.nextDraftSets.map(s => ({ ...s })) }]);
  }));
  const vo2Btn = document.getElementById("btn-coach-vo2-modal");
  if (vo2Btn) vo2Btn.addEventListener("click", openVo2Modal);
  const toggleFeed = document.getElementById("btn-toggle-coach-feed");
  if (toggleFeed) toggleFeed.addEventListener("click", () => { state.showCoachFeed = !state.showCoachFeed; render(); });
  root.querySelectorAll("[data-cf]").forEach(b => b.addEventListener("click", () => { state.coachFilter = b.dataset.cf; render(); }));
  const mAll = document.getElementById("btn-mark-all");
  if (mAll) mAll.addEventListener("click", async () => { state.db.insights.forEach(i => { i.is_read = true; }); await persist(); render(); });
  root.querySelectorAll(".btn-read").forEach(b => b.addEventListener("click", async () => {
    const it = state.db.insights.find(i => i.id === Number(b.dataset.rid)); if (it) it.is_read = true;
    await persist(); render();
  }));
  document.getElementById("form-zones").addEventListener("submit", async e => {
    e.preventDefault(); const fd = new FormData(e.target);
    state.db.profile.hr_zone2_max = Number(fd.get("hr_zone2_max")) || 138;
    state.db.profile.hr_threshold_min = Number(fd.get("hr_threshold_min")) || 147;
    const vRaw = fd.get("garmin_vo2max");
    if (vRaw !== "" && vRaw !== null) recordVo2Max(Number(vRaw), todayISO());
    else state.db.profile.garmin_vo2max = null;
    state.db.profile.weekly_km_goal = Number(fd.get("weekly_km_goal")) || 15;
    state.db.profile.weekly_gym_goal = Number(fd.get("weekly_gym_goal")) || 2;
    markDataChanged();
    await persist(); showToast("Richtwerte gespeichert"); render();
  });
}

// -------------------------------------------------------------------------
// TAB 4: KATALOG, VEREINSLOGO & STYLE-EINSTELLUNGEN
// -------------------------------------------------------------------------
function renderCatalog(root) {
  const q = state.catalogSearch.trim().toLowerCase();
  const exList = state.db.exercises.filter(e => !q || `${e.name} ${e.muscle_group}`.toLowerCase().includes(q));

  root.innerHTML = `
    <!-- Vereinslogo & Style-Profile -->
    <section class="ui-card p-4 sm:p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          ${renderClubCrestHtml(44)}
          <div>
            <h2 class="text-sm font-bold">${esc(state.db.profile?.club_name || DEFAULT_CLUB_NAME)}</h2>
            <p class="text-xs" style="color:var(--ui-muted);">Vereinslogo für Fußball-Karten, Historie &amp; Log-Bereich</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <label class="btn-secondary px-3 py-2 text-xs cursor-pointer inline-flex items-center">
            Logo ersetzen
            <input id="input-club-logo" type="file" accept="image/*" class="hidden" />
          </label>
          <button type="button" id="btn-open-sync-cat" class="btn-secondary px-3 py-2 text-xs cursor-pointer inline-flex items-center gap-1.5">
            <span>JSON Sync</span>
            ${state.backupMeta.changesSinceBackup > 0 ? `<span class="px-1.5 py-0.5 rounded-full text-xs leading-none font-bold tabular-nums" style="background:var(--d-gym); color:var(--d-gym-fg);">${state.backupMeta.changesSinceBackup}</span>` : ""}
          </button>
        </div>
      </div>

      <div class="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs" style="border-top:1px solid var(--ui-border);">
        <span style="color:var(--ui-muted);">Aktives Design-Profil:</span>
        <div class="flex gap-2">
          <button type="button" data-pick-style="editorial-dark" class="px-3 py-1.5 rounded-lg border cursor-pointer" style="${state.styleProfile === "editorial-dark" ? "background:var(--d-action); color:var(--d-action-fg); border-color:transparent; font-weight:600;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">Variante A · Editorial Dark</button>
          <button type="button" data-pick-style="athletic-light" class="px-3 py-1.5 rounded-lg border cursor-pointer" style="${state.styleProfile === "athletic-light" ? "background:var(--d-action); color:var(--d-action-fg); border-color:transparent; font-weight:600;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">Variante B · Athletic Light</button>
        </div>
      </div>

      <div class="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs" style="border-top:1px solid var(--ui-border);">
        <div>
          <div class="font-semibold">Smartphone-App (PWA) &amp; Offline-Modus</div>
          <div style="color:var(--ui-muted);">
            ${window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone
              ? "Läuft als installierte App auf deinem Gerät · Offline-Cache aktiv."
              : pwaState.deferredPrompt
                ? "Direkt als App auf dem Homescreen installieren – funktioniert auch offline im Gym."
                : "iPhone: Safari → Teilen → „Zum Home-Bildschirm“ · Android: Browser-Menü → „App installieren“."}
          </div>
        </div>
        ${pwaState.deferredPrompt ? `<button type="button" id="btn-pwa-install" class="px-3.5 py-2 rounded-xl font-bold cursor-pointer shrink-0" style="background:var(--d-gym); color:var(--d-gym-fg);">Als App installieren</button>` : ""}
      </div>
    </section>

    <section class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div class="ui-card p-4 space-y-3">
        <h2 class="text-sm font-bold">Neue Übung anlegen</h2>
        <form id="cat-new-ex" class="space-y-2.5">
          <input name="name" required placeholder="Übungsname (z. B. Nordic Curls, Dips)" class="field-input text-xs" />
          <div class="grid grid-cols-2 gap-2">
            <select name="muscle_group" class="field-input text-xs">${MUSCLE_GROUPS.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join("")}</select>
            <select name="tracking_type" class="field-input text-xs">
              <option value="strength">Gewicht × Wdh.</option>
              <option value="bodyweight_plus">Zusatzgewicht (+kg)</option>
              <option value="bodyweight">Körpergewicht</option>
              <option value="cardio">Cardio</option>
            </select>
          </div>
          <button type="submit" class="btn-action w-full py-2.5 text-xs cursor-pointer">Übung speichern</button>
        </form>
      </div>

      <div class="ui-card p-4 space-y-3">
        <h2 class="text-sm font-bold">Neue Trainingsart anlegen</h2>
        <form id="cat-new-tt" class="space-y-2.5">
          <input name="name" required placeholder="Name (z. B. Schwimmen, HIIT)" class="field-input text-xs" />
          <div class="grid grid-cols-2 gap-2">
            <select name="category" class="field-input text-xs">${TRAINING_CATEGORIES.map(c => `<option value="${c.id}">${esc(c.label)}</option>`).join("")}</select>
            <input name="default_duration_min" type="number" value="30" min="5" class="field-input text-xs tabular-nums" />
          </div>
          <button type="submit" class="btn-action w-full py-2.5 text-xs cursor-pointer">Trainingsart speichern</button>
        </form>
      </div>
    </section>

    <section class="ui-card p-4 space-y-3">
      <h2 class="text-sm font-bold">Übungskatalog (${state.db.exercises.length})</h2>
      <input id="cat-q" type="search" value="${esc(state.catalogSearch)}" placeholder="Übung suchen..." class="field-input text-xs" />
      <div class="flex flex-wrap gap-1.5">
        ${exList.map(ex => `<button type="button" data-qex="${esc(ex.name)}" class="ui-subtle px-2.5 py-1.5 rounded-lg text-xs cursor-pointer">${esc(ex.name)} <span style="color:var(--ui-muted);">· ${esc(ex.muscle_group)}</span></button>`).join("")}
      </div>
    </section>
  `;

  const pwaInstallBtn = document.getElementById("btn-pwa-install");
  if (pwaInstallBtn && pwaState.deferredPrompt) {
    pwaInstallBtn.addEventListener("click", async () => {
      const promptEvt = pwaState.deferredPrompt;
      pwaState.deferredPrompt = null;
      promptEvt.prompt();
      await promptEvt.userChoice;
      render();
    });
  }
  document.getElementById("input-club-logo").addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      const img = new Image();
      img.onload = async () => {
        try {
          const maxDim = 256;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          let dataUri = canvas.toDataURL("image/webp", 0.85);
          if (!dataUri.startsWith("data:image/webp")) dataUri = canvas.toDataURL("image/png");
          state.db.profile.club_logo_uri = dataUri;
        } catch (_) {
          state.db.profile.club_logo_uri = rawUrl;
        }
        markDataChanged();
        await persist(); showToast("Vereinslogo aktualisiert"); render();
      };
      img.onerror = async () => {
        state.db.profile.club_logo_uri = rawUrl;
        markDataChanged();
        await persist(); showToast("Vereinslogo aktualisiert"); render();
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  });
  root.querySelectorAll("[data-pick-style]").forEach(b => b.addEventListener("click", () => { applyStyleProfile(b.dataset.pickStyle); render(); }));
  document.getElementById("btn-open-sync-cat").addEventListener("click", openSyncModal);
  document.getElementById("cat-new-ex").addEventListener("submit", async e => {
    e.preventDefault(); const fd = new FormData(e.target);
    ensureExerciseInCatalog(fd.get("name"), { muscle_group: fd.get("muscle_group"), tracking_type: fd.get("tracking_type"), is_custom: true });
    markDataChanged();
    await persist(); showToast("Übung angelegt", String(fd.get("name"))); render();
  });
  document.getElementById("cat-new-tt").addEventListener("submit", async e => {
    e.preventDefault(); const fd = new FormData(e.target);
    ensureTrainingTypeInCatalog(fd.get("name"), { category: fd.get("category"), default_duration_min: Number(fd.get("default_duration_min")) || 30, is_custom: true });
    markDataChanged();
    await persist(); showToast("Trainingsart angelegt", String(fd.get("name"))); render();
  });
  document.getElementById("cat-q").addEventListener("input", e => {
    state.catalogSearch = e.target.value; render();
    const el = document.getElementById("cat-q"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  });
  root.querySelectorAll("[data-qex]").forEach(b => b.addEventListener("click", () => {
    const name = b.dataset.qex;
    const hist = getLastExerciseHistory(name);
    if (isErgometerName(name) || hist?.entry_type === "cardio") {
      const r = hist?.raw || {};
      openQuickLog("gym", null, null, [{
        kind: "cardio",
        cardio_subtype: r.cardio_subtype || inferErgometerType(name),
        name,
        dauer: r.dauer || "12:00 min",
        distanz_m: r.distanz_m ?? "",
        pace_kmh: r.pace_kmh ?? "",
        split_500m: r.split_500m || "",
        steps: r.steps ?? "",
        floors: r.floors ?? "",
        level: r.level ?? ""
      }]);
      return;
    }
    const sets = hist?.sets_parsed ? hist.sets_parsed.map(s => ({ ...s, done: false })) : [{ reps: 10, weight: 40, isAdded: false, done: false }, { reps: 10, weight: 40, isAdded: false, done: false }, { reps: 10, weight: 40, isAdded: false, done: false }];
    openQuickLog("gym", null, null, [{ name, kind: "strength", saetze: sets }]);
  }));
}

function toDraftGymExercise(u, markDone = false) {
  if (u.entry_type === "cardio" || isErgometerName(u.name)) {
    return {
      kind: "cardio",
      cardio_subtype: u.cardio_subtype || inferErgometerType(u.name),
      name: u.name,
      dauer: u.dauer || "12:00 min",
      distanz_m: u.distanz_m ?? "",
      pace_kmh: u.pace_kmh ?? "",
      split_500m: u.split_500m || "",
      steps: u.steps ?? "",
      floors: u.floors ?? "",
      level: u.level ?? ""
    };
  }
  return {
    kind: "strength",
    name: u.name,
    saetze: (u.sets_parsed || []).map(s => ({ reps: s.reps, weight: s.weight, isAdded: s.isAdded, done: markDone }))
  };
}

// =========================================================================
// 11. FAST-LOG SHEET (Dog Toggle, Football Training vs Match, Live Gym + Last Sets)
// =========================================================================
const sheetEl = document.getElementById("log-sheet");
const sheetBody = document.getElementById("sheet-body");
const sheetTitle = document.getElementById("sheet-title");
const sheetBackBtn = document.getElementById("btn-sheet-back");

let _wakeLock = null;
async function acquireWakeLock() {
  try {
    if ("wakeLock" in navigator && !_wakeLock) {
      _wakeLock = await navigator.wakeLock.request("screen");
      _wakeLock.addEventListener("release", () => { _wakeLock = null; });
    }
  } catch (_) {}
}
function releaseWakeLock() {
  try { if (_wakeLock) { _wakeLock.release(); _wakeLock = null; } } catch (_) {}
}

function stopTimers() {
  if (state.restTimer.intervalId) { clearInterval(state.restTimer.intervalId); state.restTimer.intervalId = null; }
  state.restTimer.endAt = 0;
  if (state.cindyLive.intervalId) { clearInterval(state.cindyLive.intervalId); state.cindyLive.intervalId = null; state.cindyLive.running = false; }
  state.cindyLive.endAt = 0;
  releaseWakeLock();
}

function openQuickLog(mode = "picker", editObj = null, prefillOther = null, prefillGymEx = null) {
  stopTimers();
  const isRunIntervalPreset = mode === "run_interval";
  state.sheetMode = isRunIntervalPreset ? "run" : mode;
  state.editing = editObj;
  state.prefillOtherType = prefillOther;

  if (state.sheetMode === "run") {
    const ex = editObj ? state.db.runs.find(r => r.id === editObj.id) : null;
    if (ex) {
      const iv = ex.structure?.intervals || {};
      state.draftRun = {
        datum: ex.datum, mit_hund: Boolean(ex.mit_hund), pico_free: Boolean(ex.pico_free),
        typ: ex.typ, run_kind: ex.run_kind || inferRunKind(ex), surface: ex.surface || inferRunSurface(ex),
        distanz_km: String(ex.distanz_km), zeit: ex.zeit, pace_min_km: ex.pace_min_km,
        puls_avg_bpm: ex.puls_avg_bpm ?? "", hoehenmeter_aufstieg: ex.hoehenmeter_aufstieg ?? "",
        vo2max: ex.vo2max ?? "", notiz: ex.notiz || "",
        showStructure: Boolean(ex.structure || (ex.run_kind || inferRunKind(ex)) === "interval"),
        warmup: ex.structure?.warmup || "",
        interval_reps: iv.reps ?? "",
        interval_work: iv.work || "",
        interval_pace: iv.pace || "",
        interval_rest: iv.rest || "",
        cooldown: ex.structure?.cooldown || ""
      };
    } else if (isRunIntervalPreset) {
      const p0 = INTERVAL_PRESETS[0];
      state.draftRun = {
        datum: todayISO(), mit_hund: false, pico_free: true,
        typ: "Sportplatz-Intervalle", run_kind: "interval", surface: "track",
        distanz_km: "5.50", zeit: "30:00", pace_min_km: "5:27",
        puls_avg_bpm: "", hoehenmeter_aufstieg: "0", vo2max: "", notiz: "Pico frei auf abgesperrtem Sportplatz",
        showStructure: true, warmup: p0.warmup,
        interval_reps: String(p0.reps), interval_work: p0.work, interval_pace: p0.pace, interval_rest: p0.rest,
        cooldown: p0.cooldown
      };
    } else {
      state.draftRun = {
        datum: todayISO(), mit_hund: true, pico_free: false,
        typ: "Lauf mit Pico", run_kind: "basis", surface: "road",
        distanz_km: "5.00", zeit: "29:30", pace_min_km: "5:54",
        puls_avg_bpm: "", hoehenmeter_aufstieg: "", vo2max: "", notiz: "",
        showStructure: false, warmup: "", interval_reps: "", interval_work: "", interval_pace: "", interval_rest: "", cooldown: ""
      };
    }
  } else if (mode === "gym") {
    if (editObj) {
      const g = state.db.gymWorkouts.find(x => x.id === editObj.id);
      state.draftGym = {
        datum: g.datum, fokus: g.fokus, notiz: g.notiz || "",
        exercises: g.uebungen.map(u => toDraftGymExercise(u, true))
      };
    } else if (prefillGymEx) {
      state.draftGym = { datum: todayISO(), fokus: "Gym-Workout", notiz: "", exercises: prefillGymEx };
    } else {
      const lastG = [...state.db.gymWorkouts].sort((a, b) => b.datum.localeCompare(a.datum))[0];
      state.draftGym = {
        datum: todayISO(), fokus: lastG ? lastG.fokus : "Oberkörper & Rücken", notiz: "",
        exercises: lastG
          ? lastG.uebungen.map(u => toDraftGymExercise(u, false))
          : [{ kind: "strength", name: "Brustpresse", saetze: [{ reps: 10, weight: 60, isAdded: false, done: false }, { reps: 10, weight: 60, isAdded: false, done: false }, { reps: 10, weight: 60, isAdded: false, done: false }] }]
      };
    }
  } else if (mode === "cindy") {
    const lastC = [...state.db.otherTrainings].filter(o => o.typ.toLowerCase().includes("cindy")).sort((a, b) => b.datum.localeCompare(a.datum))[0];
    const ex = editObj ? state.db.otherTrainings.find(o => o.id === editObj.id) : null;
    state.cindyLive = ex
      ? { datum: ex.datum, rounds: ex.rounds || 10, scaling: ex.scaling || "Klimmzüge mit Band", rpe: ex.rpe || 8, notiz: ex.notiz || "", secondsLeft: 1200, endAt: 0, running: false, intervalId: null }
      : { datum: todayISO(), rounds: 0, scaling: lastC?.scaling || "Klimmzüge mit Band", rpe: 8, notiz: "", secondsLeft: 1200, endAt: 0, running: false, intervalId: null };
  } else if (mode === "football_training") {
    const ex = editObj ? state.db.otherTrainings.find(o => o.id === editObj.id) : null;
    state.draftFootballTraining = ex
      ? { datum: ex.datum, intensity: ex.intensity || 3, feeling: ex.feeling || "Gut", dauer_min: ex.dauer_min || 90, notiz: ex.notiz || "" }
      : { datum: todayISO(), intensity: 3, feeling: "Gut", dauer_min: 90, notiz: "" };
  } else if (mode === "football_match") {
    const ex = editObj ? state.db.otherTrainings.find(o => o.id === editObj.id) : null;
    state.draftFootballMatch = ex
      ? { datum: ex.datum, opponent: ex.opponent || "", opponent_rank: ex.opponent_rank || "", minutes_played: ex.minutes_played ?? 90, goals: ex.goals || 0, assists: ex.assists || 0, opponent_rating: ex.opponent_rating || "Zufrieden", own_rating: ex.own_rating || "Zufrieden", notiz: ex.notiz || "" }
      : { datum: todayISO(), opponent: "", opponent_rank: "", minutes_played: 90, goals: 0, assists: 0, opponent_rating: "Zufrieden", own_rating: "Zufrieden", notiz: "" };
  } else if (mode === "other") {
    const ex = editObj ? state.db.otherTrainings.find(o => o.id === editObj.id) : null;
    const defType = prefillOther || "Mobility & Regeneration";
    const tt = state.db.trainingTypes.find(t => t.name.toLowerCase() === defType.toLowerCase());
    state.draftOther = ex
      ? { datum: ex.datum, typ: ex.typ, category: ex.category || "custom", dauer_min: ex.dauer_min || 30, rpe: ex.rpe || 6, distanz_km: ex.distanz_km ?? "", puls_avg_bpm: ex.puls_avg_bpm ?? "", notiz: ex.notiz || "" }
      : { datum: todayISO(), typ: defType, category: tt?.category || "mobility", dauer_min: tt?.default_duration_min || 20, rpe: tt?.category === "mobility" ? 4 : 6, distanz_km: "", puls_avg_bpm: "", notiz: "" };
  }

  renderSheet();
  sheetEl.classList.remove("hidden");
  sheetEl.classList.add("flex");
}

function closeQuickLog() {
  stopTimers();
  sheetEl.classList.add("hidden");
  sheetEl.classList.remove("flex");
  state.editing = null;
}

function syncActiveTimers() {
  if (state.restTimer.intervalId && state.restTimer.endAt) {
    state.restTimer.remaining = Math.max(0, Math.ceil((state.restTimer.endAt - Date.now()) / 1000));
    const el = document.getElementById("rest-timer-badge");
    if (el) {
      if (state.restTimer.remaining > 0) {
        el.textContent = `Pause ${fmtPace(state.restTimer.remaining)}`;
        el.classList.remove("hidden");
      } else {
        el.textContent = "Weiter!";
        setTimeout(() => { if (el.isConnected && state.restTimer.remaining <= 0) el.classList.add("hidden"); }, 2200);
      }
    }
    if (state.restTimer.remaining <= 0) {
      clearInterval(state.restTimer.intervalId);
      state.restTimer.intervalId = null;
      state.restTimer.endAt = 0;
    }
  }
  if (state.cindyLive.running && state.cindyLive.endAt) {
    state.cindyLive.secondsLeft = Math.max(0, Math.ceil((state.cindyLive.endAt - Date.now()) / 1000));
    const clk = document.getElementById("cindy-clock");
    if (clk) clk.textContent = fmtPace(state.cindyLive.secondsLeft);
    if (state.cindyLive.secondsLeft <= 0) {
      clearInterval(state.cindyLive.intervalId);
      state.cindyLive.intervalId = null;
      state.cindyLive.endAt = 0;
      state.cindyLive.running = false;
      releaseWakeLock();
      showToast("20:00 vorbei!", "Cindy fertig – jetzt speichern.");
      if (state.sheetMode === "cindy") renderSheet();
    }
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") syncActiveTimers();
});

function startRestTimer(sec) {
  if (state.restTimer.intervalId) clearInterval(state.restTimer.intervalId);
  state.restTimer.endAt = Date.now() + sec * 1000;
  state.restTimer.remaining = sec;
  state.restTimer.intervalId = setInterval(syncActiveTimers, 500);
  syncActiveTimers();
}

function renderSheet() {
  sheetBackBtn.classList.toggle("hidden", state.sheetMode === "picker" || Boolean(state.editing));

  // --- PICKER ---
  if (state.sheetMode === "picker") {
    sheetTitle.textContent = "Schnell erfassen";
    sheetBody.innerHTML = `
      <div class="grid grid-cols-2 gap-3">
        <!-- Laufen -->
        <button type="button" data-pick="run" class="tint-run-dog border rounded-2xl p-4 text-left space-y-2 cursor-pointer active:scale-[0.98] transition">
          <div class="flex items-center justify-between">
            <span class="pill-run-dog inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold">${iconDog("w-3.5 h-3.5")} Mit Hund</span>
          </div>
          <div class="text-base font-bold">Laufen</div>
          <div class="text-xs" style="color:var(--ui-muted);">1-Tap Hunde-Toggle &amp; Auto-Pace</div>
        </button>

        <!-- Gym -->
        <button type="button" data-pick="gym" class="tint-gym border rounded-2xl p-4 text-left space-y-2 cursor-pointer active:scale-[0.98] transition">
          <span class="pill-gym inline-block px-2 py-0.5 rounded-full text-xs font-semibold">Letzte Sets live</span>
          <div class="text-base font-bold">Gym-Workout</div>
          <div class="text-xs" style="color:var(--ui-muted);">+/− Stepper, Abhaken &amp; Pausen-Timer</div>
        </button>

        <!-- Fußball Training -->
        <button type="button" data-pick="football_training" class="tint-football border rounded-2xl p-4 text-left space-y-2 cursor-pointer active:scale-[0.98] transition">
          <div class="flex items-center justify-between">
            <span class="pill-football px-2 py-0.5 rounded-full text-xs font-semibold">Schlank</span>
            ${renderClubCrestHtml(24)}
          </div>
          <div class="text-base font-bold">Fußball Training</div>
          <div class="text-xs" style="color:var(--ui-muted);">Intensität (1–5) &amp; Gefühl</div>
        </button>

        <!-- Fußball Spiel -->
        <button type="button" data-pick="football_match" class="tint-football border rounded-2xl p-4 text-left space-y-2 cursor-pointer active:scale-[0.98] transition" style="border-color:color-mix(in srgb, var(--d-club-blue) 55%, var(--ui-border));">
          <div class="flex items-center justify-between">
            <span class="pill-club px-2 py-0.5 rounded-full text-xs font-semibold">Spieltag</span>
            ${renderClubCrestHtml(24)}
          </div>
          <div class="text-base font-bold">Fußball Spiel</div>
          <div class="text-xs" style="color:var(--ui-muted);">Gegner, Min., Tore, Assists &amp; Rating</div>
        </button>

        <!-- Cindy Homeworkout -->
        <button type="button" data-pick="cindy" class="ui-subtle rounded-2xl p-3.5 text-left col-span-2 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition">
          <div>
            <div class="flex items-center gap-2"><span class="pill-gym px-2 py-0.5 rounded-full text-xs font-semibold">Homeworkout</span><span class="text-sm font-bold">Cindy (20 min AMRAP)</span></div>
            <div class="text-xs mt-0.5" style="color:var(--ui-muted);">Live-Timer &amp; +1 Runde · 5 Klimmzüge · 10 Liegestütze · 15 Kniebeugen</div>
          </div>
          <span class="text-sm font-bold" style="color:var(--d-gym);">Start →</span>
        </button>

        <!-- Mobility / Sonstige Trainingsart -->
        <button type="button" data-pick="other" class="ui-subtle rounded-2xl p-3.5 text-left col-span-2 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition">
          <div>
            <div class="flex items-center gap-2"><span class="pill-run-solo px-2 py-0.5 rounded-full text-xs font-semibold">Frei</span><span class="text-sm font-bold">Mobility &amp; Sonstiges Training</span></div>
            <div class="text-xs mt-0.5" style="color:var(--ui-muted);">Regeneration, Rad, Schwimmen oder eigene Katalog-Trainingsarten</div>
          </div>
          <span class="text-sm font-bold" style="color:var(--d-club-blue);">Loggen →</span>
        </button>
      </div>
    `;
    sheetBody.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", () => openQuickLog(b.dataset.pick)));
    return;
  }

  // --- LAUFEN FAST-LOG MIT HUNDE-TOGGLE, SPORTPLATZ-INTERVALLEN & STRUKTUR ---
  if (state.sheetMode === "run") {
    const d = state.draftRun;
    const isTreadmill = d.surface === "treadmill" || String(d.typ || "").toLowerCase().includes("laufband");
    const isTreadmillPostGym = isTreadmill && String(d.notiz || "").toLowerCase().includes("gym");
    const isSportplatzIv = d.run_kind === "interval" && d.surface === "track";
    sheetTitle.textContent = state.editing ? "Lauf bearbeiten" : "Lauf erfassen";
    sheetBody.innerHTML = `
      <!-- Prominenter Hunde-Toggle -->
      <div class="grid grid-cols-2 gap-2 p-1.5 rounded-2xl" style="background:var(--ui-subtle); border:1px solid var(--ui-border);">
        <button type="button" id="toggle-dog-yes" class="py-3 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition" style="${d.mit_hund ? "background:var(--d-run-dog); color:#fff; box-shadow:0 4px 12px color-mix(in srgb, var(--d-run-dog) 35%, transparent);" : "background:transparent; color:var(--ui-muted);"}">
          ${iconDog("w-5 h-5")}
          <span>Mit Hund</span>
        </button>
        <button type="button" id="toggle-dog-no" class="py-3 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition" style="${!d.mit_hund ? "background:var(--d-run-solo); color:#fff; box-shadow:0 4px 12px color-mix(in srgb, var(--d-run-solo) 35%, transparent);" : "background:transparent; color:var(--ui-muted);"}">
          ${iconRunner("w-5 h-5")}
          <span>Ohne Hund</span>
        </button>
      </div>

      <!-- 1-Tap Schnellwahl: Sportplatz-Intervalle (Pico frei) & Laufband -->
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" id="preset-sportplatz" class="px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition" style="${isSportplatzIv ? "background:var(--d-run-solo); color:#fff; border-color:transparent; box-shadow:var(--glow-run-solo);" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">Sportplatz · Intervalle (Pico frei)</button>
        <button type="button" id="preset-treadmill" class="px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition" style="${isTreadmill && !isTreadmillPostGym ? "background:var(--d-run-solo); color:#fff; border-color:transparent;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">Laufband</button>
        <button type="button" id="preset-treadmill-gym" class="px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition" style="${isTreadmillPostGym ? "background:var(--d-run-solo); color:#fff; border-color:transparent;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">Laufband · nach Gym</button>
      </div>

      <form id="ql-run" class="space-y-3.5">
        <!-- Lauf-Art Chips -->
        <div class="space-y-1.5">
          <div class="text-xs font-semibold" style="color:var(--ui-muted);">Trainingsart</div>
          <div class="flex flex-wrap gap-1.5">
            ${RUN_KINDS.map(k => `
              <button type="button" data-rkind="${k.id}" class="px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition" style="${d.run_kind === k.id ? `background:${k.id === "basis" && d.mit_hund ? "var(--d-run-dog)" : "var(--d-run-solo)"}; color:#fff; border-color:transparent;` : "background:var(--ui-subtle); color:var(--ui-muted); border-color:var(--ui-border);"}">${esc(k.label)}</button>
            `).join("")}
          </div>
        </div>

        <div class="grid grid-cols-12 gap-2">
          <div class="col-span-7">
            <input id="qr-typ" name="typ" list="run-type-datalist" value="${esc(d.typ)}" required class="field-input text-xs" placeholder="Lauf-Bezeichnung" />
          </div>
          <div class="col-span-5">
            <select id="qr-surf" class="field-input text-xs">
              ${RUN_SURFACES.map(s => `<option value="${s.id}" ${d.surface === s.id ? "selected" : ""}>${esc(s.label)}</option>`).join("")}
            </select>
          </div>
        </div>

        ${d.surface === "track" || d.pico_free ? `
          <label class="flex items-center gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer" style="background:color-mix(in srgb, var(--d-run-solo) 10%, var(--ui-subtle)); border:1px solid color-mix(in srgb, var(--d-run-solo) 30%, var(--ui-border));">
            <input id="qr-picofree" type="checkbox" ${d.pico_free ? "checked" : ""} />
            <span><strong>Pico frei auf Sportplatz</strong> (ohne Leine – zählt als freie Tempo-/Intervall-Pace)</span>
          </label>
        ` : ""}

        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-xs" style="color:var(--ui-muted);">
            <span>Gesamt-Distanz · Zeit · Ø Pace</span>
            <div class="flex gap-1.5">
              ${[3, 4, 5, 6, 8, 10].map(km => `<button type="button" data-qkm="${km}" class="ui-subtle px-2 py-0.5 rounded text-xs tabular-nums cursor-pointer">${km} km</button>`).join("")}
            </div>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <input id="qr-d" name="distanz_km" type="number" step="0.01" required value="${esc(d.distanz_km)}" placeholder="5.00" class="field-input tabular-nums text-center font-bold" />
            <input id="qr-z" name="zeit" type="text" required value="${esc(d.zeit)}" placeholder="29:30" class="field-input tabular-nums text-center font-bold" />
            <input id="qr-p" name="pace_min_km" type="text" value="${esc(d.pace_min_km)}" placeholder="5:54" class="field-input tabular-nums text-center" />
          </div>
        </div>

        <!-- Strukturierter Lauf-Aufbau (Einlaufen · Intervalle · Auslaufen) -->
        <div class="ui-subtle rounded-2xl p-3 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold">Struktur (Einlaufen · Intervalle · Auslaufen)</span>
            <button type="button" id="btn-toggle-run-struct" class="text-xs font-semibold cursor-pointer" style="color:var(--d-run-solo);">${d.showStructure ? "Ausblenden ▲" : "+ Details ergänzen ▼"}</button>
          </div>
          ${d.showStructure ? `
            <div class="flex flex-wrap gap-1.5">
              ${INTERVAL_PRESETS.map((p, idx) => `
                <button type="button" data-ivp="${idx}" class="px-2.5 py-1 rounded-full text-xs border cursor-pointer" style="background:var(--ui-card); color:var(--ui-text); border-color:var(--ui-border);">${esc(p.label)}</button>
              `).join("")}
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Einlaufen</label><input id="qr-wu" value="${esc(d.warmup)}" placeholder="z. B. 10 min / 1,5 km" class="field-input text-xs" style="background:var(--ui-card);" /></div>
              <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Auslaufen</label><input id="qr-cd" value="${esc(d.cooldown)}" placeholder="z. B. 10 min locker" class="field-input text-xs" style="background:var(--ui-card);" /></div>
            </div>
            <div class="grid grid-cols-4 gap-1.5">
              <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Wdh.</label><input id="qr-ivr" type="number" min="1" value="${esc(d.interval_reps)}" placeholder="6" class="field-input text-xs tabular-nums text-center" style="background:var(--ui-card);" /></div>
              <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Strecke/Zeit</label><input id="qr-ivw" value="${esc(d.interval_work)}" placeholder="400 m" class="field-input text-xs text-center" style="background:var(--ui-card);" /></div>
              <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Pace</label><input id="qr-ivp" value="${esc(d.interval_pace)}" placeholder="4:10" class="field-input text-xs tabular-nums text-center" style="background:var(--ui-card);" /></div>
              <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Pause</label><input id="qr-ivrest" value="${esc(d.interval_rest)}" placeholder="90s" class="field-input text-xs text-center" style="background:var(--ui-card);" /></div>
            </div>
          ` : `<div class="text-xs" style="color:var(--ui-muted);">Optional: Ein-/Auslaufen, Intervall-Sätze, Pace &amp; Pause strukturiert erfassen.</div>`}
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Ø Puls</label><input id="qr-hr" name="puls_avg_bpm" type="number" value="${esc(d.puls_avg_bpm)}" placeholder="134" class="field-input tabular-nums text-xs" /></div>
          <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Höhenm.</label><input id="qr-hm" name="hoehenmeter_aufstieg" type="number" value="${esc(d.hoehenmeter_aufstieg)}" placeholder="0" class="field-input tabular-nums text-xs" /></div>
          <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">VO₂max (opt.)</label><input id="qr-vo2" name="vo2max" type="number" min="25" max="90" value="${esc(d.vo2max)}" placeholder="${state.db.profile?.garmin_vo2max || 54}" class="field-input tabular-nums text-xs" /></div>
          <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Datum</label><input id="qr-dt" name="datum" type="date" required value="${esc(d.datum)}" class="field-input tabular-nums text-xs" /></div>
        </div>

        <input id="qr-nt" name="notiz" value="${esc(d.notiz)}" placeholder="Kurze Notiz (z. B. Gefühl, Untergrund, Hundepausen)" class="field-input text-xs" />
        <button type="submit" class="w-full py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer transition" style="background:${d.mit_hund ? "var(--d-run-dog)" : "var(--d-run-solo)"};">
          ${d.run_kind === "interval" ? "Intervall-Lauf speichern" : d.mit_hund ? "Lauf mit Hund speichern" : (isTreadmill ? "Laufband-Lauf speichern" : "Solo-Lauf speichern")}
        </button>
      </form>
    `;

    const syncRun = () => {
      d.typ = document.getElementById("qr-typ")?.value || d.typ;
      d.surface = document.getElementById("qr-surf")?.value || d.surface;
      const pf = document.getElementById("qr-picofree");
      if (pf) d.pico_free = pf.checked;
      d.distanz_km = document.getElementById("qr-d")?.value ?? d.distanz_km;
      d.zeit = document.getElementById("qr-z")?.value ?? d.zeit;
      d.pace_min_km = document.getElementById("qr-p")?.value ?? d.pace_min_km;
      d.puls_avg_bpm = document.getElementById("qr-hr")?.value ?? d.puls_avg_bpm;
      d.hoehenmeter_aufstieg = document.getElementById("qr-hm")?.value ?? d.hoehenmeter_aufstieg;
      d.vo2max = document.getElementById("qr-vo2")?.value ?? d.vo2max;
      d.datum = document.getElementById("qr-dt")?.value ?? d.datum;
      d.notiz = document.getElementById("qr-nt")?.value ?? d.notiz;
      if (d.showStructure) {
        d.warmup = document.getElementById("qr-wu")?.value ?? d.warmup;
        d.cooldown = document.getElementById("qr-cd")?.value ?? d.cooldown;
        d.interval_reps = document.getElementById("qr-ivr")?.value ?? d.interval_reps;
        d.interval_work = document.getElementById("qr-ivw")?.value ?? d.interval_work;
        d.interval_pace = document.getElementById("qr-ivp")?.value ?? d.interval_pace;
        d.interval_rest = document.getElementById("qr-ivrest")?.value ?? d.interval_rest;
      }
    };

    document.getElementById("toggle-dog-yes").addEventListener("click", () => {
      syncRun(); d.mit_hund = true; d.pico_free = false;
      if (d.surface === "treadmill") d.surface = "road";
      if (!d.typ || ["Solo-Lauf", "Laufband-Einheit", "Sportplatz-Intervalle"].includes(d.typ)) d.typ = "Lauf mit Pico";
      renderSheet();
    });
    document.getElementById("toggle-dog-no").addEventListener("click", () => {
      syncRun(); d.mit_hund = false;
      if (!d.typ || d.typ === "Lauf mit Hund" || d.typ === "Lauf mit Pico") d.typ = "Solo-Lauf";
      renderSheet();
    });
    document.getElementById("preset-sportplatz").addEventListener("click", () => {
      syncRun();
      d.mit_hund = false; d.pico_free = true; d.run_kind = "interval"; d.surface = "track";
      d.typ = "Sportplatz-Intervalle"; d.hoehenmeter_aufstieg = "0"; d.showStructure = true;
      if (!d.interval_reps && !d.interval_work) {
        const p0 = INTERVAL_PRESETS[0];
        d.warmup = p0.warmup; d.interval_reps = String(p0.reps); d.interval_work = p0.work; d.interval_pace = p0.pace; d.interval_rest = p0.rest; d.cooldown = p0.cooldown;
      }
      if (!d.notiz || d.notiz === "Laufband" || d.notiz === "Laufband nach Gym") d.notiz = "Pico frei auf abgesperrtem Sportplatz";
      renderSheet();
    });
    document.getElementById("preset-treadmill").addEventListener("click", () => {
      syncRun(); d.mit_hund = false; d.pico_free = false; d.surface = "treadmill"; d.run_kind = "tempo"; d.typ = "Laufband-Einheit"; d.hoehenmeter_aufstieg = "0";
      if (!d.notiz || d.notiz === "Laufband nach Gym" || d.notiz.includes("Sportplatz")) d.notiz = "Laufband";
      renderSheet();
    });
    document.getElementById("preset-treadmill-gym").addEventListener("click", () => {
      syncRun(); d.mit_hund = false; d.pico_free = false; d.surface = "treadmill"; d.run_kind = "tempo"; d.typ = "Laufband-Einheit"; d.hoehenmeter_aufstieg = "0";
      if (!d.notiz || d.notiz === "Laufband" || d.notiz.includes("Sportplatz")) d.notiz = "Laufband nach Gym";
      renderSheet();
    });
    sheetBody.querySelectorAll("[data-rkind]").forEach(b => b.addEventListener("click", () => {
      syncRun();
      d.run_kind = b.dataset.rkind;
      if (d.run_kind === "interval") {
        d.showStructure = true;
        if (d.surface === "road" && !d.mit_hund) d.surface = "track";
      }
      renderSheet();
    }));
    document.getElementById("qr-surf").addEventListener("change", () => { syncRun(); renderSheet(); });
    document.getElementById("btn-toggle-run-struct").addEventListener("click", () => { syncRun(); d.showStructure = !d.showStructure; renderSheet(); });
    sheetBody.querySelectorAll("[data-ivp]").forEach(b => b.addEventListener("click", () => {
      syncRun();
      const pr = INTERVAL_PRESETS[Number(b.dataset.ivp)];
      if (!pr) return;
      d.run_kind = "interval";
      d.warmup = pr.warmup; d.interval_reps = String(pr.reps); d.interval_work = pr.work; d.interval_pace = pr.pace; d.interval_rest = pr.rest; d.cooldown = pr.cooldown;
      renderSheet();
    }));

    const dI = document.getElementById("qr-d"), zI = document.getElementById("qr-z"), pI = document.getElementById("qr-p");
    const autoP = () => { const dv = parseFloat(dI.value), sv = parseDurSec(zI.value); if (dv > 0 && sv > 0) pI.value = fmtPace(sv / dv); };
    dI.addEventListener("input", autoP); zI.addEventListener("input", autoP);
    sheetBody.querySelectorAll("[data-qkm]").forEach(b => b.addEventListener("click", () => { dI.value = Number(b.dataset.qkm).toFixed(2); autoP(); }));

    document.getElementById("ql-run").addEventListener("submit", async e => {
      e.preventDefault(); syncRun();
      const hasStruct = Boolean(d.warmup.trim() || d.cooldown.trim() || d.interval_reps || d.interval_work.trim() || d.interval_pace.trim() || d.interval_rest.trim());
      const structure = hasStruct ? {
        warmup: d.warmup.trim(),
        intervals: (d.interval_reps || d.interval_work.trim() || d.interval_pace.trim() || d.interval_rest.trim())
          ? { reps: d.interval_reps ? Number(d.interval_reps) : null, work: d.interval_work.trim(), pace: d.interval_pace.trim(), rest: d.interval_rest.trim() }
          : null,
        cooldown: d.cooldown.trim()
      } : null;

      const rec = normalizeRunRecord({
        datum: d.datum, typ: d.typ, mit_hund: d.mit_hund, pico_free: d.pico_free,
        run_kind: d.run_kind, surface: d.surface, structure,
        distanz_km: d.distanz_km, zeit: d.zeit, pace_min_km: d.pace_min_km,
        puls_avg_bpm: d.puls_avg_bpm, hoehenmeter_aufstieg: d.hoehenmeter_aufstieg,
        vo2max: d.vo2max, notiz: d.notiz
      }, state.editing?.id || uid());
      if (rec.vo2max) recordVo2Max(rec.vo2max, rec.datum);
      if (state.editing) state.db.runs[state.db.runs.findIndex(r => r.id === state.editing.id)] = rec;
      else state.db.runs.push(rec);
      markDataChanged();
      await persist(); closeQuickLog(); render(); enqueueBackgroundAnalysis("run", rec.id);
    });
    return;
  }

  // --- FUSSBALL TRAINING (Schlank: Intensität + Gefühl + optionale Notiz) ---
  if (state.sheetMode === "football_training") {
    const f = state.draftFootballTraining;
    sheetTitle.textContent = state.editing ? "Fußball-Training bearbeiten" : "Fußball – Training";
    sheetBody.innerHTML = `
      <!-- Umschalter Training vs Spiel -->
      ${!state.editing ? `
        <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl text-xs" style="background:var(--ui-subtle); border:1px solid var(--ui-border);">
          <button type="button" class="py-2 rounded-lg font-semibold text-white cursor-pointer" style="background:var(--d-football);">Training</button>
          <button type="button" id="sw-to-match" class="py-2 rounded-lg font-medium cursor-pointer" style="color:var(--ui-muted);">Spiel</button>
        </div>
      ` : ""}

      <div class="tint-football border rounded-2xl p-3 flex items-center gap-3">
        ${renderClubCrestHtml(34)}
        <div>
          <div class="text-xs font-bold">${esc(state.db.profile?.club_name || DEFAULT_CLUB_NAME)}</div>
          <div class="text-xs" style="color:var(--ui-muted);">Schnell-Log: Intensität &amp; Gefühl</div>
        </div>
      </div>

      <div class="space-y-2">
        <div class="text-xs font-semibold" style="color:var(--ui-muted);">Intensität (1–5)</div>
        <div class="grid grid-cols-5 gap-1.5">
          ${INTENSITY_LEVELS.map(lv => `
            <button type="button" data-fint="${lv.val}" class="py-2.5 px-1 rounded-xl border text-center cursor-pointer transition" style="${f.intensity === lv.val ? "background:var(--d-football); color:#fff; border-color:transparent;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">
              <div class="text-sm font-bold tabular-nums">${lv.val}</div>
              <div class="text-xs truncate" style="opacity:0.85;">${lv.label.split(" ")[0]}</div>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="space-y-2">
        <div class="text-xs font-semibold" style="color:var(--ui-muted);">Gefühl / Befinden</div>
        <div class="grid grid-cols-2 gap-2">
          ${TRAINING_FEELINGS.map(fl => `
            <button type="button" data-ffeel="${esc(fl)}" class="py-2.5 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition" style="${f.feeling === fl ? "background:var(--d-club-blue); color:#fff; border-color:transparent;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">${esc(fl)}</button>
          `).join("")}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Datum</label><input id="ft-date" type="date" value="${esc(f.datum)}" class="field-input text-xs tabular-nums" /></div>
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Notiz (optional)</label><input id="ft-note" type="text" value="${esc(f.notiz)}" placeholder="Spielformen, Sprintgefühl..." class="field-input text-xs" /></div>
      </div>

      <button type="button" id="ft-save" class="w-full py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer" style="background:var(--d-football);">Training speichern</button>
    `;

    const sw = document.getElementById("sw-to-match"); if (sw) sw.addEventListener("click", () => openQuickLog("football_match"));
    sheetBody.querySelectorAll("[data-fint]").forEach(b => b.addEventListener("click", () => { f.intensity = Number(b.dataset.fint); renderSheet(); }));
    sheetBody.querySelectorAll("[data-ffeel]").forEach(b => b.addEventListener("click", () => { f.feeling = b.dataset.ffeel; renderSheet(); }));
    document.getElementById("ft-date").addEventListener("change", e => { f.datum = e.target.value; });
    document.getElementById("ft-note").addEventListener("input", e => { f.notiz = e.target.value; });
    document.getElementById("ft-save").addEventListener("click", async () => {
      const rec = normalizeOtherRecord({
        datum: f.datum, typ: "Fußball – Training", category: "football", football_subtype: "training",
        dauer_min: f.dauer_min || 90, intensity: f.intensity, feeling: f.feeling, rpe: f.intensity * 2, notiz: f.notiz
      }, state.editing?.id || uid());
      if (state.editing) state.db.otherTrainings[state.db.otherTrainings.findIndex(o => o.id === state.editing.id)] = rec;
      else state.db.otherTrainings.push(rec);
      markDataChanged();
      await persist(); closeQuickLog(); render(); enqueueBackgroundAnalysis("other", rec.id);
    });
    return;
  }

  // --- FUSSBALL SPIEL (Detailliert & Mobil-Optimiert) ---
  if (state.sheetMode === "football_match") {
    const m = state.draftFootballMatch;
    sheetTitle.textContent = state.editing ? "Spiel bearbeiten" : "Fußball – Spiel";
    sheetBody.innerHTML = `
      ${!state.editing ? `
        <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl text-xs" style="background:var(--ui-subtle); border:1px solid var(--ui-border);">
          <button type="button" id="sw-to-train" class="py-2 rounded-lg font-medium cursor-pointer" style="color:var(--ui-muted);">Training</button>
          <button type="button" class="py-2 rounded-lg font-semibold text-white cursor-pointer" style="background:var(--d-club-blue);">Spiel</button>
        </div>
      ` : ""}

      <div class="tint-football border rounded-2xl p-3 flex items-center gap-3" style="border-color:color-mix(in srgb, var(--d-club-blue) 45%, var(--ui-border));">
        ${renderClubCrestHtml(36)}
        <div class="min-w-0">
          <div class="text-xs font-bold truncate">${esc(state.db.profile?.club_name || DEFAULT_CLUB_NAME)}</div>
          <div class="text-xs" style="color:var(--ui-muted);">Spielbericht &amp; Leistungsbewertung</div>
        </div>
      </div>

      <!-- Gegner & Tabellenplatz -->
      <div class="grid grid-cols-12 gap-2.5">
        <div class="col-span-8">
          <label class="block text-xs mb-1" style="color:var(--ui-muted);">Gegnername *</label>
          <input id="fm-opp" type="text" value="${esc(m.opponent)}" placeholder="z. B. SG Thalexweiler-Aschbach" class="field-input text-xs" />
        </div>
        <div class="col-span-4">
          <label class="block text-xs mb-1" style="color:var(--ui-muted);">Platz (opt.)</label>
          <input id="fm-rank" type="text" value="${esc(m.opponent_rank)}" placeholder="z. B. 4" class="field-input text-xs tabular-nums" />
        </div>
      </div>

      <!-- Gespielte Minuten + Schnell-Chips -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between text-xs" style="color:var(--ui-muted);">
          <span>Gespielte Minuten</span>
          <div class="flex gap-1.5">
            ${[45, 60, 75, 90].map(min => `<button type="button" data-qmin="${min}" class="ui-subtle px-2 py-0.5 rounded text-xs tabular-nums cursor-pointer">${min}'</button>`).join("")}
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2.5">
          <div class="ui-subtle rounded-xl p-2.5 text-center">
            <div class="text-xs mb-1" style="color:var(--ui-muted);">Minuten</div>
            <input id="fm-min" type="number" min="0" max="130" value="${m.minutes_played}" class="field-input text-center font-bold tabular-nums py-1.5" style="background:var(--ui-card);" />
          </div>
          <div class="ui-subtle rounded-xl p-2.5 text-center">
            <div class="text-xs mb-1" style="color:var(--ui-muted);">Tore</div>
            <div class="flex items-center justify-between gap-1">
              <button type="button" data-mstep="goals:-1" class="stepper-btn" style="min-width:30px;height:32px;">−</button>
              <span class="text-base font-bold tabular-nums">${m.goals}</span>
              <button type="button" data-mstep="goals:1" class="stepper-btn" style="min-width:30px;height:32px;">+</button>
            </div>
          </div>
          <div class="ui-subtle rounded-xl p-2.5 text-center">
            <div class="text-xs mb-1" style="color:var(--ui-muted);">Assists</div>
            <div class="flex items-center justify-between gap-1">
              <button type="button" data-mstep="assists:-1" class="stepper-btn" style="min-width:30px;height:32px;">−</button>
              <span class="text-base font-bold tabular-nums">${m.assists}</span>
              <button type="button" data-mstep="assists:1" class="stepper-btn" style="min-width:30px;height:32px;">+</button>
            </div>
          </div>
        </div>
      </div>

      <!-- 4-Stufen Einschätzung Gegner -->
      <div class="space-y-1.5">
        <div class="text-xs font-semibold" style="color:var(--ui-muted);">Einschätzung Gegner</div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          ${MATCH_RATINGS.map(rt => `
            <button type="button" data-orat="${esc(rt)}" class="py-2.5 px-2 rounded-xl border text-xs font-semibold cursor-pointer transition" style="${m.opponent_rating === rt ? "background:var(--d-football); color:#fff; border-color:transparent;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">${esc(rt)}</button>
          `).join("")}
        </div>
      </div>

      <!-- 4-Stufen Einschätzung eigene Leistung -->
      <div class="space-y-1.5">
        <div class="text-xs font-semibold" style="color:var(--ui-muted);">Einschätzung eigene Leistung</div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          ${MATCH_RATINGS.map(rt => `
            <button type="button" data-srat="${esc(rt)}" class="py-2.5 px-2 rounded-xl border text-xs font-semibold cursor-pointer transition" style="${m.own_rating === rt ? "background:var(--d-club-blue); color:#fff; border-color:transparent;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">${esc(rt)}</button>
          `).join("")}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Datum</label><input id="fm-date" type="date" value="${esc(m.datum)}" class="field-input text-xs tabular-nums" /></div>
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Notiz (opt.)</label><input id="fm-note" type="text" value="${esc(m.notiz)}" placeholder="Position, Spielverlauf..." class="field-input text-xs" /></div>
      </div>

      <button type="button" id="fm-save" class="w-full py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer" style="background:linear-gradient(90deg, var(--d-club-blue), var(--d-football));">Spiel speichern &amp; einordnen</button>
    `;

    const syncM = () => {
      m.opponent = document.getElementById("fm-opp")?.value || "";
      m.opponent_rank = document.getElementById("fm-rank")?.value || "";
      m.minutes_played = Number(document.getElementById("fm-min")?.value) || 0;
      m.datum = document.getElementById("fm-date")?.value || todayISO();
      m.notiz = document.getElementById("fm-note")?.value || "";
    };

    const sw = document.getElementById("sw-to-train"); if (sw) sw.addEventListener("click", () => openQuickLog("football_training"));
    sheetBody.querySelectorAll("[data-qmin]").forEach(b => b.addEventListener("click", () => { syncM(); m.minutes_played = Number(b.dataset.qmin); renderSheet(); }));
    sheetBody.querySelectorAll("[data-mstep]").forEach(b => b.addEventListener("click", () => {
      syncM(); const [fld, d] = b.dataset.mstep.split(":"); m[fld] = Math.max(0, (m[fld] || 0) + Number(d)); renderSheet();
    }));
    sheetBody.querySelectorAll("[data-orat]").forEach(b => b.addEventListener("click", () => { syncM(); m.opponent_rating = b.dataset.orat; renderSheet(); }));
    sheetBody.querySelectorAll("[data-srat]").forEach(b => b.addEventListener("click", () => { syncM(); m.own_rating = b.dataset.srat; renderSheet(); }));

    document.getElementById("fm-save").addEventListener("click", async () => {
      syncM();
      if (!m.opponent.trim()) return showToast("Gegnername fehlt", "Bitte trage den gegnerischen Verein ein.");
      const rec = normalizeOtherRecord({
        datum: m.datum, typ: "Fußball – Spiel", category: "football", football_subtype: "match",
        opponent: m.opponent.trim(), opponent_rank: m.opponent_rank.trim(),
        minutes_played: m.minutes_played, dauer_min: Math.max(1, m.minutes_played),
        goals: m.goals, assists: m.assists,
        opponent_rating: m.opponent_rating, own_rating: m.own_rating,
        rpe: m.minutes_played >= 70 ? 9 : m.minutes_played >= 45 ? 7 : 5,
        notiz: m.notiz
      }, state.editing?.id || uid());
      if (state.editing) state.db.otherTrainings[state.db.otherTrainings.findIndex(o => o.id === state.editing.id)] = rec;
      else state.db.otherTrainings.push(rec);
      markDataChanged();
      await persist(); closeQuickLog(); render(); enqueueBackgroundAnalysis("other", rec.id);
    });
    return;
  }

  // --- LIVE GYM-TRACKER MIT KRAFTÜBUNGEN & ERGOMETER-DIFFERENZIERUNG ---
  if (state.sheetMode === "gym") {
    const g = state.draftGym;
    sheetTitle.textContent = state.editing ? "Gym bearbeiten" : "Live Gym-Tracker";
    const templates = [...state.db.gymWorkouts].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 4);
    const ERGO_PRESETS = [
      { sub: "rower", label: "Ruder-Ergo", defaultName: "Ruder-Ergometer" },
      { sub: "stairmaster", label: "Stairmaster", defaultName: "Stairmaster" },
      { sub: "ergometer", label: "Rider-Ergo", defaultName: "Rider-Ergometer" },
      { sub: "bike", label: "Bike-Ergo", defaultName: "Bike-Ergometer" }
    ];
    const ERGO_DEFAULT_NAMES = ERGO_PRESETS.map(p => p.defaultName.toLowerCase());
    const shortGymLabel = (fokus) => {
      const l = String(fokus || "").toLowerCase();
      const parts = [];
      if (l.includes("ganzkörper")) parts.push("GK");
      if (l.includes("oberkörper")) parts.push("OK");
      if (l.includes("rücken")) parts.push("Rücken");
      if (l.includes("core") || l.includes("rumpf")) parts.push("Core");
      if (l.includes("beine") || l.includes("waden")) parts.push("Beine");
      if (parts.length) return parts.join(" · ");
      return String(fokus || "Gym").replace(/Oberkörper/gi, "OK").replace(/Ganzkörper/gi, "GK").slice(0, 18);
    };

    sheetBody.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div class="flex gap-1.5 overflow-x-auto no-scrollbar">
          ${!state.editing ? templates.map((t, i) => `<button type="button" data-tpl="${i}" class="ui-subtle px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer hover:opacity-90">${esc(shortGymLabel(t.fokus))}</button>`).join("") : ""}
        </div>
        <span id="rest-timer-badge" class="${state.restTimer.remaining > 0 ? "" : "hidden"} pill-gym px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums shrink-0">Pause ${fmtPace(state.restTimer.remaining)}</span>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Fokus</label><input id="lg-fokus" value="${esc(g.fokus)}" class="field-input text-xs" /></div>
        <div><label class="block text-xs mb-1" style="color:var(--ui-muted);">Datum</label><input id="lg-date" type="date" value="${esc(g.datum)}" class="field-input text-xs tabular-nums" /></div>
      </div>

      <div class="space-y-3">
        ${g.exercises.map((ex, ei) => {
          const lastHist = getLastExerciseHistory(ex.name, state.editing?.id || null);
          const subType = ex.kind === "cardio" ? (ex.cardio_subtype || inferErgometerType(ex.name)) : null;
          return `
            <div class="ui-subtle rounded-2xl p-3 space-y-2.5">
              <div class="flex items-center gap-1.5">
                <input type="text" list="exercise-datalist" data-exn="${ei}" value="${esc(ex.name)}" placeholder="${ex.kind === "cardio" ? "Ergometer wählen (z. B. Ruder-Ergo, Stairmaster)" : "Kraftübung wählen oder neu eintippen"}" class="field-input flex-1 text-xs font-semibold" style="background:var(--ui-card);" />
                <button type="button" data-extype="${ei}" title="Zwischen Kraft (kg × Wdh.) und Ergometer wechseln" class="px-2 py-1.5 rounded-lg text-xs font-semibold border shrink-0 cursor-pointer" style="${ex.kind === "cardio" ? "background:var(--d-gym); color:var(--d-gym-fg); border-color:transparent;" : "background:var(--ui-card); color:var(--ui-muted); border-color:var(--ui-border);"}">${ex.kind === "cardio" ? "Ergo" : "Kraft"}</button>
                <button type="button" data-exdel="${ei}" class="text-xs px-1.5 py-1 cursor-pointer shrink-0" style="color:var(--d-danger);">✕</button>
              </div>

              <!-- Dynamische Anzeige der letzten absolvierten Werte (Kraft & Ergometer) -->
              ${lastHist && ((ex.kind === "strength" && lastHist.entry_type === "strength") || (ex.kind === "cardio" && lastHist.entry_type === "cardio")) ? `
                <div class="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs tabular-nums" style="background:color-mix(in srgb, var(--d-gym) 10%, var(--ui-card)); border:1px solid color-mix(in srgb, var(--d-gym) 25%, var(--ui-border));">
                  <span><strong style="color:var(--d-gym);">Letztes Mal (${fmtShortDate(lastHist.datum)}):</strong> ${esc(lastHist.summary)}</span>
                  <button type="button" data-copylast="${ei}" class="font-semibold underline cursor-pointer shrink-0" style="color:var(--ui-text);">Übernehmen</button>
                </div>
              ` : (ex.name ? `<div class="text-xs px-1" style="color:var(--ui-muted);">${ex.kind === "cardio" ? "Neues Ergometer – erster Eintrag setzt deine Baseline." : "Neue Übung – erster Eintrag setzt deine Baseline!"}</div>` : "")}

              ${ex.kind === "strength" ? `
                <div class="space-y-2">
                  ${ex.saetze.map((s, si) => `
                    <div class="flex items-center justify-between gap-1.5 p-1.5 rounded-xl border" style="${s.done ? "background:color-mix(in srgb, var(--d-football) 14%, var(--ui-card)); border-color:color-mix(in srgb, var(--d-football) 40%, var(--ui-border));" : "background:var(--ui-card); border-color:var(--ui-border);"}">
                      <div class="flex items-center gap-1">
                        <button type="button" data-step="wt:-2.5:${ei}:${si}" class="stepper-btn">−</button>
                        <div class="inline-flex items-center justify-center min-w-[54px]">
                          ${s.isAdded ? `<span class="text-xs font-bold">+</span>` : ""}
                          <input type="number" step="0.5" min="0" inputmode="decimal" data-wti="${ei}:${si}" value="${s.weight}" aria-label="Gewicht in kg" class="inline-num-input w-12 tabular-nums" />
                          <span class="text-xs" style="color:var(--ui-muted);">kg</span>
                        </div>
                        <button type="button" data-step="wt:2.5:${ei}:${si}" class="stepper-btn">+</button>
                      </div>
                      <div class="flex items-center gap-1">
                        <button type="button" data-step="rp:-1:${ei}:${si}" class="stepper-btn">−</button>
                        <div class="inline-flex items-center justify-center min-w-[36px]">
                          <input type="number" step="0.5" min="0.5" inputmode="decimal" data-rpi="${ei}:${si}" value="${s.reps}" aria-label="Wiederholungen" class="inline-num-input w-9 tabular-nums" />
                          <span class="text-xs" style="color:var(--ui-muted);">×</span>
                        </div>
                        <button type="button" data-step="rp:1:${ei}:${si}" class="stepper-btn">+</button>
                      </div>
                      <button type="button" data-done="${ei}:${si}" class="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold cursor-pointer" style="${s.done ? "background:var(--d-football); color:#fff;" : "background:var(--ui-subtle); color:var(--ui-muted); border:1px solid var(--ui-border);"}">✓</button>
                    </div>
                  `).join("")}
                  <div class="flex items-center justify-between pt-0.5">
                    <button type="button" data-addset="${ei}" class="text-xs font-semibold cursor-pointer" style="color:var(--d-club-blue);">+ Satz kopieren</button>
                    ${ex.saetze.length > 1 ? `<button type="button" data-rmset="${ei}" class="text-xs cursor-pointer" style="color:var(--ui-muted);">Letzten entfernen</button>` : ""}
                  </div>
                </div>
              ` : `
                <div class="space-y-2.5">
                  <!-- 1-Tap Ergometer-Typ Auswahl -->
                  <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <div class="flex flex-wrap gap-1">
                      ${ERGO_PRESETS.map(p => `
                        <button type="button" data-ergosub="${ei}:${p.sub}" class="px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition" style="${subType === p.sub ? "background:var(--d-gym); color:var(--d-gym-fg); border-color:transparent;" : "background:var(--ui-card); color:var(--ui-muted); border-color:var(--ui-border);"}">${p.label}</button>
                      `).join("")}
                    </div>
                    <div class="flex gap-1">
                      ${[10, 12, 15, 20].map(m => `<button type="button" data-ergodur="${ei}:${m}" class="px-2 py-0.5 rounded text-xs tabular-nums border cursor-pointer" style="background:var(--ui-card); color:var(--ui-muted); border-color:var(--ui-border);">${m}'</button>`).join("")}
                    </div>
                  </div>

                  <!-- Gerätespezifische Kennzahlen statt kg × Wdh. -->
                  ${subType === "stairmaster" ? `
                    <div class="grid grid-cols-3 gap-2">
                      <div>
                        <label class="block text-xs mb-1" style="color:var(--ui-muted);">Dauer</label>
                        <input data-cdur="${ei}" value="${esc(ex.dauer)}" placeholder="15:00 min" class="field-input text-xs tabular-nums text-center font-semibold" style="background:var(--ui-card);" />
                      </div>
                      <div>
                        <label class="block text-xs mb-1" style="color:var(--ui-muted);">Stufen</label>
                        <input data-csteps="${ei}" type="number" min="0" value="${esc(ex.steps)}" placeholder="750" class="field-input text-xs tabular-nums text-center font-semibold" style="background:var(--ui-card);" />
                      </div>
                      <div>
                        <label class="block text-xs mb-1" style="color:var(--ui-muted);">Level</label>
                        <input data-clevel="${ei}" type="number" min="1" max="25" value="${esc(ex.level)}" placeholder="8" class="field-input text-xs tabular-nums text-center font-semibold" style="background:var(--ui-card);" />
                      </div>
                    </div>
                  ` : subType === "rower" ? `
                    <div class="grid grid-cols-3 gap-2">
                      <div>
                        <label class="block text-xs mb-1" style="color:var(--ui-muted);">Dauer</label>
                        <input data-cdur="${ei}" value="${esc(ex.dauer)}" placeholder="12:00 min" class="field-input text-xs tabular-nums text-center font-semibold" style="background:var(--ui-card);" />
                      </div>
                      <div>
                        <label class="block text-xs mb-1" style="color:var(--ui-muted);">Distanz (m)</label>
                        <input data-cdist="${ei}" type="number" min="0" value="${esc(ex.distanz_m)}" placeholder="2800" class="field-input text-xs tabular-nums text-center font-semibold" style="background:var(--ui-card);" />
                      </div>
                      <div>
                        <label class="block text-xs mb-1" style="color:var(--ui-muted);">500m-Split</label>
                        <input data-csplit="${ei}" type="text" value="${esc(ex.split_500m)}" placeholder="2:05" class="field-input text-xs tabular-nums text-center font-semibold" style="background:var(--ui-card);" />
                      </div>
                    </div>
                  ` : `
                    <div class="grid grid-cols-3 gap-2">
                      <div>
                        <label class="block text-xs mb-1" style="color:var(--ui-muted);">Dauer</label>
                        <input data-cdur="${ei}" value="${esc(ex.dauer)}" placeholder="12:00 min" class="field-input text-xs tabular-nums text-center font-semibold" style="background:var(--ui-card);" />
                      </div>
                      <div>
                        <label class="block text-xs mb-1" style="color:var(--ui-muted);">Distanz (m)</label>
                        <input data-cdist="${ei}" type="number" min="0" value="${esc(ex.distanz_m)}" placeholder="2644" class="field-input text-xs tabular-nums text-center font-semibold" style="background:var(--ui-card);" />
                      </div>
                      <div>
                        <label class="block text-xs mb-1" style="color:var(--ui-muted);">Ø km/h</label>
                        <input data-cpace="${ei}" type="number" step="0.1" min="0" value="${esc(ex.pace_kmh)}" placeholder="13.2" class="field-input text-xs tabular-nums text-center font-semibold" style="background:var(--ui-card);" />
                      </div>
                    </div>
                  `}
                </div>
              `}
            </div>
          `;
        }).join("")}
      </div>

      <div class="flex flex-wrap gap-2">
        <button type="button" id="lg-add-ex" class="btn-secondary flex-1 py-2.5 text-xs cursor-pointer">+ Kraftübung</button>
        <button type="button" id="lg-add-ergo" class="btn-secondary flex-1 py-2.5 text-xs cursor-pointer">+ Ergometer</button>
        <button type="button" id="lg-timer-90" class="btn-secondary px-3 py-2.5 text-xs cursor-pointer">90s Pause</button>
      </div>

      <input id="lg-note" type="text" value="${esc(g.notiz || "")}" placeholder="Notiz zum Workout (optional, z. B. Tagesform, Pause...)" class="field-input text-xs" />

      <button type="button" id="lg-save" class="w-full py-3.5 rounded-xl text-sm font-bold cursor-pointer" style="background:var(--d-gym); color:var(--d-gym-fg);">Workout speichern &amp; einordnen</button>
    `;

    const syncTop = () => {
      g.fokus = document.getElementById("lg-fokus")?.value || g.fokus;
      g.datum = document.getElementById("lg-date")?.value || g.datum;
      g.notiz = document.getElementById("lg-note")?.value ?? g.notiz;
      sheetBody.querySelectorAll("[data-exn]").forEach(el => { g.exercises[Number(el.dataset.exn)].name = el.value; });
      sheetBody.querySelectorAll("[data-wti]").forEach(el => {
        const [ei, si] = el.dataset.wti.split(":").map(Number);
        const val = parseFloat(el.value);
        if (!Number.isNaN(val)) g.exercises[ei].saetze[si].weight = Math.max(0, Number(val.toFixed(1)));
      });
      sheetBody.querySelectorAll("[data-rpi]").forEach(el => {
        const [ei, si] = el.dataset.rpi.split(":").map(Number);
        const val = parseFloat(el.value);
        if (!Number.isNaN(val)) g.exercises[ei].saetze[si].reps = Math.max(0.5, Number(val.toFixed(1)));
      });
      sheetBody.querySelectorAll("[data-cdur]").forEach(el => { g.exercises[Number(el.dataset.cdur)].dauer = el.value; });
      sheetBody.querySelectorAll("[data-cdist]").forEach(el => { g.exercises[Number(el.dataset.cdist)].distanz_m = el.value; });
      sheetBody.querySelectorAll("[data-cpace]").forEach(el => { g.exercises[Number(el.dataset.cpace)].pace_kmh = el.value; });
      sheetBody.querySelectorAll("[data-csplit]").forEach(el => { g.exercises[Number(el.dataset.csplit)].split_500m = el.value; });
      sheetBody.querySelectorAll("[data-csteps]").forEach(el => { g.exercises[Number(el.dataset.csteps)].steps = el.value; });
      sheetBody.querySelectorAll("[data-clevel]").forEach(el => { g.exercises[Number(el.dataset.clevel)].level = el.value; });
    };

    // Re-render live when user picks/changes an exercise name (auto-switches Ergometer mode!)
    sheetBody.querySelectorAll("[data-exn]").forEach(el => el.addEventListener("change", () => {
      syncTop();
      const ei = Number(el.dataset.exn);
      const ex = g.exercises[ei];
      if (isErgometerName(ex.name)) {
        ex.kind = "cardio";
        ex.cardio_subtype = inferErgometerType(ex.name);
        if (!ex.dauer) ex.dauer = "12:00 min";
      }
      renderSheet();
    }));
    sheetBody.querySelectorAll("[data-extype]").forEach(b => b.addEventListener("click", () => {
      syncTop();
      const ex = g.exercises[Number(b.dataset.extype)];
      if (ex.kind === "cardio") {
        ex.kind = "strength";
        if (!ex.saetze || !ex.saetze.length) ex.saetze = [{ reps: 10, weight: 50, isAdded: false, done: false }, { reps: 10, weight: 50, isAdded: false, done: false }, { reps: 10, weight: 50, isAdded: false, done: false }];
      } else {
        ex.kind = "cardio";
        ex.cardio_subtype = inferErgometerType(ex.name);
        if (!ex.dauer) ex.dauer = "12:00 min";
      }
      renderSheet();
    }));
    sheetBody.querySelectorAll("[data-ergosub]").forEach(b => b.addEventListener("click", () => {
      syncTop();
      const [eiStr, sub] = b.dataset.ergosub.split(":");
      const ex = g.exercises[Number(eiStr)];
      const preset = ERGO_PRESETS.find(p => p.sub === sub);
      ex.cardio_subtype = sub;
      if (preset && (!ex.name.trim() || ERGO_DEFAULT_NAMES.includes(ex.name.trim().toLowerCase()))) {
        ex.name = preset.defaultName;
      }
      renderSheet();
    }));
    sheetBody.querySelectorAll("[data-ergodur]").forEach(b => b.addEventListener("click", () => {
      syncTop();
      const [eiStr, mins] = b.dataset.ergodur.split(":");
      g.exercises[Number(eiStr)].dauer = `${mins}:00 min`;
      renderSheet();
    }));
    sheetBody.querySelectorAll("[data-copylast]").forEach(b => b.addEventListener("click", () => {
      syncTop();
      const ei = Number(b.dataset.copylast);
      const ex = g.exercises[ei];
      const hist = getLastExerciseHistory(ex.name, state.editing?.id || null);
      if (!hist) return;
      if (hist.entry_type === "cardio" && ex.kind === "cardio") {
        const r = hist.raw || {};
        ex.cardio_subtype = r.cardio_subtype || inferErgometerType(ex.name);
        ex.dauer = r.dauer || "12:00 min";
        ex.distanz_m = r.distanz_m ?? "";
        ex.pace_kmh = r.pace_kmh ?? "";
        ex.split_500m = r.split_500m || "";
        ex.steps = r.steps ?? "";
        ex.floors = r.floors ?? "";
        ex.level = r.level ?? "";
        renderSheet();
      } else if (hist.sets_parsed) {
        ex.saetze = hist.sets_parsed.map(s => ({ ...s, done: false }));
        renderSheet();
      }
    }));
    sheetBody.querySelectorAll("[data-tpl]").forEach(b => b.addEventListener("click", () => {
      const t = templates[Number(b.dataset.tpl)];
      g.fokus = t.fokus;
      g.exercises = t.uebungen.map(u => toDraftGymExercise(u, false));
      renderSheet();
    }));
    sheetBody.querySelectorAll("[data-step]").forEach(b => b.addEventListener("click", () => {
      syncTop(); const [kind, d, ei, si] = b.dataset.step.split(":");
      const s = g.exercises[Number(ei)].saetze[Number(si)];
      if (kind === "wt") s.weight = Math.max(0, Number((s.weight + parseFloat(d)).toFixed(1)));
      else s.reps = Math.max(1, Number((s.reps + parseFloat(d)).toFixed(1)));
      renderSheet();
    }));
    sheetBody.querySelectorAll("[data-done]").forEach(b => b.addEventListener("click", () => {
      syncTop(); const [ei, si] = b.dataset.done.split(":").map(Number);
      g.exercises[ei].saetze[si].done = !g.exercises[ei].saetze[si].done;
      if (g.exercises[ei].saetze[si].done) startRestTimer(90);
      renderSheet();
    }));
    sheetBody.querySelectorAll("[data-addset]").forEach(b => b.addEventListener("click", () => {
      syncTop(); const ex = g.exercises[Number(b.dataset.addset)];
      const prev = ex.saetze[ex.saetze.length - 1] || { reps: 10, weight: 50, isAdded: false };
      ex.saetze.push({ reps: prev.reps, weight: prev.weight, isAdded: prev.isAdded, done: false });
      renderSheet();
    }));
    sheetBody.querySelectorAll("[data-rmset]").forEach(b => b.addEventListener("click", () => { syncTop(); g.exercises[Number(b.dataset.rmset)].saetze.pop(); renderSheet(); }));
    sheetBody.querySelectorAll("[data-exdel]").forEach(b => b.addEventListener("click", () => { syncTop(); g.exercises.splice(Number(b.dataset.exdel), 1); renderSheet(); }));
    document.getElementById("lg-add-ex").addEventListener("click", () => {
      syncTop(); g.exercises.push({ kind: "strength", name: "", saetze: [{ reps: 10, weight: 50, isAdded: false, done: false }, { reps: 10, weight: 50, isAdded: false, done: false }, { reps: 10, weight: 50, isAdded: false, done: false }] });
      renderSheet();
    });
    document.getElementById("lg-add-ergo").addEventListener("click", () => {
      syncTop();
      g.exercises.push({
        kind: "cardio", cardio_subtype: "rower", name: "Ruder-Ergometer",
        dauer: "12:00 min", distanz_m: "", pace_kmh: "", split_500m: "", steps: "", floors: "", level: ""
      });
      renderSheet();
    });
    document.getElementById("lg-timer-90").addEventListener("click", () => startRestTimer(90));
    document.getElementById("lg-save").addEventListener("click", async () => {
      syncTop();
      const uebungen = g.exercises.filter(x => x.name.trim()).map(x => x.kind === "cardio"
        ? {
            entry_type: "cardio",
            cardio_subtype: x.cardio_subtype || inferErgometerType(x.name),
            name: x.name.trim(),
            dauer: x.dauer || "12:00 min",
            distanz_m: x.distanz_m !== "" && x.distanz_m != null ? Number(x.distanz_m) : null,
            pace_kmh: x.pace_kmh !== "" && x.pace_kmh != null ? Number(x.pace_kmh) : null,
            split_500m: x.split_500m ? String(x.split_500m).trim() : null,
            steps: x.steps !== "" && x.steps != null ? Number(x.steps) : null,
            floors: x.floors !== "" && x.floors != null ? Number(x.floors) : null,
            level: x.level !== "" && x.level != null ? Number(x.level) : null
          }
        : { entry_type: "strength", name: x.name.trim(), saetze: x.saetze.map(s => `${s.reps}x ${s.isAdded ? "+" : ""}${s.weight}kg`) }
      );
      if (!uebungen.length) return showToast("Mindestens eine Übung eintragen");
      const rec = normalizeGymRecord({ datum: g.datum, fokus: g.fokus, notiz: g.notiz, uebungen }, state.editing?.id || uid());
      if (state.editing) state.db.gymWorkouts[state.db.gymWorkouts.findIndex(x => x.id === state.editing.id)] = rec;
      else state.db.gymWorkouts.push(rec);
      markDataChanged();
      await persist(); closeQuickLog(); render(); enqueueBackgroundAnalysis("gym", rec.id);
    });
    return;
  }

  // --- LIVE CINDY TRACKER ---
  if (state.sheetMode === "cindy") {
    const c = state.cindyLive;
    const lastC = [...state.db.otherTrainings].filter(o => o.typ.toLowerCase().includes("cindy") && o.id !== state.editing?.id).sort((a, b) => b.datum.localeCompare(a.datum))[0];
    sheetTitle.textContent = "Cindy · 20 min AMRAP";
    const pull = Math.round(c.rounds * 5), push = Math.round(c.rounds * 10), sq = Math.round(c.rounds * 15);
    sheetBody.innerHTML = `
      ${lastC ? `
        <div class="px-3 py-2 rounded-xl text-xs tabular-nums" style="background:color-mix(in srgb, var(--d-gym) 10%, var(--ui-subtle)); border:1px solid color-mix(in srgb, var(--d-gym) 25%, var(--ui-border));">
          <strong style="color:var(--d-gym);">Letztes Mal (${fmtShortDate(lastC.datum)}):</strong> ${lastC.rounds} Runden (${lastC.total_reps || 300} Wdh. · ${esc(lastC.scaling || "mit Band")})
        </div>
      ` : ""}
      <div class="tint-gym border rounded-2xl p-4 text-center space-y-3">
        <div class="text-xs font-semibold" style="color:var(--ui-muted);">5 Klimmzüge · 10 Liegestütze · 15 Kniebeugen</div>
        <div id="cindy-clock" class="text-4xl font-bold tabular-nums">${fmtPace(c.secondsLeft)}</div>
        <div class="flex justify-center gap-2">
          <button type="button" id="cindy-toggle-timer" class="btn-secondary px-4 py-2 text-xs cursor-pointer">${c.running ? "Pause" : "Timer starten"}</button>
          <button type="button" id="cindy-reset-timer" class="btn-secondary px-3 py-2 text-xs cursor-pointer">20:00</button>
        </div>
      </div>

      <div class="ui-subtle rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between text-xs" style="color:var(--ui-muted);">
          <span>Runden</span>
          <span class="tabular-nums">${pull} KZ · ${push} LS · ${sq} KB</span>
        </div>
        <div class="flex items-center justify-between gap-3">
          <button type="button" id="cindy-minus" class="stepper-btn w-14 h-14 text-2xl">−</button>
          <div class="text-center">
            <div class="text-4xl font-bold tabular-nums">${c.rounds}</div>
            <div class="text-xs tabular-nums" style="color:var(--ui-muted);">${pull + push + sq} Wdh.</div>
          </div>
          <button type="button" id="cindy-plus" class="w-28 h-14 rounded-xl text-base font-bold cursor-pointer" style="background:var(--d-gym); color:var(--d-gym-fg);">+1 Runde</button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-1.5">
        ${["Klimmzüge mit Band", "Leichteres Band", "Gemischt (Band/Frei)", "Ohne Band (RX)"].map(sc => `
          <button type="button" data-sc="${esc(sc)}" class="px-3 py-2 rounded-xl text-xs border cursor-pointer" style="${c.scaling === sc ? "background:var(--d-gym); color:var(--d-gym-fg); border-color:transparent; font-weight:600;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">${esc(sc)}</button>
        `).join("")}
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <input id="cindy-date" type="date" value="${esc(c.datum)}" class="field-input text-xs tabular-nums" />
        <input id="cindy-note" type="text" value="${esc(c.notiz)}" placeholder="Notiz (opt.)" class="field-input text-xs" />
      </div>

      <button type="button" id="cindy-save" class="w-full py-3.5 rounded-xl text-sm font-bold cursor-pointer" style="background:var(--d-gym); color:var(--d-gym-fg);">Cindy speichern (${c.rounds} Runden)</button>
    `;

    document.getElementById("cindy-toggle-timer").addEventListener("click", () => {
      if (c.running) {
        syncActiveTimers();
        clearInterval(c.intervalId); c.intervalId = null; c.endAt = 0; c.running = false;
        releaseWakeLock();
      } else {
        if (c.secondsLeft <= 0) c.secondsLeft = 1200;
        c.running = true;
        c.endAt = Date.now() + c.secondsLeft * 1000;
        acquireWakeLock();
        c.intervalId = setInterval(syncActiveTimers, 500);
      }
      renderSheet();
    });
    document.getElementById("cindy-reset-timer").addEventListener("click", () => {
      if (c.intervalId) clearInterval(c.intervalId);
      c.intervalId = null; c.endAt = 0; c.running = false; c.secondsLeft = 1200;
      releaseWakeLock();
      renderSheet();
    });
    document.getElementById("cindy-minus").addEventListener("click", () => { c.rounds = Math.max(0, Number((c.rounds - 0.5).toFixed(1))); renderSheet(); });
    document.getElementById("cindy-plus").addEventListener("click", () => { c.rounds = Number((c.rounds + 1).toFixed(1)); renderSheet(); });
    sheetBody.querySelectorAll("[data-sc]").forEach(b => b.addEventListener("click", () => { c.scaling = b.dataset.sc; renderSheet(); }));
    document.getElementById("cindy-date").addEventListener("change", e => { c.datum = e.target.value; });
    document.getElementById("cindy-note").addEventListener("input", e => { c.notiz = e.target.value; });
    document.getElementById("cindy-save").addEventListener("click", async () => {
      if (c.rounds <= 0) return showToast("Mindestens 1 Runde tippen");
      const rec = normalizeOtherRecord({ datum: c.datum, typ: "Cindy (20 min AMRAP)", category: "athletic", dauer_min: 20, rounds: c.rounds, scaling: c.scaling, rpe: 8, notiz: c.notiz }, state.editing?.id || uid());
      if (state.editing) state.db.otherTrainings[state.db.otherTrainings.findIndex(o => o.id === state.editing.id)] = rec;
      else state.db.otherTrainings.push(rec);
      markDataChanged();
      await persist(); closeQuickLog(); render(); enqueueBackgroundAnalysis("other", rec.id);
    });
    return;
  }

  // --- SONSTIGE TRAININGSART / MOBILITY ---
  if (state.sheetMode === "other") {
    const o = state.draftOther;
    const quickTypes = state.db.trainingTypes.filter(t => t.category !== "running" && t.category !== "football" && !t.name.toLowerCase().includes("cindy"));
    sheetTitle.textContent = state.editing ? "Training bearbeiten" : "Sonstiges Training";
    sheetBody.innerHTML = `
      ${quickTypes.length ? `
        <div class="flex flex-wrap gap-1.5">
          ${quickTypes.slice(0, 6).map(t => `
            <button type="button" data-ott="${esc(t.name)}" class="px-2.5 py-1 rounded-full text-xs border cursor-pointer" style="${o.typ === t.name ? "background:var(--d-club-blue); color:#fff; border-color:transparent; font-weight:600;" : "background:var(--ui-subtle); color:var(--ui-text); border-color:var(--ui-border);"}">${esc(t.name)}</button>
          `).join("")}
        </div>
      ` : ""}
      <form id="ql-other" class="space-y-3.5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label class="block text-xs mb-1" style="color:var(--ui-muted);">Trainingsart *</label>
            <input id="qo-typ" list="other-type-datalist" required value="${esc(o.typ)}" placeholder="z. B. Mobility, Radfahren, Schwimmen" class="field-input text-xs" />
          </div>
          <div>
            <label class="block text-xs mb-1" style="color:var(--ui-muted);">Kategorie</label>
            <select id="qo-cat" class="field-input text-xs">
              ${TRAINING_CATEGORIES.filter(c => c.id !== "running" && c.id !== "football").map(c => `<option value="${c.id}" ${o.category === c.id ? "selected" : ""}>${esc(c.label)}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <div>
            <label class="block text-xs mb-1" style="color:var(--ui-muted);">Dauer (min)</label>
            <input id="qo-dur" type="number" min="1" required value="${esc(o.dauer_min)}" class="field-input text-xs tabular-nums text-center font-bold" />
          </div>
          <div>
            <label class="block text-xs mb-1" style="color:var(--ui-muted);">RPE (1–10)</label>
            <input id="qo-rpe" type="number" min="1" max="10" value="${esc(o.rpe)}" class="field-input text-xs tabular-nums text-center font-bold" />
          </div>
          <div>
            <label class="block text-xs mb-1" style="color:var(--ui-muted);">Datum</label>
            <input id="qo-dt" type="date" required value="${esc(o.datum)}" class="field-input text-xs tabular-nums" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block text-xs mb-1" style="color:var(--ui-muted);">Distanz km (opt.)</label>
            <input id="qo-dist" type="number" step="0.1" min="0" value="${esc(o.distanz_km)}" placeholder="–" class="field-input text-xs tabular-nums" />
          </div>
          <div>
            <label class="block text-xs mb-1" style="color:var(--ui-muted);">Ø Puls (opt.)</label>
            <input id="qo-hr" type="number" min="40" max="220" value="${esc(o.puls_avg_bpm)}" placeholder="–" class="field-input text-xs tabular-nums" />
          </div>
        </div>
        <input id="qo-nt" type="text" value="${esc(o.notiz)}" placeholder="Notiz (optional)" class="field-input text-xs" />
        <button type="submit" class="btn-action w-full py-3.5 text-sm cursor-pointer">Training speichern</button>
      </form>
    `;

    const syncO = () => {
      o.typ = document.getElementById("qo-typ")?.value || "";
      o.category = document.getElementById("qo-cat")?.value || "custom";
      o.dauer_min = Number(document.getElementById("qo-dur")?.value) || 30;
      o.rpe = Number(document.getElementById("qo-rpe")?.value) || 6;
      o.datum = document.getElementById("qo-dt")?.value || todayISO();
      o.distanz_km = document.getElementById("qo-dist")?.value || "";
      o.puls_avg_bpm = document.getElementById("qo-hr")?.value || "";
      o.notiz = document.getElementById("qo-nt")?.value || "";
    };

    sheetBody.querySelectorAll("[data-ott]").forEach(b => b.addEventListener("click", () => {
      syncO();
      const tt = state.db.trainingTypes.find(t => t.name === b.dataset.ott);
      o.typ = b.dataset.ott;
      if (tt) {
        o.category = tt.category || "custom";
        o.dauer_min = tt.default_duration_min || 30;
        if (tt.category === "mobility") o.rpe = 4;
      }
      renderSheet();
    }));

    document.getElementById("ql-other").addEventListener("submit", async e => {
      e.preventDefault(); syncO();
      if (!o.typ.trim()) return showToast("Trainingsart fehlt");
      const rec = normalizeOtherRecord({
        datum: o.datum, typ: o.typ.trim(), category: o.category,
        dauer_min: o.dauer_min, rpe: o.rpe,
        distanz_km: o.distanz_km !== "" ? Number(o.distanz_km) : null,
        puls_avg_bpm: o.puls_avg_bpm !== "" ? Number(o.puls_avg_bpm) : null,
        notiz: o.notiz
      }, state.editing?.id || uid());
      if (state.editing) state.db.otherTrainings[state.db.otherTrainings.findIndex(x => x.id === state.editing.id)] = rec;
      else state.db.otherTrainings.push(rec);
      markDataChanged();
      await persist(); closeQuickLog(); render(); enqueueBackgroundAnalysis("other", rec.id);
    });
  }
}

function wireEditDelete(root) {
  root.querySelectorAll(".btn-edit-entry").forEach(b => b.addEventListener("click", () => {
    const cat = b.dataset.editCat, id = Number(b.dataset.editId);
    if (cat === "other") {
      const o = state.db.otherTrainings.find(x => x.id === id);
      if (o?.typ.toLowerCase().includes("cindy")) openQuickLog("cindy", { cat, id });
      else if (o?.football_subtype === "match") openQuickLog("football_match", { cat, id });
      else if (o?.football_subtype === "training" || o?.category === "football") openQuickLog("football_training", { cat, id });
      else openQuickLog("other", { cat, id });
    } else {
      openQuickLog(cat, { cat, id });
    }
  }));
  root.querySelectorAll(".btn-del-entry").forEach(b => b.addEventListener("click", async () => {
    if (b.dataset.armed !== "true") {
      b.dataset.armed = "true"; const orig = b.textContent; b.textContent = "Wirklich?";
      setTimeout(() => { if (b.isConnected && b.dataset.armed === "true") { b.dataset.armed = "false"; b.textContent = orig; } }, 3000);
      return;
    }
    const cat = b.dataset.delCat, id = Number(b.dataset.delId);
    if (cat === "run") state.db.runs = state.db.runs.filter(r => r.id !== id);
    else if (cat === "gym") state.db.gymWorkouts = state.db.gymWorkouts.filter(g => g.id !== id);
    else state.db.otherTrainings = state.db.otherTrainings.filter(o => o.id !== id);
    state.db.insights = state.db.insights.filter(i => !(i.source_type === cat && i.source_id === id));
    markDataChanged();
    await persist(); showToast("Gelöscht"); render();
  }));
}

// =========================================================================
// 12. JSON SYNC (1-Tap Preview, Merge/Replace, Web Share) & BOOT
// =========================================================================
const syncModal = document.getElementById("sync-modal");
const syncText = document.getElementById("sync-json-textarea");
const syncErr = document.getElementById("sync-error");
const syncPreview = document.getElementById("sync-preview");
const syncStatusBar = document.getElementById("sync-status-bar");
const shareJsonBtn = document.getElementById("btn-share-json");

function buildExportJson() {
  const totalKm = state.db.runs.reduce((a, r) => a + r.distanz_km, 0);
  const customExercises = state.db.exercises
    .filter(e => e.is_custom)
    .map(e => ({ name: e.name, family: e.family, muscle_group: e.muscle_group, tracking_type: e.tracking_type, stability_relevant: e.stability_relevant, notes: e.notes || "" }));
  const customTypes = state.db.trainingTypes
    .filter(t => t.is_custom && !t.name.toLowerCase().includes("cindy"))
    .map(t => ({ name: t.name, category: t.category, default_duration_min: t.default_duration_min, tracks_distance: t.tracks_distance, leg_load_factor: t.leg_load_factor, description: t.description || "" }));

  const out = {
    profil: { ...state.db.profile, metriken_aktuell: { garmin_vo2max: state.db.profile.garmin_vo2max, lauf_gesamt_km: Number(totalKm.toFixed(2)), lauf_anzahl: state.db.runs.length, gym_anzahl_dokumentiert: state.db.gymWorkouts.length } },
    laufeinheiten: [...state.db.runs].sort((a, b) => a.datum.localeCompare(b.datum)).map(r => {
      const obj = { datum: r.datum, typ: r.typ, mit_hund: Boolean(r.mit_hund), distanz_km: r.distanz_km, zeit: r.zeit, pace_min_km: r.pace_min_km, puls_avg_bpm: r.puls_avg_bpm, hoehenmeter_aufstieg: r.hoehenmeter_aufstieg };
      if (r.run_kind) obj.run_kind = r.run_kind;
      if (r.surface) obj.surface = r.surface;
      if (r.pico_free) obj.pico_free = true;
      if (r.structure) obj.structure = r.structure;
      if (r.vo2max != null) obj.vo2max = r.vo2max;
      if (r.notiz) obj.notiz = r.notiz;
      return obj;
    }),
    gym_workouts: [...state.db.gymWorkouts].sort((a, b) => a.datum.localeCompare(b.datum)).map(g => {
      const obj = {
        datum: g.datum, fokus: g.fokus,
        uebungen: g.uebungen.map(u => u.entry_type === "cardio"
          ? { name: u.name, cardio_subtype: u.cardio_subtype, dauer: u.dauer, distanz_m: u.distanz_m, pace_kmh: u.pace_kmh, split_500m: u.split_500m, steps: u.steps, floors: u.floors, level: u.level }
          : { name: u.name, saetze: u.saetze })
      };
      if (g.notiz) obj.notiz = g.notiz;
      return obj;
    }),
    weitere_trainings: [...state.db.otherTrainings].sort((a, b) => a.datum.localeCompare(b.datum)).map(o => {
      const obj = { datum: o.datum, typ: o.typ, category: o.category, dauer_min: o.dauer_min, rpe: o.rpe };
      if (o.football_subtype) obj.football_subtype = o.football_subtype;
      if (o.rounds != null) obj.rounds = o.rounds;
      if (o.scaling) obj.scaling = o.scaling;
      if (o.intensity != null) obj.intensity = o.intensity;
      if (o.feeling) obj.feeling = o.feeling;
      if (o.opponent) obj.opponent = o.opponent;
      if (o.opponent_rank) obj.opponent_rank = o.opponent_rank;
      if (o.minutes_played != null) obj.minutes_played = o.minutes_played;
      if (o.goals != null) obj.goals = o.goals;
      if (o.assists != null) obj.assists = o.assists;
      if (o.opponent_rating) obj.opponent_rating = o.opponent_rating;
      if (o.own_rating) obj.own_rating = o.own_rating;
      if (o.puls_avg_bpm != null) obj.puls_avg_bpm = o.puls_avg_bpm;
      if (o.distanz_km != null) obj.distanz_km = o.distanz_km;
      if (o.notiz) obj.notiz = o.notiz;
      return obj;
    })
  };
  if (customExercises.length || customTypes.length) {
    out.katalog = { uebungen: customExercises, trainingsarten: customTypes };
  }
  return out;
}

function renderSyncStatus() {
  if (!syncStatusBar) return;
  const meta = state.backupMeta || {};
  const lastStr = meta.lastBackupAt ? `Letztes Backup: ${fmtDate(meta.lastBackupAt)}` : "Noch kein Backup exportiert";
  const pending = meta.changesSinceBackup || 0;
  syncStatusBar.innerHTML = `
    <span>${esc(lastStr)}</span>
    <span class="font-semibold" style="color:${pending > 0 ? "var(--d-gym)" : "var(--d-football)"};">${pending > 0 ? `${pending} ungesicherte Änderung${pending === 1 ? "" : "en"}` : "Alles gesichert"}</span>
  `;
}

function canShareJsonFile() {
  try {
    if (!navigator.share || !navigator.canShare) return false;
    const testFile = new File(["{}"], "test.json", { type: "application/json" });
    return navigator.canShare({ files: [testFile] });
  } catch (_) { return false; }
}

function openSyncModal() {
  syncText.value = JSON.stringify(buildExportJson(), null, 2);
  syncErr.classList.add("hidden");
  syncPreview.classList.add("hidden");
  syncPreview.innerHTML = "";
  renderSyncStatus();
  if (shareJsonBtn) shareJsonBtn.classList.toggle("hidden", !canShareJsonFile());
  syncModal.classList.remove("hidden");
  syncModal.classList.add("flex");
}
function closeSyncModal() { syncModal.classList.add("hidden"); syncModal.classList.remove("flex"); }

function runKey(r) { return `${r.datum}|${Number(r.distanz_km || 0).toFixed(2)}|${String(r.zeit || "").trim()}|${String(r.typ || "").trim().toLowerCase()}`; }
function gymKey(g) { return `${g.datum}|${String(g.fokus || "").trim().toLowerCase()}|${(g.uebungen || []).length}`; }
function otherKey(o) { return `${o.datum}|${String(o.typ || "").trim().toLowerCase()}|${o.dauer_min || 0}|${String(o.opponent || "").trim().toLowerCase()}|${o.rounds ?? ""}`; }

async function applyJsonFromText(mode = "replace") {
  try {
    const p = JSON.parse(syncText.value);
    if (!Array.isArray(p.laufeinheiten) || !Array.isArray(p.gym_workouts)) throw new Error("laufeinheiten & gym_workouts erforderlich.");

    if (p.profil && typeof p.profil === "object") {
      const incoming = { ...p.profil };
      delete incoming.metriken_aktuell;
      if (incoming.club_logo_uri === "[CUSTOM_UPLOADED]") delete incoming.club_logo_uri;
      state.db.profile = { ...state.db.profile, ...incoming };
    }

    if (p.katalog && typeof p.katalog === "object") {
      (p.katalog.uebungen || []).forEach(e => ensureExerciseInCatalog(e.name, { ...e, is_custom: true }));
      (p.katalog.trainingsarten || []).forEach(t => ensureTrainingTypeInCatalog(t.name, { ...t, is_custom: true }));
    }

    const incomingRuns = p.laufeinheiten.map(r => normalizeRunRecord(r));
    const incomingGyms = p.gym_workouts.map(g => normalizeGymRecord(g));
    const incomingOthers = Array.isArray(p.weitere_trainings) ? p.weitere_trainings.map(o => normalizeOtherRecord(o)) : [];

    let addedRuns = incomingRuns.length, addedGyms = incomingGyms.length, addedOthers = incomingOthers.length;

    if (mode === "merge") {
      const rSet = new Set(state.db.runs.map(runKey));
      const gSet = new Set(state.db.gymWorkouts.map(gymKey));
      const oSet = new Set(state.db.otherTrainings.map(otherKey));
      const newRuns = incomingRuns.filter(r => !rSet.has(runKey(r)));
      const newGyms = incomingGyms.filter(g => !gSet.has(gymKey(g)));
      const newOthers = incomingOthers.filter(o => !oSet.has(otherKey(o)));
      state.db.runs.push(...newRuns);
      state.db.gymWorkouts.push(...newGyms);
      state.db.otherTrainings.push(...newOthers);
      addedRuns = newRuns.length; addedGyms = newGyms.length; addedOthers = newOthers.length;
    } else {
      state.db.runs = incomingRuns;
      state.db.gymWorkouts = incomingGyms;
      state.db.otherTrainings = incomingOthers;
    }

    state.db.insights = [];
    migrateExistingData(false);
    bootstrapHistoricalAnalysis();
    markBackupCompleted();
    await persist();
    closeSyncModal();
    render();
    showToast(
      mode === "merge" ? "Backup zusammengeführt" : "Backup importiert",
      mode === "merge"
        ? `Neu hinzugefügt: ${addedRuns} Läufe · ${addedGyms} Gym · ${addedOthers} Weitere`
        : `${state.db.runs.length} Läufe · ${state.db.gymWorkouts.length} Gym · ${state.db.otherTrainings.length} Weitere`
    );
  } catch (err) {
    syncErr.textContent = err.message;
    syncErr.classList.remove("hidden");
  }
}

document.getElementById("btn-close-sync").addEventListener("click", closeSyncModal);
document.getElementById("btn-cancel-sync").addEventListener("click", closeSyncModal);
document.getElementById("btn-copy-json").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(syncText.value); } catch (_) { syncText.select(); document.execCommand("copy"); }
  markBackupCompleted(); renderSyncStatus(); render(); showToast("JSON kopiert");
});
document.getElementById("btn-download-json").addEventListener("click", () => {
  const filename = `flix-trainingsdaten-backup-${todayISO()}.json`;
  const u = URL.createObjectURL(new Blob([syncText.value], { type: "application/json" }));
  const a = document.createElement("a"); a.href = u; a.download = filename; a.click(); URL.revokeObjectURL(u);
  markBackupCompleted(); renderSyncStatus(); render(); showToast("Backup heruntergeladen", filename);
});
if (shareJsonBtn) {
  shareJsonBtn.addEventListener("click", async () => {
    try {
      const filename = `flix-trainingsdaten-backup-${todayISO()}.json`;
      const file = new File([syncText.value], filename, { type: "application/json" });
      await navigator.share({ title: "Trainings-Logbuch Backup", files: [file] });
      markBackupCompleted(); renderSyncStatus(); render(); showToast("Backup geteilt", filename);
    } catch (err) {
      if (err?.name !== "AbortError") showToast("Teilen nicht möglich", "Nutze stattdessen Download oder Kopieren.");
    }
  });
}
document.getElementById("input-upload-json").addEventListener("change", e => {
  const f = e.target.files?.[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    syncText.value = String(r.result || "");
    syncErr.classList.add("hidden");
    try {
      const p = JSON.parse(syncText.value);
      if (!Array.isArray(p.laufeinheiten) || !Array.isArray(p.gym_workouts)) throw new Error("laufeinheiten & gym_workouts erforderlich.");
      const otherCount = Array.isArray(p.weitere_trainings) ? p.weitere_trainings.length : 0;
      const club = p.profil?.club_name ? ` · ${esc(p.profil.club_name)}` : "";
      syncPreview.innerHTML = `
        <div class="font-semibold">Datei geladen: ${esc(f.name)}</div>
        <div style="color:var(--ui-muted);">${p.laufeinheiten.length} Läufe · ${p.gym_workouts.length} Gym · ${otherCount} Weitere${club}</div>
        <div class="flex flex-wrap gap-2 pt-1">
          <button type="button" id="btn-prev-replace" class="btn-action px-3 py-1.5 text-xs cursor-pointer">Jetzt importieren (Ersetzen)</button>
          <button type="button" id="btn-prev-merge" class="btn-secondary px-3 py-1.5 text-xs cursor-pointer">Nur neue zusammenführen</button>
        </div>
      `;
      syncPreview.classList.remove("hidden");
      document.getElementById("btn-prev-replace").addEventListener("click", () => applyJsonFromText("replace"));
      document.getElementById("btn-prev-merge").addEventListener("click", () => applyJsonFromText("merge"));
    } catch (err) {
      syncPreview.classList.add("hidden");
      syncErr.textContent = `Ungültige JSON-Datei: ${err.message}`;
      syncErr.classList.remove("hidden");
    }
  };
  r.readAsText(f);
  e.target.value = "";
});
document.getElementById("btn-apply-json").addEventListener("click", () => applyJsonFromText("replace"));
document.getElementById("btn-merge-json").addEventListener("click", () => applyJsonFromText("merge"));
const rBtn = document.getElementById("btn-reset-data");
rBtn.addEventListener("click", async () => {
  if (rBtn.dataset.armed !== "true") { rBtn.dataset.armed = "true"; rBtn.textContent = "Wirklich?"; setTimeout(() => { rBtn.dataset.armed = "false"; rBtn.textContent = "Zurücksetzen"; }, 3000); return; }
  rBtn.dataset.armed = "false"; rBtn.textContent = "Zurücksetzen";
  buildSeedDatabase(); await persist(); syncText.value = JSON.stringify(buildExportJson(), null, 2); syncPreview.classList.add("hidden"); render(); showToast("Zurückgesetzt");
});

// VO2max Quick-Edit Modal
const vo2Modal = document.getElementById("vo2-modal");
const vo2Body = document.getElementById("vo2-modal-body");
let draftVo2 = { value: 54, datum: todayISO() };

function openVo2Modal() {
  draftVo2 = { value: Number(state.db.profile?.garmin_vo2max) || 54, datum: todayISO() };
  renderVo2Modal();
  vo2Modal.classList.remove("hidden");
  vo2Modal.classList.add("flex");
}
function closeVo2Modal() {
  vo2Modal.classList.add("hidden");
  vo2Modal.classList.remove("flex");
}
function renderVo2Modal() {
  const hist = [...(state.db.profile?.vo2max_history || [])].sort((a, b) => b.datum.localeCompare(a.datum));
  vo2Body.innerHTML = `
    <div class="ui-subtle rounded-2xl p-4 space-y-3 text-center">
      <div class="text-xs font-semibold" style="color:var(--ui-muted);">Aktueller Garmin VO₂max</div>
      <div class="flex items-center justify-center gap-3">
        <button type="button" id="vo2-minus" class="stepper-btn w-12 h-12 text-xl">−</button>
        <input id="vo2-val" type="number" min="20" max="95" value="${draftVo2.value}" class="field-input w-20 text-center text-2xl font-bold tabular-nums" style="background:var(--ui-card);" />
        <button type="button" id="vo2-plus" class="stepper-btn w-12 h-12 text-xl">+</button>
      </div>
      <div>
        <label class="block text-xs mb-1" style="color:var(--ui-muted);">Datum</label>
        <input id="vo2-date" type="date" value="${esc(draftVo2.datum)}" class="field-input text-xs tabular-nums text-center" style="background:var(--ui-card);" />
      </div>
      <button type="button" id="vo2-save" class="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer glow-run-solo" style="background:var(--d-run-solo);">VO₂max speichern</button>
    </div>

    <div class="space-y-2">
      <div class="text-xs font-semibold" style="color:var(--ui-muted);">Verlauf (${hist.length})</div>
      ${hist.length ? `
        <div class="space-y-1.5 text-xs tabular-nums">
          ${hist.map((h, i) => {
            const prev = hist[i + 1];
            const diff = prev ? h.value - prev.value : 0;
            const diffStr = diff > 0 ? `<span style="color:var(--d-football);">+${diff} ▲</span>` : diff < 0 ? `<span style="color:var(--d-run-dog);">${diff} ▼</span>` : "";
            return `
              <div class="ui-subtle rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <strong class="text-sm" style="color:var(--d-run-solo);">${h.value}</strong>
                  ${diffStr}
                  <span style="color:var(--ui-muted);">${fmtDate(h.datum)}</span>
                </div>
                <button type="button" data-del-vo2="${esc(h.datum)}" class="text-xs cursor-pointer" style="color:var(--ui-muted);">✕</button>
              </div>
            `;
          }).join("")}
        </div>
      ` : `<div class="text-xs" style="color:var(--ui-muted);">Noch keine Verlaufs-Einträge.</div>`}
    </div>
  `;

  document.getElementById("vo2-minus").addEventListener("click", () => {
    draftVo2.value = Math.max(20, (Number(document.getElementById("vo2-val").value) || 54) - 1);
    renderVo2Modal();
  });
  document.getElementById("vo2-plus").addEventListener("click", () => {
    draftVo2.value = Math.min(95, (Number(document.getElementById("vo2-val").value) || 54) + 1);
    renderVo2Modal();
  });
  document.getElementById("vo2-date").addEventListener("change", e => { draftVo2.datum = e.target.value; });
  document.getElementById("vo2-save").addEventListener("click", async () => {
    const val = Number(document.getElementById("vo2-val").value);
    const dt = document.getElementById("vo2-date").value || todayISO();
    if (!recordVo2Max(val, dt)) return showToast("Ungültiger VO₂max", "Bitte Wert zwischen 20 und 95 eingeben.");
    markDataChanged();
    await persist();
    closeVo2Modal();
    render();
    showToast("VO₂max aktualisiert", `Neuer Stand: ${val} (${fmtDate(dt)})`);
  });
  vo2Body.querySelectorAll("[data-del-vo2]").forEach(b => b.addEventListener("click", async () => {
    state.db.profile.vo2max_history = (state.db.profile.vo2max_history || []).filter(h => h.datum !== b.dataset.delVo2);
    const latest = state.db.profile.vo2max_history[state.db.profile.vo2max_history.length - 1];
    if (latest) state.db.profile.garmin_vo2max = latest.value;
    markDataChanged();
    await persist();
    renderVo2Modal();
    render();
  }));
}

// Global events
document.getElementById("hdr-vo2").addEventListener("click", openVo2Modal);
document.getElementById("btn-close-vo2").addEventListener("click", closeVo2Modal);
document.querySelectorAll("[data-set-style]").forEach(b => b.addEventListener("click", () => { applyStyleProfile(b.dataset.setStyle); render(); }));
document.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => { state.activeTab = b.dataset.tab; render(); }));
document.getElementById("btn-desktop-log").addEventListener("click", () => openQuickLog("picker"));
document.getElementById("btn-mobile-log").addEventListener("click", () => openQuickLog("picker"));
document.getElementById("btn-sheet-close").addEventListener("click", closeQuickLog);
sheetBackBtn.addEventListener("click", () => openQuickLog("picker"));
[sheetEl, syncModal, vo2Modal].forEach(m => m.addEventListener("click", e => { if (e.target === m) { closeQuickLog(); closeSyncModal(); closeVo2Modal(); } }));
document.addEventListener("keydown", e => { if (e.key === "Escape") { closeQuickLog(); closeSyncModal(); closeVo2Modal(); } });

// PWA Install-Prompt & Service Worker Registrierung inkl. Update-Hinweis
const pwaState = { deferredPrompt: null };
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  pwaState.deferredPrompt = e;
  if (state.activeTab === "catalog") render();
});
window.addEventListener("appinstalled", () => {
  pwaState.deferredPrompt = null;
  showToast("Trainings-Logbuch installiert", "Ab sofort direkt vom Homescreen & offline nutzbar.");
  if (state.activeTab === "catalog") render();
});

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  window.addEventListener("load", () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.register("./sw.js").then(reg => {
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener("statechange", () => {
          if (nw.state === "installed" && hadController) {
            showToast("App-Update bereit", "Neue Version geladen – deine Daten bleiben erhalten.", {
              sticky: true,
              actionLabel: "Neu laden",
              onAction: () => window.location.reload()
            });
          }
        });
      });
    }).catch(() => {});
  });
}

// Init Style Profile (Standard: Variante A Editorial Dark) & Boot DB
const savedStyle = (() => { try { return localStorage.getItem(STYLE_KEY); } catch (_) { return null; } })();
applyStyleProfile(savedStyle || "editorial-dark");

(async () => {
  requestPersistentStorage();
  const saved = await dbLoadSnapshot();
  if (saved && saved.profile && Array.isArray(saved.runs) && Array.isArray(saved.gymWorkouts)) {
    state.db = saved;
    if (!Array.isArray(state.db.exercises)) state.db.exercises = [];
    if (!Array.isArray(state.db.trainingTypes)) state.db.trainingTypes = DEFAULT_TRAINING_TYPES.map(t => ({ ...t, id: uid() }));
    if (!Array.isArray(state.db.otherTrainings)) state.db.otherTrainings = [];
    if (!Array.isArray(state.db.insights) || !state.db.insights.length) bootstrapHistoricalAnalysis();
    if (migrateExistingData(true)) await persist();
  } else {
    buildSeedDatabase();
    await persist();
  }
  render();

  // Homescreen-Shortcut (?log=run | gym | football_training | football_match | cindy | other)
  try {
    const params = new URLSearchParams(window.location.search);
    const quickMode = params.get("log");
    if (["run", "gym", "football_training", "football_match", "cindy", "other", "picker"].includes(quickMode)) {
      openQuickLog(quickMode);
      window.history.replaceState({}, "", window.location.pathname);
    }
  } catch (_) {}
})();

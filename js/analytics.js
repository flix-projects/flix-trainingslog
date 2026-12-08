// =========================================================================
// 5. PERSONAL RECORDS (PRs) ENGINE
// =========================================================================
function computePersonalRecords() {
  const prsBySession = new Map(); // "run-123" -> ["PR · Pace", ...]
  const addSessionPr = (key, label) => {
    if (!prsBySession.has(key)) prsBySession.set(key, []);
    if (!prsBySession.get(key).includes(label)) prsBySession.get(key).push(label);
  };

  // --- Running PRs ---
  const runs = state.db.runs;
  const longestRun = runs.length ? [...runs].sort((a, b) => b.distanz_km - a.distanz_km)[0] : null;
  const fastestRun = runs.length ? [...runs].filter(r => r.pace_sec > 0).sort((a, b) => a.pace_sec - b.pace_sec)[0] : null;
  const dogRuns = runs.filter(r => r.mit_hund && r.pace_sec > 0);
  const fastestDogRun = dogRuns.length ? [...dogRuns].sort((a, b) => a.pace_sec - b.pace_sec)[0] : null;
  const soloRuns = runs.filter(r => !r.mit_hund && r.pace_sec > 0);
  const fastestSoloRun = soloRuns.length ? [...soloRuns].sort((a, b) => a.pace_sec - b.pace_sec)[0] : null;

  if (longestRun) addSessionPr(`run-${longestRun.id}`, "PR · Längste Distanz");
  if (fastestRun) addSessionPr(`run-${fastestRun.id}`, "PR · Schnellste Pace");
  if (fastestDogRun && fastestDogRun.id !== fastestRun?.id) addSessionPr(`run-${fastestDogRun.id}`, "PR · Pace mit Hund");

  // --- Gym & Homeworkout PRs ---
  const exercisePrs = [];
  const famMap = new Map();
  state.db.gymWorkouts.forEach(g => {
    (g.uebungen || []).forEach(u => {
      if (u.entry_type !== "strength") return;
      const fam = u.family || inferExerciseMeta(u.name).family;
      const parsed = u.sets_parsed || (u.saetze || []).map(parseSetString);
      const maxReps = u.max_reps || Math.max(0, ...parsed.map(s => s.reps));
      if (!famMap.has(fam)) famMap.set(fam, []);
      famMap.get(fam).push({ workoutId: g.id, datum: g.datum, name: u.name, maxWeight: u.max_weight_kg || 0, volume: u.volume_kg || 0, maxReps, e1rm: u.e1rm_kg || 0 });
    });
  });

  famMap.forEach((list, family) => {
    const bestWt = [...list].sort((a, b) => b.maxWeight - a.maxWeight || b.datum.localeCompare(a.datum))[0];
    const bestVol = [...list].sort((a, b) => b.volume - a.volume || b.datum.localeCompare(a.datum))[0];
    const bestReps = [...list].sort((a, b) => b.maxReps - a.maxReps || b.maxWeight - a.maxWeight)[0];
    exercisePrs.push({ family, sessions: list.length, bestWt, bestVol, bestReps });
    if (list.length >= 2) {
      addSessionPr(`gym-${bestWt.workoutId}`, `PR · ${family}`);
    }
  });
  exercisePrs.sort((a, b) => b.sessions - a.sessions || b.bestWt.maxWeight - a.bestWt.maxWeight);

  // Cindy PR
  const cindys = state.db.otherTrainings.filter(o => o.typ.toLowerCase().includes("cindy") && o.rounds);
  const bestCindy = cindys.length ? [...cindys].sort((a, b) => b.rounds - a.rounds || b.datum.localeCompare(a.datum))[0] : null;
  if (bestCindy) addSessionPr(`other-${bestCindy.id}`, `PR · ${bestCindy.rounds} Runden`);

  // --- Fußball Spiel PRs & Saison-Summen ---
  const matches = state.db.otherTrainings.filter(o => o.football_subtype === "match");
  const mostMinutesMatch = matches.length ? [...matches].sort((a, b) => (b.minutes_played || 0) - (a.minutes_played || 0))[0] : null;
  const mostGoalsMatch = matches.filter(m => (m.goals || 0) > 0).sort((a, b) => b.goals - a.goals)[0] || null;
  const mostAssistsMatch = matches.filter(m => (m.assists || 0) > 0).sort((a, b) => b.assists - a.assists)[0] || null;
  if (mostGoalsMatch) addSessionPr(`other-${mostGoalsMatch.id}`, `PR · ${mostGoalsMatch.goals} Tore`);
  if (mostAssistsMatch) addSessionPr(`other-${mostAssistsMatch.id}`, `PR · ${mostAssistsMatch.assists} Assists`);

  const footballTotals = {
    matches: matches.length,
    trainings: state.db.otherTrainings.filter(o => o.football_subtype === "training").length,
    totalMinutes: matches.reduce((a, m) => a + (m.minutes_played || 0), 0),
    totalGoals: matches.reduce((a, m) => a + (m.goals || 0), 0),
    totalAssists: matches.reduce((a, m) => a + (m.assists || 0), 0)
  };

  return {
    prsBySession,
    running: { longestRun, fastestRun, fastestDogRun, fastestSoloRun },
    gym: { exercisePrs, bestCindy },
    football: { mostMinutesMatch, mostGoalsMatch, mostAssistsMatch, totals: footballTotals }
  };
}

// =========================================================================
// 6. BACKGROUND COACH & SMART RECOMMENDATIONS (preserved & enhanced)
// =========================================================================
const bgQueue = [];

function pushInsight(ins, silent = false) {
  if (ins.source_id) state.db.insights = state.db.insights.filter(i => !(i.source_type === ins.source_type && i.source_id === ins.source_id));
  const rec = { id: uid(), created_at: new Date().toISOString(), ...ins };
  state.db.insights.unshift(rec);
  if (!silent) showToast(rec.effect_badge, rec.summary);
  return rec;
}

function analyzeRun(runId, opts = { silent: false, markRead: false }) {
  const run = state.db.runs.find(r => r.id === runId);
  if (!run) return;
  const p = state.db.profile, z2 = p.hr_zone2_max || 138, th = p.hr_threshold_min || 147;
  const durMin = (run.zeit_sec || 0) / 60, hr = run.puls_avg_bpm, hm = run.hoehenmeter_aufstieg || 0;
  const eff = durMin > 0 && hr ? Number((((run.distanz_km * 1000) / durMin) / hr).toFixed(3)) : null;
  const modeTag = run.pico_free ? "Sportplatz · Pico frei" : (run.mit_hund ? "Mit Hund" : "Ohne Hund");
  const structStr = formatRunStructureSummary(run);
  const kind = run.run_kind || inferRunKind(run);
  let label = "Ausdauerlauf", sev = "positive", summary = "", rec = "";

  if (kind === "interval") {
    label = run.surface === "track" ? "Sportplatz-Intervalle (VO₂max)" : "Intervall-Training (VO₂max)";
    summary = `${structStr || `${nf2.format(run.distanz_km)} km in ${run.zeit}`} (${modeTag}${hr ? ` · Ø ${hr} bpm` : ""}) – top Reiz für VO₂max & Fußball-Antritte.`;
    rec = "Intensiver Schnelligkeitsreiz – 36–48h Abstand zu schwerem Beintraining oder Spiel einplanen; morgen lockerer Zone-2-Lauf mit Pico oder Oberkörper-Gym.";
  } else if (kind === "recovery") {
    label = "Regenerationslauf";
    summary = `Lockere ${nf2.format(run.distanz_km)} km (${modeTag}) in ${run.pace_min_km} /km${hr ? ` bei ${hr} bpm` : ""} für aktive Erholung.`;
    rec = "Fördert die Durchblutung ohne Ermüdung – nächste intensive Einheit ist voll möglich.";
  } else if (kind === "long") {
    label = "Langer Grundlagenlauf";
    summary = `Starke Ausdauer-Einheit (${modeTag}): ${nf2.format(run.distanz_km)} km in ${run.zeit} (${run.pace_min_km} /km${hr ? `, ${hr} bpm` : ""}).`;
    rec = "Erhöhte Beinermüdung – morgen Mobility oder Oberkörper-Gym bevorzugen.";
  } else if (hr && hr <= z2) {
    label = hm >= 80 ? "Zone 2 + Hügelkraft" : "Zone-2 Basis";
    summary = `${nf2.format(run.distanz_km)} km (${modeTag}) in ${run.pace_min_km} /km bei ${hr} bpm${hm ? ` (+${hm} hm)` : ""} – optimal für deine aerobe Fußball-Basis.`;
    rec = "Gut verträglich – innerhalb von 24h problemlos mit Gym, Sportplatz-Intervallen oder Fußball kombinierbar.";
  } else if (hr && hr < th) {
    label = "Zone 3 · Aerobe Kapazität"; sev = "info";
    summary = `Zügiger Lauf (${modeTag}, ${run.pace_min_km} /km, ${hr} bpm) im oberen Grundlagenbereich.`;
    rec = `Nächsten Basis-Lauf mit Pico bewusst ruhiger unter ${z2} bpm halten – oder gezielt Sportplatz-Intervalle einbauen.`;
  } else if (hr && hr >= th) {
    label = "Schwellentempo (Zone 4)";
    summary = `Starker Schwellenreiz (${modeTag}): ${nf2.format(run.distanz_km)} km in ${run.pace_min_km} /km bei ${hr} bpm${structStr ? ` (${structStr})` : ""}.`;
    rec = "Hoher Reiz – 24–48h Abstand zu schwerem Beintraining oder Spiel einplanen.";
  } else {
    summary = `${nf2.format(run.distanz_km)} km (${modeTag}) in ${run.zeit} (${run.pace_min_km} /km)${structStr ? ` · ${structStr}` : ""} erfasst.`;
    rec = "Beim nächsten Lauf Ø-Puls ergänzen für präzise Zonen-Einordnung.";
  }
  run.effect_label = label;
  run.efficiency_factor = eff;
  pushInsight({
    event_date: run.datum, source_type: "run", source_id: run.id, severity: sev, effect_badge: label,
    title: `${run.typ} · ${nf2.format(run.distanz_km)} km`, summary, recommendation: rec,
    is_read: Boolean(opts.markRead)
  }, opts.silent);
}

function analyzeGym(workoutId, opts = { silent: false, markRead: false }) {
  const w = state.db.gymWorkouts.find(g => g.id === workoutId);
  if (!w) return;
  const prior = state.db.gymWorkouts.filter(g => g.id !== w.id && g.datum <= w.datum);
  const strength = w.uebungen.filter(u => u.entry_type === "strength");
  const prs = []; let legSets = 0;

  strength.forEach(ex => {
    if (ex.muscle_group === "Beine" || ex.muscle_group === "Waden") legSets += (ex.saetze || []).length;
    const hist = [];
    prior.forEach(pw => pw.uebungen.forEach(pu => { if (pu.entry_type === "strength" && pu.family === ex.family) hist.push(pu); }));
    if (hist.length) {
      const prevW = Math.max(...hist.map(h => h.max_weight_kg || 0));
      const prevV = Math.max(...hist.map(h => h.volume_kg || 0));
      if (ex.max_weight_kg > prevW) prs.push(`${ex.family} ${nf1.format(ex.max_weight_kg)} kg`);
      else if (ex.volume_kg > prevV * 1.01) prs.push(`${ex.family} +${nf1.format(((ex.volume_kg - prevV) / prevV) * 100)}% Vol.`);
    }
  });

  const legFatigue = legSets >= 5 ? "Hoch" : legSets >= 2 ? "Moderat" : "Niedrig";
  const label = prs.length >= 2 ? "Overload Mehrfach-PR" : prs.length === 1 ? "Overload PR" : legSets >= 5 ? "Bein-Kraft & Stabilität" : "Oberkörper & Rumpf";
  const summary = `${w.uebungen.length} Übungen · ${w.total_sets} Arbeitssätze.${prs.length ? ` Fortschritt: ${prs.slice(0, 2).join(", ")}.` : ""}`;
  const rec = legFatigue === "Hoch"
    ? "Hohe Beinbelastung – 48h vor Fußballspiel oder Schwellenlauf einplanen."
    : "Beine bleiben frisch für Laufen & Fußball. Nächstes Mal bei stabilen Sätzen um 2,5 kg steigern.";

  w.effect_label = label;
  w.leg_fatigue_level = legFatigue;
  pushInsight({
    event_date: w.datum, source_type: "gym", source_id: w.id, severity: "positive", effect_badge: label,
    title: `Gym · ${w.fokus}`, summary, recommendation: rec, is_read: Boolean(opts.markRead)
  }, opts.silent);
}

function analyzeOther(otherId, opts = { silent: false, markRead: false }) {
  const o = state.db.otherTrainings.find(x => x.id === otherId);
  if (!o) return;
  const load = Math.round(o.dauer_min * (o.rpe || 6));
  const isCindy = o.typ.toLowerCase().includes("cindy");
  let label = "Zusatzreiz", sev = "positive", summary = "", rec = "";

  if (isCindy && o.rounds) {
    const pull = Math.round(o.rounds * 5), push = Math.round(o.rounds * 10), sq = Math.round(o.rounds * 15), tot = pull + push + sq;
    const secR = (o.dauer_min * 60) / o.rounds;
    const prior = state.db.otherTrainings.filter(x => x.id !== o.id && x.datum <= o.datum && x.typ.toLowerCase().includes("cindy") && x.rounds);
    const prevBest = prior.length ? Math.max(...prior.map(x => x.rounds)) : null;
    label = prevBest !== null && o.rounds > prevBest ? `Cindy PR (+${nf1.format(o.rounds - prevBest)} R.)` : "Kraftausdauer & MetCon";
    summary = `${o.rounds} Runden (${tot} Wdh.: ${pull} Klimmzüge${o.scaling ? ` · ${o.scaling}` : ""}, ${push} Liegestütze, ${sq} Kniebeugen) · Ø ${fmtPace(secR)} /Runde.`;
    rec = prevBest !== null && o.rounds > prevBest
      ? "Neuer Bestwert! Ab 14–15 Runden auf leichteres Band oder freie Klimmzüge wechseln."
      : "Starker Ganzkörper-Reiz. Nächstes Ziel: 11–12 Runden mit Band. Nach 150 Kniebeugen 24h bis schweres Beintraining lassen.";
  } else if (o.football_subtype === "match") {
    const mins = o.minutes_played || 0;
    label = mins >= 75 ? "Hohe Spielbelastung" : mins >= 45 ? "Spielbelastung" : "Kurzeinsatz";
    const scorePart = (o.goals || o.assists) ? ` · ${o.goals || 0}T / ${o.assists || 0}A` : "";
    summary = `Spiel vs. ${o.opponent || "Gegner"}${o.opponent_rank ? ` (Platz ${o.opponent_rank})` : ""}: ${mins} min${scorePart}. Eigene Leistung: ${o.own_rating || "–"}, Gegner: ${o.opponent_rating || "–"}.`;
    rec = mins >= 65
      ? "Hohe neuromuskuläre Beinbelastung – 36–48h keine schweren Beine im Gym. Lockerer Zone-2-Lauf mit Hund oder Mobility ideal zur Regeneration."
      : "Gute Spielpraxis ohne maximale Ermüdung – reguläre Trainingsrotation kann weiterlaufen.";
  } else if (o.football_subtype === "training") {
    const intObj = INTENSITY_LEVELS.find(l => l.val === o.intensity);
    label = (o.intensity || 3) >= 4 ? "Intensives Mannschaftstraining" : "Fußball-Training";
    summary = `Intensität: ${intObj ? intObj.label : `${o.intensity || 3}/5`}${o.feeling ? ` · Gefühl: ${o.feeling}` : ""}.`;
    rec = (o.intensity || 3) >= 4 || (o.feeling || "").includes("Müde")
      ? "Beine sind vorbelastet – morgen eher Oberkörper-Gym, Mobility oder ruhige Zone-2-Runde."
      : "Guter Trainingsreiz – Rumpfstabilität & Oberkörper-Gym passen hervorragend in die Woche.";
  } else if (o.category === "mobility") {
    label = "Aktive Regeneration";
    summary = `${o.typ} (${o.dauer_min} min) fördert Beweglichkeit und Erholung.`;
    rec = "Perfekte Vorbereitung auf die nächste intensive Einheit oder den Spieltag.";
  } else {
    summary = `${o.typ} über ${o.dauer_min} min.`;
    rec = "Gute Abwechslung für Ausdauer und Gesamtbelastung.";
  }

  o.training_load = load;
  o.effect_label = label;
  pushInsight({
    event_date: o.datum, source_type: "other", source_id: o.id, severity: sev, effect_badge: label,
    title: o.football_subtype === "match" ? `Spiel vs. ${o.opponent || "Gegner"}` : (isCindy && o.rounds ? `Cindy · ${o.rounds} Runden` : o.typ),
    summary, recommendation: rec, is_read: Boolean(opts.markRead)
  }, opts.silent);
}

function bootstrapHistoricalAnalysis() {
  const all = [
    ...state.db.runs.map(r => ({ type: "run", id: r.id, datum: r.datum })),
    ...state.db.gymWorkouts.map(g => ({ type: "gym", id: g.id, datum: g.datum })),
    ...state.db.otherTrainings.map(o => ({ type: "other", id: o.id, datum: o.datum }))
  ].sort((a, b) => a.datum.localeCompare(b.datum));

  all.forEach((it, i) => {
    const opts = { silent: true, markRead: i < all.length - 2 };
    if (it.type === "run") analyzeRun(it.id, opts);
    else if (it.type === "gym") analyzeGym(it.id, opts);
    else analyzeOther(it.id, opts);
  });
  state.worker.processedCount = all.length;
  state.worker.lastAnalyzedAt = new Date().toISOString();
}

function enqueueBackgroundAnalysis(type, id) {
  bgQueue.push({ type, id });
  processBgQueue();
}
async function processBgQueue() {
  if (state.worker.processing) return;
  state.worker.processing = true;
  while (bgQueue.length) {
    const job = bgQueue.shift();
    await new Promise(r => setTimeout(r, 200));
    if (job.type === "run") analyzeRun(job.id, { silent: false, markRead: false });
    else if (job.type === "gym") analyzeGym(job.id, { silent: false, markRead: false });
    else if (job.type === "other") analyzeOther(job.id, { silent: false, markRead: false });
    state.worker.processedCount += 1;
    state.worker.lastAnalyzedAt = new Date().toISOString();
    await persist();
    render();
  }
  state.worker.processing = false;
}

function computeWeeklyProgress() {
  const now = new Date();
  const day = now.getDay(); // 0=So, 1=Mo, ...
  const diffToMon = (day + 6) % 7;
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMon);
  const monISO = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, "0")}-${String(mon.getDate()).padStart(2, "0")}`;

  const runsThisWeek = state.db.runs.filter(r => r.datum >= monISO);
  const gymThisWeek = state.db.gymWorkouts.filter(g => g.datum >= monISO);
  const otherThisWeek = state.db.otherTrainings.filter(o => o.datum >= monISO);

  const km = runsThisWeek.reduce((a, r) => a + (Number(r.distanz_km) || 0), 0);
  const kmGoal = Number(state.db.profile?.weekly_km_goal) || 15;
  const gymCount = gymThisWeek.length;
  const gymGoal = Number(state.db.profile?.weekly_gym_goal) || 2;

  return {
    monISO,
    km: Number(km.toFixed(2)),
    kmGoal,
    kmPct: Math.min(100, Math.round((km / Math.max(0.1, kmGoal)) * 100)),
    gymCount,
    gymGoal,
    gymPct: Math.min(100, Math.round((gymCount / Math.max(1, gymGoal)) * 100)),
    totalSessions: runsThisWeek.length + gymThisWeek.length + otherThisWeek.length
  };
}

function getSmartRecommendations() {
  const today = todayISO();
  const latestRun = [...state.db.runs].sort((a, b) => b.datum.localeCompare(a.datum))[0];
  const latestGym = [...state.db.gymWorkouts].sort((a, b) => b.datum.localeCompare(a.datum))[0];
  const latestCindy = [...state.db.otherTrainings].filter(o => o.typ.toLowerCase().includes("cindy")).sort((a, b) => b.datum.localeCompare(a.datum))[0];
  const feed = getUnifiedFeed();
  const last = feed[0];

  const daysRun = latestRun ? daysBetween(today, latestRun.datum) : null;
  const daysGym = latestGym ? daysBetween(today, latestGym.datum) : null;
  const daysCindy = latestCindy ? daysBetween(today, latestCindy.datum) : null;
  const z2Max = state.db.profile?.hr_zone2_max || 138;
  const vo2 = state.db.profile?.garmin_vo2max;

  const legsFatigued = Boolean(last && daysBetween(today, last.datum) <= 1 && (
    (last.cat === "other" && (last.title.toLowerCase().includes("cindy") || last.raw.football_subtype === "match" || (last.raw.intensity || 0) >= 4)) ||
    (last.cat === "gym" && last.raw.leg_fatigue_level === "Hoch") ||
    (last.cat === "run" && (last.raw.puls_avg_bpm || 0) >= (state.db.profile?.hr_threshold_min || 147))
  ));

  const recs = [];
  if (daysRun === null || daysRun >= 4) {
    const runReason = !latestRun
      ? `Noch kein Lauf im Logbuch – starte mit einer lockeren 5 km Grundlagenrunde unter ${z2Max} bpm${vo2 ? ` (VO₂max ${vo2})` : ""}.`
      : legsFatigued
        ? `Letzter Lauf war ${fmtRelativeDay(latestRun.datum)}. Eine ruhige Zone-2-Runde lockert die Beine nach ${last.title} und stärkt deine aerobe Fußball-Basis.`
        : `Seit ${daysRun} Tagen kein Lauf – optimal für eine lockere 5 km Grundlagenrunde${vo2 ? ` (VO₂max ${vo2})` : ""}.`;
    recs.push({
      priority: legsFatigued ? 96 : 90,
      pill: "pill-run-dog", tint: "tint-run-dog",
      tag: "Top-Vorschlag · Basis mit Hund",
      title: `Zone-2 Lauf mit Pico (30 min · ≤ ${z2Max} bpm)`,
      reason: runReason,
      cta: "Basis-Lauf",
      action: () => openQuickLog("run")
    });
  } else {
    recs.push({
      priority: legsFatigued ? 55 : 79,
      pill: "pill-run-solo", tint: "tint-run-solo",
      tag: "Sportplatz · Intervalle (Pico frei)",
      title: "Sportplatz-Intervalle: 10' Einl. · 6×400m · 10' Ausl.",
      reason: "Deine Basis sitzt – auf dem abgesperrten Sportplatz kann Pico frei schnüffeln, während du mit 6×400m VO₂max & Fußball-Antritt pushst.",
      cta: "Intervalle",
      action: () => openQuickLog("run_interval")
    });
  }

  // Sportplatz-Intervall auch als Zweit-Option anbieten, wenn noch nie oder länger nicht gemacht und Beine frisch
  const lastInterval = [...state.db.runs].filter(r => (r.run_kind || inferRunKind(r)) === "interval").sort((a, b) => b.datum.localeCompare(a.datum))[0];
  const daysInterval = lastInterval ? daysBetween(today, lastInterval.datum) : 99;
  if (!legsFatigued && daysRun !== null && daysRun >= 4 && daysInterval >= 10) {
    recs.push({
      priority: 82,
      pill: "pill-run-solo", tint: "tint-run-solo",
      tag: "VO₂max-Boost · Sportplatz",
      title: "Sportplatz-Intervalle (Pico frei · 6×400m)",
      reason: "Einlaufen + 6×400m (90s Trabpause) + Auslaufen – gezielter Temporeiz ohne Leinen-Stopps.",
      cta: "Intervalle",
      action: () => openQuickLog("run_interval")
    });
  }

  const fams = getExerciseFamilies();
  const topEx = fams.find(f => f.family === "Brustpresse") || fams[0];
  const secondEx = fams.find(f => f.family !== topEx?.family);
  const topW = topEx ? topEx.entries[topEx.entries.length - 1].maxWeight : null;
  const secondW = secondEx ? secondEx.entries[secondEx.entries.length - 1].maxWeight : null;
  const gymReason = topEx && topW
    ? `${topEx.family} (${nf1.format(topW)} kg)${secondEx && secondW ? ` & ${secondEx.family} (${nf1.format(secondW)} kg)` : ""} sind stabil – beim nächsten Gym-Tag +2,5 kg oder +1 Wdh. anpeilen.`
    : "Noch kein Gym-Workout erfasst – starte deine erste Kraft-Session und setze deine persönliche Baseline.";

  recs.push({
    priority: (daysGym === null || daysGym >= 5) && !legsFatigued ? 93 : 78,
    pill: "pill-gym", tint: "tint-gym",
    tag: legsFatigued ? "In 24h · Oberkörper & Core" : "Progressive Overload · Gym",
    title: legsFatigued ? "Oberkörper, Rücken & Core (Beine schonen)" : `Gym: ${topEx ? topEx.family : "Oberkörper"} steigern`,
    reason: gymReason,
    cta: "Live-Gym",
    action: () => openQuickLog("gym")
  });

  if (daysCindy !== null && daysCindy <= 2) {
    recs.push({
      priority: 81,
      pill: "pill-football", tint: "tint-football",
      tag: "Spielbetrieb & Regeneration",
      title: "Fußball-Training oder Mobility (20 min)",
      reason: `Nach Cindy (${latestCindy.rounds} Runden = ${latestCindy.total_reps || Math.round(latestCindy.rounds * 30)} Wdh.) halten Mobility oder ein lockeres Fußball-Training deine Beine elastisch.`,
      cta: "Fußball loggen",
      action: () => openQuickLog("football_training")
    });
  } else {
    recs.push({
      priority: 74,
      pill: "pill-gym", tint: "tint-gym",
      tag: "Homeworkout · Benchmark",
      title: latestCindy ? `Cindy AMRAP – Ziel: ${latestCindy.rounds + 1} Runden` : "Cindy AMRAP – Baseline testen",
      reason: latestCindy
        ? `20 min Ganzkörper-Kraftausdauer. Letzter Bestwert: ${latestCindy.rounds} Runden (${latestCindy.scaling || "mit Band"}).`
        : "20 min Ganzkörper-Kraftausdauer (5 Klimmzüge · 10 Liegestütze · 15 Kniebeugen) für deine Baseline.",
      cta: "Cindy-Timer",
      action: () => openQuickLog("cindy")
    });
  }

  return recs.sort((a, b) => b.priority - a.priority);
}

// =========================================================================
// 6b. ACTION-COACH: KONKRETE ÜBUNGS-ZIELE & MUSKEL-BEREITSCHAFT
// =========================================================================
function computeExerciseCoachPlans() {
  const today = todayISO();
  const fams = getExerciseFamilies();
  return fams.map(f => {
    const entries = f.entries;
    const latest = entries[entries.length - 1];
    const prev = entries.length >= 2 ? entries[entries.length - 2] : null;
    const parsedLatest = (latest.sets_parsed && latest.sets_parsed.length)
      ? latest.sets_parsed
      : (latest.saetze || []).map(parseSetString);
    const daysSince = daysBetween(today, latest.datum);
    const weights = parsedLatest.map(s => s.weight).filter(w => w > 0);
    const topWeight = weights.length ? Math.max(...weights) : (latest.maxWeight || 0);
    const isAdded = parsedLatest.some(s => s.isAdded);
    const setsAtTop = parsedLatest.filter(s => s.weight === topWeight);
    const minRepsAtTop = setsAtTop.length ? Math.min(...setsAtTop.map(s => s.reps)) : 0;
    const allAtTop = parsedLatest.length > 0 && setsAtTop.length === parsedLatest.length;
    const step = topWeight <= 15 ? 1 : 2.5;
    const bestWt = [...entries].sort((a, b) => b.maxWeight - a.maxWeight || b.datum.localeCompare(a.datum))[0];
    const bestVol = [...entries].sort((a, b) => b.volume - a.volume || b.datum.localeCompare(a.datum))[0];
    const bestE1rm = [...entries].sort((a, b) => b.e1rm - a.e1rm || b.datum.localeCompare(a.datum))[0];
    const maxRepsEntry = [...entries].sort((a, b) => {
      const am = Math.max(0, ...(a.saetze || []).map(s => parseSetString(s).reps));
      const bm = Math.max(0, ...(b.saetze || []).map(s => parseSetString(s).reps));
      return bm - am;
    })[0];
    const maxReps = Math.max(0, ...(maxRepsEntry?.saetze || []).map(s => parseSetString(s).reps));

    let trend = "new";
    if (prev) {
      if (latest.e1rm > prev.e1rm * 1.01 || latest.maxWeight > prev.maxWeight || latest.volume > prev.volume * 1.02) trend = "up";
      else if (latest.e1rm < prev.e1rm * 0.97 && latest.volume < prev.volume * 0.95) trend = "down";
      else trend = "flat";
    }

    let status = "add_rep", statusLabel = "+1 Wdh. Ziel", statusPill = "pill-run-solo", priority = 50;
    let actionTitle = "", actionReason = "", nextDraftSets = [];

    if (topWeight <= 0) {
      status = "add_rep"; statusLabel = "Bodyweight"; statusPill = "pill-gym"; priority = 40;
      actionTitle = `Saubere Technik & +1 Wdh. je Satz`;
      actionReason = `Zuletzt am ${fmtDate(latest.datum)}: ${formatLastSetsCompact(parsedLatest)}.`;
      nextDraftSets = parsedLatest.map(s => ({ reps: s.reps + 1, weight: s.weight, isAdded: s.isAdded, done: false }));
    } else if (daysSince > 18) {
      status = "overdue"; statusLabel = `Vor ${daysSince} Tagen`; statusPill = "pill-run-dog"; priority = 75;
      actionTitle = `Wiedereinstieg: ${formatLastSetsCompact(parsedLatest)}`;
      actionReason = `Länger nicht trainiert – erst den letzten Stand sauber bestätigen, dann steigern.`;
      nextDraftSets = parsedLatest.map(s => ({ reps: s.reps, weight: s.weight, isAdded: s.isAdded, done: false }));
    } else if (allAtTop && parsedLatest.length >= 2 && minRepsAtTop >= 10) {
      const nextW = Number((topWeight + step).toFixed(1));
      status = "ready_up"; statusLabel = `Bereit +${nf1.format(step)} kg`; statusPill = "pill-football"; priority = 95;
      actionTitle = `Steigern auf ${isAdded ? "+" : ""}${nf1.format(nextW)} kg (${parsedLatest.length}×${Math.min(10, Math.round(minRepsAtTop))})`;
      actionReason = `Zuletzt ${formatLastSetsCompact(parsedLatest)} stabil absolviert – bereit fürs nächste Gewicht.`;
      nextDraftSets = parsedLatest.map(s => ({ reps: Math.min(10, Math.round(s.reps)), weight: nextW, isAdded: s.isAdded, done: false }));
    } else if (!allAtTop && setsAtTop.length >= 2 && minRepsAtTop >= 10) {
      status = "consolidate"; statusLabel = "Sätze angleichen"; statusPill = "pill-gym"; priority = 84;
      actionTitle = `Alle ${parsedLatest.length} Sätze auf ${isAdded ? "+" : ""}${nf1.format(topWeight)} kg × 10`;
      actionReason = `Top-Sätze sitzen bereits – jetzt auch den ersten Satz auf ${nf1.format(topWeight)} kg hochziehen.`;
      nextDraftSets = parsedLatest.map(s => ({ reps: 10, weight: topWeight, isAdded: s.isAdded, done: false }));
    } else {
      const targetR = Math.min(12, Math.round(minRepsAtTop) + 1);
      status = "add_rep"; statusLabel = "+1 Wdh. Ziel"; statusPill = "pill-run-solo"; priority = 65;
      actionTitle = `${isAdded ? "+" : ""}${nf1.format(topWeight)} kg festigen → ${targetR} Wdh.`;
      actionReason = `Erst alle Sätze sauber auf 10 Wdh. bei ${nf1.format(topWeight)} kg bringen, dann +${nf1.format(step)} kg.`;
      nextDraftSets = parsedLatest.map(s => ({ reps: s.weight === topWeight ? Math.min(12, Math.round(s.reps) + 1) : s.reps, weight: s.weight, isAdded: s.isAdded, done: false }));
    }

    const meta = inferExerciseMeta(latest.name);
    return {
      family: f.family,
      latestName: latest.name,
      muscleGroup: meta.muscle_group,
      sessions: entries.length,
      entries,
      latest,
      latestCompact: formatLastSetsCompact(parsedLatest),
      daysSince,
      bestWt,
      bestVol,
      bestE1rm,
      maxReps,
      trend,
      sparkValues: entries.map(e => e.e1rm || e.maxWeight || e.volume),
      status,
      statusLabel,
      statusPill,
      priority,
      actionTitle,
      actionReason,
      nextDraftSets
    };
  }).sort((a, b) => b.priority - a.priority || b.sessions - a.sessions);
}

function computeMuscleReadiness() {
  const today = todayISO();
  const scores = { brust: 0, schultern: 0, arme: 0, core: 0, ruecken: 0, unterer_ruecken: 0, beine_front: 0, beine_back: 0, waden: 0 };
  getUnifiedFeed().forEach(item => {
    const diff = daysBetween(today, item.datum);
    if (diff < 0 || diff > 3) return;
    const decay = diff <= 1 ? 1.0 : diff === 2 ? 0.55 : 0.3;
    const s = computeSessionMuscleLoads(item.cat, item.raw);
    Object.keys(scores).forEach(k => { scores[k] = Math.min(1, scores[k] + (s[k] || 0) * decay); });
  });
  const groups = Object.entries(MUSCLE_META).map(([key, meta]) => {
    const load = Number((scores[key] || 0).toFixed(2));
    const stateId = load <= 0.2 ? "fresh" : load <= 0.55 ? "recovering" : "fatigued";
    const label = stateId === "fresh" ? "Frisch" : stateId === "recovering" ? "Erholt" : "Vorbelastet";
    const color = stateId === "fresh" ? "var(--d-football)" : stateId === "recovering" ? "var(--d-gym)" : "var(--d-danger)";
    return { key, name: meta.label, load, stateId, label, color };
  });
  const freshGroups = groups.filter(g => g.stateId === "fresh");
  const fatiguedGroups = groups.filter(g => g.stateId === "fatigued");
  const legsTired = fatiguedGroups.some(g => ["beine_front", "beine_back", "waden"].includes(g.key));
  const upperTired = fatiguedGroups.some(g => ["brust", "ruecken", "schultern"].includes(g.key));
  const headline = !fatiguedGroups.length
    ? "Alle Muskelgruppen sind frisch – freies Training (Gym, Sportplatz-Intervalle oder Fußball)."
    : legsTired && !upperTired
      ? "Beine sind vorbelastet – heute ideal für Oberkörper/Core im Gym oder lockeren Zone-2-Lauf mit Pico."
      : upperTired && !legsTired
        ? "Oberkörper regeneriert – heute optimal für Beine, Sportplatz-Intervalle oder Fußball."
        : "Ganzkörper-Vorbelastung aus den letzten 72h – Fokus auf lockere Zone-2-Basis oder Mobility.";
  return { groups, freshGroups, fatiguedGroups, headline };
}

// =========================================================================
// 7. ANATOMICAL MUSCLE HEATMAP ENGINE (Harmonized Sport-Red/Coral Gradient)
// =========================================================================
const MUSCLE_META = {
  brust: { label: "Brust" },
  schultern: { label: "Schultern & Nacken" },
  arme: { label: "Arme (Bizeps / Trizeps)" },
  core: { label: "Core & Bauch" },
  ruecken: { label: "Oberer Rücken & Lat" },
  unterer_ruecken: { label: "Unterer Rücken" },
  beine_front: { label: "Oberschenkel (Quads)" },
  beine_back: { label: "Gesäß & Beinrückseite" },
  waden: { label: "Waden" }
};

function heatColor(v) {
  const val = Math.max(0, Math.min(1, Number(v) || 0));
  if (val <= 0.01) return "var(--hm-neutral)";
  if (val <= 0.35) return "var(--hm-s1)";
  if (val <= 0.62) {
    const pct = Math.round(((val - 0.35) / 0.27) * 100);
    return `color-mix(in srgb, var(--hm-s2) ${pct}%, var(--hm-s1))`;
  }
  if (val <= 0.84) {
    const pct = Math.round(((val - 0.62) / 0.22) * 100);
    return `color-mix(in srgb, var(--hm-s3) ${pct}%, var(--hm-s2))`;
  }
  const pct = Math.round(((val - 0.84) / 0.16) * 100);
  return `color-mix(in srgb, var(--hm-s4) ${pct}%, var(--hm-s3))`;
}

function heatIntensityLabel(v) {
  if (v <= 0.01) return "Frisch";
  if (v <= 0.35) return "Leicht";
  if (v <= 0.65) return "Moderat";
  if (v <= 0.85) return "Stark";
  return "Sehr intensiv";
}

function getExerciseMuscleWeights(name, muscleGroup, isCardio) {
  const l = String(name || "").toLowerCase();
  if (isCardio || isErgometerName(l)) {
    if (l.includes("stairmaster") || l.includes("treppen")) return { beine_front: 0.9, beine_back: 0.85, waden: 0.95, core: 0.3 };
    if (l.includes("ruder") || l.includes("row") || l.includes("concept2")) return { ruecken: 0.85, beine_front: 0.75, beine_back: 0.65, arme: 0.55, core: 0.45, unterer_ruecken: 0.4 };
    if (l.includes("bike") || l.includes("rad")) return { beine_front: 0.85, beine_back: 0.55, waden: 0.5, core: 0.2 };
    return { beine_front: 0.65, beine_back: 0.55, ruecken: 0.4, core: 0.35, waden: 0.3 };
  }
  if (l.includes("brustpresse") || l.includes("bankdrücken") || l.includes("bench")) return { brust: 1.0, schultern: 0.45, arme: 0.45 };
  if (l.includes("liegestütz") || l.includes("dips")) return { brust: 1.0, schultern: 0.45, arme: 0.5, core: 0.3 };
  if (l.includes("rudern")) return { ruecken: 1.0, arme: 0.5, schultern: 0.35, unterer_ruecken: 0.3 };
  if (l.includes("latziehen") || l.includes("lat pulldown") || l.includes("klimmzug")) return { ruecken: 1.0, arme: 0.55, core: 0.25 };
  if (l.includes("seitheben") || l.includes("schulter") || l.includes("overhead")) return { schultern: 1.0, arme: 0.25 };
  if (l.includes("bulgarian split") || l.includes("lunge") || l.includes("ausfallschritt")) return { beine_front: 1.0, beine_back: 0.85, core: 0.4, waden: 0.25 };
  if (l.includes("deadlift") || l.includes("kreuzheben") || l.includes("rdl")) return { beine_back: 1.0, unterer_ruecken: 0.95, ruecken: 0.55, beine_front: 0.45, core: 0.45 };
  if (l.includes("leg press") || l.includes("beinpresse") || l.includes("kniebeuge") || l.includes("squat")) return { beine_front: 1.0, beine_back: 0.65, waden: 0.25, core: 0.25 };
  if (l.includes("waden")) return { waden: 1.0 };
  if (l.includes("hyperextension") || l.includes("lower back")) return { unterer_ruecken: 1.0, beine_back: 0.45, core: 0.35 };
  if (l.includes("russian twist") || l.includes("plank") || l.includes("core") || l.includes("crunch") || l.includes("pallof")) return { core: 1.0 };
  const mg = String(muscleGroup || "").toLowerCase();
  if (mg.includes("brust")) return { brust: 1.0, schultern: 0.35, arme: 0.35 };
  if (mg.includes("rücken")) return { ruecken: 1.0, arme: 0.45, unterer_ruecken: 0.3 };
  if (mg.includes("schulter")) return { schultern: 1.0, arme: 0.25 };
  if (mg.includes("bein")) return { beine_front: 1.0, beine_back: 0.75, waden: 0.25 };
  if (mg.includes("wade")) return { waden: 1.0 };
  if (mg.includes("core") || mg.includes("rumpf")) return { core: 1.0, unterer_ruecken: 0.45 };
  if (mg.includes("arm")) return { arme: 1.0 };
  return { core: 0.5, beine_front: 0.5, ruecken: 0.5, brust: 0.5 };
}

function computeSessionMuscleLoads(cat, raw) {
  const scores = { brust: 0, schultern: 0, arme: 0, core: 0, ruecken: 0, unterer_ruecken: 0, beine_front: 0, beine_back: 0, waden: 0 };
  if (cat === "gym") {
    (raw.uebungen || []).forEach(u => {
      const isCardio = u.entry_type === "cardio";
      const setsF = isCardio ? 2.5 : Math.max(1, (u.saetze || []).length);
      Object.entries(getExerciseMuscleWeights(u.name, u.muscle_group, isCardio)).forEach(([k, w]) => { scores[k] += setsF * w; });
    });
    const maxRef = Math.max(3.6, ...Object.values(scores));
    Object.keys(scores).forEach(k => { scores[k] = Number(Math.min(1, scores[k] / maxRef).toFixed(2)); });
  } else if (cat === "run") {
    const distF = Math.min(1.25, (Number(raw.distanz_km) || 5) / 5.5);
    const hrF = raw.puls_avg_bpm ? (raw.puls_avg_bpm >= 147 ? 1.2 : raw.puls_avg_bpm >= 139 ? 1.0 : 0.8) : 0.85;
    const hill = raw.hoehenmeter_aufstieg ? Math.min(0.35, raw.hoehenmeter_aufstieg / 320) : 0;
    const base = Math.min(1, distF * hrF);
    scores.beine_front = Number(Math.min(1, base * 0.78 + hill * 0.6).toFixed(2));
    scores.beine_back = Number(Math.min(1, base * 0.72 + hill * 0.9).toFixed(2));
    scores.waden = Number(Math.min(1, base * 0.85 + hill).toFixed(2));
    scores.core = Number(Math.min(1, base * 0.3).toFixed(2));
    scores.unterer_ruecken = Number(Math.min(1, base * 0.25 + hill * 0.3).toFixed(2));
  } else {
    const isCindy = String(raw.typ || "").toLowerCase().includes("cindy");
    if (isCindy) {
      const rf = Math.min(1.15, (Number(raw.rounds) || 10) / 11);
      scores.brust = Number(Math.min(1, 0.82 * rf).toFixed(2));
      scores.ruecken = Number(Math.min(1, 0.88 * rf).toFixed(2));
      scores.arme = Number(Math.min(1, 0.78 * rf).toFixed(2));
      scores.schultern = Number(Math.min(1, 0.62 * rf).toFixed(2));
      scores.core = Number(Math.min(1, 0.55 * rf).toFixed(2));
      scores.beine_front = Number(Math.min(1, 0.92 * rf).toFixed(2));
      scores.beine_back = Number(Math.min(1, 0.72 * rf).toFixed(2));
      scores.waden = Number(Math.min(1, 0.42 * rf).toFixed(2));
    } else if (raw.category === "football" || raw.football_subtype) {
      const f = raw.football_subtype === "match"
        ? Math.min(1.15, ((Number(raw.minutes_played) || 90) / 85))
        : Math.min(1.05, ((Number(raw.intensity) || 3) / 4.2));
      scores.beine_front = Number(Math.min(1, 0.9 * f).toFixed(2));
      scores.beine_back = Number(Math.min(1, 0.88 * f).toFixed(2));
      scores.waden = Number(Math.min(1, 0.94 * f).toFixed(2));
      scores.core = Number(Math.min(1, 0.58 * f).toFixed(2));
      scores.unterer_ruecken = Number(Math.min(1, 0.38 * f).toFixed(2));
    } else if (raw.category === "mobility") {
      scores.core = 0.22; scores.beine_back = 0.22; scores.schultern = 0.22; scores.unterer_ruecken = 0.22;
    } else {
      const rf = Math.min(1, (Number(raw.dauer_min) || 45) / 60);
      scores.beine_front = Number((0.65 * rf).toFixed(2));
      scores.beine_back = Number((0.55 * rf).toFixed(2));
      scores.core = Number((0.4 * rf).toFixed(2));
      scores.waden = Number((0.45 * rf).toFixed(2));
    }
  }
  return scores;
}

function computeAggregateMuscleLoads(range = "14d") {
  const today = todayISO();
  const maxDays = range === "7d" ? 7 : range === "14d" ? 14 : 9999;
  const totals = { brust: 0, schultern: 0, arme: 0, core: 0, ruecken: 0, unterer_ruecken: 0, beine_front: 0, beine_back: 0, waden: 0 };
  let sessionCount = 0;
  getUnifiedFeed().forEach(item => {
    if (daysBetween(today, item.datum) > maxDays) return;
    sessionCount += 1;
    const s = computeSessionMuscleLoads(item.cat, item.raw);
    Object.keys(totals).forEach(k => { totals[k] += s[k] || 0; });
  });
  const peak = Math.max(0.8, ...Object.values(totals));
  const loads = {};
  Object.keys(totals).forEach(k => { loads[k] = totals[k] > 0 ? Number(Math.min(1, totals[k] / peak).toFixed(2)) : 0; });
  return { loads, sessionCount };
}

function buildBodyHeatmapSvg(loads, opts = {}) {
  const compact = Boolean(opts.compact), interactive = Boolean(opts.interactive);
  const w = opts.width || (compact ? 68 : 230), h = opts.height || (compact ? 62 : 212);
  const neutral = "var(--hm-neutral)", stroke = "var(--ui-card)", sw = compact ? "1.6" : "1.2";

  const attr = (key) => {
    const val = loads[key] || 0;
    const cls = interactive ? 'class="hm-part cursor-pointer transition-opacity hover:opacity-80"' : "";
    return `${cls} data-mkey="${key}" data-mval="${val}" fill="${heatColor(val)}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"`;
  };
  const labelsSvg = compact ? "" : `
    <text x="50" y="182" text-anchor="middle" font-size="12" fill="var(--ui-muted)" font-weight="500">Vorne</text>
    <text x="150" y="182" text-anchor="middle" font-size="12" fill="var(--ui-muted)" font-weight="500">Hinten</text>
  `;

  return `
    <svg width="${w}" height="${h}" viewBox="0 0 200 ${compact ? 174 : 188}" class="block shrink-0 select-none" aria-label="Muskelgruppen-Belastung">
      <circle cx="50" cy="17" r="10" fill="${neutral}" />
      <rect x="46" y="27" width="8" height="7" rx="3" fill="${neutral}" />
      <path ${attr("schultern")} d="M34 35 C26 35 22 41 22 48 C22 53 26 55 31 53 L35 45 Z" />
      <path ${attr("schultern")} d="M66 35 C74 35 78 41 78 48 C78 53 74 55 69 53 L65 45 Z" />
      <path ${attr("brust")} d="M35 36 L49.2 37 L49.2 54 C44 56 37 55 34 51 Z" />
      <path ${attr("brust")} d="M65 36 L50.8 37 L50.8 54 C56 56 63 55 66 51 Z" />
      <path ${attr("arme")} d="M23 52 C20 61 18 73 16 86 C15 90 20 92 23 88 C25 76 27 65 30 55 Z" />
      <path ${attr("arme")} d="M77 52 C80 61 82 73 84 86 C85 90 80 92 77 88 C75 76 73 65 70 55 Z" />
      <path ${attr("core")} d="M36 56 L64 56 L61 87 C55 90 45 90 39 87 Z" />
      <path ${attr("beine_front")} d="M36 90 L48.5 91 L46.5 131 C42 133 37 131 35 126 C33 114 33 101 36 90 Z" />
      <path ${attr("beine_front")} d="M64 90 L51.5 91 L53.5 131 C58 133 63 131 65 126 C67 114 67 101 64 90 Z" />
      <path ${attr("waden")} d="M36 134 L46 134 L44 166 C42 169 38 169 37 165 L35 147 Z" />
      <path ${attr("waden")} d="M64 134 L54 134 L56 166 C58 169 62 169 63 165 L65 147 Z" />

      <circle cx="150" cy="17" r="10" fill="${neutral}" />
      <rect x="146" y="27" width="8" height="7" rx="3" fill="${neutral}" />
      <path ${attr("schultern")} d="M142 32 L158 32 L166 36 C174 37 178 42 178 48 C178 52 174 54 169 52 L164 44 L136 44 L131 52 C126 54 122 52 122 48 C122 42 126 37 134 36 Z" />
      <path ${attr("ruecken")} d="M135 45 L149.2 45 L149.2 71 L139 69 C135 61 133 53 135 45 Z" />
      <path ${attr("ruecken")} d="M165 45 L150.8 45 L150.8 71 L161 69 C165 61 167 53 165 45 Z" />
      <path ${attr("unterer_ruecken")} d="M140 72 L160 72 L161 87 L139 87 Z" />
      <path ${attr("arme")} d="M123 52 C120 61 118 73 116 86 C115 90 120 92 123 88 C125 76 127 65 130 55 Z" />
      <path ${attr("arme")} d="M177 52 C180 61 182 73 184 86 C185 90 180 92 177 88 C175 76 173 65 170 55 Z" />
      <path ${attr("beine_back")} d="M136 89 L149.2 89 L147 131 C142 133 137 131 135 126 C133 114 133 101 136 89 Z" />
      <path ${attr("beine_back")} d="M164 89 L150.8 89 L153 131 C158 133 163 131 165 126 C167 114 167 101 164 89 Z" />
      <path ${attr("waden")} d="M136 134 L146 134 C147 145 146 155 143 166 C141 169 138 169 137 165 C134 154 134 144 136 134 Z" />
      <path ${attr("waden")} d="M164 134 L154 134 C153 145 154 155 157 166 C159 169 162 169 163 165 C166 154 166 144 164 134 Z" />
      ${labelsSvg}
    </svg>
  `;
}

function buildHeatLegendHtml() {
  return `
    <div class="flex items-center gap-2 text-xs" style="color:var(--ui-muted);">
      <span>Leicht</span>
      <div class="h-2.5 flex-1 min-w-[84px] max-w-[136px] rounded-full" style="background: linear-gradient(90deg, var(--hm-s1) 0%, var(--hm-s2) 38%, var(--hm-s3) 72%, var(--hm-s4) 100%);"></div>
      <span>Intensiv</span>
    </div>
  `;
}

function wireBodyHeatmapTooltips(root) {
  root.querySelectorAll(".hm-part").forEach(el => {
    const key = el.dataset.mkey, val = Number(el.dataset.mval || 0);
    const html = `<div class="font-semibold">${esc(MUSCLE_META[key]?.label || key)}</div><div style="color:var(--ui-muted);">${heatIntensityLabel(val)}${val > 0 ? ` (${Math.round(val * 100)}%)` : ""}</div>`;
    el.addEventListener("mouseenter", e => showTooltip(e, html));
    el.addEventListener("mousemove", moveTooltip);
    el.addEventListener("mouseleave", hideTooltip);
    el.addEventListener("click", e => {
      e.stopPropagation();
      toggleTooltip(e, html, el);
    });
  });
}

// =========================================================================
// 8. UNIFIED ACTIVITY FEED & SPARKLINES
// =========================================================================
function getUnifiedFeed() {
  const prInfo = computePersonalRecords();
  return [
    ...state.db.runs.map(r => {
      const isDog = Boolean(r.mit_hund);
      const isInterval = (r.run_kind || inferRunKind(r)) === "interval";
      const structStr = formatRunStructureSummary(r);
      const key = `run-${r.id}`;
      return {
        key, cat: "run", id: r.id, datum: r.datum, title: r.typ,
        headline: `${nf2.format(r.distanz_km)} km`,
        secondaryMetric: isInterval && r.structure?.intervals?.reps
          ? `${r.structure.intervals.reps}×${r.structure.intervals.work || ""}${r.structure.intervals.pace ? ` @ ${r.structure.intervals.pace}` : ""}`
          : `${r.pace_min_km} /km`,
        sub: `${structStr ? `${structStr} · ` : ""}${r.zeit}${r.puls_avg_bpm ? ` · ${r.puls_avg_bpm} bpm` : ""}${r.hoehenmeter_aufstieg ? ` · +${r.hoehenmeter_aufstieg} hm` : ""}`,
        effect: r.effect_label || getRunKindLabel(r.run_kind || inferRunKind(r)),
        note: r.notiz,
        pill: isDog ? "pill-run-dog" : "pill-run-solo",
        accent: isDog ? "var(--d-run-dog)" : "var(--d-run-solo)",
        isDogRun: isDog,
        isIntervalRun: isInterval,
        isPicoFree: Boolean(r.pico_free),
        runKindLabel: getRunKindLabel(r.run_kind || inferRunKind(r)),
        surfaceLabel: getRunSurfaceLabel(r.surface || inferRunSurface(r)),
        structureSummary: structStr,
        isFootball: false,
        prs: prInfo.prsBySession.get(key) || [],
        muscles: computeSessionMuscleLoads("run", r),
        raw: r
      };
    }),
    ...state.db.gymWorkouts.map(g => {
      const key = `gym-${g.id}`;
      const cardioCount = g.uebungen.filter(u => u.entry_type === "cardio").length;
      const strengthCount = g.uebungen.length - cardioCount;
      const headline = g.total_sets > 0
        ? `${g.total_sets} Sätze`
        : (g.uebungen[0] ? formatCardioSummary(g.uebungen[0]) : "0 Sätze");
      const secondaryMetric = cardioCount > 0 && strengthCount > 0
        ? `${strengthCount} Kraft · ${cardioCount} Ergo`
        : cardioCount > 0 && strengthCount === 0
          ? `${cardioCount} Ergometer`
          : `${g.uebungen.length} Übungen`;
      return {
        key, cat: "gym", id: g.id, datum: g.datum, title: g.fokus,
        headline,
        secondaryMetric,
        sub: g.uebungen.map(u => u.name).slice(0, 3).join(" · "),
        effect: g.effect_label || "Krafttraining",
        note: g.notiz,
        pill: "pill-gym",
        accent: "var(--d-gym)",
        isFootball: false,
        prs: prInfo.prsBySession.get(key) || [],
        muscles: computeSessionMuscleLoads("gym", g),
        raw: g
      };
    }),
    ...state.db.otherTrainings.map(o => {
      const key = `other-${o.id}`;
      const isCindy = o.typ.toLowerCase().includes("cindy");
      const isMatch = o.football_subtype === "match";
      const isFTraining = o.football_subtype === "training";
      const isFootball = isMatch || isFTraining || o.category === "football";

      let title = o.typ, headline = `${o.dauer_min} min`, secondaryMetric = "", sub = "";
      if (isCindy) {
        headline = o.rounds ? `${o.rounds} Runden` : `${o.dauer_min} min`;
        secondaryMetric = o.total_reps ? `${o.total_reps} Wdh.` : "";
        sub = `${o.dauer_min} min${o.scaling ? ` · ${o.scaling}` : ""}`;
      } else if (isMatch) {
        title = `vs. ${o.opponent || "Gegner"}`;
        headline = `${o.minutes_played ?? o.dauer_min}'`;
        secondaryMetric = (o.goals || o.assists) ? `${o.goals || 0}T · ${o.assists || 0}A` : "Spiel";
        sub = `${o.opponent_rank ? `Platz ${o.opponent_rank} · ` : ""}Eigene: ${o.own_rating || "–"} · Gegner: ${o.opponent_rating || "–"}`;
      } else if (isFTraining) {
        const intLbl = INTENSITY_LEVELS.find(l => l.val === o.intensity)?.label || (o.intensity ? `${o.intensity}/5` : "");
        headline = intLbl || `${o.dauer_min} min`;
        secondaryMetric = o.feeling || "Training";
        sub = `${o.dauer_min} min${o.notiz ? ` · ${o.notiz}` : ""}`;
      } else {
        sub = `${o.rpe ? `RPE ${o.rpe}/10` : ""}${o.notiz ? ` · ${o.notiz}` : ""}`;
      }

      return {
        key, cat: "other", id: o.id, datum: o.datum, title, headline, secondaryMetric, sub,
        effect: o.effect_label || (isMatch ? "Spiel" : isFTraining ? "Training" : "Homeworkout"),
        note: o.notiz,
        pill: isFootball ? "pill-football" : "pill-gym",
        accent: isFootball ? "var(--d-football)" : "var(--d-gym)",
        isFootball, isMatch, isFTraining, isCindy,
        prs: prInfo.prsBySession.get(key) || [],
        muscles: computeSessionMuscleLoads("other", o),
        raw: o
      };
    })
  ].sort((a, b) => b.datum.localeCompare(a.datum) || b.id - a.id);
}

function getExerciseFamilies() {
  const map = new Map();
  [...state.db.gymWorkouts].sort((a, b) => a.datum.localeCompare(b.datum)).forEach(g => g.uebungen.forEach(u => {
    if (u.entry_type !== "strength") return;
    if (!map.has(u.family)) map.set(u.family, []);
    map.get(u.family).push({ datum: g.datum, fokus: g.fokus, name: u.name, saetze: u.saetze, sets_parsed: u.sets_parsed, volume: u.volume_kg, maxWeight: u.max_weight_kg, e1rm: u.e1rm_kg });
  }));
  return Array.from(map.entries()).map(([family, entries]) => ({ family, entries })).sort((a, b) => b.entries.length - a.entries.length || a.family.localeCompare(b.family));
}

function buildSparklineSvg(values, colorVar, invert = false) {
  if (!values || values.length < 2) return "";
  const w = 82, h = 26, pad = 3;
  const min = Math.min(...values), max = Math.max(...values), span = Math.max(0.01, max - min);
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (w - pad * 2);
    const norm = (v - min) / span;
    const y = invert ? pad + norm * (h - pad * 2) : h - pad - norm * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const last = pts.split(" ").pop().split(",");
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="shrink-0 overflow-visible"><polyline fill="none" stroke="${colorVar}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${pts}" /><circle cx="${last[0]}" cy="${last[1]}" r="3" fill="${colorVar}" /></svg>`;
}


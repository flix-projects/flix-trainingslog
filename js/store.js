// =========================================================================
// 2. INLINE SVG ICONS (Dog, Solo Runner, Club Crest Fallback, PR Trophy)
// =========================================================================
function iconDog(cls = "w-4 h-4") {
  return `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 5.172C10 3.782 8.423 2.679 6.5 3c-2.823.47-4.113 6.006-4 7 .08.703 1.725 1.722 3.656 1 1.261-.472 1.96-1.45 2.344-2.5"/><path d="M14.267 5.172c0-1.39 1.577-2.493 3.5-2.172 2.823.47 4.113 6.006 4 7-.08.703-1.725 1.722-3.656 1-1.261-.472-1.855-1.45-2.239-2.5"/><path d="M8 14v.5"/><path d="M16 14v.5"/><path d="M11.25 16.25h1.5L12 17l-.75-.75Z"/><path d="M4.42 11.247A13.152 13.152 0 0 0 4 14.556C4 18.728 7.582 21 12 21s8-2.272 8-6.444c0-1.061-.162-2.2-.493-3.309m-9.243-6.082A8.801 8.801 0 0 1 12 5c.78 0 1.5.108 2.161.306"/></svg>`;
}

function iconRunner(cls = "w-4 h-4") {
  return `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="15" cy="4.5" r="2"/><path d="m7 17 2.5-3.5L13 15l1.5 5"/><path d="m9.5 13.5 2-4.5 3.5 1.5 2.5-2"/><path d="M6 10.5 9.5 9l2 1"/></svg>`;
}

function getClubLogoSrc() {
  const custom = state.db.profile?.club_logo_uri;
  if (custom && (custom.startsWith("data:") || custom.startsWith("./") || custom.startsWith("http"))) return custom;
  if (DEFAULT_CLUB_LOGO_URI) return DEFAULT_CLUB_LOGO_URI;
  return "";
}

function renderClubCrestHtml(sizePx = 28) {
  const src = getClubLogoSrc();
  const s = sizePx;
  if (src) {
    return `<span class="club-badge-frame inline-flex items-center justify-center rounded-lg overflow-hidden shrink-0 p-0.5" style="width:${s}px;height:${s}px;" title="${esc(state.db.profile?.club_name || DEFAULT_CLUB_NAME)}"><img src="${src}" alt="Vereinslogo" class="w-full h-full object-contain" /></span>`;
  }
  // Stilisiertes blau-weißes Vereinswappen als neutrales Fallback
  return `
    <span class="club-badge-frame inline-flex items-center justify-center rounded-lg shrink-0" style="width:${s}px;height:${s}px;" title="${esc(state.db.profile?.club_name || DEFAULT_CLUB_NAME)}">
      <svg viewBox="0 0 32 32" width="${s - 4}" height="${s - 4}" aria-hidden="true">
        <path d="M16 3 L28 7.5 V16.5 C28 23.2 22.8 27.6 16 29.8 C9.2 27.6 4 23.2 4 16.5 V7.5 Z" fill="#FFFFFF" stroke="#1D5FD6" stroke-width="2.2"/>
        <path d="M16 5 L26 8.8 V16.5 C26 22 21.8 25.8 16 27.7 Z" fill="#1D5FD6"/>
      </svg>
    </span>
  `;
}

// =========================================================================
// 3. HELPERS & FORMATTING
// =========================================================================
const nf1 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nfInt = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });

function esc(s) { return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
let _lastUid = 0;
function uid() {
  const base = Date.now() * 1000;
  _lastUid = base > _lastUid ? base : _lastUid + 1;
  return _lastUid;
}
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fmtDate(iso) {
  if (!iso) return "–";
  const p = String(iso).slice(0, 10).split("-");
  return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : iso;
}
function fmtShortDate(iso) {
  if (!iso) return "";
  const p = String(iso).slice(0, 10).split("-");
  return p.length === 3 ? `${p[2]}.${p[1]}.` : iso;
}
function fmtRelativeDay(iso) {
  const diff = daysBetween(todayISO(), iso);
  if (diff === 0) return "Heute";
  if (diff === 1) return "Gestern";
  if (diff > 1 && diff <= 6) return `vor ${diff} Tagen`;
  return fmtDate(iso);
}
function parseDurSec(str) {
  if (!str) return 0;
  const clean = String(str).replace(/min/i, "").trim();
  const p = clean.split(":").map(Number);
  if (p.some(Number.isNaN)) return 0;
  if (p.length === 2) return p[0] * 60 + p[1];
  if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
  return Math.round(p[0] * 60);
}
function fmtPace(sec) {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return "–";
  const r = Math.round(sec);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
}
function daysBetween(a, b) {
  return Math.round((new Date(`${a}T00:00:00Z`) - new Date(`${b}T00:00:00Z`)) / 86400000);
}
function parseSetString(str) {
  if (typeof str === "object" && str !== null) {
    const reps = Number(str.reps) || 0, weight = Number(str.weight) || 0, isAdded = Boolean(str.isAdded);
    return { reps, weight, isAdded, done: Boolean(str.done), raw: str.raw || `${reps}x ${isAdded ? "+" : ""}${weight}kg` };
  }
  const s = String(str || "").trim();
  const m = s.match(/([\d.,]+)\s*[x×]\s*(\+)?\s*([\d.,]+)\s*(kg)?/i);
  if (!m) {
    const r = s.match(/([\d.,]+)/);
    return { reps: r ? parseFloat(r[1].replace(",", ".")) : 0, weight: 0, isAdded: false, done: false, raw: s };
  }
  return { reps: parseFloat(m[1].replace(",", ".")) || 0, isAdded: Boolean(m[2]), weight: parseFloat(m[3].replace(",", ".")) || 0, done: false, raw: s };
}
function calcEpley1RM(w, r) { return (!w || !r) ? 0 : (r <= 1 ? w : Number((w * (1 + r / 30)).toFixed(2))); }

function isErgometerName(name) {
  const l = String(name || "").toLowerCase();
  return l.includes("ergo") || l.includes("stairmaster") || l.includes("treppen") || l.includes("ruder-ergo") || l.includes("rudergerät") || l.includes("concept2") || l.includes("bike") || l.includes("skierg") || l.includes("crosstrainer") || l.includes("row");
}

function inferErgometerType(name) {
  const l = String(name || "").toLowerCase();
  if (l.includes("stairmaster") || l.includes("treppen") || l.includes("stepper-cardio")) return "stairmaster";
  if (l.includes("ruder") || l.includes("row") || l.includes("concept2") || l.includes("skierg")) return "rower";
  if (l.includes("bike") || l.includes("rad") || l.includes("spinning")) return "bike";
  return "ergometer"; // Rider-Ergometer / allgemein
}

function formatCardioSummary(u) {
  const parts = [];
  if (u.dauer) parts.push(String(u.dauer).includes("min") ? u.dauer : `${u.dauer} min`);
  if (u.steps) parts.push(`${nfInt.format(u.steps)} Stufen`);
  if (u.floors) parts.push(`${nfInt.format(u.floors)} Etagen`);
  if (u.level) parts.push(`Level ${u.level}`);
  if (u.distanz_m) parts.push(`${nfInt.format(u.distanz_m)} m`);
  if (u.split_500m) parts.push(`${u.split_500m} /500m`);
  if (u.pace_kmh) parts.push(`${nf1.format(u.pace_kmh)} km/h`);
  return parts.join(" · ") || "Cardio";
}

function inferExerciseMeta(name, isCardio = false) {
  const n = String(name || "").trim(), l = n.toLowerCase();
  if (isCardio || isErgometerName(n)) return { family: n, muscle_group: "Cardio", tracking_type: "cardio", stability_relevant: false };
  if (l.includes("rudern am kabelzug")) return { family: "Rudern am Kabelzug", muscle_group: "Rücken", tracking_type: "strength", stability_relevant: false };
  if (l.includes("latziehen") || l.includes("lat pulldown")) return { family: "Latziehen", muscle_group: "Rücken", tracking_type: "strength", stability_relevant: false };
  if (l.includes("klimmzug")) return { family: "Klimmzüge", muscle_group: "Rücken", tracking_type: "bodyweight", stability_relevant: false };
  if (l.includes("brustpresse")) return { family: "Brustpresse", muscle_group: "Brust", tracking_type: "strength", stability_relevant: false };
  if (l.includes("bankdrücken") || l.includes("liegestütz")) return { family: n, muscle_group: "Brust", tracking_type: "strength", stability_relevant: false };
  if (l.includes("seitheben")) return { family: "Seitheben", muscle_group: "Schultern", tracking_type: "strength", stability_relevant: false };
  if (l.includes("bulgarian split")) return { family: "Bulgarian Split Squats", muscle_group: "Beine", tracking_type: "strength", stability_relevant: true };
  if (l.includes("deadlift") || l.includes("kreuzheben")) return { family: "Deadlifts (Kreuzheben)", muscle_group: "Beine", tracking_type: "strength", stability_relevant: true };
  if (l.includes("leg press") || l.includes("beinpresse")) return { family: "Leg Press (Beinpresse)", muscle_group: "Beine", tracking_type: "strength", stability_relevant: true };
  if (l.includes("kniebeuge") || l.includes("squat") || l.includes("lunge")) return { family: n, muscle_group: "Beine", tracking_type: "strength", stability_relevant: true };
  if (l.includes("waden")) return { family: "Wadenheben", muscle_group: "Waden", tracking_type: "bodyweight_plus", stability_relevant: true };
  if (l.includes("hyperextension")) return { family: "Hyperextensions", muscle_group: "Core & Rumpf", tracking_type: "bodyweight_plus", stability_relevant: true };
  if (l.includes("russian twist")) return { family: "Russian Twists", muscle_group: "Core & Rumpf", tracking_type: "strength", stability_relevant: true };
  if (l.includes("lower back")) return { family: "Lower Back Machine", muscle_group: "Core & Rumpf", tracking_type: "strength", stability_relevant: true };
  if (l.includes("plank") || l.includes("core") || l.includes("pallof")) return { family: n, muscle_group: "Core & Rumpf", tracking_type: "strength", stability_relevant: true };
  return { family: n, muscle_group: "Ganzkörper", tracking_type: "strength", stability_relevant: false };
}

// Format compact previous sets summary, e.g. "3 × 10 @ 60 kg" or "12×55 · 10×60 · 10×60 kg"
function formatLastSetsCompact(setsParsed) {
  if (!setsParsed || !setsParsed.length) return "";
  const allSame = setsParsed.every(s => s.reps === setsParsed[0].reps && s.weight === setsParsed[0].weight && s.isAdded === setsParsed[0].isAdded);
  if (allSame) {
    const s = setsParsed[0];
    return `${setsParsed.length} × ${s.reps} @ ${s.isAdded ? "+" : ""}${s.weight} kg`;
  }
  return setsParsed.map(s => `${s.reps}× ${s.isAdded ? "+" : ""}${s.weight}kg`).join(" · ");
}

function getLastExerciseHistory(exerciseName, excludeWorkoutId = null) {
  const clean = String(exerciseName || "").trim();
  if (!clean) return null;
  const fam = inferExerciseMeta(clean).family.toLowerCase();
  const sortedGyms = [...state.db.gymWorkouts]
    .filter(g => g.id !== excludeWorkoutId)
    .sort((a, b) => b.datum.localeCompare(a.datum) || b.id - a.id);

  for (const g of sortedGyms) {
    const match = (g.uebungen || []).find(u =>
      (u.name.toLowerCase() === clean.toLowerCase() || (u.family || "").toLowerCase() === fam)
    );
    if (match) {
      if (match.entry_type === "cardio") {
        return {
          datum: g.datum, name: match.name, entry_type: "cardio",
          summary: formatCardioSummary(match), raw: match
        };
      }
      const parsed = match.sets_parsed || (match.saetze || []).map(parseSetString);
      return {
        datum: g.datum, name: match.name, entry_type: "strength",
        sets_parsed: parsed, summary: formatLastSetsCompact(parsed),
        maxWeight: match.max_weight_kg || Math.max(0, ...parsed.map(s => s.weight))
      };
    }
  }
  return null;
}

// =========================================================================
// 4. BROWSER DATABASE (IndexedDB + localStorage fallback) & STYLE STATE
// =========================================================================
const IDB_NAME = "TrainingsLogbuchDB";
const LS_KEY = "trainings_logbuch_db_v2";
const STYLE_KEY = "trainings_logbuch_style_v1";
const BACKUP_META_KEY = "trainings_logbuch_backup_meta_v1";

function loadBackupMeta() {
  try {
    const raw = localStorage.getItem(BACKUP_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { lastBackupAt: parsed.lastBackupAt || null, changesSinceBackup: Number(parsed.changesSinceBackup) || 0 };
    }
  } catch (_) {}
  return { lastBackupAt: null, changesSinceBackup: 0 };
}

function saveBackupMeta(meta) {
  try { localStorage.setItem(BACKUP_META_KEY, JSON.stringify(meta)); } catch (_) {}
}

function markDataChanged() {
  state.backupMeta.changesSinceBackup = (state.backupMeta.changesSinceBackup || 0) + 1;
  saveBackupMeta(state.backupMeta);
}

function markBackupCompleted() {
  state.backupMeta = { lastBackupAt: new Date().toISOString(), changesSinceBackup: 0 };
  saveBackupMeta(state.backupMeta);
}

async function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
      if (!already) await navigator.storage.persist();
    }
  } catch (_) {}
}

let _idbUnavailable = false;
function openIDB() {
  return new Promise((resolve, reject) => {
    if (_idbUnavailable || !("indexedDB" in window)) return reject(new Error("no idb"));
    let settled = false;
    const fail = err => {
      if (!settled) { settled = true; clearTimeout(timer); _idbUnavailable = true; reject(err); }
    };
    const timer = setTimeout(() => fail(new Error("idb timeout")), 1200);
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv"); };
      req.onsuccess = () => { if (!settled) { settled = true; clearTimeout(timer); resolve(req.result); } };
      req.onerror = () => fail(req.error);
      req.onblocked = () => fail(new Error("idb blocked"));
    } catch (e) {
      fail(e);
    }
  });
}
async function dbLoadSnapshot() {
  try {
    const db = await openIDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readonly");
      const g = tx.objectStore("kv").get("snapshot");
      g.onsuccess = () => resolve(g.result || null);
      g.onerror = () => reject(g.error);
    });
  } catch (_) {
    try { const r = localStorage.getItem(LS_KEY); return r ? JSON.parse(r) : null; } catch (__) { return null; }
  }
}
async function dbSaveSnapshot(snap) {
  try {
    const db = await openIDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(snap, "snapshot");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (_) {}
  try { localStorage.setItem(LS_KEY, JSON.stringify(snap)); } catch (_) {}
}

const state = {
  styleProfile: "editorial-dark", // "editorial-dark" (Variante A Standard) | "athletic-light" (Variante B)
  backupMeta: loadBackupMeta(),
  db: { profile: null, exercises: [], trainingTypes: [], runs: [], gymWorkouts: [], otherTrainings: [], insights: [] },
  worker: { processing: false, processedCount: 0, lastAnalyzedAt: null },
  activeTab: "today", // "today" | "progress" | "coach" | "catalog"
  progressView: "prs", // "prs" | "heatmap" | "overload" | "running"
  heatmapRange: "14d",
  selectedFamily: null,
  gymMetric: "volume",
  runChartMode: "pace_hr",
  runDogFilter: "all", // "all" | "dog" | "solo"
  feedFilter: "all", // "all" | "run" | "gym" | "football" | "other"
  showAllFeed: false,
  expandedSessionKey: null,
  expandedPrFamily: null,
  showCoachFeed: false,
  coachFilter: "all",
  catalogSearch: "",

  // Fast-Log Sheet State
  sheetMode: "picker", // "picker" | "run" | "gym" | "cindy" | "football_training" | "football_match" | "other"
  editing: null,
  draftRun: {
    datum: todayISO(), mit_hund: true, pico_free: false, typ: "Lauf mit Hund",
    run_kind: "basis", surface: "road",
    distanz_km: "5.00", zeit: "29:30", pace_min_km: "5:54",
    puls_avg_bpm: "", hoehenmeter_aufstieg: "", vo2max: "", notiz: "",
    showStructure: false, warmup: "", interval_reps: "", interval_work: "", interval_pace: "", interval_rest: "", cooldown: ""
  },
  draftGym: { datum: todayISO(), fokus: "Oberkörper & Rücken", notiz: "", exercises: [] },
  restTimer: { remaining: 0, endAt: 0, intervalId: null },
  cindyLive: { datum: todayISO(), rounds: 0, scaling: "Klimmzüge mit Band", rpe: 8, notiz: "", secondsLeft: 1200, endAt: 0, running: false, intervalId: null },
  draftFootballTraining: { datum: todayISO(), intensity: 3, feeling: "Gut", dauer_min: 90, notiz: "" },
  draftFootballMatch: { datum: todayISO(), opponent: "", opponent_rank: "", minutes_played: 90, goals: 0, assists: 0, opponent_rating: "Zufrieden", own_rating: "Zufrieden", notiz: "" },
  draftOther: { datum: todayISO(), typ: "Mobility & Regeneration", category: "mobility", dauer_min: 20, rpe: 5, distanz_km: "", puls_avg_bpm: "", notiz: "" },
  prefillOtherType: null
};

function applyStyleProfile(profile) {
  state.styleProfile = profile === "athletic-light" ? "athletic-light" : "editorial-dark";
  document.body.setAttribute("data-style", state.styleProfile);
  const tc = document.getElementById("meta-theme-color");
  if (tc) tc.setAttribute("content", state.styleProfile === "athletic-light" ? "#F6F5F2" : "#13151B");
  try { localStorage.setItem(STYLE_KEY, state.styleProfile); } catch (_) {}
  const dBtn = document.getElementById("btn-style-dark");
  const lBtn = document.getElementById("btn-style-light");
  if (dBtn && lBtn) {
    const isDark = state.styleProfile === "editorial-dark";
    dBtn.style.background = isDark ? "var(--ui-card)" : "transparent";
    dBtn.style.color = isDark ? "var(--ui-text)" : "var(--ui-muted)";
    lBtn.style.background = !isDark ? "var(--ui-card)" : "transparent";
    lBtn.style.color = !isDark ? "var(--ui-text)" : "var(--ui-muted)";
  }
}

function ensureExerciseInCatalog(name, overrides = {}) {
  const clean = String(name || "").trim();
  if (!clean) return null;
  const ex = state.db.exercises.find(e => e.name.toLowerCase() === clean.toLowerCase());
  if (ex) return ex;
  const meta = inferExerciseMeta(clean, overrides.tracking_type === "cardio");
  const rec = {
    id: uid(), name: clean,
    family: (overrides.family || meta.family).trim(),
    muscle_group: (overrides.muscle_group || meta.muscle_group).trim(),
    tracking_type: overrides.tracking_type || meta.tracking_type,
    stability_relevant: overrides.stability_relevant !== undefined ? Boolean(overrides.stability_relevant) : meta.stability_relevant,
    notes: overrides.notes || "",
    is_custom: overrides.is_custom !== undefined ? Boolean(overrides.is_custom) : true,
    created_at: new Date().toISOString()
  };
  state.db.exercises.push(rec);
  return rec;
}

function ensureTrainingTypeInCatalog(name, overrides = {}) {
  const clean = String(name || "").trim();
  if (!clean) return null;
  const tt = state.db.trainingTypes.find(t => t.name.toLowerCase() === clean.toLowerCase());
  if (tt) return tt;
  const rec = {
    id: uid(), name: clean,
    category: overrides.category || "custom",
    default_duration_min: Number(overrides.default_duration_min) || 45,
    tracks_distance: Boolean(overrides.tracks_distance),
    leg_load_factor: overrides.leg_load_factor !== undefined ? Number(overrides.leg_load_factor) : 1.0,
    is_amrap: Boolean(overrides.is_amrap),
    round_spec: overrides.round_spec || "",
    description: overrides.description || "",
    is_custom: overrides.is_custom !== undefined ? Boolean(overrides.is_custom) : true,
    created_at: new Date().toISOString()
  };
  state.db.trainingTypes.push(rec);
  return rec;
}

function inferMitHund(raw) {
  if (typeof raw.mit_hund === "boolean") return raw.mit_hund;
  const t = String(raw.typ || "").toLowerCase();
  if (raw.pico_free || t.includes("sportplatz") || t.includes("intervall")) return false;
  if (t.includes("pico") || t.includes("hund")) return true;
  if (t.includes("laufband") || t.includes("solo") || t.includes("ohne hund")) return false;
  return true;
}

function inferRunKind(raw) {
  if (raw.run_kind) return raw.run_kind;
  const txt = `${raw.typ || ""} ${raw.notiz || ""}`.toLowerCase();
  if (txt.includes("intervall") || txt.includes("sportplatz") || txt.includes("bahn") || txt.includes("sprint") || raw.structure?.intervals?.reps) return "interval";
  if (txt.includes("tempo") || txt.includes("schwelle") || (raw.puls_avg_bpm && Number(raw.puls_avg_bpm) >= 147)) return "tempo";
  if (txt.includes("regen") || txt.includes("locker") || txt.includes("auslaufen")) return "recovery";
  if ((Number(raw.distanz_km) || 0) >= 10 || txt.includes("long")) return "long";
  return "basis";
}

function inferRunSurface(raw) {
  if (raw.surface) return raw.surface;
  const txt = `${raw.typ || ""} ${raw.notiz || ""}`.toLowerCase();
  if (txt.includes("laufband")) return "treadmill";
  if (txt.includes("sportplatz") || txt.includes("bahn") || txt.includes("stadion")) return "track";
  if (txt.includes("trail") || txt.includes("wald") || (Number(raw.hoehenmeter_aufstieg) || 0) >= 80) return "trail";
  return "road";
}

function getRunKindLabel(id) {
  return (typeof RUN_KINDS !== "undefined" ? RUN_KINDS.find(k => k.id === id)?.label : null) || "Basis / Zone 2";
}

function getRunSurfaceLabel(id) {
  return (typeof RUN_SURFACES !== "undefined" ? RUN_SURFACES.find(s => s.id === id)?.label : null) || "Straße / Wald";
}

function formatRunStructureSummary(run) {
  const st = run?.structure;
  if (!st) return "";
  const parts = [];
  if (st.warmup) parts.push(`Einl. ${st.warmup}`);
  if (st.intervals && (st.intervals.reps || st.intervals.work)) {
    const iv = st.intervals;
    const core = `${iv.reps ? `${iv.reps}×` : ""}${iv.work || ""}`.trim();
    const pace = iv.pace ? ` @ ${iv.pace}` : "";
    const rest = iv.rest ? ` (${iv.rest})` : "";
    if (core) parts.push(`${core}${pace}${rest}`);
  }
  if (st.cooldown) parts.push(`Ausl. ${st.cooldown}`);
  return parts.join(" · ");
}

function recordVo2Max(value, datum = todayISO()) {
  const num = Number(value);
  if (!num || Number.isNaN(num) || num < 20 || num > 95) return false;
  if (!Array.isArray(state.db.profile.vo2max_history)) state.db.profile.vo2max_history = [];
  const d = String(datum || todayISO()).slice(0, 10);
  const existing = state.db.profile.vo2max_history.find(h => h.datum === d);
  if (existing) existing.value = num;
  else state.db.profile.vo2max_history.push({ datum: d, value: num });
  state.db.profile.vo2max_history.sort((a, b) => a.datum.localeCompare(b.datum));
  const latest = state.db.profile.vo2max_history[state.db.profile.vo2max_history.length - 1];
  state.db.profile.garmin_vo2max = latest ? latest.value : num;
  return true;
}

function normalizeRunRecord(raw, id = uid()) {
  const dist = Number(raw.distanz_km) || 0;
  const zeit = String(raw.zeit || "0:00").trim();
  const zeitSec = parseDurSec(zeit);
  let paceSec = parseDurSec(raw.pace_min_km);
  if (!paceSec && dist > 0) paceSec = zeitSec / dist;
  const paceStr = raw.pace_min_km && String(raw.pace_min_km).trim() ? String(raw.pace_min_km).trim() : fmtPace(paceSec);
  const mitHund = inferMitHund(raw);
  const runKind = inferRunKind(raw);
  const surface = inferRunSurface(raw);
  const picoFree = Boolean(raw.pico_free);
  const typ = String(raw.typ || (runKind === "interval" ? "Sportplatz-Intervalle" : mitHund ? "Lauf mit Hund" : "Solo-Lauf")).trim();
  ensureTrainingTypeInCatalog(typ, { category: "running", tracks_distance: true, is_custom: false });

  let structure = null;
  if (raw.structure && typeof raw.structure === "object") {
    const wu = String(raw.structure.warmup || "").trim();
    const cd = String(raw.structure.cooldown || "").trim();
    const ivRaw = raw.structure.intervals || {};
    const ivReps = ivRaw.reps !== "" && ivRaw.reps != null ? Number(ivRaw.reps) : null;
    const ivWork = String(ivRaw.work || "").trim();
    const ivPace = String(ivRaw.pace || "").trim();
    const ivRest = String(ivRaw.rest || "").trim();
    const hasIv = Boolean(ivReps || ivWork || ivPace || ivRest);
    if (wu || cd || hasIv) {
      structure = {
        warmup: wu,
        intervals: hasIv ? { reps: ivReps, work: ivWork, pace: ivPace, rest: ivRest } : null,
        cooldown: cd
      };
    }
  }

  return {
    id, datum: String(raw.datum), typ, mit_hund: mitHund,
    run_kind: runKind, surface, pico_free: picoFree, structure,
    distanz_km: Number(dist.toFixed(2)), zeit, zeit_sec: zeitSec,
    pace_min_km: paceStr, pace_sec: Number((paceSec || 0).toFixed(2)),
    puls_avg_bpm: raw.puls_avg_bpm !== null && raw.puls_avg_bpm !== undefined && raw.puls_avg_bpm !== "" ? Number(raw.puls_avg_bpm) : null,
    hoehenmeter_aufstieg: raw.hoehenmeter_aufstieg !== null && raw.hoehenmeter_aufstieg !== undefined && raw.hoehenmeter_aufstieg !== "" ? Number(raw.hoehenmeter_aufstieg) : null,
    vo2max: raw.vo2max !== null && raw.vo2max !== undefined && raw.vo2max !== "" ? Number(raw.vo2max) : null,
    notiz: String(raw.notiz || "").trim(),
    effect_label: raw.effect_label || "", effect_score: raw.effect_score || 0, efficiency_factor: raw.efficiency_factor || null
  };
}

function normalizeGymRecord(raw, id = uid()) {
  let totalVol = 0, totalSets = 0;
  const uebungen = (raw.uebungen || []).filter(u => u && String(u.name || "").trim()).map(u => {
    const name = String(u.name).trim();
    const isCardio = u.entry_type === "cardio" || (!Array.isArray(u.saetze) && (u.dauer || u.distanz_m || u.pace_kmh || u.steps || u.floors || u.level || u.split_500m || isErgometerName(name)));
    const catEx = ensureExerciseInCatalog(name, { muscle_group: u.muscle_group || undefined, tracking_type: isCardio ? "cardio" : undefined, is_custom: false });
    if (isCardio) {
      return {
        name, family: catEx.family, muscle_group: catEx.muscle_group, entry_type: "cardio",
        cardio_subtype: u.cardio_subtype || inferErgometerType(name),
        dauer: u.dauer ? String(u.dauer).trim() : "",
        distanz_m: u.distanz_m ? Number(u.distanz_m) : null,
        pace_kmh: u.pace_kmh ? Number(u.pace_kmh) : null,
        split_500m: u.split_500m ? String(u.split_500m).trim() : "",
        steps: u.steps ? Number(u.steps) : null,
        floors: u.floors ? Number(u.floors) : null,
        level: u.level ? Number(u.level) : null
      };
    }
    const parsed = (u.saetze || []).map(parseSetString).filter(s => s.reps > 0 || s.weight > 0);
    let vol = 0, maxW = 0, best1 = 0, maxReps = 0;
    parsed.forEach(s => {
      vol += s.reps * s.weight;
      if (s.weight > maxW) maxW = s.weight;
      if (s.reps > maxReps) maxReps = s.reps;
      const e1 = calcEpley1RM(s.weight, s.reps);
      if (e1 > best1) best1 = e1;
    });
    totalVol += vol; totalSets += parsed.length;
    return { name, family: catEx.family, muscle_group: catEx.muscle_group, entry_type: "strength", saetze: parsed.map(s => s.raw), sets_parsed: parsed, volume_kg: Number(vol.toFixed(2)), max_weight_kg: Number(maxW.toFixed(2)), max_reps: maxReps, e1rm_kg: Number(best1.toFixed(2)) };
  });
  return { id, datum: String(raw.datum), fokus: String(raw.fokus || "Gym-Workout").trim(), notiz: String(raw.notiz || "").trim(), total_volume_kg: Number(totalVol.toFixed(2)), total_sets: totalSets, uebungen, effect_label: raw.effect_label || "", leg_fatigue_level: raw.leg_fatigue_level || "" };
}

function normalizeOtherRecord(raw, id = uid()) {
  const typ = String(raw.typ || "Training").trim();
  const lower = typ.toLowerCase();
  const isCindy = lower.includes("cindy");
  const subtype = raw.football_subtype || (raw.opponent ? "match" : lower.includes("spiel") ? "match" : lower.includes("fußball") ? "training" : null);
  const category = raw.category || (subtype ? "football" : isCindy ? "athletic" : "custom");

  const tt = ensureTrainingTypeInCatalog(typ, {
    category,
    default_duration_min: Number(raw.dauer_min) || (isCindy ? 20 : subtype ? 90 : 45),
    tracks_distance: Boolean(raw.distanz_km),
    leg_load_factor: subtype === "match" ? 1.8 : subtype === "training" ? 1.4 : isCindy ? 1.25 : 1.0,
    is_custom: !subtype
  });

  const minutesPlayed = subtype === "match" ? (Number(raw.minutes_played ?? raw.dauer_min) || 0) : null;
  const dauer = subtype === "match" ? Math.max(1, minutesPlayed || 90) : (Number(raw.dauer_min) || tt.default_duration_min || 45);
  const intensity = raw.intensity !== null && raw.intensity !== undefined && raw.intensity !== "" ? Number(raw.intensity) : null;
  const rpe = raw.rpe !== null && raw.rpe !== undefined && raw.rpe !== ""
    ? Number(raw.rpe)
    : (intensity ? intensity * 2 : (subtype === "match" ? 8 : isCindy ? 8 : 6));
  const rounds = raw.rounds !== null && raw.rounds !== undefined && raw.rounds !== "" ? Number(raw.rounds) : null;
  const scaling = String(raw.scaling || "").trim();
  const totalReps = rounds && isCindy ? Math.round(rounds * 30) : (raw.total_reps ? Number(raw.total_reps) : null);

  return {
    id, datum: String(raw.datum), typ, category, football_subtype: subtype,
    dauer_min: dauer, rpe, rounds, scaling, total_reps: totalReps,
    // Fußball-Training Felder
    intensity,
    feeling: String(raw.feeling || "").trim(),
    // Fußball-Spiel Felder
    opponent: String(raw.opponent || "").trim(),
    opponent_rank: String(raw.opponent_rank || "").trim(),
    minutes_played: minutesPlayed,
    goals: subtype === "match" ? (Number(raw.goals) || 0) : null,
    assists: subtype === "match" ? (Number(raw.assists) || 0) : null,
    opponent_rating: String(raw.opponent_rating || "").trim(),
    own_rating: String(raw.own_rating || "").trim(),
    puls_avg_bpm: raw.puls_avg_bpm ? Number(raw.puls_avg_bpm) : null,
    distanz_km: raw.distanz_km ? Number(raw.distanz_km) : null,
    notiz: String(raw.notiz || "").trim(),
    training_load: Number((dauer * rpe).toFixed(0)),
    effect_label: raw.effect_label || ""
  };
}

function migrateExistingData(runAnalyzer = false) {
  let changed = false;
  if (!state.db.profile.club_name) { state.db.profile.club_name = DEFAULT_CLUB_NAME; changed = true; }
  if (state.db.profile.weekly_km_goal === undefined || state.db.profile.weekly_km_goal === null) { state.db.profile.weekly_km_goal = 15; changed = true; }
  if (state.db.profile.weekly_gym_goal === undefined || state.db.profile.weekly_gym_goal === null) { state.db.profile.weekly_gym_goal = 2; changed = true; }
  if (!Array.isArray(state.db.profile.vo2max_history) || state.db.profile.vo2max_history.length === 0) {
    state.db.profile.vo2max_history = [];
    state.db.runs.forEach(r => { if (r.vo2max) recordVo2Max(r.vo2max, r.datum); });
    if (state.db.profile.garmin_vo2max && !state.db.profile.vo2max_history.length) {
      const refDate = [...state.db.runs].sort((a, b) => b.datum.localeCompare(a.datum))[0]?.datum || todayISO();
      recordVo2Max(state.db.profile.garmin_vo2max, refDate);
    }
    if (state.db.profile.vo2max_history.length) changed = true;
  }
  // Ensure mit_hund, run_kind & surface are set on all runs
  state.db.runs.forEach(r => {
    if (typeof r.mit_hund !== "boolean") { r.mit_hund = inferMitHund(r); changed = true; }
    if (!r.run_kind) { r.run_kind = inferRunKind(r); changed = true; }
    if (!r.surface) { r.surface = inferRunSurface(r); changed = true; }
  });
  // Ensure Cindy rotation & standard exercise/ergometer catalog exist
  if (!state.db.trainingTypes.some(t => t.name.toLowerCase().includes("cindy"))) {
    ensureTrainingTypeInCatalog("Cindy (20 min AMRAP)", { category: "athletic", default_duration_min: 20, leg_load_factor: 1.25, is_amrap: true, round_spec: "5 Klimmzüge · 10 Liegestütze · 15 Kniebeugen", description: "20 min AMRAP: 5 Klimmzüge (mit Band), 10 Liegestütze, 15 Kniebeugen", is_custom: true });
    changed = true;
  }
  (typeof DEFAULT_EXERCISES !== "undefined" ? DEFAULT_EXERCISES : []).forEach(ce => {
    if (!state.db.exercises.some(e => e.name.toLowerCase() === ce.name.toLowerCase())) {
      ensureExerciseInCatalog(ce.name, { ...ce, is_custom: false });
      changed = true;
    }
  });
  return changed;
}

function buildSeedDatabase() {
  state.db = {
    profile: JSON.parse(JSON.stringify(SEED_JSON.profil)),
    exercises: [],
    trainingTypes: DEFAULT_TRAINING_TYPES.map(t => ({ ...t, id: uid(), created_at: new Date().toISOString() })),
    runs: [], gymWorkouts: [], otherTrainings: [], insights: []
  };
  SEED_JSON.laufeinheiten.forEach(r => state.db.runs.push(normalizeRunRecord(r)));
  SEED_JSON.gym_workouts.forEach(g => state.db.gymWorkouts.push(normalizeGymRecord(g)));
  migrateExistingData(false);
  bootstrapHistoricalAnalysis();
}

async function persist() { await dbSaveSnapshot(state.db); }


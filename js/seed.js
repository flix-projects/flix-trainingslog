// =========================================================================
// 1. CLUB LOGO ASSET SLOT & CONSTANTS
//    Neutraler Startzustand für das öffentliche GitHub-Pages-Repo.
//    Eigene Trainingsdaten & Vereinslogo lassen sich privat per „JSON Sync“
//    oder in „Katalog & Verein“ lokal auf dem Gerät importieren.
// =========================================================================
const DEFAULT_CLUB_NAME = "Mein Verein";
const DEFAULT_CLUB_LOGO_URI = "";

const MUSCLE_GROUPS = ["Beine", "Rücken", "Brust", "Schultern", "Core & Rumpf", "Waden", "Arme", "Ganzkörper", "Cardio"];
const TRAINING_CATEGORIES = [
  { id: "football", label: "Fußball" },
  { id: "athletic", label: "Homeworkout / AMRAP" },
  { id: "mobility", label: "Mobility & Regeneration" },
  { id: "endurance", label: "Ausdauer (Rad / Schwimmen)" },
  { id: "running", label: "Laufen" },
  { id: "custom", label: "Sonstiges" }
];
const MATCH_RATINGS = ["Unzufrieden", "Okay", "Zufrieden", "Sehr zufrieden"];
const TRAINING_FEELINGS = ["Frisch & stark", "Gut", "Okay", "Müde / schwer"];
const INTENSITY_LEVELS = [
  { val: 1, label: "Sehr locker" },
  { val: 2, label: "Niedrig" },
  { val: 3, label: "Mittel" },
  { val: 4, label: "Hoch" },
  { val: 5, label: "Maximal" }
];

const RUN_KINDS = [
  { id: "basis", label: "Basis / Zone 2" },
  { id: "interval", label: "Intervalle" },
  { id: "tempo", label: "Tempo / Schwelle" },
  { id: "long", label: "Langer Lauf" },
  { id: "recovery", label: "Locker / Reg." }
];

const RUN_SURFACES = [
  { id: "road", label: "Straße / Wald" },
  { id: "track", label: "Sportplatz / Bahn" },
  { id: "treadmill", label: "Laufband" },
  { id: "trail", label: "Trail / Hügel" }
];

const INTERVAL_PRESETS = [
  { label: "6×400m · 90s", reps: 6, work: "400 m", pace: "4:10", rest: "90s Trabpause", warmup: "10 min locker", cooldown: "10 min locker" },
  { label: "4×1000m · 2'", reps: 4, work: "1000 m", pace: "4:30", rest: "2 min Trabpause", warmup: "10 min locker", cooldown: "8 min locker" },
  { label: "8×200m Sprint", reps: 8, work: "200 m", pace: "3:45", rest: "90s Gehen/Traben", warmup: "12 min + ABC", cooldown: "8 min locker" },
  { label: "10×1'/1'", reps: 10, work: "1 min", pace: "4:15", rest: "1 min locker", warmup: "10 min locker", cooldown: "8 min locker" }
];

const SEED_JSON = {
  profil: {
    club_name: DEFAULT_CLUB_NAME,
    club_logo_uri: "",
    sportarten: ["Fußball", "Krafttraining (Gym)", "Laufen (Hund & Solo)", "Cindy (AMRAP)"],
    ziele: [
      "Progressive Overload im Krafttraining",
      "Aerobe Grundlagenausdauer (Zone 2) & Schwellentempo für Fußball",
      "Rumpf- und Beinstabilität ohne Überlastung für Spielbetrieb"
    ],
    garmin_vo2max: null,
    vo2max_history: [],
    hr_zone2_max: 138,
    hr_threshold_min: 147,
    weekly_km_goal: 15,
    weekly_gym_goal: 2
  },
  laufeinheiten: [],
  gym_workouts: []
};

const DEFAULT_EXERCISES = [
  { name: "Brustpresse", family: "Brustpresse", muscle_group: "Brust", tracking_type: "strength", stability_relevant: false },
  { name: "Bankdrücken", family: "Bankdrücken", muscle_group: "Brust", tracking_type: "strength", stability_relevant: false },
  { name: "Rudern am Kabelzug", family: "Rudern am Kabelzug", muscle_group: "Rücken", tracking_type: "strength", stability_relevant: false },
  { name: "Latziehen", family: "Latziehen", muscle_group: "Rücken", tracking_type: "strength", stability_relevant: false },
  { name: "Seitheben", family: "Seitheben", muscle_group: "Schultern", tracking_type: "strength", stability_relevant: false },
  { name: "Bulgarian Split Squats", family: "Bulgarian Split Squats", muscle_group: "Beine", tracking_type: "strength", stability_relevant: true },
  { name: "Deadlifts (Kreuzheben)", family: "Deadlifts (Kreuzheben)", muscle_group: "Beine", tracking_type: "strength", stability_relevant: true },
  { name: "Leg Press (Beinpresse)", family: "Leg Press (Beinpresse)", muscle_group: "Beine", tracking_type: "strength", stability_relevant: true },
  { name: "Wadenheben (auf Stepper)", family: "Wadenheben", muscle_group: "Waden", tracking_type: "bodyweight_plus", stability_relevant: true },
  { name: "Hyperextensions", family: "Hyperextensions", muscle_group: "Core & Rumpf", tracking_type: "bodyweight_plus", stability_relevant: true },
  { name: "Lower Back Machine", family: "Lower Back Machine", muscle_group: "Core & Rumpf", tracking_type: "strength", stability_relevant: true },
  { name: "Russian Twists", family: "Russian Twists", muscle_group: "Core & Rumpf", tracking_type: "strength", stability_relevant: true },
  { name: "Klimmzüge (mit Band)", family: "Klimmzüge", muscle_group: "Rücken", tracking_type: "bodyweight", stability_relevant: false, notes: "Cindy: 5/Runde (Band)" },
  { name: "Liegestütze", family: "Liegestütze", muscle_group: "Brust", tracking_type: "bodyweight", stability_relevant: true, notes: "Cindy: 10/Runde" },
  { name: "Kniebeugen (Bodyweight)", family: "Kniebeugen (Bodyweight)", muscle_group: "Beine", tracking_type: "bodyweight", stability_relevant: true, notes: "Cindy: 15/Runde" },
  { name: "Ruder-Ergometer", family: "Ruder-Ergometer", muscle_group: "Cardio", tracking_type: "cardio", stability_relevant: false, notes: "Dauer, Distanz (m) & 500m-Split" },
  { name: "Stairmaster", family: "Stairmaster", muscle_group: "Cardio", tracking_type: "cardio", stability_relevant: true, notes: "Dauer, Stufen & Level" },
  { name: "Rider-Ergometer", family: "Rider-Ergometer", muscle_group: "Cardio", tracking_type: "cardio", stability_relevant: false, notes: "Dauer, Distanz (m) & km/h" },
  { name: "Bike-Ergometer", family: "Bike-Ergometer", muscle_group: "Cardio", tracking_type: "cardio", stability_relevant: false, notes: "Dauer, Distanz (m) & km/h" }
];

const DEFAULT_TRAINING_TYPES = [
  { name: "Lauf mit Hund", category: "running", default_duration_min: 30, tracks_distance: true, leg_load_factor: 1.0, description: "Grundlagen- und Geländelauf mit Hund", is_custom: false },
  { name: "Solo-Lauf", category: "running", default_duration_min: 30, tracks_distance: true, leg_load_factor: 1.1, description: "Lauf ohne Hund", is_custom: false },
  { name: "Laufband-Einheit", category: "running", default_duration_min: 25, tracks_distance: true, leg_load_factor: 1.2, description: "Tempo- oder Laufband-Abschluss ohne Hund", is_custom: false },
  { name: "Cindy (20 min AMRAP)", category: "athletic", default_duration_min: 20, tracks_distance: false, leg_load_factor: 1.25, is_amrap: true, round_spec: "5 Klimmzüge · 10 Liegestütze · 15 Kniebeugen", description: "20 min AMRAP: 5 Klimmzüge (mit Band), 10 Liegestütze, 15 Kniebeugen", is_custom: true },
  { name: "Fußball – Training", category: "football", default_duration_min: 90, tracks_distance: false, leg_load_factor: 1.4, description: "Mannschaftstraining (Intensität & Gefühl)", is_custom: false },
  { name: "Fußball – Spiel", category: "football", default_duration_min: 90, tracks_distance: false, leg_load_factor: 1.8, description: "Punkt- oder Testspiel mit Gegner, Minuten, Toren & Assists", is_custom: false },
  { name: "Mobility & Regeneration", category: "mobility", default_duration_min: 20, tracks_distance: false, leg_load_factor: 0.2, description: "Beweglichkeit, Hüfte & aktive Erholung", is_custom: false }
];

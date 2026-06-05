/* =====================================================================
   75-0  ·  Banana Ball Perfect Lineup
   data.js — teams, seasons, rosters and player ratings
   ---------------------------------------------------------------------
   ROSTERS are based on the real 2026 Banana Ball Championship League
   teams (thebananaball.com/rosters). Player TENURE years ("since") and
   the in-game RATINGS (0-99) are approximations tuned for gameplay —
   Banana Ball does not publish conventional box-score stats, so think
   of the numbers like a video-game rating, not an official stat line.
   ===================================================================== */
(function () {
  "use strict";
  const BB = (window.BB = window.BB || {});

  /* ---- Seasons axis (the "decades" of Banana Ball) ------------------ */
  BB.YEARS = [2020, 2021, 2022, 2023, 2024, 2025, 2026];

  /* ---- Teams (with the season they debuted) ------------------------- */
  BB.TEAMS = [
    { id: "bananas",  name: "Savannah Bananas",     short: "Bananas",    emoji: "🍌", since: 2020, color: "#ffd400", ink: "#1c1300" },
    { id: "party",    name: "Party Animals",        short: "Party",      emoji: "🎉", since: 2020, color: "#ff3da5", ink: "#2a0017" },
    { id: "fire",     name: "Firefighters",         short: "Firefighters", emoji: "🔥", since: 2024, color: "#e8392b", ink: "#2a0603" },
    { id: "texas",    name: "Texas Tailgaters",     short: "Tailgaters", emoji: "🤠", since: 2025, color: "#f08a24", ink: "#2a1600" },
    { id: "coconuts", name: "Loco Beach Coconuts",  short: "Coconuts",   emoji: "🥥", since: 2026, color: "#13b3a6", ink: "#00211e" },
    { id: "clowns",   name: "Indianapolis Clowns",  short: "Clowns",     emoji: "🤡", since: 2026, color: "#8b46e6", ink: "#1c032e" },
  ];
  BB.teamById = id => BB.TEAMS.find(t => t.id === id);

  /* ---- Lineup slots (11) — 9 fielders + Closer + Entertainer -------- */
  BB.SLOTS = [
    { id: "P",  name: "Pitcher",     icon: "⚾" },
    { id: "C",  name: "Catcher",     icon: "🧤" },
    { id: "1B", name: "First Base",  icon: "🥇" },
    { id: "2B", name: "Second Base", icon: "🥈" },
    { id: "3B", name: "Third Base",  icon: "🥉" },
    { id: "SS", name: "Shortstop",   icon: "🎯" },
    { id: "LF", name: "Left Field",  icon: "🌿" },
    { id: "CF", name: "Center Field",icon: "🎽" },
    { id: "RF", name: "Right Field", icon: "💪" },
    { id: "CL", name: "Closer",      icon: "🔒" },
    { id: "EN", name: "Entertainer", icon: "🕺" },
  ];

  /* ---- Position-tag → eligible slots -------------------------------- */
  const POS = {
    P:    ["P", "CL"],
    C:    ["C"],
    "1B": ["1B"],
    SS:   ["SS", "2B"],
    INF:  ["1B", "2B", "3B", "SS"],
    INF2: ["2B", "SS", "3B"],          // infielder, primary 2B
    INF3: ["3B", "SS", "2B"],          // infielder, primary 3B
    OF:   ["LF", "CF", "RF"],
    CF:   ["CF", "LF", "RF"],
    UTIL: ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"],
    "OF1B": ["LF", "CF", "RF", "1B"],
    "1BOF": ["1B", "LF", "RF"],
    "C1B": ["C", "1B"],
    "POF": ["P", "CL", "LF", "CF", "RF"],
    "PINF": ["P", "CL", "1B", "2B", "3B", "SS"],
    EN:   ["EN"],                       // pure entertainer
  };
  // The Entertainer slot accepts ANYONE — in Banana Ball everybody performs.
  BB.eligible = (player, slotId) =>
    slotId === "EN" ? true : player.slots.indexOf(slotId) !== -1;

  /* ---- Deterministic rating generator ------------------------------
     Same name always yields the same ratings, biased by the player's
     archetype so pitchers pitch, sluggers slug, etc.                   */
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // archetype base [hit, pow, spd, def, pit, sho] and spread
  const ARCH = {
    P:    [38, 34, 50, 55, 80, 60],
    C:    [66, 70, 40, 82, 20, 66],
    POW:  [70, 84, 52, 64, 18, 64],   // corner bats (1B/3B/corner OF)
    MID:  [72, 58, 80, 82, 18, 64],   // up-the-middle (2B/SS/CF)
    OF:   [70, 70, 74, 72, 18, 66],
    UTIL: [70, 66, 70, 72, 30, 70],
    SHOW: [60, 60, 66, 58, 30, 92],   // entertainers
  };
  function archOf(tags) {
    if (tags.indexOf("P") === 0 || tags.indexOf("POF") === 0 || tags.indexOf("PINF") === 0) return "P";
    if (tags.indexOf("C") === 0 || tags.indexOf("C1B") === 0) return "C";
    if (tags.indexOf("EN") === 0) return "SHOW";
    if (tags.indexOf("SS") === 0 || tags.indexOf("INF2") === 0 || tags.indexOf("CF") === 0) return "MID";
    if (tags.indexOf("1B") === 0 || tags.indexOf("INF3") === 0 || tags.indexOf("1BOF") === 0 || tags.indexOf("OF1B") === 0) return "POW";
    if (tags.indexOf("OF") === 0) return "OF";
    return "UTIL";
  }
  function genRatings(name, archKey) {
    const r = mulberry(hash(name));
    const base = ARCH[archKey];
    const keys = ["hit", "pow", "spd", "def", "pit", "sho"];
    const out = {};
    for (let i = 0; i < keys.length; i++) {
      const v = base[i] + Math.round((r() - 0.5) * 26);   // ±13 wobble
      out[keys[i]] = Math.max(20, Math.min(95, v));
    }
    return out;
  }

  /* ---- Raw rosters: [name, posTag, sinceYear, overrides?] -----------
     Names & positions: real 2026 BBCL rosters. since/overrides tuned.  */
  const RAW = {
    bananas: [
      ["Bill LeRoy",        "C",    2020, { def: 90, sho: 92, pow: 78 }],
      ["Kyle Luigs",        "P",    2020, { pit: 90, sho: 84 }],
      ["Jackson Olson",     "INF",  2020],
      ["Kyle Jackson",      "UTIL", 2020],
      ["RobertAnthony Cruz","OF",   2020],
      ["Dakota Albritton",  "P",    2021, { sho: 95, spd: 28, pit: 72 }], // pitches on stilts
      ["Alex Ziegler",      "1B",   2021, { pow: 88 }],
      ["DR Meadows",        "CF",   2021, { spd: 90, def: 88 }],
      ["Austin Drury",      "P",    2022, { pit: 86 }],
      ["Kelsie Whitmore",   "POF",  2023, { hit: 86, spd: 86, def: 86, pit: 80, sho: 90 }], // two-way star
      ["Jocelyn Alo",       "1BOF", 2024, { pow: 95, hit: 88, sho: 88 }], // softball HR queen
      ["Reese Alexiades",   "INF2", 2025],
    ],
    party: [
      ["Andy Cosgrove",     "C",    2020, { def: 86, sho: 84 }],
      ["Bret Helton",       "P",    2020, { pit: 88 }],
      ["Jake Skole",        "OF",   2020, { pow: 84, spd: 82 }],
      ["Jason Swan",        "1B",   2020, { pow: 86 }],
      ["Mike Ballard",      "INF",  2020],
      ["Tanner Thomas",     "OF",   2021, { spd: 88 }],
      ["Chase Achuff",      "SS",   2021, { def: 88, spd: 86 }],
      ["T.J. Reeves",       "OF",   2021],
      ["Brady Kais",        "P",    2022, { pit: 85 }],
      ["Ashton Lansdell",   "INF2", 2023],
      ["Jake Lialios",      "POF",  2023, { sho: 94, pit: 72 }],   // pitcher/entertainer
      ["Noah Fisher",       "UTIL", 2024],
      ["Mark Smith",        "EN",   2024, { sho: 95 }],            // dancer/entertainer
    ],
    fire: [
      ["Eric Jones Jr.",    "C1B",  2024, { pow: 84, def: 84 }],
      ["Caden Green",       "SS",   2024, { def: 88, spd: 88 }],
      ["Lamar Sparks",      "OF",   2024, { spd: 90, pow: 80 }],
      ["Austin Temple",     "P",    2024, { pit: 88 }],
      ["Liam Spence",       "INF",  2024],
      ["Zack Phillips",     "P",    2024, { pit: 85 }],
      ["Mason Maxwell",     "UTIL", 2025],
      ["Darrien McDowell",  "1BOF", 2025, { pow: 85 }],
      ["Ga'von Wray",       "P",    2025, { pit: 84 }],
      ["Blake Morgan",      "P",    2026, { pit: 83 }],
    ],
    texas: [
      ["Taj Porter",        "C",    2025, { def: 84 }],
      ["Mac Danford",       "1B",   2025, { pow: 88 }],
      ["Jorden Hussein",    "SS",   2025, { def: 88, spd: 84 }],
      ["Jonathan Hughes",   "P",    2025, { pit: 88 }],
      ["Kyle Martin",       "OF1B", 2025, { pow: 84 }],
      ["Christian Davis",   "P",    2025, { pit: 86 }],
      ["Megan Wiggins",     "OF",   2025, { spd: 88, sho: 86 }],
      ["Jonathan Luders",   "INF2", 2026],
      ["Travis Moniot",     "INF3", 2026],
      ["Zach Watson",       "UTIL", 2026],
      ["Jose Gonzalez Jr.", "OF1B", 2026],
      ["Tre Jones",         "EN",   2026, { sho: 94 }],
    ],
    coconuts: [
      ["Erik Ostberg",      "C1B",  2026, { pow: 86, def: 82 }],
      ["Jordan Brewer",     "1BOF", 2026, { pow: 86, spd: 84 }],
      ["Peyton Chatagnier", "INF",  2026, { def: 86 }],
      ["Tanner Allen",      "OF",   2026, { hit: 84 }],
      ["Will Ethridge",     "P",    2026, { pit: 88 }],
      ["Brett Carson",      "POF",  2026, { pit: 82 }],
      ["Gideon Antle",      "OF",   2026, { spd: 86 }],
      ["Zach Smith",        "P",    2026, { pit: 85 }],
      ["Keegan James",      "P",    2026, { pit: 84 }],
      ["Kaden Bowler",      "OF",   2026, { sho: 92 }],            // OF/entertainer
    ],
    clowns: [
      ["Jackie Bradley Jr.","OF",   2026, { def: 95, spd: 88, hit: 84, sho: 86 }], // ex-MLB Gold Glove
      ["Chris Burgess",     "C",    2026, { def: 84 }],
      ["Niko Hulsizer",     "OF",   2026, { pow: 90 }],
      ["Correlle Prime",    "PINF", 2026, { pit: 84, pow: 82 }],
      ["Joe Gray Jr.",      "OF",   2026, { spd: 86, def: 84 }],
      ["Eli Paton",         "INF",  2026],
      ["Kirkland Banks",    "UTIL", 2026],
      ["Gage Voorhees",     "P",    2026, { pit: 86 }],
      ["Vinny Santarsiero", "P",    2026, { pit: 85 }],
      ["Mo'ne Davis",       "PINF", 2026, { pit: 88, sho: 92 }],  // LLWS legend
    ],
  };

  /* ---- Build the flat player list ----------------------------------- */
  BB.PLAYERS = [];
  Object.keys(RAW).forEach(teamId => {
    RAW[teamId].forEach(row => {
      const [name, tag, since, overrides] = row;
      const slots = POS[tag].slice();
      const ratings = genRatings(name, archOf(tag));
      if (overrides) Object.assign(ratings, overrides);
      BB.PLAYERS.push({
        id: teamId + ":" + name.replace(/[^a-z0-9]/gi, "").toLowerCase(),
        name, team: teamId, tag, since, slots, ratings,
      });
    });
  });

  /* ---- Lookups ------------------------------------------------------ */
  // teams that exist in a given season
  BB.teamsInYear = year => BB.TEAMS.filter(t => t.since <= year);
  // players available for a (team, year) that can play a slot
  BB.poolFor = (teamId, year, slotId) =>
    BB.PLAYERS.filter(p =>
      p.team === teamId && p.since <= year && BB.eligible(p, slotId));
})();

/* =====================================================================
   sim.js — the Banana Ball season simulation engine
   Turns a finished 11-player lineup into a 75-game World Tour record.
   ===================================================================== */
(function () {
  "use strict";
  const BB = (window.BB = window.BB || {});

  BB.SEASON_GAMES = 75;          // the 2026 World Tour visits 75 stadiums
  // Centered on the strength of a *median* lineup, so an average draft is a
  // coin flip (~.500) and only optimized rosters climb toward a perfect tour.
  const LEAGUE_AVG = 80;         // strength of an even, coin-flip tour stop
  const SCALE = 2.5;             // logistic spread (smaller = swingier / 75-0 rarer)
  const MAX_WINP = 0.997;        // even a dream team can drop a banana peel

  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

  // role-weighted value of a single player for a given duty
  function bat(p)   { const r = p.ratings; return r.hit * 0.40 + r.pow * 0.35 + r.spd * 0.25; }
  function glove(p) { const r = p.ratings; return r.def * 0.72 + r.spd * 0.28; }
  function arm(p)   { return p.ratings.pit; }

  /* lineup = { P, C, 1B, 2B, 3B, SS, LF, CF, RF, CL, EN } of players */
  BB.rateLineup = function (lineup) {
    const fielders = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"].map(s => lineup[s]);
    const bats = fielders.concat([lineup.EN]);          // 9 in the order
    const all = BB.SLOTS.map(s => lineup[s.id]);

    const offense   = mean(bats.map(bat));
    const defense   = mean(fielders.map(glove));
    const pitching  = arm(lineup.P) * 0.6 + arm(lineup.CL) * 0.4;
    const flair      = mean(all.map(p => p.ratings.sho));

    // chemistry: reward spreading picks across teams & seasons (legacy bonus)
    const teams = new Set(all.map(p => p.team)).size;     // 1..6
    const years = new Set(all.map(p => p.since)).size;     // 1..7
    const chem = (teams - 1) * 0.9 + (years - 1) * 0.5;    // up to ~7.5

    const components = { offense, defense, pitching, flair, chem, teams, years };
    const strength =
      offense * 0.33 + defense * 0.25 + pitching * 0.30 + flair * 0.12 + chem;

    return { strength, components };
  };

  BB.simulate = function (lineup) {
    const rated = BB.rateLineup(lineup);
    const winP = Math.min(MAX_WINP, 1 / (1 + Math.exp(-(rated.strength - LEAGUE_AVG) / SCALE)));

    // A fresh tour every time you finish a draft — an optimized lineup gets its
    // real shot at 75-0, and you have to re-draft (not re-roll) to try again.
    let wins = 0, streak = 0, best = 0;
    const log = [];
    for (let g = 0; g < BB.SEASON_GAMES; g++) {
      // each tour stop has its own little wobble in difficulty
      const opp = (Math.random() - 0.5) * 0.06;
      const won = Math.random() < winP - opp;
      if (won) { wins++; streak++; best = Math.max(best, streak); }
      else { streak = 0; }
      log.push(won);
    }
    const losses = BB.SEASON_GAMES - wins;
    return {
      wins, losses, winP, best,
      perfect: losses === 0,
      strength: rated.strength,
      components: rated.components,
      log,
      grade: gradeFor(wins),
    };
  };

  // Tiers are calibrated to the recentered curve: a median (~.500) draft lands
  // in C, a well-optimized roster reaches A/S, and 75-0 is the rare summit.
  function gradeFor(w) {
    const g = BB.SEASON_GAMES;
    if (w === g) return { tier: "PERFECT", label: "🏆 PERFECT TOUR — 75-0!" };
    if (w >= g * 0.93) return { tier: "S", label: "Banana Ball Royalty" };   // ~70+
    if (w >= g * 0.82) return { tier: "A", label: "Tour Champions" };        // ~62+
    if (w >= g * 0.66) return { tier: "B", label: "Crowd Favorites" };       // ~50+
    if (w >= g * 0.49) return { tier: "C", label: "Solid Season" };          // ~37+
    if (w >= g * 0.33) return { tier: "D", label: "Rebuilding Year" };       // ~25+
    return { tier: "F", label: "Back to the Drawing Board" };
  }
})();

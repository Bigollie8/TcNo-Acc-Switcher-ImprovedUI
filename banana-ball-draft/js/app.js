/* =====================================================================
   app.js — game state, the slot machine, drafting and the results screen
   ===================================================================== */
(function () {
  "use strict";
  const BB = window.BB;
  const $ = sel => document.querySelector(sel);
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };
  const rand = arr => arr[Math.floor(Math.random() * arr.length)];

  /* ---------------- game state ------------------------------------- */
  const state = {
    mode: "standard",            // 'standard' | 'hard'
    picks: {},                   // slotId -> player
    drafted: new Set(),
    index: 0,                    // current slot index
    spin: null,                  // { year, team }
    phase: "start",              // start | spin | choose | results
  };

  /* ---------------- contextual overall ----------------------------- */
  function ovr(p, slotId) {
    const r = p.ratings;
    if (slotId === "P" || slotId === "CL")
      return Math.round(r.pit * 0.70 + r.sho * 0.15 + r.def * 0.15);
    if (slotId === "EN")
      return Math.round(r.sho * 0.60 + r.hit * 0.25 + r.spd * 0.15);
    const bat = r.hit * 0.40 + r.pow * 0.35 + r.spd * 0.25;
    const glove = r.def * 0.72 + r.spd * 0.28;
    return Math.round(bat * 0.50 + glove * 0.40 + r.sho * 0.10);
  }

  /* ---------------- screens ---------------------------------------- */
  const screens = {
    start: $("#screen-start"),
    draft: $("#screen-draft"),
    results: $("#screen-results"),
  };
  function show(name) {
    Object.keys(screens).forEach(k => screens[k].classList.toggle("hidden", k !== name));
  }

  /* ================================================================ */
  /*  START                                                            */
  /* ================================================================ */
  function initStart() {
    document.querySelectorAll("[data-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-mode]").forEach(b => b.classList.remove("on"));
        btn.classList.add("on");
        state.mode = btn.dataset.mode;
      });
    });
    $("#play-btn").addEventListener("click", startDraft);
    $("#rules-toggle").addEventListener("click", () => $("#rules-body").classList.toggle("hidden"));
    renderBest();
  }

  function renderBest() {
    const best = loadBest();
    const node = $("#best-line");
    if (!best) { node.textContent = "No tour recorded yet — go build a lineup!"; return; }
    node.innerHTML =
      `Your best tour: <strong>${best.wins}-${BB.SEASON_GAMES - best.wins}</strong>` +
      (best.perfect ? " 🏆 <strong>PERFECT</strong>" : "") +
      ` &middot; ${best.grade}`;
  }

  /* ================================================================ */
  /*  DRAFT                                                            */
  /* ================================================================ */
  function startDraft() {
    state.picks = {};
    state.drafted = new Set();
    state.index = 0;
    state.spin = null;
    state.phase = "spin";
    show("draft");
    $("#draft").classList.toggle("hard", state.mode === "hard");
    renderBoard();
    renderStage();
  }

  function currentSlot() { return BB.SLOTS[state.index]; }

  // Build the board of 11 slots
  function renderBoard() {
    const board = $("#board");
    board.innerHTML = "";
    BB.SLOTS.forEach((slot, i) => {
      const pick = state.picks[slot.id];
      const cell = el("div", "cell");
      cell.classList.toggle("filled", !!pick);
      cell.classList.toggle("active", i === state.index && state.phase !== "results");
      if (pick) {
        const t = BB.teamById(pick.team);
        cell.style.setProperty("--team", t.color);
        cell.appendChild(el("div", "cell-slot", `${slot.icon} ${slot.id}`));
        cell.appendChild(el("div", "cell-name", pick.name));
        const meta = el("div", "cell-meta",
          `<span class="chip" style="background:${t.color};color:${t.ink}">${t.emoji} ${t.short}</span>` +
          `<span class="yr">'${String(pick.since).slice(2)}</span>`);
        cell.appendChild(meta);
        if (state.mode === "standard" || state.phase === "results")
          cell.appendChild(el("div", "cell-ovr", `<b>${ovr(pick, slot.id)}</b> OVR`));
      } else {
        cell.appendChild(el("div", "cell-slot", `${slot.icon} ${slot.id}`));
        cell.appendChild(el("div", "cell-empty", slot.name));
      }
      board.appendChild(cell);
    });
    const done = Object.keys(state.picks).length;
    $("#progress").textContent = `${done} / ${BB.SLOTS.length} drafted`;
    $("#progress-bar").style.width = (done / BB.SLOTS.length * 100) + "%";
  }

  // The pick stage: either the spin machine or the player choices
  function renderStage() {
    const stage = $("#stage");
    stage.innerHTML = "";
    const slot = currentSlot();
    stage.appendChild(el("div", "stage-title",
      `Pick ${state.index + 1} of ${BB.SLOTS.length} — <span class="slot-tag">${slot.icon} ${slot.name}</span>`));

    if (state.phase === "spin") {
      const reel = el("div", "reel");
      reel.innerHTML =
        `<div class="reel-cell" id="reel-year">????</div>` +
        `<div class="reel-x">×</div>` +
        `<div class="reel-cell" id="reel-team">??????</div>`;
      stage.appendChild(reel);
      const btn = el("button", "spin-btn", "🎰 SPIN");
      btn.addEventListener("click", () => doSpin(btn));
      stage.appendChild(btn);
      stage.appendChild(el("p", "hint",
        slot.id === "EN"
          ? "Entertainer: anybody on the spun roster can take the stage."
          : "Spin a season &amp; a team, then draft from that roster. No re-spins — choose wisely."));
    }

    if (state.phase === "choose") {
      const { year, team } = state.spin;
      const t = BB.teamById(team);
      stage.appendChild(el("div", "spun",
        `<span class="chip big" style="background:${t.color};color:${t.ink}">${t.emoji} ${t.name}</span>` +
        `<span class="spun-year">${year} season</span>`));
      const pool = availablePool(team, year, slot.id);
      const grid = el("div", "choices");
      pool.forEach(p => grid.appendChild(choiceCard(p, slot.id)));
      stage.appendChild(grid);
    }
  }

  // find a (year, team) combo that has at least one undrafted eligible player
  function pickValidSpin(slotId) {
    for (let tries = 0; tries < 60; tries++) {
      const year = rand(BB.YEARS);
      const team = rand(BB.teamsInYear(year)).id;
      if (availablePool(team, year, slotId).length) return { year, team };
    }
    // exhaustive fallback
    for (const year of BB.YEARS)
      for (const t of BB.teamsInYear(year))
        if (availablePool(t.id, year, slotId).length) return { year, team: t.id };
    return null;
  }

  function availablePool(team, year, slotId) {
    return BB.poolFor(team, year, slotId)
      .filter(p => !state.drafted.has(p.id))
      .sort((a, b) => ovr(b, slotId) - ovr(a, slotId));
  }

  function doSpin(btn) {
    btn.disabled = true;
    const slot = currentSlot();
    const result = pickValidSpin(slot.id);
    const reelYear = $("#reel-year"), reelTeam = $("#reel-team");
    let ticks = 0;
    const spinTimer = setInterval(() => {
      reelYear.textContent = rand(BB.YEARS);
      const tm = rand(BB.TEAMS);
      reelTeam.textContent = tm.emoji + " " + tm.short;
      ticks++;
      if (ticks > 14) {
        clearInterval(spinTimer);
        const t = BB.teamById(result.team);
        reelYear.textContent = result.year;
        reelTeam.textContent = t.emoji + " " + t.short;
        reelTeam.style.color = t.color;
        setTimeout(() => {
          state.spin = result;
          state.phase = "choose";
          renderStage();
        }, 450);
      }
    }, 70);
  }

  function choiceCard(p, slotId) {
    const t = BB.teamById(p.team);
    const card = el("button", "pcard");
    card.style.setProperty("--team", t.color);
    const head = el("div", "pcard-head");
    head.innerHTML =
      `<span class="pcard-pos">${slotId}</span>` +
      `<span class="pcard-ovr">${state.mode === "hard" ? "?" : ovr(p, slotId)}</span>`;
    card.appendChild(head);
    card.appendChild(el("div", "pcard-name", p.name));
    card.appendChild(el("div", "pcard-tag", tagLabel(p.tag) + " &middot; since " + p.since));
    if (state.mode === "standard") card.appendChild(statBars(p));
    else card.appendChild(el("div", "pcard-hidden", "🙈 stats hidden — Hard Mode"));
    card.addEventListener("click", () => choose(p));
    return card;
  }

  const STAT_DEFS = [["pow", "PWR"], ["hit", "HIT"], ["spd", "SPD"], ["def", "DEF"], ["pit", "PIT"], ["sho", "SHO"]];
  function statBars(p) {
    const wrap = el("div", "bars");
    STAT_DEFS.forEach(([k, lbl]) => {
      const row = el("div", "bar-row");
      row.innerHTML =
        `<span class="bar-lbl">${lbl}</span>` +
        `<span class="bar"><span class="bar-fill" style="width:${p.ratings[k]}%"></span></span>` +
        `<span class="bar-num">${p.ratings[k]}</span>`;
      wrap.appendChild(row);
    });
    return wrap;
  }
  function tagLabel(tag) {
    const map = { P: "Pitcher", C: "Catcher", "1B": "First Base", SS: "Shortstop",
      INF: "Infielder", INF2: "2B / Infield", INF3: "3B / Infield", OF: "Outfielder",
      CF: "Center Field", UTIL: "Utility", OF1B: "OF / 1B", "1BOF": "1B / OF",
      C1B: "Catcher / 1B", POF: "Pitcher / OF", PINF: "Pitcher / Infield", EN: "Entertainer" };
    return map[tag] || tag;
  }

  function choose(p) {
    const slot = currentSlot();
    state.picks[slot.id] = p;
    state.drafted.add(p.id);
    state.index++;
    if (state.index >= BB.SLOTS.length) {
      renderBoard();
      return finishDraft();
    }
    state.spin = null;
    state.phase = "spin";
    renderBoard();
    renderStage();
  }

  /* ================================================================ */
  /*  RESULTS                                                          */
  /* ================================================================ */
  let lastResult = null;
  function finishDraft() {
    state.phase = "results";
    const res = BB.simulate(state.picks);
    lastResult = res;
    saveBest(res);
    renderResults(res);
    show("results");
    if (res.perfect) bananaRain();
  }

  function renderResults(res) {
    const c = res.components;
    $("#result-record").textContent = `${res.wins}-${res.losses}`;
    $("#result-grade").innerHTML =
      `<span class="tier tier-${res.grade.tier}">${res.grade.tier}</span> ${res.grade.label}`;
    $("#result-sub").textContent = res.perfect
      ? "You ran the table on all 75 stops of the World Tour. Absolute legends."
      : `Per-game win chance ${(res.winP * 100).toFixed(1)}% · best streak ${res.best} · Banana Rating ${res.strength.toFixed(1)}`;

    const comp = $("#result-components");
    comp.innerHTML = "";
    [["Offense", c.offense], ["Defense", c.defense], ["Pitching", c.pitching],
     ["Showmanship", c.flair], ["Chemistry", c.chem]].forEach(([lbl, v]) => {
      const row = el("div", "comp-row");
      const pct = Math.max(4, Math.min(100, lbl === "Chemistry" ? v / 7.5 * 100 : v));
      row.innerHTML =
        `<span class="comp-lbl">${lbl}</span>` +
        `<span class="bar"><span class="bar-fill" style="width:${pct}%"></span></span>` +
        `<span class="bar-num">${lbl === "Chemistry" ? "+" + v.toFixed(1) : Math.round(v)}</span>`;
      comp.appendChild(row);
    });
    $("#chem-note").textContent =
      `${c.teams} team${c.teams > 1 ? "s" : ""} · ${c.years} season${c.years > 1 ? "s" : ""} represented — spread your picks for a chemistry boost.`;

    // reveal full board with ratings
    renderResultBoard();
    renderBest();
  }

  function renderResultBoard() {
    const board = $("#result-board");
    board.innerHTML = "";
    BB.SLOTS.forEach(slot => {
      const p = state.picks[slot.id];
      const t = BB.teamById(p.team);
      const cell = el("div", "cell filled");
      cell.style.setProperty("--team", t.color);
      cell.appendChild(el("div", "cell-slot", `${slot.icon} ${slot.id}`));
      cell.appendChild(el("div", "cell-name", p.name));
      cell.appendChild(el("div", "cell-meta",
        `<span class="chip" style="background:${t.color};color:${t.ink}">${t.emoji} ${t.short}</span>` +
        `<span class="yr">'${String(p.since).slice(2)}</span>`));
      cell.appendChild(el("div", "cell-ovr", `<b>${ovr(p, slot.id)}</b> OVR`));
      board.appendChild(cell);
    });
  }

  function initResults() {
    $("#again-btn").addEventListener("click", () => { show("start"); state.phase = "start"; });
    $("#redraft-btn").addEventListener("click", startDraft);
    $("#share-btn").addEventListener("click", shareResult);
  }

  function shareResult() {
    const r = lastResult;
    const lineup = BB.SLOTS.map(s => {
      const p = state.picks[s.id];
      return `${s.id}: ${p.name} (${BB.teamById(p.team).short} '${String(p.since).slice(2)})`;
    }).join("\n");
    const text =
      `🍌 75-0 Banana Ball Lineup\n` +
      `Record: ${r.wins}-${r.losses} ${r.perfect ? "🏆 PERFECT TOUR!" : ""}\n` +
      `Grade: ${r.grade.tier} — ${r.grade.label}\n\n${lineup}\n\nCan you go 75-0?`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast("Result copied to clipboard!"),
        () => fallbackShare(text));
    } else fallbackShare(text);
  }
  function fallbackShare(text) {
    window.prompt("Copy your result:", text);
  }

  /* ---------------- best record (localStorage) --------------------- */
  const KEY = "bb75-best";
  function loadBest() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
  }
  function saveBest(res) {
    const best = loadBest();
    if (!best || res.wins > best.wins) {
      localStorage.setItem(KEY, JSON.stringify({
        wins: res.wins, perfect: res.perfect, grade: res.grade.label,
      }));
    }
  }

  /* ---------------- little flourishes ------------------------------ */
  function toast(msg) {
    const t = el("div", "toast", msg);
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 1800);
  }
  function bananaRain() {
    const layer = el("div", "rain");
    document.body.appendChild(layer);
    for (let i = 0; i < 40; i++) {
      const b = el("span", "banana", "🍌");
      b.style.left = Math.random() * 100 + "vw";
      b.style.animationDuration = (2.5 + Math.random() * 2.5) + "s";
      b.style.animationDelay = (Math.random() * 1.5) + "s";
      b.style.fontSize = (18 + Math.random() * 26) + "px";
      layer.appendChild(b);
    }
    setTimeout(() => layer.remove(), 6000);
  }

  /* ---------------- boot ------------------------------------------- */
  document.addEventListener("DOMContentLoaded", () => {
    initStart();
    initResults();
    show("start");
  });
})();

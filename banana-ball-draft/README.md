# 🍌 75-0 — Build the Perfect Banana Ball Lineup

A fan game in the spirit of [82-0](https://www.82-0.com/) (NBA) and
[Diamond Draft](https://diamond-draft.app/) (MLB), themed around the
**Savannah Bananas** and the rest of the **Banana Ball Championship League**.

> Spin a **season** and a **Banana Ball team**, draft a player from that roster
> for every spot in your lineup, then simulate all **75 stops of the World Tour**.
> Can you build an undefeated **75-0** season?

## How to play

1. Pick a mode — **Standard** (ratings visible) or **Hard** (ratings hidden, draft on gut & knowledge).
2. For each of the 11 lineup spots, hit **SPIN**. The slot machine lands on a
   **season (2020–2026)** and a **team**.
3. Draft any available player who was on that roster that year. **No re-spins.**
4. Fill all 11 spots, then watch the 75-game tour get simulated and get your record + grade.

### The lineup (11 spots)
Pitcher · Catcher · 1B · 2B · 3B · SS · LF · CF · RF · **Closer** · **Entertainer**

The **Entertainer** slot is a Banana-Ball twist — anyone on the spun roster can take it,
and Showmanship matters most there.

### The seasons & teams (real timeline)
The slot machine only lands on teams that actually existed that year:

| Season | Teams available |
|--------|-----------------|
| 2020–2023 (legacy) | Savannah Bananas, Party Animals |
| 2024 | + Firefighters |
| 2025 | + Texas Tailgaters |
| 2026 | + Loco Beach Coconuts, Indianapolis Clowns |

### Chemistry
Spreading your picks across **more teams and more seasons** boosts your squad's
chemistry rating — leaning entirely on one era (e.g. an all-legacy lineup) is a
tougher road to 75-0.

## Running it

It's a plain static site — **no build step, no dependencies**.

- **Just open `index.html`** in any browser, **or**
- Serve the folder: `python3 -m http.server` then visit `http://localhost:8000`, **or**
- Drop the folder on GitHub Pages / Netlify / Vercel.

## Project layout

```
banana-ball-draft/
├── index.html      # markup + screens
├── styles.css      # all styling (banana-yellow theme)
├── js/
│   ├── data.js     # teams, seasons, rosters, ratings
│   ├── sim.js      # season simulation engine
│   └── app.js      # game state, slot machine, draft, results
└── README.md
```

Want to tweak the rosters, ratings, tenures, or season length? Everything lives in
`js/data.js` (rosters/ratings) and the constants at the top of `js/sim.js`
(`SEASON_GAMES`, `LEAGUE_AVG`, `SCALE`).

## Disclaimer

Rosters are based on the real 2026 Banana Ball Championship League teams. Player
**tenure years** and the in-game **ratings** are approximations for gameplay —
Banana Ball doesn't publish conventional box-score stats, so treat the numbers like
a video-game rating, not an official stat line.

This is an **unofficial fan project** and is **not affiliated with or endorsed by**
the Savannah Bananas or Banana Ball.

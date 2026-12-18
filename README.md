# Gossip: a village whodunit

Someone stole something precious last night. Four villagers each saw one piece of what
happened, but every time the story is retold, details can get garbled ("the baker" turns into
"the banker"). Talk to villagers, compare their stories on the Clue Board, and name the thief
before nightfall.

### What makes it hard
- **The thief is in town.** Every villager has a job, and the villager whose job matches the
  culprit is the thief. They pose as an eyewitness and spread a false story that frames
  someone else (on Hard they fake two details). When two "eyewitnesses" disagree, look at
  their jobs: the one accused by the other eyewitness is the liar.
- **Talking takes time.** Each conversation costs 10, 20 or 30 in-game minutes, and the world
  fast-forwards to catch up. You can't interview everyone.
- **Fuzzy memory.** On Normal and Hard, villagers only remember the last 2 names (or just 1) a rumor
  passed through, so a long chain's original source becomes "?".
- **Garbling and the fibber.** Every retelling can twist a detail, and one villager twists them
  much more often.

## How to run

Double-click `index.html`. It opens in any modern browser (Chrome, Edge or Firefox). It needs
no installs and no internet connection.

## Controls

| Key | Action |
|---|---|
| WASD / arrow keys | Walk |
| E / Space | Talk to the nearest villager (press again to close) |
| Esc | Close the conversation |

## How it works

| File | What it does |
|---|---|
| `js/data.js` | The story content: suspects, items, places, times, which words sound alike, difficulty settings. It also checks itself for typos when the page loads. |
| `js/utils.js` | Small helpers: random numbers, shuffling, the clock, world size. |
| `js/gossip.js` | **The core idea.** How a rumor passes from one villager to another, gains a "hop", and may get distorted. |
| `js/characters.js` | The `Villager` class (a state machine: wander → gossip → listening → goingHome → gone) and the `Player` class. |
| `js/render.js` | Drawing on the canvas: houses, people, speech bubbles, sunset. |
| `js/game.js` | The `Game` class: game loop, keyboard input, rules, scoring. |
| `js/ui.js` | The HTML parts: dialog box, Clue Board, accusation form, results. |
| `js/main.js` | Starts everything. |

### Programming concepts used
- **Classes and objects**: `Game`, `Villager`, `Player`
- **State machines**: each villager's `state` and the game's `state`
- **Game loop** with `requestAnimationFrame` and a capped time step (`dt`), so movement speed doesn't depend on frame rate
- **Collision and distance checks**: villagers gossip when they get close
- **Data structures**: each villager's knowledge is an object of `{ value, hops, chain }`, and the Clue Board groups notes with a `Map`
- **Randomness**: who the witnesses are, the secret, and the distortions change every game
- **DOM manipulation**: building the Clue Board and forms from data

- **Time debt**: conversations add to `timeDebt`, which the game loop pays off by running the world faster than the player

### Ideas for extending it
- Let the player *spread* a rumor to test someone's honesty
- Add a second day where the villagers who went home come back
- Save high scores with `localStorage`

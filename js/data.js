// =====================================================================
// data.js — all of the game's "content" lives here.
// Changing these lists changes the story without touching game logic.
// =====================================================================

// The secret has four parts ("slots"). Each villager may know some of them.
const SLOTS = ["who", "item", "place", "time"];

const SLOT_LABELS = {
  who: "Who did it?",
  item: "What was taken?",
  place: "Where was it taken from?",
  time: "When did it happen?",
};

// Used on the results screen: "Ada saw ___".
const SLOT_WITNESSED = {
  who: "who did it",
  item: "what was taken",
  place: "where it was taken from",
  time: "when it happened",
};

// Every possible answer for each slot.
const OPTIONS = {
  who:   ["the baker", "the banker", "the barber", "the butcher", "the beekeeper", "the bard"],
  item:  ["golden goose", "golden rose", "garden hose", "silver spoon", "silver moon", "wooden spoon"],
  place: ["the mill", "the hill", "the well", "the chapel", "the stable", "the tavern"],
  time:  ["at midnight", "at noon", "at dawn", "at dusk", "at nine", "at nightfall"],
};

// When a rumor is retold, a detail can get garbled into something that
// SOUNDS similar. This table says what each answer can turn into.
const CONFUSABLE = {
  // who
  "the baker":     ["the banker", "the barber", "the butcher"],
  "the banker":    ["the baker", "the bard"],
  "the barber":    ["the baker", "the bard"],
  "the butcher":   ["the baker", "the beekeeper"],
  "the beekeeper": ["the butcher", "the baker"],
  "the bard":      ["the barber", "the banker"],
  // item
  "golden goose":  ["golden rose", "garden hose"],
  "golden rose":   ["golden goose", "garden hose"],
  "garden hose":   ["golden goose", "golden rose"],
  "silver spoon":  ["silver moon", "wooden spoon"],
  "silver moon":   ["silver spoon", "golden rose"],
  "wooden spoon":  ["silver spoon", "garden hose"],
  // place
  "the mill":      ["the hill", "the well"],
  "the hill":      ["the mill", "the well"],
  "the well":      ["the mill", "the hill", "the chapel"],
  "the chapel":    ["the stable", "the well"],
  "the stable":    ["the chapel", "the tavern"],
  "the tavern":    ["the stable", "the chapel"],
  // time
  "at midnight":   ["at nightfall", "at nine", "at noon"],
  "at noon":       ["at midnight", "at nine"],
  "at dawn":       ["at dusk"],
  "at dusk":       ["at dawn", "at nightfall"],
  "at nine":       ["at noon", "at nightfall"],
  "at nightfall":  ["at midnight", "at dusk"],
};

// Every villager has a job. Six of them match the suspects above
// (so the thief is a real villager); these four are never suspects.
const OTHER_JOBS = ["the weaver", "the potter", "the tailor", "the cobbler"];

const VILLAGER_NAMES  =["Ada", "Bram", "Cleo", "Dov", "Esme", "Finn", "Greta", "Hugo", "Ivy", "Jory"];
const VILLAGER_COLORS = ["#e76f51", "#2a9d8f", "#d4a72c", "#8e6cc0", "#f4a261",
                         "#457b9d", "#d1495b", "#6a994e", "#e47aa8", "#9c6b5e"];

const GREETINGS = [
  "Oh! Have you heard?",
  "Come closer, I shouldn't be telling you this...",
  "You didn't hear it from me, but...",
  "Psst! Over here.",
  "Well, since you asked so nicely...",
  "Everyone's talking about it!",
];

const NOTHING_LINES = [
  "Haven't heard a thing about the theft. Strange days!",
  "Theft? Nobody tells me anything.",
  "I've been busy with my chores. Ask someone else!",
  "No idea, but if you learn anything, come back and tell me!",
];

// Difficulty settings.
//   dayLength : real seconds from 8 AM to 8 PM
//   mutation  : chance an ordinary villager garbles a detail when retelling it
//   fibber    : the same chance for the one villager who loves to embellish
//   leave     : witnesses go home somewhere in this part of the day (0 = morning, 1 = night)
//   talkCost  : in-game minutes that one conversation uses up
//   thiefLies : how many parts of the story the thief fakes as an "eyewitness"
//   memory    : how many names back a villager remembers ("Bram told me, who heard it from...")
const DIFFICULTY = {
  easy:   { label: "Easy",   dayLength: 240, mutation: 0.06, fibber: 0.5,  leave: [0.45, 0.85],
            talkCost: 10, thiefLies: 1, memory: Infinity },
  normal: { label: "Normal", dayLength: 180, mutation: 0.12, fibber: 0.6,  leave: [0.30, 0.70],
            talkCost: 20, thiefLies: 1, memory: 2 },
  hard:   { label: "Hard",   dayLength: 150, mutation: 0.18, fibber: 0.75, leave: [0.15, 0.50],
            talkCost: 30, thiefLies: 2, memory: 1 },
};
const DAY_MINUTES = 12 * 60; // 8 AM to 8 PM

// Sanity check: every garbled answer must be a real answer from the SAME slot.
// If someone edits the lists above and makes a typo, this prints an error in the console.
(function validateData() {
  for (const slot of SLOTS) {
    for (const value of OPTIONS[slot]) {
      const targets = CONFUSABLE[value];
      console.assert(Array.isArray(targets) && targets.length > 0,
        `data.js: "${value}" has no CONFUSABLE entry`);
      for (const t of targets || []) {
        console.assert(OPTIONS[slot].includes(t),
          `data.js: "${value}" can become "${t}", which is not a ${slot} option`);
        console.assert(t !== value, `data.js: "${value}" lists itself as confusable`);
      }
    }
  }
  console.assert(VILLAGER_NAMES.length === VILLAGER_COLORS.length, "data.js: names/colors length mismatch");
  console.assert(VILLAGER_NAMES.length >= SLOTS.length + 2, "data.js: need enough villagers for witnesses + fibber + thief");
  console.assert(OPTIONS.who.length + OTHER_JOBS.length === VILLAGER_NAMES.length,
    "data.js: every villager needs exactly one job");
})();

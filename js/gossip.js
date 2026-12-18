// =====================================================================
// gossip.js — the heart of the game: how rumors spread and decay.
//
// Each villager's knowledge looks like this:
//   villager.knowledge.who = { value: "the baker", hops: 2, chain: ["Bram", "Ada"] }
//
//   value : what they believe
//   hops  : how many retellings away from an eyewitness (0 = saw it themselves)
//   chain : who they heard it from, nearest first; the last name is the eyewitness
// =====================================================================

// Garble a detail into something that sounds similar.
function distort(value) {
  const options = CONFUSABLE[value];
  return options && options.length ? pick(options) : value;
}

// `speaker` tells everything they know to `listener`.
// `memory` = how many names of the chain the listener can remember;
// on harder levels the original source gets forgotten ("...").
// Returns true if the listener learned or changed anything.
function tellRumor(speaker, listener, memory = Infinity) {
  let changed = false;

  for (const slot of SLOTS) {
    const heard = speaker.knowledge[slot];
    if (!heard) continue; // speaker knows nothing about this part

    const current = listener.knowledge[slot];
    const newHops = heard.hops + 1;

    // The listener only believes the new version if:
    //  - they knew nothing before, or
    //  - it is "fresher" (closer to an eyewitness) than what they had, or
    //  - it is just as fresh but different (30% chance they switch sides).
    const believe =
      !current ||
      newHops < current.hops ||
      (newHops === current.hops && current.value !== heard.value && Math.random() < 0.3);

    if (!believe) continue;

    // Retelling may garble the detail. The fibber garbles far more often.
    const value = Math.random() < speaker.mutationRate ? distort(heard.value) : heard.value;

    listener.knowledge[slot] = {
      value,
      hops: newHops,
      chain: [speaker.name, ...heard.chain].slice(0, memory),
    };
    changed = true;
  }
  return changed;
}

// Sentence fragments used when a villager tells YOU what they know.
const SLOT_PHRASES = {
  who:   (v) => `it was <b>${v}</b> who did it`,
  item:  (v) => `the <b>${v}</b> was stolen`,
  place: (v) => `it was taken from <b>${v}</b>`,
  time:  (v) => `it happened <b>${v}</b>`,
};

// Explains where a villager got a piece of information.
function sourceText(k) {
  if (k.hops === 0) return "I saw it with my own eyes!";
  if (k.hops === 1) return `${k.chain[0]} saw it and told me.`;
  // On harder levels the rest of the chain may have been forgotten.
  if (k.chain.length < 2) return `${k.chain[0]} told me, but I don't remember where they heard it.`;
  if (k.hops === 2) return `${k.chain[0]} told me. They got it from ${k.chain[1]}, who saw it.`;
  return `${k.chain[0]} told me. They got it from ${k.chain[1]}, who heard it from someone else.`;
}

// Everything a villager will tell the player, as a list of lines.
function describeKnowledge(villager) {
  const lines = [];
  for (const slot of SLOTS) {
    const k = villager.knowledge[slot];
    if (!k) continue;
    lines.push({ slot, html: capitalize(SLOT_PHRASES[slot](k.value)) + ".", source: sourceText(k) });
  }
  return lines;
}

// A deep-enough copy of someone's knowledge, so later rumors don't change your notes.
function snapshotKnowledge(villager) {
  const copy = {};
  for (const slot of SLOTS) {
    const k = villager.knowledge[slot];
    if (k) copy[slot] = { value: k.value, hops: k.hops, chain: k.chain.slice() };
  }
  return copy;
}

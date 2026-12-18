// =====================================================================
// game.js — the Game class: game loop, input, rules and drawing.
// =====================================================================

const TALK_RANGE = 52;    // how close you must be to talk to someone
const GOSSIP_RANGE = 46;  // how close two villagers must be to gossip
const KEYMAP = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
};

class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;

    // Draw at the screen's real pixel density so text stays sharp.
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * this.dpr;
    canvas.height = H * this.dpr;
    this.ctx = canvas.getContext("2d");

    this.houses = buildHouses();
    this.background = renderBackground(this.houses, this.dpr);

    // States: "menu", "playing", "paused", "accusing", "over"
    this.state = "menu";
    this.keys = new Set();
    this.villagers = [];
    this.player = new Player();
    this.dayProgress = 0;

    this.bindInput();
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  // ---------------------------------------------------------------- setup
  start(difficulty) {
    this.settings = DIFFICULTY[difficulty] || DIFFICULTY.normal;

    // Pick the secret.
    this.truth = {};
    for (const slot of SLOTS) this.truth[slot] = pick(OPTIONS[slot]);

    // Create villagers (villager i lives in house i).
    this.villagers = VILLAGER_NAMES.map((n, i) => new Villager(n, VILLAGER_COLORS[i], this.houses[i]));
    for (const v of this.villagers) v.mutationRate = this.settings.mutation;

    // Everyone gets a job. Whoever has the guilty job is the thief.
    const jobs = shuffle([...OPTIONS.who, ...OTHER_JOBS]);
    this.villagers.forEach((v, i) => { v.job = jobs[i]; });
    this.thief = this.villagers.find((v) => v.job === this.truth.who);
    this.thief.isThief = true;

    // Four OTHER villagers each witnessed ONE part of the secret.
    const others = shuffle(this.villagers.filter((v) => v !== this.thief));
    const [lo, hi] = this.settings.leave;
    this.witnesses = others.slice(0, SLOTS.length);
    this.witnesses.forEach((v, i) => {
      const slot = SLOTS[i];
      v.witnessSlot = slot;
      v.knowledge[slot] = { value: this.truth[slot], hops: 0, chain: [] };
      v.leaveAt = rand(lo, hi);
    });

    // One other villager can't help embellishing.
    this.fibber = others[SLOTS.length];
    this.fibber.isFibber = true;
    this.fibber.mutationRate = this.settings.fibber;

    // The thief stays in town all day and pretends to be an eyewitness,
    // framing someone else. We never frame the real "who" witness, so a
    // careful player can always work out which eyewitness is lying.
    const whoWitness = this.witnesses[0];
    this.lies = {
      who: pick(OPTIONS.who.filter((o) => o !== this.truth.who && o !== whoWitness.job)),
    };
    const extraLies = shuffle(SLOTS.filter((s) => s !== "who")).slice(0, this.settings.thiefLies - 1);
    for (const slot of extraLies) {
      this.lies[slot] = pick(OPTIONS[slot].filter((o) => o !== this.truth[slot]));
    }
    for (const slot in this.lies) {
      this.thief.knowledge[slot] = { value: this.lies[slot], hops: 0, chain: [] };
    }

    this.timeDebt = 0; // conversation time still to be "paid" by fast-forwarding

    this.player = new Player();
    this.notes = {};
    this.time = 0;
    this.dayProgress = 0;
    this.nearest = null;
    this.dialogWith = null;
    this.flags = {};
    this.keys.clear();

    this.ui.reset();
    this.ui.renderBoard(this.notes);
    this.state = "playing";
    this.last = performance.now();
  }

  // ---------------------------------------------------------------- input
  bindInput() {
    window.addEventListener("keydown", (e) => {
      if (this.state !== "playing") return;
      const dir = KEYMAP[e.code];
      if (dir) {
        this.keys.add(dir);
        e.preventDefault(); // stop arrow keys from scrolling the page
      } else if (e.code === "KeyE" || e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) this.interact();
      } else if (e.code === "Escape") {
        this.closeDialog();
      }
    });
    window.addEventListener("keyup", (e) => {
      const dir = KEYMAP[e.code];
      if (dir) this.keys.delete(dir);
    });
    // If the window loses focus while a key is held, forget it (no "stuck" walking).
    window.addEventListener("blur", () => this.keys.clear());
  }

  interact() {
    if (this.dialogWith) { this.closeDialog(); return; }
    const v = this.nearest;
    if (!v) return;

    this.dialogWith = v;
    this.dialogBusy = v.state === "gossip";
    if (this.dialogBusy) {
      this.ui.showBusy(v);
      return;
    }
    if (v.state === "wander") v.state = "listening"; // stop and chat

    const lines = describeKnowledge(v);
    this.notes[v.name] = { slots: snapshotKnowledge(v), at: formatClock(this.dayProgress) };
    this.ui.showDialog(v, lines, this.settings.talkCost);

    // Chatting takes time. Convert the cost from in-game minutes to real seconds.
    this.timeDebt += (this.settings.talkCost / DAY_MINUTES) * this.settings.dayLength;
    this.ui.renderBoard(this.notes);
  }

  closeDialog() {
    if (!this.dialogWith) return;
    this.dialogWith.release();
    this.dialogWith = null;
    this.dialogBusy = false;
    this.ui.hideDialog();
  }

  // ----------------------------------------------------- pause / accuse
  pause() {
    if (this.state !== "playing") return false;
    this.state = "paused";
    this.closeDialog();
    this.keys.clear();
    return true;
  }

  resume() {
    if (this.state === "paused" || this.state === "accusing") {
      this.state = "playing";
      this.last = performance.now();
    }
  }

  requestAccusation() {
    if (this.state !== "playing") return;
    this.state = "accusing";
    this.closeDialog();
    this.keys.clear();
    this.ui.openAccuse(false);
  }

  endDay() {
    this.state = "accusing";
    this.closeDialog();
    this.keys.clear();
    this.ui.toast("Night has fallen over the village.");
    this.ui.openAccuse(true);
  }

  submitAccusation(guess) {
    const correct = SLOTS.map((s) => guess[s] === this.truth[s]);
    const numRight = correct.filter(Boolean).length;
    let score = numRight * 25;
    // Bonus for solving everything before nightfall.
    const bonus = numRight === SLOTS.length ? Math.round((1 - this.dayProgress) * 50) : 0;
    score += bonus;

    const rank = ["Fooled by Gossip", "Fooled by Gossip", "Village Busybody", "Sharp Ear", "Master Sleuth"][numRight];

    this.state = "over";
    this.ui.showResults({
      guess, truth: this.truth, correct, numRight, score, bonus, rank,
      accusedAt: formatClock(this.dayProgress),
      witnesses: this.witnesses.map((v) => ({
        name: v.name, slot: v.witnessSlot, leftAt: v.leftAtClock,
      })),
      fibber: this.fibber.name,
      thief: `${this.thief.name} ${this.thief.job}`,
      lies: this.lies,
    });
  }

  onVillagerLeft(v) {
    this.ui.toast(`${v.name} went home for the day.`);
    this.ui.renderBoard(this.notes); // grey them out in "Who's who"
    if (this.dialogWith === v) this.closeDialog();
  }

  // ----------------------------------------------------------- the loop
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    // Cap the time step so switching tabs doesn't make everyone teleport.
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.state === "playing") this.update(dt);
    this.render(now / 1000);
  }

  update(dt) {
    // Pay off conversation time by running the world (not the player) up to
    // 8x faster for a moment. You'll see the clock jump and everyone hurry.
    const extra = Math.min(this.timeDebt, dt * 7);
    this.timeDebt -= extra;
    const worldDt = dt + extra;
    this.fastForward = extra > 0;

    this.time += worldDt;
    this.dayProgress = Math.min(1, this.time / this.settings.dayLength);

    this.player.update(dt, this.keys);
    for (const v of this.villagers) v.update(worldDt, this);
    this.checkGossip();
    this.updateNearest();

    // Walked away, or they left town? End the conversation.
    // Also close the "busy" message once their whispering is over, so you can try again.
    const d = this.dialogWith;
    if (d && (!d.present || dist(this.player, d) > TALK_RANGE + 25 || (this.dialogBusy && d.state !== "gossip"))) {
      this.closeDialog();
    }

    if (!this.flags.dusk && this.dayProgress >= 0.83) {
      this.flags.dusk = true;
      this.ui.toast("The sun is setting. Make your accusation soon!");
    }

    const inTown = this.villagers.filter((v) => v.present).length;
    this.ui.updateHud(formatClock(this.dayProgress), inTown, this.villagers.length, this.fastForward);

    if (this.dayProgress >= 1) this.endDay();
  }

  // Any two free villagers who bump into each other start gossiping.
  checkGossip() {
    const vs = this.villagers;
    for (let i = 0; i < vs.length; i++) {
      for (let j = i + 1; j < vs.length; j++) {
        const a = vs[i], b = vs[j];
        if (a.canGossip() && b.canGossip() && dist(a, b) < GOSSIP_RANGE) a.startGossip(b);
      }
    }
  }

  updateNearest() {
    let best = null, bestD = TALK_RANGE;
    for (const v of this.villagers) {
      if (!v.present) continue;
      const d = dist(this.player, v);
      if (d < bestD) { best = v; bestD = d; }
    }
    this.nearest = best;
  }

  // ----------------------------------------------------------- drawing
  render(t) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(this.background, 0, 0, W, H);

    const playing = this.state !== "menu";
    this.houses.forEach((h, i) => {
      const owner = this.villagers[i];
      const label = playing && owner ? `${owner.name} ${owner.job}` : `${VILLAGER_NAMES[i]}'s house`;
      drawHouse(ctx, h, VILLAGER_COLORS[i], label, playing && owner && !owner.present);
    });
    if (!playing) return;

    // Draw characters from back to front so nearer ones overlap farther ones.
    const people = this.villagers.filter((v) => v.present).map((v) => ({ y: v.y, v }));
    people.push({ y: this.player.y, player: true });
    people.sort((a, b) => a.y - b.y);

    for (const p of people) {
      if (p.player) {
        drawPerson(ctx, this.player.x, this.player.y, "#264653", this.player.dir, t, this.player.moving, true);
      } else {
        const v = p.v;
        drawPerson(ctx, v.x, v.y, v.color, v.dir, t + v.animOffset, v.moving, false);
      }
    }

    // Labels and bubbles go on top of everyone.
    for (const v of this.villagers) {
      if (!v.present) continue;
      const highlight = v === this.nearest || v === this.dialogWith;
      drawLabel(ctx, v.name, v.x, v.y - 26, highlight);
      if (v.state === "gossip") drawBubble(ctx, v.x, v.y - 38, "dots", t);
      else if (v.state === "listening") drawBubble(ctx, v.x, v.y - 38, "!", t);
    }
    drawLabel(ctx, "You", this.player.x, this.player.y + 24, false);

    drawSky(ctx, this.dayProgress);

    // Lit windows glow through the dark.
    if (this.dayProgress > 0.7) {
      const a = Math.min(1, (this.dayProgress - 0.7) / 0.3) * 0.35;
      this.houses.forEach((h, i) => {
        if (this.villagers[i] && !this.villagers[i].present) {
          ctx.fillStyle = `rgba(255, 210, 120, ${a})`;
          ctx.beginPath();
          ctx.arc(h.x + h.w / 2, h.top ? h.y + 70 : h.y + 22, 70, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    // "Press E" prompt
    if (this.state === "playing" && this.nearest && !this.dialogWith) {
      const v = this.nearest;
      const text = v.state === "gossip"
        ? `${v.name} is whispering with ${v.partner ? v.partner.name : "someone"}...`
        : `Press E to talk to ${v.name}`;
      ctx.font = "600 15px system-ui, sans-serif";
      const w = ctx.measureText(text).width + 28;
      roundRectPath(ctx, W / 2 - w / 2, H - 46, w, 30, 15);
      ctx.fillStyle = "rgba(30, 30, 40, 0.8)";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, W / 2, H - 30);
    }
  }
}

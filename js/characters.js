// =====================================================================
// characters.js — the Villager and Player classes.
// =====================================================================

class Villager {
  constructor(name, color, house) {
    this.name = name;
    this.color = color;
    this.house = house;

    this.x = rand(PLAZA.x1 + 20, PLAZA.x2 - 20);
    this.y = rand(PLAZA.y1 + 20, PLAZA.y2 - 20);
    this.speed = rand(32, 48);
    this.dir = Math.random() < 0.5 ? -1 : 1; // which way they face
    this.animOffset = rand(0, 10);

    // States: "wander", "gossip", "listening" (talking to you), "goingHome", "gone"
    this.state = "wander";
    this.target = null;
    this.wait = rand(0, 1.5);

    this.cooldown = rand(0, 3); // seconds until they're ready to gossip again
    this.gossipTimer = 0;
    this.partner = null;
    this.leadsGossip = false;

    this.knowledge = {};
    this.mutationRate = 0.1;
    this.isFibber = false;
    this.isThief = false;
    this.job = "";
    this.witnessSlot = null; // which part of the secret they saw, if any
    this.leaveAt = null;     // day progress (0..1) when they head home
    this.leftAtClock = null;
  }

  get present() { return this.state !== "gone"; }
  get moving() {
    return (this.state === "wander" && this.wait <= 0 && this.target !== null) || this.state === "goingHome";
  }
  canGossip() { return this.state === "wander" && this.cooldown <= 0; }

  update(dt, game) {
    this.cooldown -= dt;

    switch (this.state) {
      case "wander":
        if (this.leaveAt !== null && game.dayProgress >= this.leaveAt) {
          this.state = "goingHome";
          break;
        }
        this.wanderStep(dt, game);
        break;

      case "gossip":
        this.gossipTimer -= dt;
        if (this.gossipTimer <= 0) this.finishGossip(game);
        break;

      case "listening":
        break; // stands still while the player talks to them

      case "goingHome":
        if (this.moveToward(this.house.door, dt * 1.4)) {
          this.state = "gone";
          this.leftAtClock = formatClock(game.dayProgress);
          game.onVillagerLeft(this);
        }
        break;
    }
  }

  wanderStep(dt, game) {
    if (this.wait > 0) { this.wait -= dt; return; }
    if (!this.target) this.target = this.chooseTarget(game);
    if (this.moveToward(this.target, dt)) {
      this.target = null;
      this.wait = rand(0.4, 2.2);
    }
  }

  // Villagers are social: almost half the time they walk over to someone else.
  chooseTarget(game) {
    const others = game.villagers.filter((v) => v !== this && v.present);
    if (others.length && Math.random() < 0.45) {
      const o = pick(others);
      return {
        x: clamp(o.x + rand(-30, 30), PLAZA.x1 + 15, PLAZA.x2 - 15),
        y: clamp(o.y + rand(-30, 30), PLAZA.y1 + 15, PLAZA.y2 - 15),
      };
    }
    return { x: rand(PLAZA.x1 + 15, PLAZA.x2 - 15), y: rand(PLAZA.y1 + 15, PLAZA.y2 - 15) };
  }

  // Moves toward a point. Returns true once it has arrived.
  moveToward(p, dt) {
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const d = Math.hypot(dx, dy);
    const step = this.speed * dt;
    if (d <= step) {
      this.x = p.x;
      this.y = p.y;
      return true;
    }
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    if (Math.abs(dx) > 0.5) this.dir = Math.sign(dx);
    return false;
  }

  startGossip(other) {
    const duration = 2.2;
    for (const [a, b] of [[this, other], [other, this]]) {
      a.state = "gossip";
      a.gossipTimer = duration;
      a.partner = b;
      a.dir = b.x >= a.x ? 1 : -1; // face each other
    }
    this.leadsGossip = true;
    other.leadsGossip = false;
  }

  finishGossip(game) {
    // Only one of the pair swaps the rumors, so it happens exactly once.
    if (this.leadsGossip && this.partner) {
      const memory = game.settings.memory;
      tellRumor(this, this.partner, memory);
      tellRumor(this.partner, this, memory);
    }
    this.state = "wander";
    this.partner = null;
    this.leadsGossip = false;
    this.target = null;
    this.wait = rand(0.2, 1);
    this.cooldown = rand(4, 8);
  }

  // Called when the player stops talking to them.
  release() {
    if (this.state === "listening") {
      this.state = "wander";
      this.wait = 0.6;
      this.cooldown = Math.max(this.cooldown, 1);
    }
  }
}

class Player {
  constructor() {
    this.x = (PLAZA.x1 + PLAZA.x2) / 2;
    this.y = PLAZA.y2 - 30;
    this.speed = 150;
    this.dir = 1;
    this.moving = false;
  }

  update(dt, keys) {
    let dx = 0, dy = 0;
    if (keys.has("left")) dx -= 1;
    if (keys.has("right")) dx += 1;
    if (keys.has("up")) dy -= 1;
    if (keys.has("down")) dy += 1;

    this.moving = dx !== 0 || dy !== 0;
    if (!this.moving) return;

    const len = Math.hypot(dx, dy); // so diagonal movement isn't faster
    this.x = clamp(this.x + (dx / len) * this.speed * dt, PLAZA.x1, PLAZA.x2);
    this.y = clamp(this.y + (dy / len) * this.speed * dt, PLAZA.y1, PLAZA.y2);
    if (dx !== 0) this.dir = dx;
  }
}

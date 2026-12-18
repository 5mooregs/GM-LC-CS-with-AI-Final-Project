// =====================================================================
// ui.js — everything outside the canvas: dialog box, clue board,
// pop-up screens, toasts and the clock.
// =====================================================================

const UI = {
  init(game) {
    this.game = game;
    const $ = (id) => document.getElementById(id);
    this.el = {
      clock: $("clock"), intown: $("intown"), overlay: $("overlay"),
      dialog: $("dialog"), dialogName: $("dialog-name"), dialogBody: $("dialog-body"), dialogHint: $("dialog-hint"),
      toasts: $("toasts"), board: $("board-content"),
      accuseForm: $("accuse-form"), accuseFields: $("accuse-fields"), accuseError: $("accuse-error"),
      accuseCancel: $("accuse-cancel"), accuseTitle: $("accuse-title"),
      result: $("result-content"), btnAccuse: $("btn-accuse"), btnHelp: $("btn-help"),
    };

    document.querySelectorAll("[data-diff]").forEach((b) =>
      b.addEventListener("click", () => { this.hideModals(); game.start(b.dataset.diff); }));

    this.el.btnHelp.addEventListener("click", () => {
      if (game.pause()) this.showModal("modal-help");
    });
    $("help-resume").addEventListener("click", () => { this.hideModals(); game.resume(); });

    this.el.btnAccuse.addEventListener("click", () => game.requestAccusation());
    this.el.accuseCancel.addEventListener("click", () => { this.hideModals(); game.resume(); });
    this.el.accuseForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const guess = {};
      for (const slot of SLOTS) {
        // Note: don't use form.elements[slot] here. form.elements has a built-in
        // method called item(), so form.elements["item"] returns that method
        // instead of our "item" dropdown. We keep our own references instead.
        guess[slot] = this.selects[slot].value;
        if (!guess[slot]) {
          this.el.accuseError.textContent = "Pick an answer for every question.";
          return;
        }
      }
      this.hideModals();
      game.submitAccusation(guess);
    });

    $("play-again").addEventListener("click", () => this.showModal("modal-start"));

    this.buildAccuseForm();
    this.setButtonsEnabled(false);
    this.showModal("modal-start");
  },

  // ------------------------------------------------------------ modals
  showModal(id) {
    this.el.overlay.classList.remove("hidden");
    document.querySelectorAll(".modal").forEach((m) => m.classList.toggle("hidden", m.id !== id));
  },

  hideModals() {
    this.el.overlay.classList.add("hidden");
    // Remove focus from the button that was clicked, so pressing Space
    // in the game doesn't "click" it again.
    if (document.activeElement) document.activeElement.blur();
  },

  setButtonsEnabled(on) {
    this.el.btnAccuse.disabled = !on;
    this.el.btnHelp.disabled = !on;
  },

  reset() {
    this.hideDialog();
    this.el.toasts.innerHTML = "";
    this.el.accuseForm.reset();
    this.el.accuseError.textContent = "";
    this.lastClock = this.lastTown = null;
    this.setButtonsEnabled(true);
  },

  // ------------------------------------------------------------ hud
  updateHud(clock, inTown, total, fastForward) {
    if (clock !== this.lastClock) { this.el.clock.textContent = clock; this.lastClock = clock; }
    this.el.clock.classList.toggle("fast", !!fastForward);
    if (inTown !== this.lastTown) { this.el.intown.textContent = `In town: ${inTown}/${total}`; this.lastTown = inTown; }
  },

  toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    this.el.toasts.appendChild(t);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove();
    setTimeout(() => t.remove(), 4000);
  },

  // ------------------------------------------------------------ dialog
  showDialog(v, lines, talkCost) {
    this.el.dialogName.textContent = `${v.name} ${v.job}`;
    this.el.dialogHint.textContent = `That chat took ${talkCost} minutes. Press E to close, or just walk away`;
    this.el.dialogName.style.color = v.color;
    let html;
    if (lines.length === 0) {
      html = `<p>${pick(NOTHING_LINES)}</p>`;
    } else {
      html = `<p class="greet">${pick(GREETINGS)}</p><ul>` +
        lines.map((l) => `<li>${l.html} <span class="source">${l.source}</span></li>`).join("") +
        "</ul>";
    }
    if (v.state === "goingHome") html += `<p class="leaving">(${v.name} is hurrying home as they talk.)</p>`;
    this.el.dialogBody.innerHTML = html;
    this.el.dialog.classList.remove("hidden");
  },

  showBusy(v) {
    this.el.dialogName.textContent = `${v.name} ${v.job}`;
    this.el.dialogHint.textContent = "Press E to close";
    this.el.dialogName.style.color = v.color;
    const who = v.partner ? v.partner.name : "someone";
    this.el.dialogBody.innerHTML = `<p><i>${v.name} is whispering with ${who}. Better not interrupt. Try again in a moment.</i></p>`;
    this.el.dialog.classList.remove("hidden");
  },

  hideDialog() {
    this.el.dialog.classList.add("hidden");
  },

  // ------------------------------------------------------------ clue board
  // Groups everything you've heard by slot, then by answer.
  renderBoard(notes) {
    // "Who's who": everyone's job, since the thief is one of them.
    let html = `<section class="whoswho"><h3>Who's who</h3><div class="people">` +
      this.game.villagers.map((v) =>
        `<span class="person${v.present ? "" : " gone"}" style="border-color:${v.color}" ` +
        `title="${v.present ? "" : "Went home"}"><b>${v.name}</b> ${v.job.replace("the ", "")}</span>`).join("") +
      `</div></section>`;

    const names = Object.keys(notes);
    if (names.length === 0) {
      this.el.board.innerHTML = html +
        `<p class="empty">You haven't talked to anyone yet. Walk up to a villager and press <b>E</b>.</p>`;
      return;
    }

    for (const slot of SLOTS) {
      const groups = new Map();
      for (const name of names) {
        const k = notes[name].slots[slot];
        if (!k) continue;
        if (!groups.has(k.value)) groups.set(k.value, []);
        groups.get(k.value).push({ name, at: notes[name].at, ...k });
      }

      html += `<section class="slot"><h3>${SLOT_LABELS[slot]}</h3>`;
      if (groups.size === 0) {
        html += `<p class="empty">Nothing heard yet.</p></section>`;
        continue;
      }

      // Most trustworthy answers (fewest hops) first.
      const sorted = [...groups.entries()]
        .map(([value, claims]) => ({ value, claims, best: Math.min(...claims.map((c) => c.hops)) }))
        .sort((a, b) => a.best - b.best || b.claims.length - a.claims.length);

      for (const g of sorted) {
        g.claims.sort((a, b) => a.hops - b.hops);
        html += `<div class="claim"><div class="claim-head"><span class="value">${g.value}</span>` +
          `<span class="count">${g.claims.length} ${g.claims.length === 1 ? "person" : "people"}</span></div><ul>`;
        for (const c of g.claims) {
          const hopText = c.hops === 0 ? "firsthand" : `${c.hops} hop${c.hops > 1 ? "s" : ""}`;
          // If the chain is shorter than the hops, the original source was forgotten.
          const via = c.hops === 0 ? "claims to be an eyewitness"
            : "via " + c.chain.join(" &larr; ") + (c.chain.length < c.hops ? " &larr; ?" : "");
          html += `<li><b>${c.name}</b> <span class="via">${via}</span>` +
            `<span class="hops h${Math.min(c.hops, 3)}">${hopText}</span></li>`;
        }
        html += `</ul></div>`;
      }
      html += `</section>`;
    }
    this.el.board.innerHTML = html;
  },

  // ------------------------------------------------------------ accusation
  buildAccuseForm() {
    this.selects = {}; // slot name -> its <select> dropdown
    for (const slot of SLOTS) {
      const label = document.createElement("label");
      label.textContent = SLOT_LABELS[slot];
      const select = document.createElement("select");
      select.name = slot;
      select.innerHTML = `<option value="">Choose...</option>` +
        OPTIONS[slot].map((o) => `<option value="${o}">${capitalize(o)}</option>`).join("");
      this.selects[slot] = select;
      label.appendChild(select);
      this.el.accuseFields.appendChild(label);
    }
  },

  openAccuse(forced) {
    this.el.accuseTitle.textContent = forced ? "Night has fallen. Name the thief!" : "Ready to make your accusation?";
    this.el.accuseCancel.classList.toggle("hidden", forced);
    this.el.accuseError.textContent = "";
    this.showModal("modal-accuse");
  },

  showResults(r) {
    this.setButtonsEnabled(false);
    const sentence = (g) =>
      `${capitalize(g.who)} stole the ${g.item} from ${g.place} ${g.time}.`;

    const rows = SLOTS.map((s, i) => `
      <tr class="${r.correct[i] ? "right" : "wrong"}">
        <td>${SLOT_LABELS[s]}</td><td>${capitalize(r.guess[s])}</td>
        <td>${capitalize(r.truth[s])}</td><td>${r.correct[i] ? "&#10004;" : "&#10008;"}</td>
      </tr>`).join("");

    const witnesses = r.witnesses.map((w) =>
      `<li><b>${w.name}</b> saw <i>${SLOT_WITNESSED[w.slot]}</i>` +
      ` (${w.leftAt ? "went home at " + w.leftAt : "was still in town"})</li>`).join("");

    this.el.result.innerHTML = `
      <h2>${r.rank}</h2>
      <p class="score">${r.numRight}/4 correct &middot; <b>${r.score} points</b>${r.bonus ? ` (includes +${r.bonus} early bonus)` : ""}</p>
      <p class="truth"><b>What really happened:</b> ${sentence(r.truth)}</p>
      <table class="results"><tr><th></th><th>You said</th><th>Truth</th><th></th></tr>${rows}</table>
      <h3>Behind the scenes</h3>
      <ul class="reveal">
        <li class="thief"><b>${r.thief}</b> was the thief! They posed as an eyewitness and claimed
          ${Object.keys(r.lies).map((s) => `<i>${SLOT_PHRASES[s](r.lies[s]).replace(/<\/?b>/g, "")}</i>`).join(" and ")}.</li>
        ${witnesses}<li><b>${r.fibber}</b> was the village fibber.</li></ul>
      <p class="small">You accused at ${r.accusedAt}.</p>`;
    this.showModal("modal-result");
  },
};

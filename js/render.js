// =====================================================================
// render.js — drawing helpers for the canvas.
// =====================================================================

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Lightens (amt > 0) or darkens (amt < 0) a "#rrggbb" color.
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

// Ten houses: five along the top of the square, five along the bottom.
function buildHouses() {
  const houses = [];
  const w = 150, h = 100;
  const spacing = (PLAZA.x2 - PLAZA.x1 - w) / 4;
  for (let i = 0; i < 10; i++) {
    const top = i < 5;
    const x = PLAZA.x1 + (i % 5) * spacing;
    const y = top ? 18 : 478;
    houses.push({ x, y, w, h, top, door: { x: x + w / 2, y: top ? y + h + 4 : y - 4 } });
  }
  return houses;
}

// Everything that never changes is drawn ONCE onto a hidden canvas.
// Each frame we just copy that image, which keeps the game smooth.
function renderBackground(houses, dpr) {
  const c = document.createElement("canvas");
  c.width = W * dpr;
  c.height = H * dpr;
  const ctx = c.getContext("2d");
  ctx.scale(dpr, dpr);

  // Grass
  ctx.fillStyle = "#8cbf63";
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? "#7fb257" : "#9bcb72";
    ctx.fillRect(rand(0, W), rand(0, H), 2, rand(3, 6));
  }

  // Dirt paths from each door to the square
  ctx.fillStyle = "#d8c095";
  for (const h of houses) {
    if (h.top) ctx.fillRect(h.door.x - 14, h.y + h.h - 4, 28, PLAZA.y1 - (h.y + h.h) + 4);
    else ctx.fillRect(h.door.x - 14, PLAZA.y2, 28, h.y - PLAZA.y2 + 4);
  }

  // The cobblestone square
  const px = PLAZA.x1 - 22, py = PLAZA.y1 - 16;
  const pw = PLAZA.x2 - PLAZA.x1 + 44, ph = PLAZA.y2 - PLAZA.y1 + 32;
  roundRectPath(ctx, px, py, pw, ph, 26);
  ctx.fillStyle = "#e2d0a8";
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = pick(["#d6c197", "#ead9b6", "#dbc79e"]);
    ctx.beginPath();
    ctx.ellipse(rand(px, px + pw), rand(py, py + ph), rand(4, 8), rand(3, 5), rand(0, Math.PI), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  roundRectPath(ctx, px, py, pw, ph, 26);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#bfa577";
  ctx.stroke();

  // Mosaic in the middle of the square
  const cx = (PLAZA.x1 + PLAZA.x2) / 2, cy = (PLAZA.y1 + PLAZA.y2) / 2;
  [[46, "#c9ae7e"], [38, "#efe2c4"], [26, "#b8925a"], [12, "#efe2c4"]].forEach(([r, col]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  });
  ctx.strokeStyle = "#a07d4b";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    ctx.lineTo(cx + Math.cos(a) * 36, cy + Math.sin(a) * 36);
    ctx.stroke();
  }

  // Bushes between the houses
  for (let i = 0; i < 4; i++) {
    const bx = houses[i].x + houses[i].w + (houses[i + 1].x - houses[i].x - houses[i].w) / 2;
    for (const by of [68, 528]) {
      ctx.fillStyle = "#4f8a3c";
      ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#62a04b";
      ctx.beginPath(); ctx.arc(bx - 4, by - 4, 8, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Flowers in the grass (not on the square or under houses)
  const blocked = (x, y) =>
    (x > px - 6 && x < px + pw + 6 && y > py - 6 && y < py + ph + 6) ||
    houses.some((h) => x > h.x - 10 && x < h.x + h.w + 10 && y > h.y - 10 && y < h.y + h.h + 10);
  for (let i = 0; i < 160; i++) {
    const x = rand(4, W - 4), y = rand(4, H - 4);
    if (blocked(x, y)) continue;
    ctx.fillStyle = pick(["#fff4f4", "#ffd166", "#f497b6", "#b8a6ff"]);
    for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
      ctx.beginPath(); ctx.arc(x + ox, y + oy, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#e9a03b";
    ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fill();
  }

  return c;
}

function drawHouse(ctx, h, color, name, lit) {
  const { x, y, w } = h;
  const hh = h.h, roofH = hh * 0.5;
  const wallY = h.top ? y + roofH : y;
  const roofY = h.top ? y : y + hh - roofH;

  // Shadow + walls
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  roundRectPath(ctx, x + 5, y + 6, w, hh, 8);
  ctx.fill();
  roundRectPath(ctx, x, y, w, hh, 8);
  ctx.fillStyle = "#f2e6cc";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#9c8462";
  ctx.stroke();

  // Windows (glow yellow when someone is home)
  const winY = h.top ? wallY + 10 : wallY + 12;
  for (const wx of [x + 18, x + w - 44]) {
    ctx.fillStyle = lit ? "#ffd36b" : "#6f8fb3";
    ctx.fillRect(wx, winY, 26, 20);
    ctx.strokeStyle = "#7a6447";
    ctx.lineWidth = 2;
    ctx.strokeRect(wx, winY, 26, 20);
    ctx.beginPath();
    ctx.moveTo(wx + 13, winY); ctx.lineTo(wx + 13, winY + 20);
    ctx.moveTo(wx, winY + 10); ctx.lineTo(wx + 26, winY + 10);
    ctx.stroke();
  }

  // Door
  const doorY = h.top ? y + hh - 30 : y;
  roundRectPath(ctx, x + w / 2 - 12, doorY, 24, 30, 4);
  ctx.fillStyle = "#8a5a3b";
  ctx.fill();
  ctx.fillStyle = "#f1c453";
  ctx.beginPath(); ctx.arc(x + w / 2 + 6, doorY + 16, 2, 0, Math.PI * 2); ctx.fill();

  // Roof with shingles
  roundRectPath(ctx, x - 6, h.top ? roofY - 4 : roofY, w + 12, roofH + 4, 8);
  ctx.fillStyle = shade(color, -0.15);
  ctx.fill();
  ctx.strokeStyle = shade(color, -0.45);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(0,0,0,0.15)";
  ctx.lineWidth = 1;
  for (let ly = roofY + 8; ly < roofY + roofH; ly += 9) {
    ctx.beginPath(); ctx.moveTo(x - 2, ly); ctx.lineTo(x + w + 2, ly); ctx.stroke();
  }

  // Name plate
  ctx.fillStyle = "#fff";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, x + w / 2, roofY + roofH / 2 + 1);
}

function drawPerson(ctx, x, y, color, dir, t, moving, hat) {
  const bob = moving ? -Math.abs(Math.sin(t * 9)) * 2.5 : Math.sin(t * 2) * 0.6;
  const by = y + bob;

  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath(); ctx.ellipse(x, y + 11, 11, 4, 0, 0, Math.PI * 2); ctx.fill();

  ctx.beginPath(); ctx.arc(x, by, 12, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = shade(color, -0.4); ctx.stroke();

  ctx.beginPath(); ctx.arc(x + dir * 3, by - 3, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#f6dcc0"; ctx.fill();

  ctx.fillStyle = "#2b2b2b";
  ctx.fillRect(x + dir * 4 - 3.5, by - 5, 2, 2.5);
  ctx.fillRect(x + dir * 4 + 1.5, by - 5, 2, 2.5);

  if (hat) { // the detective hat
    ctx.fillStyle = "#3d2b1f";
    ctx.beginPath(); ctx.ellipse(x, by - 10, 13, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    roundRectPath(ctx, x - 7, by - 19, 14, 9, 3); ctx.fill();
    ctx.fillStyle = "#b5523b"; ctx.fillRect(x - 7, by - 13, 14, 2);
  }
}

function drawLabel(ctx, text, x, y, highlight) {
  ctx.font = "600 11px system-ui, sans-serif";
  const w = ctx.measureText(text).width + 12;
  roundRectPath(ctx, x - w / 2, y - 8, w, 16, 8);
  ctx.fillStyle = highlight ? "#fff3b0" : "rgba(255,255,255,0.85)";
  ctx.fill();
  if (highlight) { ctx.strokeStyle = "#d4a72c"; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.fillStyle = "#333";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 0.5);
}

// A little speech bubble. kind = "dots" (gossiping) or "!" (talking to you)
function drawBubble(ctx, x, y, kind, t) {
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#555";
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, x - 15, y - 18, 30, 18, 8);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 4, y); ctx.lineTo(x, y + 6); ctx.lineTo(x + 4, y);
  ctx.fill();
  ctx.fillStyle = "#333";
  if (kind === "dots") {
    const n = 1 + (Math.floor(t * 3) % 3);
    for (let i = 0; i < n; i++) {
      ctx.beginPath(); ctx.arc(x - 7 + i * 7, y - 9, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(kind, x, y - 9);
  }
}

// Sunset and night tint as the day goes on.
function drawSky(ctx, progress) {
  if (progress > 0.55) {
    const warm = Math.min(1, (progress - 0.55) / 0.2) * 0.12;
    ctx.fillStyle = `rgba(255, 140, 60, ${warm})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (progress > 0.7) {
    const dark = Math.min(1, (progress - 0.7) / 0.3) * 0.45;
    ctx.fillStyle = `rgba(30, 25, 70, ${dark})`;
    ctx.fillRect(0, 0, W, H);
  }
}

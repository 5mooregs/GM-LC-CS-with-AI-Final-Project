// =====================================================================
// utils.js — small helper functions used everywhere.
// =====================================================================

// Size of the game world (canvas coordinates).
const W = 960;
const H = 600;

// The open village square where everyone can walk.
const PLAZA = { x1: 40, y1: 150, x2: 920, y2: 445 };

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Fisher–Yates shuffle (returns a new array, leaves the original alone).
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Turns day progress (0..1) into a clock time between 8:00 AM and 8:00 PM.
function formatClock(progress) {
  const minutes = 8 * 60 + Math.floor(clamp(progress, 0, 1) * 12 * 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

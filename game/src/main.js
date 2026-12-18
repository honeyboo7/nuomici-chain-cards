// Mochi Chain — browser shell: input, screen flow, chain animation and
// the staged screenshot positions (?shot=chain|title|codex|endings).
// All rules live in engine.js; this file only turns clicks into calls.

import { newGame, findChain, settle, placeCard, ignite, bestChain, idx, bankOverchain, pushOverchain } from "./engine.js";
import { nextStage, makeCard, makeWild } from "./data.js";
import { draw, LAYOUT, W, H } from "./render.js";
import { sfx } from "./sound.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

let state = newGame(0, 0);
const ui = {
  screen: "title",
  previewChain: [],
  preview: null,
  animChain: [],
  animStep: 0,
  banner: "",
};
let buttons = [];
let animTimer = null;

function refreshPreview() {
  if (state.selectedCell >= 0 && state.phase === "play") {
    ui.previewChain = findChain(state.board, state.selectedCell);
    ui.preview = ui.previewChain.length
      ? settle(state.board, ui.previewChain, state.boss.guard + state.bossShield)
      : null;
  } else {
    ui.previewChain = [];
    ui.preview = null;
  }
}

function render() {
  refreshPreview();
  buttons = draw(ctx, state, ui);
}

function startStage(worldIndex, stageIndex) {
  const keepScore = state.score;
  state = newGame(worldIndex, stageIndex);
  state.score = keepScore;
  ui.screen = "play";
  ui.animChain = [];
  ui.banner = "";
  render();
}

function doIgnite() {
  if (state.phase !== "play" || state.selectedCell < 0) return;
  const chain = findChain(state.board, state.selectedCell);
  if (!chain.length) { sfx("denied"); return; }
  // Light the chain card by card along the BFS path, then settle it.
  ui.animChain = chain;
  ui.animStep = 0;
  sfx("ignite", chain.length);
  clearInterval(animTimer);
  animTimer = setInterval(() => {
    ui.animStep++;
    render();
    if (ui.animStep >= chain.length) {
      clearInterval(animTimer);
      const out = ignite(state, chain[0]);
      ui.animChain = [];
      ui.animStep = 0;
      if (out.ok && out.result.length >= 8) {
        ui.banner = `CHAIN x${out.result.length}!`;
        setTimeout(() => { ui.banner = ""; render(); }, 1100);
      }
      if (state.phase === "win") sfx("win");
      else if (state.phase === "lose") sfx("lose");
      else if (out.attack) sfx("hurt");
      render();
    }
  }, 55);
  render();
}

function afterSettle(out) {
  if (out.ok && out.result && out.result.length >= 8) {
    ui.banner = out.result.overchain ? `OVERCHAIN x${out.result.length}!` : `CHAIN x${out.result.length}!`;
    setTimeout(() => { ui.banner = ""; render(); }, 1100);
  }
  if (state.phase === "win") sfx("win");
  else if (state.phase === "lose") sfx("lose");
  else if (out.attack) sfx("hurt");
  render();
}

function cellAt(x, y) {
  const L = LAYOUT;
  const cx = Math.floor((x - L.boardX) / L.cellW);
  const cy = Math.floor((y - L.boardY) / L.cellH);
  if (cx < 0 || cx > 4 || cy < 0 || cy > 4) return -1;
  return idx(cx, cy);
}

function handAt(x, y) {
  const L = LAYOUT;
  if (y < L.handY - 14 || y > L.handY + L.handCardH) return -1;
  for (let i = 0; i < state.hand.length; i++) {
    const hx = L.handX + i * (L.handCardW + L.handGap);
    if (x >= hx && x <= hx + L.handCardW) return i;
  }
  return -1;
}

function onButton(id) {
  if (id === "play") { sfx("pick"); startStage(state.worldIndex, state.stageIndex); }
  else if (id === "ignite") doIgnite();
  else if (id === "bank") { const out = bankOverchain(state); afterSettle(out); }
  else if (id === "push") { pushOverchain(state); sfx("pick"); render(); }
  else if (id === "hint") {
    const best = bestChain(state);
    if (best.start >= 0) {
      state.selectedCell = best.start;
      state.cursor = best.start;
      sfx("pick");
    }
    render();
  }
  else if (id === "codex") { ui.screen = "codex"; render(); }
  else if (id === "worlds") { ui.screen = "worlds"; render(); }
  else if (id === "endings") { ui.screen = "endings"; render(); }
  else if (id === "title") { ui.screen = "title"; render(); }
  else if (id === "back") { ui.screen = state.phase === "play" ? "play" : "title"; render(); }
  else if (id === "retry") startStage(state.worldIndex, state.stageIndex);
  else if (id === "next") {
    const nxt = nextStage(state.worldIndex, state.stageIndex);
    if (nxt) startStage(nxt[0], nxt[1]);
    else { ui.screen = "endings"; render(); }
  }
  else if (id.startsWith("world-")) startStage(Number(id.slice(6)), 0);
  else if (id.startsWith("stage-")) {
    const [, w, s] = id.split("-").map(Number);
    startStage(w, s);
  }
}

canvas.addEventListener("pointerdown", (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (W / rect.width);
  const y = (ev.clientY - rect.top) * (H / rect.height);
  const hit = [...buttons].reverse().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (hit) { onButton(hit.id); return; }
  if (ui.screen !== "play" || state.phase !== "play" || ui.animChain.length) return;
  const hand = handAt(x, y);
  if (hand >= 0) {
    state.selectedHand = state.selectedHand === hand ? -1 : hand;
    sfx("pick");
    render();
    return;
  }
  const cell = cellAt(x, y);
  if (cell < 0) return;
  state.cursor = cell;
  if (state.selectedHand >= 0) {
    const out = placeCard(state, state.selectedHand, cell);
    if (out.ok) {
      sfx("place");
      state.selectedCell = cell; // preview the new chain immediately
    } else sfx("denied");
    render();
    return;
  }
  if (state.selectedCell === cell) doIgnite();
  else {
    state.selectedCell = cell;
    sfx("pick");
    render();
  }
});

canvas.addEventListener("pointermove", (ev) => {
  if (ui.screen !== "play" || state.phase !== "play" || ui.animChain.length) return;
  if (state.selectedHand >= 0) return; // planting: keep the preview still
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (W / rect.width);
  const y = (ev.clientY - rect.top) * (H / rect.height);
  const cell = cellAt(x, y);
  if (cell >= 0 && cell !== state.selectedCell) {
    state.selectedCell = cell;
    state.cursor = cell;
    render();
  }
});

window.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  if (k === "enter" || k === " ") { ev.preventDefault(); if (ui.screen === "play") doIgnite(); else onButton("play"); }
  else if (k === "b" && state.decision) onButton("bank");
  else if (k === "p" && state.decision) onButton("push");
  else if (k === "c") { ui.screen = ui.screen === "codex" ? "play" : "codex"; render(); }
  else if (k === "t") { ui.screen = "title"; render(); }
  else if (k === "r") startStage(state.worldIndex, state.stageIndex);
  else if (k >= "1" && k <= "5") {
    const i = Number(k) - 1;
    if (state.hand[i]) { state.selectedHand = i; render(); }
  } else if (k.startsWith("arrow")) {
    ev.preventDefault();
    let cx = state.cursor % 5;
    let cy = Math.floor(state.cursor / 5);
    if (k === "arrowleft") cx = Math.max(0, cx - 1);
    if (k === "arrowright") cx = Math.min(4, cx + 1);
    if (k === "arrowup") cy = Math.max(0, cy - 1);
    if (k === "arrowdown") cy = Math.min(4, cy + 1);
    state.cursor = idx(cx, cy);
    state.selectedCell = state.cursor;
    ui.screen = "play";
    render();
  }
});

// ---- staged screenshot positions -------------------------------------
// Each shot rebuilds a legal mid-game position and lets the engine compute
// the preview numbers, so the pictures show real rules, not mock-ups.
function stageShot(name) {
  if (name === "title") {
    state = newGame(0, 0);
    ui.screen = "title";
  } else if (name === "codex") {
    state = newGame(0, 0);
    ui.screen = "codex";
  } else if (name === "endings") {
    state = newGame(0, 0);
    state.score = 8160;
    state.bestChain = 14;
    state.turn = 6;
    state.playerHp = 0;
    ui.screen = "endings";
  } else if (name === "chain") {
    // A hand-built break: strawberry field left, matcha field right, one
    // Mochi Wild planted in the seam so a single ignition burns both.
    state = newGame(0, 2);
    const S = (rank, inf) => makeCard(0, rank, inf); // strawberry
    const M = (rank, inf) => makeCard(1, rank, inf); // matcha
    const Y = (rank, inf) => makeCard(2, rank, inf); // yuzu
    const C = (rank, inf) => makeCard(3, rank, inf); // cocoa
    const T = (rank, inf) => makeCard(4, rank, inf); // taro
    const B = (rank, inf) => makeCard(5, rank, inf); // blueberry
    state.board = [
      S(5, 0), S(3, 1), Y(7, 4), M(4, 0), M(6, 2),
      S(2, 3), S(6, 4), makeWild(), M(3, 1), B(8, 0),
      C(7, 0), S(4, 2), S(8, 0), M(5, 3), M(2, 4),
      C(3, 1), T(6, 2), S(3, 0), Y(1, 1), M(7, 0),
      T(4, 4), T(8, 1), B(1, 2), B(6, 3), Y(2, 0),
    ];
    state.hand = [makeWild(), S(7, 4), M(8, 0), Y(4, 1), T(5, 3)];
    state.boss.hp = 318;
    state.playerHp = 58;
    state.score = 5240;
    state.turn = 4;
    state.energy = 3;
    state.bestChain = 15;
    state.cardsBurned = 31;
    state.selectedCell = idx(0, 0);
    state.cursor = idx(0, 0);
    ui.screen = "play";
    ignite(state, idx(0, 0)); // chain x15 -> OVERCHAIN decision frame
    state.log = ["Chain x15 lit — bank it, or push?"];
  }
  render();
  window.__shotReady = true;
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);
else render();

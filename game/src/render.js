// Mochi Chain — canvas renderer. One 1280x720 stage, every screen drawn
// from live game state: title, table, codex, worlds, endings. Cards always
// show rank, flavour suit and placement cost, and both hands stay face-up
// on the table so a screenshot reads like the game actually plays.

import { FLAVORS, INFUSIONS, POOL, WORLDS, STAGE_COUNT } from "./data.js";
import { xy } from "./engine.js";

export const W = 1280;
export const H = 720;

export const LAYOUT = {
  boardX: 356, boardY: 116, cellW: 112, cellH: 102, cardW: 104, cardH: 94,
  bossHandX: 462, bossHandY: 12, bossCardW: 72, bossCardH: 92,
  handX: 356, handY: 644, handCardW: 104, handCardH: 68, handGap: 10,
};

const INK = "#3a2430";
const PAPER = "#fff8f1";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, s, x, y, size, color = INK, align = "left", weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Arial Rounded MT Bold", "Hiragino Maru Gothic ProN", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}

function chip(ctx, x, y, label, fill, color = "#fff") {
  ctx.font = `800 17px Arial, sans-serif`;
  const w = ctx.measureText(label).width + 28;
  rr(ctx, x, y, w, 32, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  text(ctx, label, x + w / 2, y + 17, 17, color, "center", 800);
  return w;
}

export function drawMochi(ctx, cx, cy, s, mood = "happy") {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  // soft shadow
  ctx.fillStyle = "rgba(90,40,60,.18)";
  ctx.beginPath(); ctx.ellipse(0, 44, 46, 10, 0, 0, Math.PI * 2); ctx.fill();
  // body
  const g = ctx.createLinearGradient(0, -52, 0, 48);
  g.addColorStop(0, "#fff0f5");
  g.addColorStop(1, "#ffb7cd");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, 52, 47, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#e56b93"; ctx.lineWidth = 3; ctx.stroke();
  // leaf sprout
  ctx.fillStyle = "#57cc99";
  ctx.beginPath(); ctx.ellipse(8, -50, 14, 7, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-8, -50, 12, 6, 0.5, 0, Math.PI * 2); ctx.fill();
  // cheeks
  ctx.fillStyle = "rgba(255,93,143,.55)";
  ctx.beginPath(); ctx.ellipse(-30, 12, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(30, 12, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
  // eyes + mouth
  ctx.fillStyle = INK;
  if (mood === "dizzy") {
    ctx.font = "900 20px Arial"; ctx.textAlign = "center";
    ctx.fillText("×", -17, -4); ctx.fillText("×", 17, -4);
    ctx.beginPath(); ctx.arc(0, 18, 7, 0, Math.PI * 2); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  } else {
    ctx.beginPath(); ctx.ellipse(-17, -5, 5, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, -5, 5, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(-15, -8, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(19, -8, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(0, 8, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  ctx.restore();
}

// One card face. Rank top-left, cost gem top-right, flavour icon centre,
// infusion tag along the bottom — readable at screenshot size.
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const { selected = false, inChain = false, dim = false, small = false } = opts;
  ctx.save();
  if (dim) ctx.globalAlpha = 0.45;
  rr(ctx, x + 2, y + 3, w, h, 10);
  ctx.fillStyle = "rgba(80,40,60,.22)"; ctx.fill();
  if (card.sour) {
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = "#33523a"; ctx.fill();
    ctx.strokeStyle = "#1d3323"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, "☠", x + w / 2, y + h / 2 - 8, small ? 20 : 30, "#b7e4c7", "center", 900);
    if (!small) text(ctx, "SOUR", x + w / 2, y + h - 14, 13, "#b7e4c7", "center", 900);
    ctx.restore();
    return;
  }
  if (card.wild) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "#fff0f6"); g.addColorStop(1, "#ffc2d6");
    rr(ctx, x, y, w, h, 10); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = inChain || selected ? "#ff2e7e" : "#e56b93";
    ctx.lineWidth = inChain || selected ? 4 : 2; ctx.stroke();
    drawMochi(ctx, x + w / 2, y + h / 2 - 6, Math.min(w, h) / 130);
    text(ctx, "WILD", x + w / 2, y + h - 12, small ? 12 : 15, "#c9184a", "center", 900);
    if (!small) costGem(ctx, card.cost, x + w - 13, y + 13);
    ctx.restore();
    return;
  }
  const f = FLAVORS[card.flavor];
  const inf = INFUSIONS[card.infusion];
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = PAPER; ctx.fill();
  ctx.strokeStyle = inChain ? "#ff2e7e" : selected ? "#ffb703" : f.deep;
  ctx.lineWidth = inChain || selected ? 4 : 2; ctx.stroke();
  // flavour band
  ctx.save();
  rr(ctx, x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = f.color; ctx.fillRect(x, y, w, small ? 20 : 26);
  ctx.fillStyle = f.pale; ctx.fillRect(x, y + h - (small ? 16 : 20), w, small ? 16 : 20);
  ctx.restore();
  text(ctx, String(card.rank), x + 12, y + (small ? 11 : 14), small ? 17 : 21, "#fff", "center", 900);
  text(ctx, f.short, x + w / 2 + 6, y + (small ? 11 : 14), small ? 11 : 13, "#fff", "center", 900);
  if (!small) costGem(ctx, card.cost, x + w - 13, y + 13);
  text(ctx, f.icon, x + w / 2, y + h / 2 + 2, small ? 26 : 34, INK, "center", 400);
  text(ctx, `${inf.icon} ${inf.tag}`, x + w / 2, y + h - (small ? 9 : 11), small ? 10 : 12, f.deep, "center", 900);
  if (inChain) {
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 13);
    ctx.strokeStyle = "rgba(255,46,126,.55)"; ctx.lineWidth = 7; ctx.stroke();
  }
  ctx.restore();
}

function costGem(ctx, cost, cx, cy) {
  ctx.fillStyle = "#3a86ff";
  ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(cost), cx, cy + 1, 13, "#fff", "center", 900);
}

function hpBar(ctx, x, y, w, hp, max, color, label) {
  rr(ctx, x, y, w, 20, 10);
  ctx.fillStyle = "rgba(58,36,48,.18)"; ctx.fill();
  const frac = Math.max(0, hp / max);
  if (frac > 0) {
    rr(ctx, x, y, Math.max(20, w * frac), 20, 10);
    ctx.fillStyle = color; ctx.fill();
  }
  ctx.font = `900 14px Arial, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.strokeStyle = "rgba(58,36,48,.65)"; ctx.lineWidth = 3;
  ctx.strokeText(`${label} ${hp}/${max}`, x + w / 2, y + 11);
  ctx.fillStyle = "#fff";
  ctx.fillText(`${label} ${hp}/${max}`, x + w / 2, y + 11);
}

function button(ctx, buttons, id, x, y, w, h, label, fill, color = "#fff", size = 18) {
  rr(ctx, x, y + 3, w, h, 14);
  ctx.fillStyle = "rgba(80,40,60,.25)"; ctx.fill();
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill; ctx.fill();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, color, "center", 900);
  buttons.push({ id, x, y, w, h });
}

function background(ctx, world, dark = false) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (dark) {
    g.addColorStop(0, "#2a1230");
    g.addColorStop(1, "#4a1740");
  } else {
    g.addColorStop(0, world ? world.sky : "#ffe5ef");
    g.addColorStop(1, "#fff8f1");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // drifting flavour dots
  const dots = ["#ff5d8f", "#57cc99", "#ffb703", "#9d7bff", "#4d96ff"];
  for (let i = 0; i < 42; i++) {
    const x = (i * 173) % W;
    const y = (i * 97) % H;
    ctx.fillStyle = dots[i % dots.length] + "33";
    ctx.beginPath(); ctx.arc(x, y, 5 + (i % 4) * 3, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------- table screen ----------------

function drawTable(ctx, state, ui) {
  const buttons = [];
  background(ctx, state.world, true);
  const L = LAYOUT;

  // opponent strip: portrait, name, HP, face-up hand
  rr(ctx, 16, 12, 430, 104, 18);
  ctx.fillStyle = "rgba(46,20,54,.92)"; ctx.fill();
  text(ctx, state.boss.icon, 58, 52, 44, INK, "center", 400);
  text(ctx, state.boss.name, 96, 38, 24, "#fff", "left", 900);
  text(ctx, `${state.world.icon} ${state.world.name} · ${state.stageIndex + 1}/3`, 96, 64, 15, "#e3c2d4", "left", 700);
  hpBar(ctx, 96, 82, 330, state.boss.hp, state.boss.maxHp, "#e63946", "BOSS HP");
  text(ctx, "OPPONENT HAND", L.bossHandX + 195, 110, 12, "#ffb7cd", "center", 900);
  state.bossHand.forEach((card, i) => {
    drawCard(ctx, card, L.bossHandX + i * (L.bossCardW + 6), L.bossHandY, L.bossCardW, L.bossCardH, { small: true });
  });
  chip(ctx, 900, 20, `⚔ ATK ${state.boss.power}+`, "#e63946");
  chip(ctx, 900, 60, `🛡 GUARD -${state.boss.guard + state.bossShield}`, "#6c757d");
  chip(ctx, 1080, 20, `TURN ${state.turn}`, "#5a3ec8");
  chip(ctx, 1040, 60, `DECK LEFT ${state.deck.length}`, "#3565c9");

  // left panel: player, preview, log, actions
  rr(ctx, 16, 116, 324, 516, 20);
  ctx.fillStyle = "rgba(46,20,54,.92)"; ctx.fill();
  drawMochi(ctx, 78, 182, 0.92);
  text(ctx, "MOCHI", 136, 154, 26, "#ff8fab", "left", 900);
  text(ctx, `SCORE ${state.score}`, 136, 182, 20, "#fff", "left", 900);
  hpBar(ctx, 136, 200, 188, state.playerHp, state.playerMaxHp, "#ff5d8f", "YOUR HP");
  text(ctx, "ENERGY", 36, 248, 15, "#e3c2d4", "left", 900);
  for (let i = 0; i < Math.max(3, state.energy); i++) {
    ctx.fillStyle = i < state.energy ? "#3a86ff" : "rgba(255,255,255,.25)";
    ctx.beginPath(); ctx.arc(118 + i * 26, 248, 10, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, `BEST CHAIN x${state.bestChain} · BURNED ${state.cardsBurned}`, 36, 276, 15, "#e3c2d4", "left", 800);

  const p = ui.preview;
  rr(ctx, 32, 292, 292, 132, 16);
  ctx.fillStyle = p && p.length > 1 ? "#3a2430" : "rgba(255,255,255,.10)";
  ctx.fill();
  if (p && p.length) {
    text(ctx, `CHAIN x${p.length}`, 178, 330, 52, "#ffd60a", "center", 900);
    text(ctx, `LAYER x${p.layer} (stack ${p.stack}) · ${p.damage} DAMAGE`,
      178, 368, 16, "#fff", "center", 800);
    text(ctx, `+${p.score} SCORE`, 178, 392, 15, "#ffd60a", "center", 800);
    const extras = [
      p.wilds ? "🌉 BRIDGE!" : "",
      p.heal ? `🍯+${p.heal}` : "",
      p.frost ? `❄-${p.frost * 2}` : "",
      p.mint ? `🌿+${p.mint}` : "",
    ].filter(Boolean).join("  ");
    text(ctx, extras || "click again or press IGNITE", 178, 412, 13, "#ffb7cd", "center", 800);
  } else {
    text(ctx, "Pick a card to preview its chain", 178, 344, 17, "#e3c2d4", "center", 800);
    text(ctx, "same flavour or rank links · wild bridges all", 178, 376, 13, "#e3c2d4", "center", 700);
  }

  state.log.slice(0, 3).forEach((line, i) => {
    text(ctx, line.length > 38 ? line.slice(0, 37) + "…" : line, 36, 452 + i * 24, 14, i === 0 ? INK : "#9a7a88", "left", i === 0 ? 800 : 600);
  });
  button(ctx, buttons, "ignite", 32, 528, 140, 52, "🔥 IGNITE", "#ff2e7e", "#fff", 20);
  button(ctx, buttons, "hint", 180, 528, 144, 52, "💡 BEST CHAIN", "#ffb703", INK, 16);
  button(ctx, buttons, "codex", 32, 590, 92, 42, "240 CODEX", "#5a3ec8", "#fff", 14);
  button(ctx, buttons, "worlds", 132, 590, 92, 42, "6 WORLDS", "#2a9d6e", "#fff", 14);
  button(ctx, buttons, "title", 232, 590, 92, 42, "TITLE", "#8a6d7b", "#fff", 14);

  // board
  rr(ctx, L.boardX - 10, L.boardY - 10, 5 * L.cellW + 12, 5 * L.cellH + 12, 18);
  ctx.fillStyle = "rgba(20,6,26,.55)"; ctx.fill();
  const chainSet = new Set(ui.previewChain || []);
  const animSet = new Set((ui.animChain || []).slice(0, ui.animStep || 0));
  for (let i = 0; i < 25; i++) {
    const [cx, cy] = xy(i);
    const x = L.boardX + cx * L.cellW;
    const y = L.boardY + cy * L.cellH;
    drawCard(ctx, state.board[i], x, y, L.cardW, L.cardH, {
      inChain: chainSet.has(i) || animSet.has(i),
      selected: state.selectedCell === i || state.cursor === i,
      dim: ui.animChain && ui.animChain.length > 0 && !animSet.has(i),
    });
    if (chainSet.has(i)) {
      const order = ui.previewChain.indexOf(i) + 1;
      ctx.fillStyle = "#ff2e7e";
      ctx.beginPath(); ctx.arc(x + L.cardW - 4, y + 4, 12, 0, Math.PI * 2); ctx.fill();
      text(ctx, String(order), x + L.cardW - 4, y + 5, 13, "#fff", "center", 900);
    }
  }
  

  // right rail: one mechanism line, volume, selected card — no text wall.
  rr(ctx, 932, 116, 332, 516, 20);
  ctx.fillStyle = "rgba(46,20,54,.92)"; ctx.fill();
  text(ctx, "BRIDGE THE BREAK.", 1098, 152, 26, "#ff8fab", "center", 900);
  text(ctx, "IGNITE THE CHAIN.", 1098, 186, 26, "#fff", "center", 900);
  text(ctx, "Same flavour or rank links.", 1098, 228, 17, "#e3c2d4", "center", 700);
  text(ctx, "The Mochi Wild links everything.", 1098, 254, 17, "#e3c2d4", "center", 700);
  chip(ctx, 972, 282, "240 CARDS", "#5a3ec8");
  chip(ctx, 1108, 282, "6 WORLDS", "#5a3ec8");
  chip(ctx, 1038, 322, "18 BOSSES", "#5a3ec8");
  const sel = state.selectedHand >= 0 ? state.hand[state.selectedHand]
    : state.selectedCell >= 0 ? state.board[state.selectedCell] : null;
  rr(ctx, 956, 372, 284, 236, 16);
  ctx.fillStyle = "rgba(255,93,143,.18)"; ctx.fill();
  if (sel && !sel.sour) {
    drawCard(ctx, sel, 1046, 388, 104, 118, {});
    text(ctx, sel.name, 1098, 532, 20, "#fff", "center", 900);
    text(ctx, sel.wild ? "Bridges every flavour!" : `${FLAVORS[sel.flavor].name} suit · rank ${sel.rank}`,
      1098, 560, 15, "#e3c2d4", "center", 700);
    text(ctx, sel.wild ? "Plant it in the break!" : INFUSIONS[sel.infusion].text,
      1098, 584, 14, "#e3c2d4", "center", 700);
  } else {
    drawMochi(ctx, 1098, 462, 1.1);
    text(ctx, "240 cards · 6 flavours · 5 infusions", 1098, 548, 16, "#e3c2d4", "center", 800);
  }

  // player hand
  // Wild bridge lines: thick flavour-coloured links from every wild card
  // in the previewed chain to the chain neighbours it connects, so the
  // bridge reads at a glance instead of needing the rules panel.
  for (const i of chainSet) {
    if (!state.board[i]?.wild) continue;
    const [wx, wy] = xy(i);
    const cx = L.boardX + wx * L.cellW + L.cardW / 2;
    const cy = L.boardY + wy * L.cellH + L.cardH / 2;
    for (const n of chainSet) {
      const [nx, ny] = xy(n);
      if (Math.abs(nx - wx) + Math.abs(ny - wy) !== 1) continue;
      const card = state.board[n];
      const color = card.wild ? "#ff2e7e" : FLAVORS[card.flavor].deep;
      ctx.strokeStyle = color;
      ctx.lineWidth = 19;
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(L.boardX + nx * L.cellW + L.cardW / 2, L.boardY + ny * L.cellH + L.cardH / 2);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(L.boardX + nx * L.cellW + L.cardW / 2, L.boardY + ny * L.cellH + L.cardH / 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    rr(ctx, cx - 54, cy - L.cardH / 2 - 30, 108, 28, 14);
    ctx.fillStyle = "#ff2e7e";
    ctx.fill();
    text(ctx, "🌉 BRIDGE", cx, cy - L.cardH / 2 - 15, 16, "#fff", "center", 900);
  }

  text(ctx, "YOUR HAND — click card, then cell to plant", L.handX, L.handY - 10, 13, "#ffb7cd", "left", 900);
  state.hand.forEach((card, i) => {
    const x = L.handX + i * (L.handCardW + L.handGap);
    const lift = state.selectedHand === i ? -10 : 0;
    drawCard(ctx, card, x, L.handY + lift, L.handCardW, L.handCardH, {
      selected: state.selectedHand === i,
      dim: card.cost > state.energy,
    });
  });
  chip(ctx, 932, 648, `⚡ ENERGY ${state.energy}`, "#3a86ff");
  chip(ctx, 1104, 648, `🏆 ${state.score}`, "#c9184a");

  if (state.decision) {
    const d = state.decision;
    const pushDmg = Math.round(d.result.damage * 4 / 3);
    ctx.fillStyle = "rgba(20,6,26,.45)";
    ctx.fillRect(L.boardX - 10, L.boardY - 10, 5 * L.cellW + 12, 5 * L.cellH + 12);
    rr(ctx, 366, 238, 548, 252, 26);
    ctx.fillStyle = "rgba(30,10,38,.96)"; ctx.fill();
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, `OVERCHAIN x${d.chain.length}!`, 640, 292, 46, "#ffd60a", "center", 900);
    text(ctx, "Bank it safe — or push and grow it longer?", 640, 330, 19, "#fff", "center", 800);
    button(ctx, buttons, "bank", 392, 356, 240, 76, `🏦 BANK x${d.chain.length}`, "#2a9d6e", "#fff", 26);
    button(ctx, buttons, "push", 648, 356, 240, 76, "🔥 PUSH TO x20", "#e63946", "#fff", 26);
    text(ctx, `${d.result.damage} DMG · SAFE`, 512, 458, 19, "#7bf1a8", "center", 900);
    text(ctx, `${pushDmg} DMG · FAIL = SHIELD +30`, 768, 458, 19, "#ffb7cd", "center", 900);
  }
  if (ui.banner) {
    rr(ctx, 340, 300, 600, 92, 24);
    ctx.fillStyle = "rgba(58,36,48,.92)"; ctx.fill();
    text(ctx, ui.banner, 640, 347, 44, "#ffd60a", "center", 900);
  }
  if (state.phase === "win" || state.phase === "lose") {
    drawEndOverlay(ctx, state, buttons);
  }
  return buttons;
}

function drawEndOverlay(ctx, state, buttons) {
  const win = state.phase === "win";
  ctx.fillStyle = "rgba(58,36,48,.55)";
  ctx.fillRect(0, 0, W, H);
  rr(ctx, 340, 150, 600, 420, 28);
  ctx.fillStyle = PAPER; ctx.fill();
  drawMochi(ctx, 640, 252, 1.25, win ? "happy" : "dizzy");
  text(ctx, win ? "VICTORY!" : "DEFEAT", 640, 352, 56, win ? "#2a9d6e" : "#e63946", "center", 900);
  text(ctx, win
    ? `${state.boss.name} melts into sweetness.`
    : `${state.boss.name} keeps the garden sour… this time.`,
  640, 398, 20, INK, "center", 700);
  text(ctx, `SCORE ${state.score} · BEST CHAIN x${state.bestChain} · CARDS BURNED ${state.cardsBurned} · TURNS ${state.turn}`,
    640, 434, 17, "#7a5a68", "center", 800);
  if (win) button(ctx, buttons, "next", 440, 470, 190, 56, "NEXT BOSS →", "#ff2e7e", "#fff", 19);
  button(ctx, buttons, "retry", win ? 650 : 545, 470, 190, 56, win ? "REPLAY" : "TRY AGAIN", "#ffb703", INK, 19);
}

// ---------------- title screen ----------------

function drawTitle(ctx, state, ui) {
  const buttons = [];
  background(ctx, null, true);
  drawMochi(ctx, 640, 168, 1.7);
  text(ctx, "MOCHI CHAIN", 640, 300, 84, "#ff8fab", "center", 900);
  text(ctx, "Bank x15 or Push to x20? Bridge the break.", 640, 352, 30, "#fff", "center", 900);
  let x = 262;
  for (const label of ["240 CARDS", "6 FLAVOURS", "5 INFUSIONS", "6 WORLDS", "18 BOSSES"]) {
    x += chip(ctx, x, 382, label, "#5a3ec8") + 12;
  }
  button(ctx, buttons, "play", 470, 440, 340, 68, "▶  PLAY — IGNITE THE BOARD", "#ff2e7e", "#fff", 22);
  button(ctx, buttons, "codex", 380, 526, 240, 50, "📖 240-CARD CODEX", "#3565c9", "#fff", 17);
  button(ctx, buttons, "endings", 640, 526, 240, 50, "🏆 WIN / LOSE", "#2a9d6e", "#fff", 17);
  // world strip
  WORLDS.forEach((world, i) => {
    const wx = 92 + i * 186;
    rr(ctx, wx, 604, 172, 92, 16);
    ctx.fillStyle = "rgba(255,255,255,.88)"; ctx.fill();
    ctx.strokeStyle = world.accent; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, world.icon, wx + 86, 634, 30, INK, "center", 400);
    const words = world.name.split(" ");
    text(ctx, words.slice(0, 2).join(" "), wx + 86, 662, 14, INK, "center", 900);
    text(ctx, `${words.slice(2).join(" ")} · 3 bosses`, wx + 86, 682, 12, "#7a5a68", "center", 700);
    buttons.push({ id: `world-${i}`, x: wx, y: 604, w: 172, h: 92 });
  });
  return buttons;
}

// ---------------- codex screen ----------------

function drawCodex(ctx, state, ui) {
  const buttons = [];
  background(ctx, state.world);
  text(ctx, "THE 240-CARD CODEX", 640, 44, 40, "#c9184a", "center", 900);
  text(ctx, "6 flavours × 8 ranks × 5 infusions — every cell below is a real, distinct card in the deck.",
    640, 80, 17, INK, "center", 700);
  INFUSIONS.forEach((inf, i) => {
    const x = 70 + i * 232;
    rr(ctx, x, 102, 220, 54, 12);
    ctx.fillStyle = "rgba(255,255,255,.88)"; ctx.fill();
    text(ctx, `${inf.icon} ${inf.name} · ${inf.tag}`, x + 110, 120, 16, INK, "center", 900);
    text(ctx, inf.text.split(" per ")[0], x + 110, 142, 12, "#7a5a68", "center", 600);
  });
  // one row per flavour, 40 cards per row (8 ranks x 5 infusions)
  FLAVORS.forEach((flavor, fi) => {
    const y = 172 + fi * 78;
    text(ctx, flavor.icon, 44, y + 30, 30, INK, "center", 400);
    text(ctx, flavor.short, 44, y + 58, 13, flavor.deep, "center", 900);
    const cards = POOL.filter((c) => c.flavor === fi);
    cards.forEach((card, i) => {
      const x = 84 + i * 29;
      rr(ctx, x, y, 26, 62, 5);
      ctx.fillStyle = PAPER; ctx.fill();
      ctx.strokeStyle = flavor.color; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = flavor.color; ctx.fillRect(x, y, 26, 16);
      text(ctx, String(card.rank), x + 13, y + 9, 12, "#fff", "center", 900);
      text(ctx, INFUSIONS[card.infusion].icon, x + 13, y + 32, 13, INK, "center", 400);
      text(ctx, `🔵${card.cost}`, x + 13, y + 52, 10, "#3565c9", "center", 800);
    });
  });
  button(ctx, buttons, "back", 540, 652, 200, 48, "← BACK TO TABLE", "#ff2e7e", "#fff", 16);
  text(ctx, "Plus the Mochi Wild: flavourless, rankless, bridges any break for 🔵2.",
    640, 636, 15, "#7a5a68", "center", 700);
  return buttons;
}

// ---------------- worlds screen ----------------

function drawWorlds(ctx, state, ui) {
  const buttons = [];
  background(ctx, state.world);
  text(ctx, `6 WORLDS · ${STAGE_COUNT} BOSSES`, 640, 48, 42, "#c9184a", "center", 900);
  text(ctx, "Pick any stage. Sour cells and boss guard grow as the flavours darken.",
    640, 86, 17, INK, "center", 700);
  WORLDS.forEach((world, wi) => {
    const x = 60 + (wi % 3) * 400;
    const y = 116 + Math.floor(wi / 3) * 252;
    rr(ctx, x, y, 380, 232, 20);
    ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fill();
    ctx.strokeStyle = world.accent; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, `${world.icon} ${world.name}`, x + 190, y + 32, 20, INK, "center", 900);
    world.bosses.forEach((boss, si) => {
      const by = y + 62 + si * 54;
      const current = state.worldIndex === wi && state.stageIndex === si;
      rr(ctx, x + 18, by, 344, 46, 12);
      ctx.fillStyle = current ? "#ffe0ec" : "rgba(58,36,48,.06)"; ctx.fill();
      text(ctx, `${boss.icon} ${boss.name}`, x + 34, by + 24, 17, INK, "left", 800);
      text(ctx, `HP ${boss.hp} · ATK ${boss.power}+${boss.sour ? ` · ☠${boss.sour}` : ""}`,
        x + 346, by + 24, 14, "#7a5a68", "right", 700);
      buttons.push({ id: `stage-${wi}-${si}`, x: x + 18, y: by, w: 344, h: 46 });
    });
  });
  button(ctx, buttons, "back", 540, 640, 200, 48, "← BACK", "#ff2e7e", "#fff", 16);
  return buttons;
}

// ---------------- endings screen ----------------

function drawEndings(ctx, state, ui) {
  const buttons = [];
  background(ctx, state.world);
  text(ctx, "HOW A RUN ENDS", 640, 52, 42, "#c9184a", "center", 900);
  // victory panel
  rr(ctx, 70, 100, 540, 470, 24);
  ctx.fillStyle = "#e9f9ef"; ctx.fill();
  ctx.strokeStyle = "#2a9d6e"; ctx.lineWidth = 4; ctx.stroke();
  drawMochi(ctx, 340, 210, 1.35);
  text(ctx, "VICTORY!", 340, 322, 52, "#2a9d6e", "center", 900);
  text(ctx, "Boss HP reaches zero:", 340, 366, 19, INK, "center", 700);
  text(ctx, "it melts into sweetness, +500 bonus,", 340, 394, 17, "#5a6b60", "center", 600);
  text(ctx, "and the next of 18 bosses unlocks.", 340, 420, 17, "#5a6b60", "center", 600);
  text(ctx, `BEST CHAIN x${Math.max(state.bestChain, 1)} · SCORE ${state.score}`,
    340, 470, 18, INK, "center", 900);
  button(ctx, buttons, "play", 220, 500, 240, 50, "▶ CHASE IT", "#2a9d6e", "#fff", 17);
  // defeat panel
  rr(ctx, 670, 100, 540, 470, 24);
  ctx.fillStyle = "#fdecec"; ctx.fill();
  ctx.strokeStyle = "#e63946"; ctx.lineWidth = 4; ctx.stroke();
  drawMochi(ctx, 940, 210, 1.35, "dizzy");
  text(ctx, "DEFEAT", 940, 322, 52, "#e63946", "center", 900);
  text(ctx, "Your HP reaches zero:", 940, 366, 19, INK, "center", 700);
  text(ctx, "the chain goes cold, the garden stays", 940, 394, 17, "#7a5a5a", "center", 600);
  text(ctx, "sour — plant a wild earlier, retry.", 940, 420, 17, "#7a5a5a", "center", 600);
  text(ctx, `YOUR HP ${state.playerHp}/${state.playerMaxHp} · TURN ${state.turn}`,
    940, 470, 18, INK, "center", 900);
  button(ctx, buttons, "retry", 820, 500, 240, 50, "↻ TRY AGAIN", "#e63946", "#fff", 17);
  button(ctx, buttons, "back", 540, 610, 200, 48, "← BACK", "#ff2e7e", "#fff", 16);
  return buttons;
}

export function draw(ctx, state, ui) {
  ctx.clearRect(0, 0, W, H);
  if (ui.screen === "title") return drawTitle(ctx, state, ui);
  if (ui.screen === "codex") return drawCodex(ctx, state, ui);
  if (ui.screen === "worlds") return drawWorlds(ctx, state, ui);
  if (ui.screen === "endings") return drawEndings(ctx, state, ui);
  return drawTable(ctx, state, ui);
}

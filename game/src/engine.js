// Mochi Chain — pure game logic. No DOM, no canvas: the same module the
// browser plays with is imported by the Node logic tests, so every number
// the screenshots show is a number this code actually computed.
//
// Core rule: ignite one card on the 5x5 board and the fire spreads to
// orthogonal neighbours that share its flavour or its rank. A Mochi Wild
// touches everything, so one wild card bridges two flavours that would
// never connect — that bridge is the decision the whole game turns on.
// Same-flavour cards stacked inside one chain raise the layer multiplier.

import {
  BOARD_COLS, BOARD_ROWS, BOARD_SIZE, HAND_SIZE, PLAYER_MAX_HP, BASE_ENERGY,
  POOL, makeWild, stageAt,
} from "./data.js";

// Deterministic RNG so a stage deals the same board on every machine and
// the screenshot staging can rebuild an exact mid-game position.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const idx = (x, y) => y * BOARD_COLS + x;
export const xy = (i) => [i % BOARD_COLS, Math.floor(i / BOARD_COLS)];

export function neighbours(i) {
  const [x, y] = xy(i);
  const out = [];
  if (x > 0) out.push(idx(x - 1, y));
  if (x < BOARD_COLS - 1) out.push(idx(x + 1, y));
  if (y > 0) out.push(idx(x, y - 1));
  if (y < BOARD_ROWS - 1) out.push(idx(x, y + 1));
  return out;
}

// Two cards link when they share a flavour, share a rank, or either is wild.
// Sour cells (boss-planted blockers) link to nothing and cannot be ignited.
export function links(a, b) {
  if (!a || !b || a.sour || b.sour) return false;
  if (a.wild || b.wild) return true;
  return a.flavor === b.flavor || a.rank === b.rank;
}

// Breadth-first chain from a starting cell, in ignition order. The order
// matters: the renderer lights the cards up along this exact path.
export function findChain(board, start) {
  if (!board[start] || board[start].sour) return [];
  const seen = new Set([start]);
  const order = [start];
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of neighbours(cur)) {
      if (seen.has(n)) continue;
      if (links(board[cur], board[n])) {
        seen.add(n);
        order.push(n);
        queue.push(n);
      }
    }
  }
  return order;
}

// Layer multiplier from the biggest same-flavour stack inside the chain:
// 3 of a flavour layers x2, 5 layers x3, 7 layers x4, 9+ layers x5.
export function layerMultiplier(board, chain) {
  const counts = new Map();
  for (const i of chain) {
    const c = board[i];
    if (c && !c.wild) counts.set(c.flavor, (counts.get(c.flavor) || 0) + 1);
  }
  const biggest = Math.max(0, ...counts.values());
  if (biggest >= 9) return { layer: 5, stack: biggest };
  if (biggest >= 7) return { layer: 4, stack: biggest };
  if (biggest >= 5) return { layer: 3, stack: biggest };
  if (biggest >= 3) return { layer: 2, stack: biggest };
  return { layer: 1, stack: biggest };
}

// Full settlement preview for a chain: damage, score and every infusion
// effect, computed before the player commits. The HUD shows these numbers
// while the player is still deciding, which is the screenshot moment.
export function settle(board, chain, guard = 0) {
  const cards = chain.map((i) => board[i]).filter(Boolean);
  const rankSum = cards.reduce((n, c) => n + c.rank, 0);
  const { layer, stack } = layerMultiplier(board, chain);
  const chainBonus = 1 + Math.max(0, chain.length - 1) * 0.12;
  const inf = { spark: 0, honey: 0, frost: 0, mint: 0, star: 0 };
  const names = ["spark", "honey", "frost", "mint", "star"];
  for (const c of cards) if (c.infusion >= 0) inf[names[c.infusion]]++;
  const wilds = cards.filter((c) => c.wild).length;
  const rawDamage = Math.round(rankSum * chainBonus * (1 + (layer - 1) * 0.3)) + inf.spark * 6 + wilds * 18;
  const damage = Math.max(1, rawDamage - guard);
  const score = Math.round((rankSum * chain.length * layer) / 2) + inf.star * 15 + wilds * 40;
  return {
    length: chain.length, rankSum, layer, stack, chainBonus,
    damage, rawDamage, guard, score,
    heal: inf.honey, frost: inf.frost, mint: inf.mint,
    spark: inf.spark, star: inf.star, wilds,
  };
}

// A fresh deck for a stage: the whole 240-card pool shuffled, plus wilds.
// Drawing pops from the end; when it runs out the pool reshuffles, so a
// long boss fight never starves the board.
export function buildDeck(rng, wildCount = 6) {
  const deck = shuffle(POOL, rng);
  for (let i = 0; i < wildCount; i++) {
    deck.splice(Math.floor(rng() * deck.length), 0, makeWild());
  }
  return deck;
}

function draw(state) {
  if (!state.deck.length) state.deck = buildDeck(state.rng);
  return state.deck.pop();
}

// Deal a board with flavour clusters, so real chains exist from turn one
// instead of a salt-and-pepper board where nothing connects. Each cell
// copies a neighbour's flavour with probability 0.55.
export function dealBoard(state, sourCount) {
  const board = new Array(BOARD_SIZE).fill(null);
  for (let i = 0; i < BOARD_SIZE; i++) {
    let card = draw(state);
    const [x, y] = xy(i);
    const anchor = x > 0 ? board[idx(x - 1, y)] : y > 0 ? board[idx(x, y - 1)] : null;
    if (anchor && !anchor.wild && state.rng() < 0.42) {
      // Re-draw until flavour matches the anchor (bounded, pool is deep).
      for (let tries = 0; tries < 24 && card.flavor !== anchor.flavor; tries++) {
        state.deck.unshift(card);
        card = draw(state);
      }
    }
    board[i] = card;
  }
  // Plant sour blockers away from the centre so the first chain is fair.
  const spots = shuffle(
    [...Array(BOARD_SIZE).keys()].filter((i) => i !== idx(2, 2)), state.rng,
  );
  for (let k = 0; k < sourCount; k++) {
    board[spots[k]] = { id: "sour", sour: true, flavor: -2, rank: 0, infusion: -1, cost: 0, name: "Sour Cell", wild: false };
  }
  return board;
}

export function newGame(worldIndex = 0, stageIndex = 0, seed = 20261218) {
  const { world, boss } = stageAt(worldIndex, stageIndex);
  const rng = makeRng(seed + worldIndex * 1000 + stageIndex * 37);
  const state = {
    worldIndex, stageIndex, world, rng,
    boss: { ...boss, maxHp: boss.hp },
    bossHand: [],
    playerHp: PLAYER_MAX_HP, playerMaxHp: PLAYER_MAX_HP,
    score: 0, energy: BASE_ENERGY, bonusEnergy: 0,
    turn: 1, deck: [], board: [], hand: [],
    selectedHand: -1, selectedCell: -1, cursor: idx(2, 2),
    log: [], phase: "play", lastChain: [], lastSettle: null,
    chainsLit: 0, bestChain: 0, cardsBurned: 0,
    decision: null, pushLock: null, bossShield: 0,
  };
  state.deck = buildDeck(rng);
  state.board = dealBoard(state, boss.sour);
  // Guarantee an opening decision worth making: redeal (the deck keeps
  // flowing, still deterministic) until some chain reaches five cards.
  for (let tries = 0; tries < 40 && bestChain(state).chain.length < 5; tries++) {
    state.board = dealBoard(state, boss.sour);
  }
  // Opening hand always holds one Mochi Wild: the bridge lesson comes first.
  state.hand = [makeWild()];
  while (state.hand.length < HAND_SIZE) state.hand.push(draw(state));
  state.bossHand = dealBossHand(state);
  pushLog(state, `${boss.name} guards ${world.name}. Ignite a chain!`);
  return state;
}

// The opponent's hand is face-up: five sour cards whose ranks are the
// attack it is about to make. Reading it is part of the decision.
export function dealBossHand(state) {
  const hand = [];
  for (let i = 0; i < HAND_SIZE; i++) {
    const card = draw(state);
    hand.push({ ...card, sourCard: true });
  }
  return hand;
}

export function pushLog(state, line) {
  state.log.unshift(line);
  if (state.log.length > 6) state.log.length = 6;
}

// Place a hand card onto a board cell (swapping the old card into the
// discard). This is how a wild is planted to bridge a break, or a flavour
// is seeded to grow tomorrow's stack. Costs energy, does not end the turn.
export function placeCard(state, handIndex, cell) {
  const card = state.hand[handIndex];
  if (!card || state.phase !== "play") return { ok: false, why: "no card" };
  if (state.board[cell]?.sour) return { ok: false, why: "sour cell" };
  if (state.energy < card.cost) return { ok: false, why: "energy" };
  state.energy -= card.cost;
  const replaced = state.board[cell];
  state.board[cell] = card;
  state.hand.splice(handIndex, 1);
  state.selectedHand = -1;
  pushLog(state, card.wild
    ? "Mochi Wild planted — it bridges every flavour!"
    : `${card.name} placed (cost ${card.cost}).`);
  return { ok: true, replaced };
}

// Ignite the chain starting at a cell, settle it, refill the board, then
// the boss answers with the strongest card in its face-up hand.
export const OVERCHAIN_AT = 10;
export const PUSH_SHIELD = 30;

export function bankOverchain(state) {
  if (!state.decision) return { ok: false, why: "no decision" };
  const start = state.decision.start;
  state.decision = null;
  pushLog(state, "Banked safe. The chain pays out now.");
  return ignite(state, start, { banked: true });
}

export function pushOverchain(state) {
  if (!state.decision) return { ok: false, why: "no decision" };
  state.pushLock = { cells: [...state.decision.chain], len: state.decision.chain.length };
  state.decision = null;
  state.energy += 2;
  pushLog(state, `PUSH! Grow past x${state.pushLock.len} or the chain fizzles (+${PUSH_SHIELD} shield).`);
  return { ok: true, pushLock: state.pushLock };
}

export function ignite(state, start, opts = {}) {
  if (state.phase !== "play") return { ok: false, why: "over" };
  if (state.decision) return { ok: false, why: "decision" };
  const chain = findChain(state.board, start);
  if (!chain.length) return { ok: false, why: "sour" };
  // OVERCHAIN: a chain of 10+ does not settle at once. The player must
  // bank it safe, or push — lock it, plant to grow it longer, and ignite
  // the grown chain for a third more damage. Fail and it fizzles while
  // the boss gains shield.
  if (chain.length >= OVERCHAIN_AT && !state.pushLock && !opts.banked) {
    const result = settle(state.board, chain, state.boss.guard + state.bossShield);
    state.decision = { start, chain, result };
    pushLog(state, `OVERCHAIN x${chain.length}! Bank safe, or push for more?`);
    return { ok: true, decision: true, result, phase: "play" };
  }
  let overchainBonus = false;
  if (state.pushLock) {
    const lock = state.pushLock;
    state.pushLock = null;
    const grew = chain.length > lock.len && lock.cells.every((i) => chain.includes(i));
    if (!grew) {
      state.bossShield += PUSH_SHIELD;
      const result = settle(state.board, chain, state.boss.guard + state.bossShield);
      result.damage = 0; result.score = 0;
      state.lastChain = chain; state.lastSettle = result;
      pushLog(state, `The pushed chain fizzles! Boss shield +${PUSH_SHIELD}.`);
      state.selectedCell = -1;
      return bossTurn(state, result);
    }
    overchainBonus = true;
  }
  const result = settle(state.board, chain, state.boss.guard + state.bossShield);
  if (overchainBonus) {
    result.damage = Math.round(result.damage * 4 / 3);
    result.score = Math.round(result.score * 4 / 3);
    result.overchain = true;
  }
  state.lastChain = chain;
  state.lastSettle = result;
  state.chainsLit++;
  state.bestChain = Math.max(state.bestChain, chain.length);
  state.cardsBurned += chain.length;
  state.score += result.score;
  state.boss.hp = Math.max(0, state.boss.hp - result.damage);
  if (result.heal) {
    state.playerHp = Math.min(state.playerMaxHp, state.playerHp + result.heal);
  }
  pushLog(state, `CHAIN x${chain.length} · layer x${result.layer} · ${result.damage} damage!`);
  if (result.wilds) pushLog(state, "The wild bridged the break!");
  for (const i of chain) state.board[i] = draw(state);
  while (state.hand.length < HAND_SIZE) state.hand.push(draw(state));
  state.selectedCell = -1;
  if (state.boss.hp <= 0) {
    state.phase = "win";
    state.score += 500 + state.playerHp * 10;
    pushLog(state, `${state.boss.name} melts into sweetness!`);
    return { ok: true, result, phase: "win" };
  }
  return bossTurn(state, result);
}

// Boss turn: play its highest-rank hand card, frost blunts the blow.
function bossTurn(state, result) {
  const played = [...state.bossHand].sort((a, b) => b.rank - a.rank)[0];
  const attack = Math.max(1, state.boss.power + Math.ceil(played.rank / 2) - result.frost * 2);
  state.playerHp = Math.max(0, state.playerHp - attack);
  state.bossHand = state.bossHand.filter((c) => c !== played);
  state.bossHand.push({ ...draw(state), sourCard: true });
  pushLog(state, `${state.boss.name} plays ${played.name}: ${attack} damage.`);
  state.turn++;
  state.energy = BASE_ENERGY + result.mint;
  if (state.playerHp <= 0) {
    state.phase = "lose";
    pushLog(state, "The chain goes cold…");
    return { ok: true, result, phase: "lose", attack };
  }
  return { ok: true, result, phase: "play", attack, played };
}

// The best chain currently on the board — used for the hint button and to
// prove in tests that a dealt board always offers a real decision.
export function bestChain(state) {
  let best = { start: -1, chain: [], result: null };
  for (let i = 0; i < BOARD_SIZE; i++) {
    const chain = findChain(state.board, i);
    if (chain.length > best.chain.length) {
      best = { start: i, chain, result: settle(state.board, chain, state.boss.guard + state.bossShield) };
    }
  }
  return best;
}

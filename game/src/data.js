// Mochi Chain — card pool, flavours, infusions and worlds.
// The pool is generated combinatorially and every combination is a real,
// distinct card: 6 flavours x 8 ranks x 5 infusions = 240 cards, each with
// its own cost and its own chain effect. The codex screen lists all 240.

export const FLAVORS = [
  { id: "strawberry", name: "Strawberry", short: "STR", icon: "🍓", color: "#ff5d8f", deep: "#c9184a", pale: "#ffe0ec" },
  { id: "matcha", name: "Matcha", short: "MAT", icon: "🍵", color: "#57cc99", deep: "#1b7a4b", pale: "#dcf5e6" },
  { id: "yuzu", name: "Yuzu", short: "YUZ", icon: "🍋", color: "#ffb703", deep: "#b97d00", pale: "#fff1cf" },
  { id: "cocoa", name: "Cocoa", short: "COC", icon: "🍫", color: "#b07d5b", deep: "#6f4518", pale: "#f3e2d3" },
  { id: "taro", name: "Taro", short: "TAR", icon: "🍠", color: "#9d7bff", deep: "#5a3ec8", pale: "#e9e2ff" },
  { id: "blueberry", name: "Blueberry", short: "BLU", icon: "🫐", color: "#4d96ff", deep: "#1d4fa1", pale: "#ddeaff" },
];

// Infusions fire when the card burns inside a chain. Each one changes the
// maths of the turn, so two cards of the same flavour and rank still play
// differently.
export const INFUSIONS = [
  { id: "spark", name: "Spark", icon: "✦", tag: "+6 DMG", text: "+6 damage per Spark in chain" },
  { id: "honey", name: "Honey", icon: "🍯", tag: "HEAL 1", text: "Heal 1 HP per Honey in chain" },
  { id: "frost", name: "Frost", icon: "❄", tag: "-2 ATK", text: "Boss attack -2 per Frost" },
  { id: "mint", name: "Mint", icon: "🌿", tag: "+1 NRG", text: "+1 energy per Mint in chain" },
  { id: "star", name: "Star", icon: "★", tag: "SCORE+", text: "+15 score per Star in chain" },
];

export const RANKS = [1, 2, 3, 4, 5, 6, 7, 8];

// Cost is what placing the card from hand onto the board charges in energy.
export function cardCost(rank, infusionIndex) {
  return Math.max(1, Math.ceil(rank / 3) + (infusionIndex === 4 ? 1 : 0));
}

export function makeCard(flavor, rank, infusion) {
  const f = FLAVORS[flavor];
  const inf = INFUSIONS[infusion];
  return {
    id: `${f.id}-${rank}-${inf.id}`,
    flavor,
    rank,
    infusion,
    cost: cardCost(rank, infusion),
    name: `${inf.name} ${f.name} ${rank}`,
    wild: false,
  };
}

// The full 240-card pool, in codex order (flavour, then rank, then infusion).
export function buildPool() {
  const pool = [];
  for (let flavor = 0; flavor < FLAVORS.length; flavor++) {
    for (const rank of RANKS) {
      for (let infusion = 0; infusion < INFUSIONS.length; infusion++) {
        pool.push(makeCard(flavor, rank, infusion));
      }
    }
  }
  return pool;
}

export const POOL = buildPool();

// The Mochi Wild: flavourless, rankless, bridges any break in a chain.
// It is the one card that connects two flavours that would never touch.
export function makeWild() {
  return {
    id: "mochi-wild",
    flavor: -1,
    rank: 0,
    infusion: -1,
    cost: 2,
    name: "Mochi Wild",
    wild: true,
  };
}

// Six worlds, three bosses each: 18 stages. Later bosses hit harder, start
// with sour (blocked) cells on the board, and shrug off short chains.
export const WORLDS = [
  {
    name: "Sakura Tea Garden", icon: "🌸", sky: "#ffe5ef", accent: "#ff5d8f",
    bosses: [
      { name: "Sour Sprite", icon: "🧚", hp: 240, power: 4, sour: 0, guard: 0 },
      { name: "Pickle Pixie", icon: "🥒", hp: 320, power: 5, sour: 1, guard: 0 },
      { name: "Vinegar Duchess", icon: "👑", hp: 420, power: 6, sour: 2, guard: 8 },
    ],
  },
  {
    name: "Matcha Mist Hills", icon: "🍵", sky: "#e2f5e9", accent: "#2a9d6e",
    bosses: [
      { name: "Bitter Monk", icon: "🧘", hp: 460, power: 6, sour: 2, guard: 8 },
      { name: "Wasabi Warden", icon: "🌶", hp: 540, power: 7, sour: 3, guard: 12 },
      { name: "The Green Grudge", icon: "👺", hp: 640, power: 8, sour: 3, guard: 16 },
    ],
  },
  {
    name: "Yuzu Sun Coast", icon: "🍋", sky: "#fff3d6", accent: "#e8a100",
    bosses: [
      { name: "Lemon Shark", icon: "🦈", hp: 680, power: 8, sour: 3, guard: 16 },
      { name: "Sour Sailor", icon: "⚓", hp: 780, power: 9, sour: 4, guard: 20 },
      { name: "Citrus Kraken", icon: "🐙", hp: 900, power: 10, sour: 4, guard: 24 },
    ],
  },
  {
    name: "Cocoa Cinder Mines", icon: "🍫", sky: "#f0e2d8", accent: "#8a5a33",
    bosses: [
      { name: "Ash Baker", icon: "🔥", hp: 960, power: 10, sour: 4, guard: 24 },
      { name: "Charcoal Baron", icon: "🎩", hp: 1080, power: 11, sour: 5, guard: 28 },
      { name: "Burnt Sugar King", icon: "🤴", hp: 1220, power: 12, sour: 5, guard: 32 },
    ],
  },
  {
    name: "Taro Twilight Fields", icon: "🍠", sky: "#eae4ff", accent: "#7b5ce0",
    bosses: [
      { name: "Dusk Digger", icon: "🌆", hp: 1300, power: 12, sour: 5, guard: 32 },
      { name: "Violet Vampire", icon: "🧛", hp: 1440, power: 13, sour: 6, guard: 36 },
      { name: "The Purple Hour", icon: "🌌", hp: 1600, power: 14, sour: 6, guard: 40 },
    ],
  },
  {
    name: "Blueberry Star Observatory", icon: "🫐", sky: "#e0ebff", accent: "#3565c9",
    bosses: [
      { name: "Comet Collector", icon: "☄", hp: 1720, power: 14, sour: 6, guard: 40 },
      { name: "Eclipse Alchemist", icon: "🌑", hp: 1900, power: 15, sour: 7, guard: 44 },
      { name: "The Bitter Star", icon: "⭐", hp: 2120, power: 16, sour: 7, guard: 48 },
    ],
  },
];

export const STAGE_COUNT = WORLDS.reduce((n, w) => n + w.bosses.length, 0);
export const BOARD_COLS = 5;
export const BOARD_ROWS = 5;
export const BOARD_SIZE = BOARD_COLS * BOARD_ROWS;
export const HAND_SIZE = 5;
export const PLAYER_MAX_HP = 60;
export const BASE_ENERGY = 3;

export function stageAt(worldIndex, stageIndex) {
  const world = WORLDS[worldIndex];
  return { world, boss: world.bosses[stageIndex], worldIndex, stageIndex };
}

export function nextStage(worldIndex, stageIndex) {
  if (stageIndex + 1 < WORLDS[worldIndex].bosses.length) return [worldIndex, stageIndex + 1];
  if (worldIndex + 1 < WORLDS.length) return [worldIndex + 1, 0];
  return null;
}

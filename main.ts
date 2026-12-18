// Mochi Chain — a 5x5 chain-reaction card game. Ignite one card and the
// fire spreads through same-flavour / same-rank neighbours; a Mochi Wild
// bridges the break between two flavours. 240 cards (6 flavours x 8 ranks
// x 5 infusions), 6 worlds, 18 bosses, both hands face-up on the table.
//
// The playable game is the static game/ folder (desktop browser, offline,
// keyboard + mouse). This program hands it in: it copies game/ and
// screenshots/ to /output and writes /output/dossier.json using the
// vendored make.fun library, unchanged from the kit.
//
// Serve locally:  node serve.ts        then open http://localhost:8093
// Hand in locally: MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Caps mirror the scorer's gate: at most 4 screenshots of 256 KiB each,
// bounded game tree, dossier text capped so source outlines stay readable.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, "dossier.json"), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  process.exitCode = 1;
}

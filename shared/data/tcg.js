// 🃏 v74 — Álbum de cartas (coleção, sem mecânica de jogo por enquanto).
// As imagens ficam no GitHub Pages junto com os GIF (GIFS_URL): cards/<set>/<nnn>.webp (grande) e cards/<set>/t/<nnn>.webp (miniatura).
// Na conta: stats.tcg = { [set]: "contagens" } — 1 caractere base36 por carta (0–z = 0–35 cópias), bem pequeno para poupar a cota.
// Raridades como na carta real: C comum, U incomum, R rara, H rara holo, EX rara holo EX, UR ultra rara (Full Art), SR secreta.
// Nada disso dá força no jogo (só coleção). Cartas SR só saem como prêmio (Liga, Copa, Séries, Torre).

export const RARITY = {
  C: { name: 'Comum', icon: '●', order: 0 },
  U: { name: 'Incomum', icon: '◆', order: 1 },
  R: { name: 'Rara', icon: '★', order: 2 },
  H: { name: 'Rara Holo', icon: '★H', order: 3, holo: 'holo' },
  EX: { name: 'Rara Holo EX', icon: '★EX', order: 4, holo: 'ex' },
  UR: { name: 'Ultra Rara (Full Art)', icon: '★★', order: 5, holo: 'full' },
  SR: { name: 'Secreta', icon: '★★★', order: 6, holo: 'secret' }
};
export const KIND = { P: 'Pokémon', T: 'Treinador', E: 'Energia' };

// [número, nome, raridade, tipo de carta, espécie no jogo]
const DRX = [
  [1, "Hoppip", 'C', 'P', 'hoppip'],
  [2, "Skiploom", 'U', 'P', 'skiploom'],
  [3, "Jumpluff", 'R', 'P', 'jumpluff'],
  [4, "Yanma", 'C', 'P', 'yanma'],
  [5, "Yanmega", 'R', 'P', 'yanmega'],
  [6, "Wurmple", 'C', 'P', 'wurmple'],
  [7, "Silcoon", 'U', 'P', 'silcoon'],
  [8, "Beautifly", 'R', 'P', 'beautifly'],
  [9, "Cascoon", 'U', 'P', 'cascoon'],
  [10, "Nincada", 'C', 'P', 'nincada'],
  [11, "Ninjask", 'U', 'P', 'ninjask'],
  [12, "Roselia", 'U', 'P', 'roselia'],
  [13, "Roselia", 'C', 'P', 'roselia'],
  [14, "Roserade", 'U', 'P', 'roserade'],
  [15, "Roserade", 'R', 'P', 'roserade'],
  [16, "Maractus", 'U', 'P', 'maractus'],
  [17, "Foongus", 'C', 'P', 'foongus'],
  [18, "Vulpix", 'C', 'P', 'vulpix'],
  [19, "Ninetales", 'H', 'P', 'ninetales'],
  [20, "Magmar", 'C', 'P', 'magmar'],
  [21, "Magmortar", 'R', 'P', 'magmortar'],
  [22, "Ho-Oh-EX", 'EX', 'P', 'ho_oh'],
  [23, "Magikarp", 'C', 'P', 'magikarp'],
  [24, "Gyarados", 'R', 'P', 'gyarados'],
  [25, "Wailmer", 'U', 'P', 'wailmer'],
  [26, "Wailord", 'H', 'P', 'wailord'],
  [27, "Feebas", 'C', 'P', 'feebas'],
  [28, "Milotic", 'H', 'P', 'milotic'],
  [29, "Spheal", 'C', 'P', 'spheal'],
  [30, "Sealeo", 'U', 'P', 'sealeo'],
  [31, "Walrein", 'R', 'P', 'walrein'],
  [32, "Buizel", 'C', 'P', 'buizel'],
  [33, "Floatzel", 'U', 'P', 'floatzel'],
  [34, "Tympole", 'C', 'P', 'tympole'],
  [35, "Palpitoad", 'U', 'P', 'palpitoad'],
  [36, "Seismitoad", 'R', 'P', 'seismitoad'],
  [37, "Alomomola", 'R', 'P', 'alomomola'],
  [38, "Mareep", 'C', 'P', 'mareep'],
  [39, "Flaaffy", 'U', 'P', 'flaaffy'],
  [40, "Ampharos", 'H', 'P', 'ampharos'],
  [41, "Electrike", 'C', 'P', 'electrike'],
  [42, "Electrike", 'C', 'P', 'electrike'],
  [43, "Manectric", 'R', 'P', 'manectric'],
  [44, "Manectric", 'R', 'P', 'manectric'],
  [45, "Emolga", 'U', 'P', 'emolga'],
  [46, "Mew-EX", 'EX', 'P', 'mew'],
  [47, "Dustox", 'R', 'P', 'dustox'],
  [48, "Shedinja", 'R', 'P', 'shedinja'],
  [49, "Drifloon", 'C', 'P', 'drifloon'],
  [50, "Drifloon", 'C', 'P', 'drifloon'],
  [51, "Drifblim", 'R', 'P', 'drifblim'],
  [52, "Sigilyph", 'H', 'P', 'sigilyph'],
  [53, "Trubbish", 'C', 'P', 'trubbish'],
  [54, "Garbodor", 'H', 'P', 'garbodor'],
  [55, "Gothita", 'C', 'P', 'gothita'],
  [56, "Gothorita", 'U', 'P', 'gothorita'],
  [57, "Gothitelle", 'R', 'P', 'gothitelle'],
  [58, "Golett", 'C', 'P', 'golett'],
  [59, "Golurk", 'H', 'P', 'golurk'],
  [60, "Cubone", 'C', 'P', 'cubone'],
  [61, "Marowak", 'R', 'P', 'marowak'],
  [62, "Nosepass", 'C', 'P', 'nosepass'],
  [63, "Baltoy", 'C', 'P', 'baltoy'],
  [64, "Claydol", 'R', 'P', 'claydol'],
  [65, "Roggenrola", 'C', 'P', 'roggenrola'],
  [66, "Boldore", 'U', 'P', 'boldore'],
  [67, "Gigalith", 'H', 'P', 'gigalith'],
  [68, "Throh", 'U', 'P', 'throh'],
  [69, "Sawk", 'U', 'P', 'sawk'],
  [70, "Stunfisk", 'U', 'P', 'stunfisk'],
  [71, "Terrakion-EX", 'EX', 'P', 'terrakion'],
  [72, "Murkrow", 'C', 'P', 'murkrow'],
  [73, "Honchkrow", 'R', 'P', 'honchkrow'],
  [74, "Houndour", 'C', 'P', 'houndour'],
  [75, "Houndoom", 'R', 'P', 'houndoom'],
  [76, "Stunky", 'C', 'P', 'stunky'],
  [77, "Skuntank", 'U', 'P', 'skuntank'],
  [78, "Aron", 'C', 'P', 'aron'],
  [79, "Lairon", 'U', 'P', 'lairon'],
  [80, "Aggron", 'H', 'P', 'aggron'],
  [81, "Registeel-EX", 'EX', 'P', 'registeel'],
  [82, "Probopass", 'R', 'P', 'probopass'],
  [83, "Durant", 'U', 'P', 'durant'],
  [84, "Altaria", 'H', 'P', 'altaria'],
  [85, "Rayquaza-EX", 'EX', 'P', 'rayquaza'],
  [86, "Gible", 'C', 'P', 'gible'],
  [87, "Gible", 'C', 'P', 'gible'],
  [88, "Gabite", 'U', 'P', 'gabite'],
  [89, "Gabite", 'U', 'P', 'gabite'],
  [90, "Garchomp", 'H', 'P', 'garchomp'],
  [91, "Garchomp", 'R', 'P', 'garchomp'],
  [92, "Giratina-EX", 'EX', 'P', 'giratina'],
  [93, "Deino", 'C', 'P', 'deino'],
  [94, "Deino", 'C', 'P', 'deino'],
  [95, "Zweilous", 'U', 'P', 'zweilous'],
  [96, "Zweilous", 'U', 'P', 'zweilous'],
  [97, "Hydreigon", 'H', 'P', 'hydreigon'],
  [98, "Hydreigon", 'R', 'P', 'hydreigon'],
  [99, "Aipom", 'C', 'P', 'aipom'],
  [100, "Ambipom", 'R', 'P', 'ambipom'],
  [101, "Slakoth", 'C', 'P', 'slakoth'],
  [102, "Vigoroth", 'U', 'P', 'vigoroth'],
  [103, "Slaking", 'H', 'P', 'slaking'],
  [104, "Swablu", 'U', 'P', 'swablu'],
  [105, "Swablu", 'C', 'P', 'swablu'],
  [106, "Bidoof", 'C', 'P', 'bidoof'],
  [107, "Bibarel", 'U', 'P', 'bibarel'],
  [108, "Audino", 'U', 'P', 'audino'],
  [109, "Minccino", 'C', 'P', 'minccino'],
  [110, "Bouffalant", 'U', 'P', 'bouffalant'],
  [111, "Rufflet", 'C', 'P', 'rufflet'],
  [112, "Braviary", 'R', 'P', 'braviary'],
  [113, "Devolution Spray", 'U', 'T', ''],
  [114, "Giant Cape", 'U', 'T', ''],
  [115, "Rescue Scarf", 'U', 'T', ''],
  [116, "Tool Scrapper", 'U', 'T', ''],
  [117, "Blend Energy GRPD", 'U', 'E', ''],
  [118, "Blend Energy WLFM", 'U', 'E', ''],
  [119, "Ho-Oh-EX", 'UR', 'P', 'ho_oh'],
  [120, "Mew-EX", 'UR', 'P', 'mew'],
  [121, "Terrakion-EX", 'UR', 'P', 'terrakion'],
  [122, "Registeel-EX", 'UR', 'P', 'registeel'],
  [123, "Rayquaza-EX", 'UR', 'P', 'rayquaza'],
  [124, "Giratina-EX", 'UR', 'P', 'giratina'],
  [125, "Serperior", 'SR', 'P', 'serperior'],
  [126, "Reuniclus", 'SR', 'P', 'reuniclus'],
  [127, "Krookodile", 'SR', 'P', 'krookodile'],
  [128, "Rayquaza", 'SR', 'P', 'rayquaza']
];

export const TCG_SETS = {
  drx: { id: 'drx', name: 'Dragons Exalted', series: 'Preto & Branco', code: 'BW6', year: 2012, total: 124, emoji: '🐉',
    cards: DRX.map(([n, name, r, k, sp]) => ({ n, name, r, k, sp: sp || null })) }
};
export const TCG_SET_LIST = Object.values(TCG_SETS);

export const TCG_PACK_PRICE = 15;      // 💎 por pacote (só coleção — nada pago dá força)
export const TCG_PACK_SIZE = 10;       // 6 comuns, 3 incomuns e 1 rara (como um booster de verdade)
export const TCG_MAX_COPIES = 35;
export const RARE_SLOT = { R: 64, H: 26, EX: 8, UR: 2 }; // chance da carta rara do pacote
export const PRIZE_ONLY = ['SR'];
/** Prêmios: pesos da raridade da carta especial. */
export const PRIZE_POOLS = {
  league: { EX: 60, UR: 30, SR: 10 },  // 👑 virou Campeão da Liga numa partida
  cup: { UR: 60, SR: 40 },             // 🏟️ campeão da Copa (com outros humanos)
  tower: { EX: 55, UR: 35, SR: 10 },   // 🗼 fechou uma série de 7 na Torre
  serie1: { UR: 50, SR: 50 },          // 🏆 campeão de uma Série
  serie: { EX: 50, UR: 50 }            // 🥈🥉 pódio das Séries
};
export const CAPTURE_DROP = 0.04, SHINY_DROP = 0.2, BADGE_DROP = 0.04, MATCH_DROP_MAX = 3;

export const cardId = (set, n) => `${set}:${n}`;
export const cardOf = (set, n) => TCG_SETS[set]?.cards.find(c => c.n === n) || null;
export const pad3 = n => String(n).padStart(3, '0');

// ---------------------------------------------------------------- contagens (string base36)
export function decodeSet(str, size) {
  const out = new Array(size).fill(0);
  const s = String(str || '');
  for (let i = 0; i < size && i < s.length; i++) out[i] = parseInt(s[i], 36) || 0;
  return out;
}
export function encodeSet(counts) {
  let s = counts.map(c => Math.max(0, Math.min(TCG_MAX_COPIES, c | 0)).toString(36)).join('');
  return s.replace(/0+$/, '');
}
export function countsOf(tcg, set) { const S = TCG_SETS[set]; return S ? decodeSet(tcg?.[set], S.cards.length) : []; }
/** Soma cartas [[set, n], ...] em stats.tcg (cópia nova). */
export function addCards(tcg, list) {
  const out = { ...(tcg || {}) };
  for (const [set, n] of list || []) {
    const S = TCG_SETS[set]; if (!S) continue;
    const i = S.cards.findIndex(c => c.n === n); if (i < 0) continue;
    const c = decodeSet(out[set], S.cards.length);
    c[i] = Math.min(TCG_MAX_COPIES, c[i] + 1);
    out[set] = encodeSet(c);
  }
  return out;
}
/** Tira qty cópias de uma carta (Mercado). Devolve null se não tiver. */
export function removeCards(tcg, set, n, qty = 1) {
  const S = TCG_SETS[set]; if (!S) return null;
  const i = S.cards.findIndex(c => c.n === n); if (i < 0) return null;
  const c = decodeSet(tcg?.[set], S.cards.length);
  if (c[i] < qty) return null;
  c[i] -= qty;
  return { ...(tcg || {}), [set]: encodeSet(c) };
}
export function setProgress(tcg, set) {
  const c = countsOf(tcg, set);
  return { have: c.filter(x => x > 0).length, total: c.length, copies: c.reduce((a, b) => a + b, 0) };
}

// ---------------------------------------------------------------- sorteios (rng = () => número entre 0 e 1)
function weighted(rand, weights) {
  const e = Object.entries(weights).filter(([, w]) => w > 0);
  let t = e.reduce((a, [, w]) => a + w, 0), x = rand() * t;
  for (const [k, w] of e) { x -= w; if (x <= 0) return k; }
  return e[e.length - 1][0];
}
const pickOf = (rand, arr) => arr[Math.floor(rand() * arr.length) % arr.length];
const ofRarity = (S, r) => S.cards.filter(c => c.r === r);

/** Abre um pacote: devolve [[set, n], ...] (as raras por último, como no pacote de verdade). */
export function openPack(set, rand = Math.random) {
  const S = TCG_SETS[set]; if (!S) return [];
  const pull = [];
  const take = (pool, k) => { const used = new Set(); for (let i = 0; i < k; i++) { let c, t = 0; do { c = pickOf(rand, pool); } while (used.has(c.n) && ++t < 12); used.add(c.n); pull.push([set, c.n]); } };
  take(ofRarity(S, 'C'), 6);
  take(ofRarity(S, 'U'), 3);
  const r = weighted(rand, RARE_SLOT);
  pull.push([set, pickOf(rand, ofRarity(S, r)).n]);
  return pull;
}
/** Carta de prêmio (Liga, Copa, Séries, Torre). */
export function prizeCard(source, rand = Math.random, set = 'drx') {
  const S = TCG_SETS[set]; const pool = PRIZE_POOLS[source] || PRIZE_POOLS.league;
  const r = weighted(rand, pool);
  const list = ofRarity(S, r);
  return list.length ? [set, pickOf(rand, list).n] : null;
}
/** Carta de um Pokémon capturado no tabuleiro (nunca Full Art nem Secreta). */
export function speciesCard(sp, rand = Math.random) {
  const W = { C: 10, U: 6, R: 3, H: 1.5, EX: 0.4 };
  const opts = [];
  for (const S of TCG_SET_LIST) for (const c of S.cards) if (c.sp === sp && W[c.r]) opts.push([S.id, c, W[c.r]]);
  if (!opts.length) return null;
  const k = weighted(rand, Object.fromEntries(opts.map((o, i) => [i, o[2]])));
  const [set, c] = opts[Number(k)];
  return [set, c.n];
}
export const hasCardFor = sp => TCG_SET_LIST.some(S => S.cards.some(c => c.sp === sp));
/** Carta comum/incomum/rara qualquer (insígnias no tabuleiro). */
export function randomBoardCard(rand = Math.random, set = 'drx') {
  const S = TCG_SETS[set];
  const r = weighted(rand, { C: 60, U: 30, R: 10 });
  return [set, pickOf(rand, ofRarity(S, r)).n];
}

/**
 * Cartas que caem numa partida do tabuleiro (calculado no servidor no fim da partida).
 * caught = espécies capturadas, shiny = espécies shiny capturadas, badges = insígnias, champion = virou Campeão.
 */
export function matchCardDrops({ caught = [], shiny = [], badges = 0, champion = false }, rand = Math.random) {
  const out = [];
  for (const sp of caught) {
    if (out.length >= MATCH_DROP_MAX) break;
    if (!hasCardFor(sp)) continue;
    if (rand() < (shiny.includes(sp) ? SHINY_DROP : CAPTURE_DROP)) { const c = speciesCard(sp, rand); if (c) out.push(c); }
  }
  for (let i = 0; i < badges && out.length < MATCH_DROP_MAX; i++) if (rand() < BADGE_DROP) out.push(randomBoardCard(rand));
  if (champion) { const c = prizeCard('league', rand); if (c) out.push(c); }
  return out;
}

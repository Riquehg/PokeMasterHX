import { SPECIES_LIST, STARTERS } from './pokemon.js';
// 🌿 v50 — Zona Safári: modo de captura pago com ouro (sem batalha). Andar → encontro → 🥎 Safari Ball / 🍓 Isca / 🪨 Pedra / 🏃 Fugir.
// Termina quando acabam as bolas ou os passos. Pokémon raros e regionais por zona; shiny ×2.
export const SAFARI_PRICE = 3000;      // 🪙 por entrada
export const SAFARI_DAILY = 3;         // entradas por dia (horário de Brasília)
export const SAFARI_BALLS = 30, SAFARI_STEPS = 25;
export const SAFARI_ENCOUNTER = 0.65;  // chance de achar um Pokémon a cada passo
export const SAFARI_SHINY_MULT = 2;
export const SAFARI_LEVELS = [15, 38];

// raridade → [chance base de captura, chance base de fugir]
export const RARITY = {
  c: { name: 'Comum', catch: 0.45, flee: 0.12 },
  u: { name: 'Incomum', catch: 0.3, flee: 0.22 },
  r: { name: 'Raro', catch: 0.15, flee: 0.33 },
  v: { name: 'Muito raro', catch: 0.07, flee: 0.45 }
};
export const ROCK = { catch: 1.6, flee: 1.6 }, BAIT = { catch: 0.75, flee: 0.5 }, MOOD_TURNS = 2;

// zona → [espécie, raridade, peso]
export const SAFARI_ZONES = {
  planicie: { name: 'Planície', icon: '🌾', bg: 'linear-gradient(#bfe6ff, #e8f6d0 45%, #8fcf6a 46%, #6db04c)', pool: [
    ['doduo', 'c', 10], ['nidoran_f', 'c', 8], ['nidoran_m', 'c', 8], ['ponyta', 'c', 8], ['mareep', 'c', 8], ['exeggcute', 'u', 6], ['rhyhorn', 'u', 6],
    ['girafarig', 'u', 5], ['stantler', 'u', 5], ['miltank', 'u', 4], ['tauros', 'r', 3], ['kangaskhan', 'r', 2], ['lickitung', 'r', 2], ['skiddo', 'u', 4],
    ['eevee', 'r', 1.5], ['chansey', 'v', 0.6], ['mudbray', 'u', 4], ['tropius', 'r', 1.2]] },
  lago: { name: 'Lago', icon: '🌊', bg: 'linear-gradient(#c9ecff, #a6dcff 40%, #3fa2e0 41%, #2479b8)', pool: [
    ['magikarp', 'c', 12], ['psyduck', 'c', 9], ['goldeen', 'c', 9], ['poliwag', 'c', 8], ['wooper', 'c', 8], ['lotad', 'c', 7], ['slowpoke', 'u', 6],
    ['marill', 'u', 6], ['corphish', 'u', 5], ['feebas', 'r', 2], ['dratini', 'r', 1.6], ['goomy', 'r', 1.2], ['lapras', 'v', 0.5]] },
  floresta: { name: 'Floresta', icon: '🌲', bg: 'linear-gradient(#9fd6a0, #5ea860 45%, #3e7d3f 46%, #2c5e2d)', pool: [
    ['paras', 'c', 10], ['venonat', 'c', 9], ['oddish', 'c', 9], ['bellsprout', 'c', 9], ['shroomish', 'c', 7], ['nincada', 'c', 7], ['aipom', 'u', 6],
    ['teddiursa', 'u', 6], ['combee', 'u', 5], ['cutiefly', 'u', 5], ['kecleon', 'r', 2], ['scyther', 'r', 2], ['pinsir', 'r', 2], ['heracross', 'r', 2], ['riolu', 'v', 0.6]] },
  montanha: { name: 'Montanha', icon: '⛰️', bg: 'linear-gradient(#d6e4f0, #b9a48a 45%, #8a7355 46%, #6b573f)', pool: [
    ['geodude', 'c', 12], ['sandshrew', 'c', 9], ['aron', 'c', 8], ['numel', 'c', 8], ['roggenrola', 'c', 7], ['phanpy', 'u', 6], ['drilbur', 'u', 6],
    ['onix', 'u', 5], ['rockruff', 'u', 4], ['axew', 'r', 1.6], ['larvitar', 'r', 1.2], ['bagon', 'r', 1.2], ['gible', 'r', 1], ['deino', 'v', 0.5], ['jangmo_o', 'v', 0.5]] }
};
export const brtDaySafari = (ms = Date.now()) => new Date(ms - 3 * 3600000).toISOString().slice(0, 10);

// 🔄 v73: Pokémon do dia — cada zona sorteia (pelo dia de Brasília) espécies novas entre todas as da Pokédex
// que combinam com o lugar (tipo principal), só a 1ª forma da evolução e sem lendários/míticos.
// Os da lista clássica acima continuam podendo aparecer (entram no sorteio como os outros).
export const ZONE_TYPES = {
  planicie: ['normal', 'ground', 'grass', 'electric', 'fairy'],
  lago: ['water', 'ice'],
  floresta: ['bug', 'grass', 'poison', 'fairy', 'dark'],
  montanha: ['rock', 'ground', 'steel', 'fighting', 'dragon', 'fire']
};
const R_BY_TIER = { 1: ['c', 9], 2: ['u', 5], 3: ['r', 2], 4: ['v', 0.6] };
export const SAFARI_QUOTA = { c: 6, u: 5, r: 3, v: 2 };
let EVOLVED = null;
const evolvedSet = () => {
  if (EVOLVED) return EVOLVED;
  EVOLVED = new Set();
  for (const s of SPECIES_LIST) {
    for (const e of s.evos || []) if (e?.to) EVOLVED.add(e.to);
    for (const t of [].concat(s.evolvesTo || [])) if (typeof t === 'string') EVOLVED.add(t); else if (t?.to) EVOLVED.add(t.to);
  }
  return EVOLVED;
};
const hashStr = str => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
// fora do sorteio: Paradoxos, Ultra Bestas e especiais (aparecem em outros lugares)
const SAFARI_BAN = new Set(['great_tusk', 'scream_tail', 'brute_bonnet', 'flutter_mane', 'slither_wing', 'sandy_shocks', 'roaring_moon', 'walking_wake', 'gouging_fire', 'raging_bolt',
  'ursaluna_bloodmoon', 'nihilego', 'buzzwole', 'pheromosa', 'xurkitree', 'celesteela', 'kartana', 'guzzlord', 'poipole', 'naganadel', 'stakataka', 'blacephalon', 'type_null', 'cosmog', 'meltan']);
const banned = s => SAFARI_BAN.has(s.id) || s.id.startsWith('iron_') || (STARTERS || []).includes(s.id);
const POOL_CACHE = new Map();
export function safariPool(zone, day = brtDaySafari()) {
  const key = `${zone}|${day}`;
  if (POOL_CACHE.has(key)) return POOL_CACHE.get(key);
  const types = ZONE_TYPES[zone] || ZONE_TYPES.planicie;
  const classic = new Set((SAFARI_ZONES[zone]?.pool || []).map(e => e[0]));
  const cand = SPECIES_LIST.filter(s => !s.legendary && !s.mythical && s.tier >= 1 && s.tier <= 4 && types.includes(s.types?.[0])
    && ((!evolvedSet().has(s.id) && !evolvedSet().has(s.id.replace(/_(alola|galar|hisui|paldea).*$/, ''))) || classic.has(s.id)) && !s.megaBase && !s.gmaxOf && !banned(s));
  let h = hashStr(key);
  const rnd = n => { h = (Math.imul(h, 1103515245) + 12345) >>> 0; return h % n; };
  const out = [];
  for (const [tier, [r, w]] of Object.entries(R_BY_TIER)) {
    const group = cand.filter(s => s.tier === Number(tier));
    const take = Math.min(SAFARI_QUOTA[r], group.length);
    for (let i = 0; i < take; i++) out.push([group.splice(rnd(group.length), 1)[0].id, r, w]);
  }
  const pool = out.length >= 6 ? out : (SAFARI_ZONES[zone]?.pool || []);
  POOL_CACHE.set(key, pool);
  if (POOL_CACHE.size > 40) POOL_CACHE.delete(POOL_CACHE.keys().next().value);
  return pool;
}

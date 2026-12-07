// 🔓 v71 — Modo Sem Restrição (opção da sala no modo 📦 Coleção):
//  • todos os Pokémon obedecem desde o começo (sem trava de insígnias);
//  • ORÇAMENTO de time: cada Pokémon custa pontos pela raridade e pelo nível (teto 100/150/250 escolhido na sala);
//  • o MAPA ACOMPANHA a força média da sala: selvagens, treinadores, Líderes, Elite e Campeão sobem de nível;
//    Líderes ganham mais Pokémon (até 6) e Elite/Campeão vêm com 6 e uma Mega;
//  • AJUDA para quem está atrás: o time mais fraco ganha +1 no dado de captura e +20% de ouro nas vitórias;
//  • prêmios valem 70% do normal (XP e ouro da conta), mas Líder/Elite/Campeão dão PB da 🗼 Torre.
import { getSpecies, speciesByTier } from '../data/pokemon.js';
import { MEGAS, stoneItemId } from '../data/megas.js';
import { createMon, WILD_LEVELS, MAX_LEVEL } from './monsters.js';

export const FREE_BUDGETS = [100, 150, 250];
export const FREE_DEFAULT = 150;
export const TIER_COST = { 1: 4, 2: 8, 3: 14, 4: 24, 5: 70 };
export const FREE_REWARD = 0.7;                       // XP e ouro da conta: 70%
export const FREE_UNDERDOG = { capture: 1, gold: 1.2, gap: 0.85 }; // o mais fraco (< 85% do mais forte)
export const FREE_PB = { gym: 3, elite: 5, champion: 15 };         // PB da Torre por vitória oficial

export const freeOn = state => (Number(state?.options?.free) || 0) > 0;
export const freeBudget = state => Number(state?.options?.free) || 0;

/** Custo de um Pokémon: raridade + nível/5 (+ Fator Gigantamax e Megapedra segurada). */
export function monCost(mon) {
  const sp = getSpecies(mon?.sp);
  if (!sp) return 0;
  const base = sp.mythical ? 75 : sp.legendary ? 70 : TIER_COST[sp.tier] || 4;
  return base + Math.floor((mon.lvl || 1) / 5) + (mon.gx ? 4 : 0) + (String(mon.held || '').startsWith('ms_') ? 6 : 0) + Math.min(10, mon.boost | 0); // ⚡ v75: +1 por nível de Boost
}
export const teamCost = mons => (mons || []).reduce((a, m) => a + monCost(m), 0);

/** Força da sala = média (entre os jogadores) do nível médio dos 6 melhores de cada um. */
export function freePower(state) {
  const ps = (state.players || []).filter(p => !p.left);
  const avg = p => { const l = [...(p.team || []), ...(p.box || [])].map(m => m.lvl).sort((a, b) => b - a).slice(0, 6); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 5; };
  return ps.length ? ps.reduce((a, p) => a + avg(p), 0) / ps.length : 5;
}

const WILD_F = { 1: [0.55, 0.7], 2: [0.65, 0.8], 3: [0.75, 0.9], 4: [0.85, 1], 5: [0.95, 1.08] };
/** Faixa de nível dos selvagens no modo Sem Restrição (nunca abaixo da faixa normal). */
export function freeWildRange(state, tier) {
  const [blo, bhi] = WILD_LEVELS[tier] || WILD_LEVELS[1];
  const P = freePower(state), f = WILD_F[tier] || WILD_F[1];
  const hi = Math.min(MAX_LEVEL, Math.max(bhi, Math.round(P * f[1])));
  const lo = Math.min(hi, Math.max(blo, Math.round(P * f[0])));
  return [lo, hi];
}

/**
 * Time de Líder/Elite/Campeão no Sem Restrição: níveis pela força da sala, mais Pokémon e (Elite/Campeão) uma Mega.
 * kind 'gym' (idx = ordem do ginásio 0..5), 'elite' (idx = membro 0..3) ou 'champion'.
 */
export function freeNpcTeam(state, rng, list, kind, idx = 0) {
  const P = freePower(state);
  const factor = kind === 'gym' ? Math.min(0.95, 0.8 + 0.03 * idx) : kind === 'elite' ? 1 + 0.01 * idx : 1.05;
  const lvlOf = orig => Math.min(MAX_LEVEL, Math.max(orig, Math.round(P * factor)));
  const team = list.map(([sp, lvl]) => createMon(rng, sp, lvlOf(lvl)));
  const size = kind === 'gym' ? Math.min(6, 4 + Math.floor(idx / 2)) : 6;
  const types = [...new Set(team.flatMap(m => getSpecies(m.sp)?.types || []))];
  const pool = [...speciesByTier(3), ...speciesByTier(4)].filter(s => !s.legendary && s.types.some(t => types.includes(t)) && !team.some(m => m.sp === s.id));
  while (team.length < size && pool.length) {
    const s = pool.splice(rng.int(0, pool.length - 1), 1)[0];
    team.push(createMon(rng, s.id, lvlOf(Math.round(P * factor) - rng.int(0, 3))));
  }
  let canMega = false;
  if (kind !== 'gym') {
    const megaKeys = Object.values(MEGAS);
    const ace = [...team].reverse().find(m => megaKeys.some(x => x.base === m.sp));
    if (ace) { ace.held = stoneItemId(megaKeys.find(x => x.base === ace.sp)); canMega = true; }
  }
  return { team, canMega };
}

/** Marca quem está atrás (time mais fraco que 85% do mais forte) — ganha ajuda. */
export function markUnderdogs(state) {
  const ps = state.players.filter(p => !p.left);
  const pw = p => teamCost(p.team);
  const top = Math.max(...ps.map(pw));
  for (const p of ps) p.underdog = top > 0 && pw(p) < top * FREE_UNDERDOG.gap;
}

/** Time de CPU dentro do orçamento (mais ou menos o custo médio dos times humanos). seed: número. */
export function freeBotTeam(seed, target, lvl) {
  let h = (seed >>> 0) || 1;
  const rnd = n => { h = (h * 1103515245 + 12345) >>> 0; return h % n; };
  const L = Math.max(5, Math.min(MAX_LEVEL, Math.round(lvl)));
  const tiers = [4, 3, 3, 3, 2, 2];
  const pick = tier => { const pool = speciesByTier(tier).filter(s => !s.legendary && !s.mythical); return pool[rnd(pool.length)]?.id; };
  let team = tiers.map((t, i) => ({ uid: `cpu${seed}_${i}`, sp: pick(t), lvl: L })).filter(m => m.sp);
  // ajusta ao alvo: baixa o tier/nível dos mais caros até caber
  for (let guard = 0; guard < 40 && teamCost(team) > target; guard++) {
    const i = team.reduce((bi, m, k, a) => (monCost(m) > monCost(a[bi]) ? k : bi), 0);
    const t = getSpecies(team[i].sp)?.tier || 1;
    if (t > 1) team[i] = { ...team[i], sp: pick(t - 1) || team[i].sp };
    else team[i] = { ...team[i], lvl: Math.max(5, team[i].lvl - 5) };
  }
  return team;
}

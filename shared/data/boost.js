// ⚡ v75 — Boost (refino estilo MMORPG): +1 até +10 em um Pokémon da Coleção.
// Usa Pedras de Evolução do TIPO PRINCIPAL do Pokémon + ouro. Até o +5 sempre dá certo;
// do +6 ao +10 tem chance de falhar (perde as pedras e o ouro; a partir do +8, falhar também volta 1 nível).
// O 🔮 Catalisador de Boost (feito na 🔨 Oficina da Fazenda) soma +10% de chance cada (até 3 por tentativa).
// Efeito: HP, ATQ, DEF e VEL sobem em % (fica salvo no Pokémon e vale em todas as partidas).

export const BOOST_MAX = 10;
export const BOOST_SAFE = 5; // até aqui nunca falha
/** % de bônus nos status por nível de boost (índice = nível). */
export const BOOST_PCT = [0, 2, 4, 6, 8, 10, 13, 16, 19, 22, 25];
/** Pedras para SUBIR para o nível (índice = nível de destino). */
export const BOOST_STONES = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6];
/** Ouro (🪙 da conta) para subir para o nível. */
export const BOOST_GOLD = [0, 500, 800, 1200, 1600, 2000, 3000, 4000, 5000, 6500, 8000];
/** Chance de sucesso para subir para o nível (1 = sempre). */
export const BOOST_CHANCE = [1, 1, 1, 1, 1, 1, 0.75, 0.65, 0.5, 0.4, 0.3];
export const BOOST_DROP_FROM = 8;        // tentativa para +8, +9 ou +10 que falha: volta 1 nível
export const CATALYST_ID = 'boost_catalyst';
export const CATALYST_BONUS = 0.10;      // +10% por catalisador
export const CATALYST_MAX = 3;
export const BOOST_CHANCE_CAP = 0.95;

/** Tipo principal → pedra (tema do tipo). */
export const TYPE_STONE = {
  fire: 'fire_stone', water: 'water_stone', electric: 'thunder_stone', grass: 'leaf_stone', bug: 'leaf_stone', ice: 'ice_stone',
  fairy: 'moon_stone', poison: 'moon_stone', normal: 'moon_stone', fighting: 'sun_stone', ground: 'sun_stone', rock: 'sun_stone',
  steel: 'shiny_stone', dragon: 'shiny_stone', flying: 'shiny_stone', dark: 'dusk_stone', ghost: 'dusk_stone', psychic: 'dawn_stone'
};
export const stoneForTypes = types => TYPE_STONE[(types || [])[0]] || 'moon_stone';
export const boostOf = mon => Math.max(0, Math.min(BOOST_MAX, Number(mon?.boost) || 0));
export const boostMult = mon => 1 + BOOST_PCT[boostOf(mon)] / 100;

/** Chance final da próxima tentativa (com catalisadores). */
export function boostChance(target, catalysts = 0) {
  const base = BOOST_CHANCE[target] ?? 0;
  if (base >= 1) return 1;
  return Math.min(BOOST_CHANCE_CAP, base + Math.max(0, Math.min(CATALYST_MAX, catalysts | 0)) * CATALYST_BONUS);
}
/** O que custa subir de `cur` para `cur + 1`. */
export function boostCost(cur, types) {
  const to = cur + 1;
  if (to > BOOST_MAX) return null;
  return { to, stone: stoneForTypes(types), stones: BOOST_STONES[to], gold: BOOST_GOLD[to], chance: BOOST_CHANCE[to], risky: to > BOOST_SAFE, drops: to >= BOOST_DROP_FROM };
}

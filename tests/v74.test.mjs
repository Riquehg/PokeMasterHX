// v74: 🃏 Álbum de Cartas (pacotes com 💎, cartas no tabuleiro e prêmios).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryDb } from '../api/_lib/memory-db.js';
import { profileOp } from '../api/_lib/core.js';
import { TCG_SETS, TCG_PACK_PRICE, openPack, addCards, countsOf, setProgress, encodeSet, decodeSet, prizeCard, matchCardDrops, speciesCard, cardOf, MATCH_DROP_MAX } from '../shared/data/tcg.js';
import { getSpecies } from '../shared/data/pokemon.js';

const seq = arr => { let i = 0; return () => arr[i++ % arr.length]; };

test('🃏 v74: Dragons Exalted completa, com raridades reais e espécies que existem no jogo', () => {
  const S = TCG_SETS.drx;
  assert.equal(S.cards.length, 128);
  assert.deepEqual(S.cards.map(c => c.n), Array.from({ length: 128 }, (_, i) => i + 1));
  const by = r => S.cards.filter(c => c.r === r).length;
  assert.equal(by('UR'), 6); assert.equal(by('SR'), 4); assert.equal(by('EX'), 6);
  for (const c of S.cards) if (c.k === 'P') assert.ok(getSpecies(c.sp), c.name);
  assert.equal(cardOf('drx', 85).name, 'Rayquaza-EX');
  assert.equal(cardOf('drx', 22).name, 'Ho-Oh-EX');
});

test('🃏 v74: contagem compacta na conta (1 caractere por carta)', () => {
  const t = addCards({}, [['drx', 1], ['drx', 1], ['drx', 128], ['xx', 1], ['drx', 999]]);
  const c = countsOf(t, 'drx');
  assert.equal(c[0], 2); assert.equal(c[127], 1); assert.equal(c.reduce((a, b) => a + b, 0), 3);
  assert.ok(t.drx.length <= 128);
  assert.deepEqual(setProgress(t, 'drx'), { have: 2, total: 128, copies: 3 });
  assert.deepEqual(decodeSet(encodeSet([0, 35, 40, 1]), 4), [0, 35, 35, 1]);
});

test('🃏 v74: pacote = 6 comuns, 3 incomuns e 1 rara; Secreta nunca sai em pacote', () => {
  for (let k = 0; k < 400; k++) {
    const p = openPack('drx');
    assert.equal(p.length, 10);
    const rs = p.map(([s, n]) => cardOf(s, n).r);
    assert.deepEqual(rs.slice(0, 6), ['C', 'C', 'C', 'C', 'C', 'C']);
    assert.deepEqual(rs.slice(6, 9), ['U', 'U', 'U']);
    assert.ok(['R', 'H', 'EX', 'UR'].includes(rs[9]));
  }
  assert.equal(cardOf(...prizeCard('cup', seq([0.99, 0.1]))).r, 'SR');
});

test('🃏 v74: cartas do tabuleiro (captura, insígnia, Campeão) com limite por partida', () => {
  assert.equal(speciesCard('dragonite'), null); // sem carta nesta coleção
  const c = speciesCard('garchomp');
  assert.ok(['drx'].includes(c[0]) && cardOf(...c).sp === 'garchomp');
  const none = matchCardDrops({ caught: ['gible', 'deino'], badges: 3 }, () => 0.99);
  assert.equal(none.length, 0);
  const lots = matchCardDrops({ caught: ['gible', 'deino', 'mareep', 'aron', 'bidoof'], badges: 8, champion: true }, () => 0.001);
  assert.ok(lots.length <= MATCH_DROP_MAX + 1);
  const champ = matchCardDrops({ champion: true }, () => 0.5);
  assert.equal(champ.length, 1);
  assert.ok(['EX', 'UR', 'SR'].includes(cardOf(...champ[0]).r));
});

test('🃏 v74: abrir pacote gasta 💎 e grava as cartas; sem 💎 não abre', async () => {
  const db = createMemoryDb();
  const u = await db.verifyToken('dev:t@kanto.com');
  await profileOp(db, u, { op: 'update', trainerName: 'T', avatar: 1 });
  await assert.rejects(profileOp(db, u, { op: 'tcg_open', set: 'drx' }), /💎/);
  await db.addDiamonds(u.id, TCG_PACK_PRICE * 2);
  const r = await profileOp(db, u, { op: 'tcg_open', set: 'drx' });
  assert.equal(r.pull.length, 10);
  assert.equal(r.diamonds, TCG_PACK_PRICE);
  const prof = await db.getProfile(u.id);
  assert.equal(setProgress(prof.stats.tcg, 'drx').copies, 10);
  assert.equal(prof.stats.tcgPacks, 1);
  assert.ok(!('vault' in r)); // resposta pequena
});

// v75: ⚡ Boost, 🃏 cartas no Mercado, ✨ Amuleto Shiny passivo, tabela de tipos fiel aos jogos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryDb } from '../api/_lib/memory-db.js';
import { profileOp, adminOp } from '../api/_lib/core.js';
import { marketOp } from '../api/_lib/market.js';
import { statsOf, rollWild } from '../shared/rules/monsters.js';
import { createRng } from '../shared/rules/rng.js';
import { against } from '../shared/rules/types.js';
import { BOOST_PCT, boostCost, boostChance, stoneForTypes, CATALYST_ID } from '../shared/data/boost.js';
import { addCards, countsOf, removeCards } from '../shared/data/tcg.js';
import { hasShinyCharm } from '../shared/engine.js';
import { ITEMS, isKeepable, bringLimit } from '../shared/data/items.js';
import { monCost } from '../shared/rules/free.js';

async function user(db, mail, name) {
  const u = await db.verifyToken(`dev:${mail}`);
  await profileOp(db, u, { op: 'update', trainerName: name, avatar: 1 });
  return u;
}
async function setStats(db, id, fn) {
  const p = await db.getProfile(id);
  await db.upsertProfile(id, { stats: fn({ ...(p.stats || {}) }), rev: (p.rev || 0) + 1 });
}

test('⚡ v75: tabela de Boost (seguro até +5, risco depois, pedra do tipo principal)', () => {
  assert.equal(BOOST_PCT[10], 25);
  assert.equal(boostCost(0, ['fire', 'flying']).stone, 'fire_stone');
  assert.equal(stoneForTypes(['dragon', 'flying']), 'shiny_stone');
  assert.equal(boostCost(4, ['water']).risky, false);
  assert.equal(boostCost(5, ['water']).risky, true);
  assert.equal(boostCost(7, ['water']).drops, true);
  assert.equal(boostCost(10, ['water']), null);
  assert.equal(boostChance(3, 3), 1);
  assert.ok(Math.abs(boostChance(10, 3) - 0.6) < 1e-9);
  assert.ok(boostChance(6, 3) <= 0.95);
  const base = { sp: 'charizard', lvl: 50, shiny: false, nature: 'hardy', iv: { hp: 15, atk: 15, def: 15, spe: 15 } };
  const a = statsOf(base), b = statsOf({ ...base, boost: 10 });
  assert.ok(b.atk >= Math.round(a.atk * 1.24) && b.maxHp > a.maxHp && b.spe > a.spe);
  assert.ok(monCost({ ...base, boost: 10 }) === monCost(base) + 10);
  assert.ok(isKeepable(CATALYST_ID) && bringLimit(CATALYST_ID) === 0 && ITEMS[CATALYST_ID]);
});

test('⚡ v75: Boost no servidor gasta pedras e ouro, sobe o nível e devolve o ouro se faltar pedra', async () => {
  const db = createMemoryDb();
  const admin = await db.verifyToken('dev:admin@kanto.com'); await profileOp(db, admin, { op: 'get' });
  const u = await user(db, 'b@kanto.com', 'Bia');
  await adminOp(db, admin, { op: 'grant_mon', userId: u.id, species: 'charizard', level: 40 });
  const uid = (await db.getProfile(u.id)).vault[0].uid;
  await db.walletAdd(u.id, 0, 100000);
  await assert.rejects(profileOp(db, u, { op: 'boost', uid }), /Pedra do Fogo/);
  assert.equal((await db.getProfile(u.id)).gold, 100000); // ouro devolvido
  await setStats(db, u.id, st => ({ ...st, bag: { fire_stone: 20 } }));
  for (let i = 1; i <= 5; i++) {
    const r = await profileOp(db, u, { op: 'boost', uid });
    assert.equal(r.boost.ok, true); assert.equal(r.boost.to, i);
  }
  const p = await db.getProfile(u.id);
  assert.equal(p.vault[0].boost, 5);
  assert.equal(p.stats.bag.fire_stone, 20 - (1 + 1 + 2 + 2 + 3));
  assert.equal(p.gold, 100000 - (500 + 800 + 1200 + 1600 + 2000));
  const r6 = await profileOp(db, u, { op: 'boost', uid }); // +6: pode falhar, mas nunca cai
  assert.ok([5, 6].includes(r6.boost.to));
});

test('🃏 v75: vender e comprar cartas no Mercado', async () => {
  const db = createMemoryDb();
  const a = await user(db, 'a@kanto.com', 'Ana'), b = await user(db, 'c@kanto.com', 'Caio');
  await setStats(db, a.id, st => ({ ...st, tcg: addCards({}, [['drx', 85], ['drx', 85], ['drx', 1]]) }));
  await assert.rejects(marketOp(db, a, { op: 'create_card', set: 'drx', n: 85, qty: 3, priceGold: 100 }), /não tem/);
  const { listing } = await marketOp(db, a, { op: 'create_card', set: 'drx', n: 85, qty: 2, priceGold: 300, acceptOffers: false });
  assert.equal(countsOf((await db.getProfile(a.id)).stats.tcg, 'drx')[84], 0);
  const list = await marketOp(db, b, { op: 'browse', kind: 'cards' });
  assert.equal(list.listings.length, 1);
  assert.equal((await marketOp(db, b, { op: 'browse', kind: 'mons' })).listings.length, 0);
  await db.walletAdd(b.id, 0, 1000);
  await marketOp(db, b, { op: 'buy', listingId: listing.id });
  assert.equal(countsOf((await db.getProfile(b.id)).stats.tcg, 'drx')[84], 2);
  assert.equal(removeCards({}, 'drx', 1, 1), null);
});

test('✨ v75: Amuleto Shiny passivo (Mochila) e chance ×3 de verdade', () => {
  assert.ok(hasShinyCharm({ items: {}, shinyCharmOn: true }));
  assert.ok(hasShinyCharm({ items: { shiny_charm: 1 } }));
  assert.ok(!hasShinyCharm({ items: {} }));
  const r = createRng(7); let a = 0, b = 0;
  for (let i = 0; i < 60000; i++) { if (rollWild(r, 2, {}).shiny) a++; if (rollWild(r, 2, { shinyCharm: true }).shiny) b++; }
  assert.ok(b > a * 2, `${a} vs ${b}`);
});

test('🔥 v75: tipos duplos multiplicam como nos jogos (×4, ×0,25, imunidade)', () => {
  assert.equal(against('ice', ['dragon', 'flying']), 4);
  assert.equal(against('fire', ['water', 'rock']), 0.25);
  assert.equal(against('water', ['water', 'grass']), 0.25);
  assert.equal(against('fire', ['grass', 'water']), 1);
  assert.equal(against('ground', ['fire', 'flying']), 0);
});

// v72: 🎟️ Passe de Raid (1 grátis por dia na Raid em Grupo do menu), 🧸 Poké Doll, 🎞️ GIF.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, boardEvent } from '../shared/engine.js';
import { createRng } from '../shared/rules/rng.js';
import { SPACES } from '../shared/data/board.js';
import { isKeepable, bringLimit } from '../shared/data/items.js';
import { createMemoryDb } from '../api/_lib/memory-db.js';
import { matchOp, profileOp, adminOp, raidPassInfo, RAID_PASS_GOLD, RAID_PASS_BUY_DAY } from '../api/_lib/core.js';

async function setup() {
  const db = createMemoryDb();
  const admin = await db.verifyToken('dev:admin@kanto.com');
  await profileOp(db, admin, { op: 'get' });
  const u = await db.verifyToken('dev:r@kanto.com');
  await profileOp(db, u, { op: 'update', trainerName: 'R', avatar: 1 });
  await adminOp(db, admin, { op: 'grant_mon', userId: u.id, species: 'charizard', level: 40 });
  await adminOp(db, admin, { op: 'give_gold', userId: u.id, amount: 20000 }).catch(() => db.walletAdd(u.id, 0, 20000));
  return { db, u };
}

test('🎟️ v72: Raid em Grupo do menu gasta o passe grátis do dia; depois precisa do item', async () => {
  const { db, u } = await setup();
  const uid = (await db.getProfile(u.id)).vault[0].uid;
  const raid = () => matchOp(db, u, { op: 'solo', bots: 1, rules: 'bossraid', teamUids: [uid] });
  assert.ok(raidPassInfo((await db.getProfile(u.id)).stats).free);
  await raid();
  assert.ok(!raidPassInfo((await db.getProfile(u.id)).stats).free);
  await assert.rejects(raid(), /passe grátis de hoje/);
  // compra com ouro
  const g0 = (await db.getProfile(u.id)).gold;
  const b = await profileOp(db, u, { op: 'raid_pass_buy' });
  assert.equal(b.profile.stats.bag.raid_pass, 1);
  assert.equal((await db.getProfile(u.id)).gold, g0 - RAID_PASS_GOLD);
  await raid();
  assert.ok(!(await db.getProfile(u.id)).stats.bag?.raid_pass);
  for (let i = 1; i < RAID_PASS_BUY_DAY; i++) await profileOp(db, u, { op: 'raid_pass_buy' });
  await assert.rejects(profileOp(db, u, { op: 'raid_pass_buy' }), /hoje/);
  // treino normal não gasta passe
  const before = (await db.getProfile(u.id)).stats.bag.raid_pass;
  await matchOp(db, u, { op: 'solo', bots: 1, teamUids: [uid] });
  assert.equal((await db.getProfile(u.id)).stats.bag.raid_pass, before);
  assert.ok(isKeepable('raid_pass') && bringLimit('raid_pass') === 0);
});

test('🧸 v72: Poké Doll é levado no lugar do item roubado', () => {
  const s = createMatch({ seed: 4, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] });
  const p = s.players[0];
  p.items = { ultra_ball: 3, poke_doll: 1 };
  const sp = Object.values(SPACES).find(x => x.tier >= 1) || { tier: 1 };
  boardEvent(s, createRng(9), p, sp, 'meowth_thief');
  assert.equal(p.items.ultra_ball, 3);
  assert.ok(!p.items.poke_doll);
  boardEvent(s, createRng(9), p, sp, 'meowth_thief');
  assert.equal(p.items.ultra_ball, 2); // sem Doll, rouba
  assert.ok(isKeepable('poke_doll') && bringLimit('poke_doll') === 3);
});

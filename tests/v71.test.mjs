// v71: 🔓 modo Sem Restrição — orçamento, mapa que acompanha a sala, ajuda para quem está atrás, prêmios 70% + PB.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, runBots } from '../shared/engine.js';
import { createRng } from '../shared/rules/rng.js';
import { monCost, teamCost, freeWildRange, freeNpcTeam, freeBotTeam, freePower, FREE_BUDGETS } from '../shared/rules/free.js';
import { canUse } from '../shared/rules/helpers.js';
import { WILD_LEVELS } from '../shared/rules/monsters.js';
import { GYMS, CHAMPION } from '../shared/data/trainers.js';
import { createMemoryDb } from '../api/_lib/memory-db.js';
import { matchOp, profileOp, adminOp, accountGoldReward } from '../api/_lib/core.js';

const strong = id => [['mewtwo', 50], ['dragonite', 50], ['gengar', 48], ['pidgey', 20]].map(([sp, lvl], i) => ({ uid: `${id}${i}`, sp, lvl }));
const mk = (free = 150) => createMatch({ seed: 11, mode: 'local', now: 0, options: { free },
  players: [{ id: 'a', name: 'A', teamMons: strong('a') }, { id: 'b', name: 'B', teamMons: [{ uid: 'b0', sp: 'rattata', lvl: 12 }] }] });

test('🔓 v71: custo por raridade e nível; orçamento barra 2 lendários no 150', () => {
  assert.equal(monCost({ sp: 'pidgey', lvl: 20 }), 4 + 4);
  assert.equal(monCost({ sp: 'mewtwo', lvl: 60 }), 70 + 12);
  assert.ok(teamCost([{ sp: 'mewtwo', lvl: 60 }, { sp: 'lugia', lvl: 60 }]) > 150);
  assert.deepEqual(FREE_BUDGETS, [100, 150, 250]);
});

test('🔓 v71: todos obedecem, quem está atrás ganha ajuda e o mapa acompanha a sala', () => {
  const s = mk();
  assert.equal(s.options.free, 150);
  const a = s.players[0], b = s.players[1];
  assert.ok(a.team.every(m => canUse(a, m))); // Mewtwo obedece sem insígnias
  assert.ok(b.underdog && !a.underdog);
  const P = freePower(s);
  const [lo, hi] = freeWildRange(s, 4);
  assert.ok(hi >= WILD_LEVELS[4][1] && hi >= Math.round(P * 0.95) - 1, `${lo}-${hi} P=${P}`);
  const gym = freeNpcTeam(s, createRng(1), GYMS[0].team, 'gym', 0);
  assert.ok(gym.team.length >= 4 && Math.max(...gym.team.map(m => m.lvl)) >= Math.round(P * 0.85) - 1);
  const champ = freeNpcTeam(s, createRng(2), CHAMPION.team, 'champion');
  assert.equal(champ.team.length, 6);
  // sem a opção, nada muda
  const n = mk(0);
  assert.equal(n.options.free, 0);
  assert.ok(!n.players[0].team.every(m => canUse(n.players[0], m)));
});

test('🔓 v71: time de CPU cabe no orçamento e partida com CPUs termina', () => {
  for (let k = 0; k < 20; k++) assert.ok(teamCost(freeBotTeam(1000 + k, 120, 40)) <= 120);
  for (const seed of [3, 5, 9]) {
    const s = createMatch({ seed, mode: 'local', now: 0, options: { free: 150, turnLimit: 40 },
      players: [0, 1, 2].map(i => ({ id: 'c' + i, name: 'CPU ' + i, isBot: true, teamMons: freeBotTeam(seed * 7 + i, 140, 40) })) });
    s.logCap = 1e6;
    let loops = 0;
    while (s.status === 'playing' && loops < 60000) { const rng = createRng(s.seed); s.fx = []; runBots(s, rng, 0); s.seed = rng.state; loops++; if (s.turn > 400) break; }
    assert.equal(s.status, 'finished', `seed ${seed} turn ${s.turn}`);
  }
});

test('🔓 v71: servidor confere o orçamento e paga 70% do ouro', async () => {
  const db = createMemoryDb();
  const admin = await db.verifyToken('dev:admin@kanto.com');
  await profileOp(db, admin, { op: 'get' });
  const u = await db.verifyToken('dev:f@kanto.com');
  await profileOp(db, u, { op: 'update', trainerName: 'F', avatar: 1 });
  for (const sp of ['mewtwo', 'lugia', 'pidgey']) await adminOp(db, admin, { op: 'grant_mon', userId: u.id, species: sp, level: 60 });
  const vault = (await db.getProfile(u.id)).vault;
  const leg = vault.filter(v => ['mewtwo', 'lugia'].includes(v.sp)).map(v => v.uid);
  await assert.rejects(matchOp(db, u, { op: 'solo', bots: 1, teamUids: leg, free: 100 }), /orçamento/);
  const ok = await matchOp(db, u, { op: 'solo', bots: 1, teamUids: [leg[0], vault.find(v => v.sp === 'pidgey').uid], free: 150 });
  const row = await db.getMatch(ok.match.id);
  assert.equal(row.state.options.free, 150);
  const cpu = row.state.players.find(p => p.isBot);
  assert.ok(teamCost(cpu.team) <= 150);
  assert.equal(accountGoldReward({ options: { free: 150 }, winner: null }, { id: 'x', gold: 8000, broughtGold: 0, badges: [] }), 1400);
});

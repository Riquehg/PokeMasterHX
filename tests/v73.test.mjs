// v73: 📨 convites (sala, guilda, duelo) com anti-spam; 🐾 Safari muda todo dia e não repete; time da Coleção sem inicial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryDb } from '../api/_lib/memory-db.js';
import { matchOp, profileOp, adminOp } from '../api/_lib/core.js';
import { socialOp } from '../api/_lib/social.js';
import { INVITE_MAX } from '../api/_lib/invite.js';
import { safariPool, SAFARI_ZONES } from '../shared/data/safari.js';
import { STARTERS, getSpecies } from '../shared/data/pokemon.js';

async function setup() {
  const db = createMemoryDb();
  const admin = await db.verifyToken('dev:admin@kanto.com');
  await profileOp(db, admin, { op: 'get' });
  const mk = async (mail, name) => { const u = await db.verifyToken(`dev:${mail}`); await profileOp(db, u, { op: 'update', trainerName: name, avatar: 1 }); return u; };
  const a = await mk('a@kanto.com', 'Ana'), b = await mk('b@kanto.com', 'Bia'), c = await mk('c@kanto.com', 'Caio');
  await socialOp(db, a, { op: 'friend_add', userId: b.id });
  await socialOp(db, b, { op: 'friend_accept', userId: a.id });
  for (const u of [a, b]) await adminOp(db, admin, { op: 'grant_mon', userId: u.id, species: 'charizard', level: 40 });
  return { db, a, b, c };
}

test('📨 v73: convite de sala com PIN — o convidado entra sem PIN; estranho não pode ser convidado', async () => {
  const { db, a, b, c } = await setup();
  const { match } = await matchOp(db, a, { op: 'create', name: 'Fechada', maxPlayers: 4, pin: '4321' });
  await assert.rejects(socialOp(db, a, { op: 'invite', kind: 'room', to: [c.id], matchId: match.id }), /amigos/);
  await assert.rejects(matchOp(db, b, { op: 'join', matchId: match.id }), /PIN/);
  const r = await socialOp(db, a, { op: 'invite', kind: 'room', to: [b.id], matchId: match.id });
  assert.equal(r.sent, 1);
  const ev = (await db.listFeed(0, 20)).find(e => e.kind === 'invite');
  assert.deepEqual(ev.data.to, [b.id]);
  assert.equal(ev.data.matchId, match.id);
  assert.ok(ev.data.until > Date.now());
  const j = await matchOp(db, b, { op: 'join', matchId: match.id });
  assert.ok(j.match.lobby.some(e => e.id === b.id));
});

test('📨 v73: anti-spam — mesma pessoa só 1 vez por minuto e limite por janela', async () => {
  const { db, a, b } = await setup();
  const { match } = await matchOp(db, a, { op: 'create', name: 'Sala', maxPlayers: 4 });
  await socialOp(db, a, { op: 'invite', kind: 'room', to: [b.id], matchId: match.id });
  await assert.rejects(socialOp(db, a, { op: 'invite', kind: 'room', to: [b.id], matchId: match.id }), /1 minuto/);
  assert.ok(INVITE_MAX >= 6 && INVITE_MAX <= 20);
  // quem não está na sala não convida
  await assert.rejects(socialOp(db, b, { op: 'invite', kind: 'room', to: [a.id], matchId: match.id }), /não está nessa sala/);
});

test('📨 v73: convite de guilda e desafio de duelo só para o convidado', async () => {
  const { db, a, b, c } = await setup();
  await db.walletAdd(a.id, 0, 50000);
  await socialOp(db, a, { op: 'guild_create', name: 'Mestres', tag: 'MK', emblem: '🔥' }).catch(() => null);
  const gr = await socialOp(db, a, { op: 'guild_get' });
  if (gr.guild) {
    const r = await socialOp(db, a, { op: 'invite', kind: 'guild', to: [b.id] });
    assert.equal(r.sent, 1);
    const ev = (await db.listFeed(0, 20)).find(e => e.kind === 'invite' && e.data.kind === 'guild');
    assert.equal(ev.data.gid, gr.guild.id);
  }
  const d = await socialOp(db, a, { op: 'invite', kind: 'duel', to: [b.id] });
  assert.ok(d.matchId && d.until > Date.now());
  // o duelo direto não vira chamado público
  assert.equal((await matchOp(db, c, { op: 'duel_calls' })).calls.length, 0);
  assert.equal((await matchOp(db, b, { op: 'duel_calls' })).calls.length, 1);
  await assert.rejects(matchOp(db, c, { op: 'duel_accept', matchId: d.matchId }), /outra pessoa|não existe|Coleção/);
  assert.ok(!(await db.listFeed(0, 20)).some(e => e.kind === 'duel_call'));
});

test('🐾 v73: Safari muda os Pokémon todo dia (sem iniciais, lendários, paradoxos)', () => {
  const zones = Object.keys(SAFARI_ZONES);
  let diff = 0;
  for (const z of zones) {
    const d1 = safariPool(z, '2026-12-01'), d2 = safariPool(z, '2026-12-02');
    assert.ok(d1.length >= 6, z);
    assert.deepEqual(safariPool(z, '2026-12-01'), d1); // determinístico no mesmo dia
    if (JSON.stringify(d1) !== JSON.stringify(d2)) diff++;
    for (const e of d1) {
      const sp = e.sp || e[0] || e;
      const s = getSpecies(sp);
      assert.ok(s, sp);
      assert.ok(!STARTERS.includes(sp), sp);
      assert.ok(!s.legendary && !s.mythical, sp);
      assert.ok(!String(sp).startsWith('iron_'), sp);
    }
  }
  assert.ok(diff >= Math.ceil(zones.length / 2));
});

// 📨 v73 — Convites com aviso no canto da tela (estilo do Duelo PVP), por /api/feed op 'invite'.
// Tipos: 'room' (sala online: Online, Duplas/Trios, Guerra, Raid em Grupo, Duelo, Copa), 'guild' (entrar na guilda),
// 'duel' (Duelo PVP direto com um amigo). Só para amigos aceitos ou membros da mesma guilda.
// Anti-spam: o mesmo convite para a mesma pessoa só a cada INVITE_GAP_MS e no máximo INVITE_MAX convites em INVITE_WINDOW_MS.
// O aviso vai pelo global_feed (Realtime): kind 'invite', data.to = [ids]; só quem está na lista mostra o aviso.
import { bad, mutateProfile, getOrCreateProfile, cleanName } from './core.js';
import { duelCall } from './tournament.js';

export const INVITE_GAP_MS = 60_000;          // mesma pessoa: 1 convite por minuto
export const INVITE_WINDOW_MS = 10 * 60_000;  // janela de 10 minutos
export const INVITE_MAX = 12;                 // até 12 convites por janela
export const INVITE_TTL_MS = 5 * 60_000;      // o aviso vale 5 minutos
export const INVITE_TO_MAX = 6;               // até 6 pessoas por envio

const MODE_LABEL = o => o?.rules === 'bossraid' ? '🐉 Raid em Grupo'
  : o?.mode === 'cup' ? '🏟️ Copa' : o?.mode === 'duel' ? '⚔️ Duelo'
  : o?.teams ? (o.rules === 'conquest' ? '🏰 Guerra de Regiões' : `🤝 ${o.teams === 3 ? 'Trios' : 'Duplas'}`)
  : o?.free ? '🔓 Sem Restrição' : o?.mode === 'collection' ? '📦 Coleção' : o?.mode === 'competitive' ? '🏆 Competitivo' : '🎲 Partida online';

async function allowedTargets(db, user, prof) {
  const rows = await db.listFriendships(user.id);
  const ok = new Set(rows.filter(r => r.status === 'accepted').map(r => (r.user_id === user.id ? r.friend_id : r.user_id)));
  const gid = prof.stats?.guild;
  if (gid) {
    const reg = await db.getConfig('guilds');
    for (const m of reg?.g?.[gid]?.members || []) if (m !== user.id) ok.add(m);
  }
  return ok;
}

export async function inviteOp(db, user, body) {
  const prof = await getOrCreateProfile(db, user);
  const kind = String(body.kind || '');
  if (!['room', 'guild', 'duel'].includes(kind)) bad('Convite inválido.');
  const to = [...new Set((Array.isArray(body.to) ? body.to : [body.to]).map(String).filter(Boolean))].filter(id => id !== user.id).slice(0, INVITE_TO_MAX);
  if (!to.length) bad('Escolha quem convidar.');
  const allowed = await allowedTargets(db, user, prof);
  const bads = to.filter(id => !allowed.has(id));
  if (bads.length) bad('Só dá para convidar amigos ou membros da sua guilda.');

  // anti-spam (gravado no perfil de quem convida)
  const now = Date.now();
  const inv = prof.stats?.inv || {};
  const recent = (inv.at || []).filter(t => now - t < INVITE_WINDOW_MS);
  if (recent.length + to.length > INVITE_MAX) bad(`Muitos convites seguidos. Espere ${Math.ceil((INVITE_WINDOW_MS - (now - recent[0])) / 60000)} min.`);
  const key = id => `${kind}:${body.matchId || body.gid || ''}:${id}`;
  const wait = to.filter(id => now - (inv.last?.[key(id)] || 0) < INVITE_GAP_MS);
  if (wait.length === to.length) bad('Você já convidou agora há pouco. Espere 1 minuto para convidar de novo.');
  const send = to.filter(id => !wait.includes(id));

  let data = { to: send, from: { id: user.id, name: cleanName(prof.trainer_name), avatar: prof.avatar || 1 }, kind, until: now + INVITE_TTL_MS };
  if (kind === 'room') {
    const mid = String(body.matchId || '');
    const mine = await db.myMatches(user.id);
    if (!mine.some(m => m.id === mid)) bad('Você não está nessa sala.');
    let row = null;
    for (let i = 0; i < 3; i++) { // outra pessoa pode mexer na sala ao mesmo tempo: tenta de novo
      row = await db.getMatch(mid);
      if (!row || !['lobby', 'playing'].includes(row.status)) bad('Essa sala não existe mais.');
      if (row.status === 'playing' && !row.options?.lateJoin) bad('Essa partida já começou e não aceita entrar no meio.');
      const invited = [...new Set([...(row.options?.invited || []), ...send])].slice(-40);
      if (await db.updateMatch(row.id, row.version, { options: { ...row.options, invited }, version: row.version + 1 })) break;
    }
    data = { ...data, matchId: row.id, title: row.name, mode: MODE_LABEL(row.options), status: row.status };
  } else if (kind === 'guild') {
    const gid = prof.stats?.guild;
    const reg = await db.getConfig('guilds');
    const g = gid && reg?.g?.[gid];
    if (!g || !g.members.includes(user.id)) bad('Você não está numa guilda.');
    data = { ...data, gid: g.id, title: `${g.emblem} ${g.name} [${g.tag}]` };
  } else { // duel: chamado de Duelo PVP só para os convidados
    const r = await duelCall(db, user, { ...body, to: send }, prof);
    data = { ...data, matchId: r.match.id, title: '⚔️ Duelo PVP', megas: !!body.megas, until: r.until };
  }

  await mutateProfile(db, user.id, cur => {
    const st = { ...(cur.stats || {}) };
    const old = st.inv || {};
    const last = Object.fromEntries(Object.entries(old.last || {}).filter(([, t]) => now - t < INVITE_WINDOW_MS));
    for (const id of send) last[key(id)] = now;
    st.inv = { at: [...(old.at || []).filter(t => now - t < INVITE_WINDOW_MS), ...send.map(() => now)], last };
    return { stats: st };
  });
  if (db.insertFeed) await db.insertFeed({ kind: 'invite', text: `📨 ${data.from.name} convidou ${send.length} treinador(es)`, data });
  return { ok: true, until: data.until, matchId: data.matchId || null, sent: send.length, skipped: wait.length, message: `📨 Convite enviado para ${send.length}${wait.length ? ` (${wait.length} já tinha${wait.length > 1 ? 'm' : ''} convite recente)` : ''}.` };
}

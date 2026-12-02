// 📨 v73 — Convites com aviso no canto (estilo Duelo PVP): sala online (Online, Duplas, Guerra, Raid em Grupo, Duelo, Copa),
// guilda e Duelo PVP direto. Aceitar leva direto para o lugar. Anti-spam no aparelho: no máximo 3 avisos na tela,
// o mesmo convite não repete, e dá para silenciar por 30 minutos (🔕).
import { api, net } from '../api.js';
import { esc, toast, openModal, closeModal, setModalBody, bindActions } from './dom.js';
import { avatarUrl } from '../config.js';

let ctx = null;
const seen = new Set();
const MAX_ON_SCREEN = 3;
const MUTE_KEY = 'pmhx_inv_mute';
const muted = () => { try { return Number(localStorage.getItem(MUTE_KEY) || 0) > Date.now(); } catch { return false; } };

export function initInvites(c) {
  ctx = c;
  window.addEventListener('pmhx-invite-accept', e => acceptInvite(e.detail));
}

/** Aviso no canto. Devolve o elemento (ou null se não é para mim / silenciado / repetido). */
export function inviteBanner(ev, box) {
  const d = ev.data || {};
  const me = net.user?.id;
  if (!me || !(d.to || []).includes(me) || !(d.until > Date.now()) || muted()) return null;
  const key = `${d.kind}:${d.matchId || d.gid}:${d.from?.id}`;
  if (seen.has(key)) return null;
  seen.add(key);
  if (box.querySelectorAll('.feed-banner.invite').length >= MAX_ON_SCREEN) return null;
  const what = d.kind === 'guild' ? `chamou você para a guilda <b>${esc(d.title || '')}</b>`
    : d.kind === 'duel' ? `desafiou você para um <b>⚔️ Duelo PVP</b>${d.megas ? ' (💎🔴 Mega/Gigantamax)' : ''}`
    : `chamou você para <b>${esc(d.mode || 'uma partida')}</b>${d.title ? ` · ${esc(d.title)}` : ''}${d.status === 'playing' ? ' (já começou)' : ''}`;
  const el = document.createElement('div');
  el.className = `feed-banner invite inv-${esc(d.kind)}`;
  el.innerHTML = `<img src="${avatarUrl(d.from?.avatar || 1)}" alt=""><div class="grow"><div class="fb-kick">📨 CONVITE</div><div class="fb-text"><b>${esc(d.from?.name || 'Alguém')}</b> ${what}.</div>
    <div class="row" style="gap:6px;margin-top:4px"><button class="btn sm green" data-y>Aceitar</button><button class="btn sm" data-n>Agora não</button><button class="btn sm ghost" data-m title="Silenciar convites por 30 minutos">🔕</button></div></div>`;
  el.querySelector('[data-y]').onclick = () => { el.remove(); window.dispatchEvent(new CustomEvent('pmhx-invite-accept', { detail: d })); };
  el.querySelector('[data-n]').onclick = () => el.remove();
  el.querySelector('[data-m]').onclick = () => {
    try { localStorage.setItem(MUTE_KEY, String(Date.now() + 30 * 60_000)); } catch { /* ok */ }
    box.querySelectorAll('.feed-banner.invite').forEach(b => b.remove());
    toast('🔕 Convites silenciados por 30 minutos.', '');
  };
  box.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, Math.max(5000, Math.min(45_000, d.until - Date.now())));
  return el;
}

async function acceptInvite(d) {
  if (!ctx || !net.user) return;
  if (!(d.until > Date.now())) return toast('Esse convite já expirou.', 'bad');
  try {
    if (d.kind === 'guild') {
      const r = await api('feed', { op: 'guild_join', id: d.gid });
      toast(r.message || 'Você entrou na guilda!', 'good');
      const { openGuild } = await import('./guild.js');
      openGuild({ id: net.user.id }, () => {}); // só o id (sem baixar o perfil inteiro: poupa a cota)
      return;
    }
    const why = ctx.busy();
    if (why) return toast(why, 'bad');
    if (d.kind === 'duel') {
      const { acceptCall } = await import('./pvp.js');
      return acceptCall(d.matchId);
    }
    const { match } = await api('match', { op: 'join', matchId: d.matchId });
    if (!ctx.where?.duel && ctx.where?.screen === 'online') ctx.returnTo = { ...ctx.where };
    toast('📨 Você entrou na sala!', 'good');
    if (match.status === 'playing') ctx.openOnline(match.id); else ctx.openRoom(match.id);
  } catch (e) { toast(e.message, 'bad'); }
}

/**
 * Janela para escolher quem convidar (amigos e membros da guilda; online primeiro).
 * kind: 'room' (extra.matchId), 'guild' ou 'duel' (extra.megas).
 */
export async function openInvitePicker(kind, extra = {}) {
  const title = kind === 'guild' ? '📨 Convidar para a guilda' : kind === 'duel' ? '📨 Desafiar um amigo' : '📨 Convidar para a sala';
  const ov = openModal('invite-pick', title, '<p class="muted"><span class="spinner"></span> Carregando amigos…</p>');
  let people = [];
  try {
    const [f, g] = await Promise.all([api('feed', { op: 'friends' }).catch(() => ({ friends: [] })), api('feed', { op: 'guild_get' }).catch(() => ({ guild: null }))]);
    const map = new Map();
    for (const p of f.friends || []) map.set(p.id, { id: p.id, name: p.name, avatar: p.avatar, skin: p.skin, online: !!p.online, tag: '👥 amigo' });
    for (const m of g.guild?.members || []) if (m.id !== net.user?.id) map.set(m.id, { ...(map.get(m.id) || { id: m.id, name: m.name, avatar: m.avatar }), online: !!(map.get(m.id)?.online || m.online), tag: map.has(m.id) ? '👥 amigo · 🛡️ guilda' : '🛡️ guilda' });
    if (kind === 'guild') for (const m of g.guild?.members || []) map.delete(m.id); // quem já está na guilda não precisa
    people = [...map.values()].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  } catch { /* lista vazia */ }
  const picks = new Set();
  const view = () => people.length
    ? `<p class="small muted">Escolha até 6. Quem estiver online recebe um aviso no canto da tela (vale 5 minutos). Para não virar spam, a mesma pessoa só pode ser convidada de novo depois de 1 minuto.</p>
      <div class="list" style="max-height:360px">${people.map(p => `<button type="button" class="list-item inv-pick ${picks.has(p.id) ? 'on' : ''}" data-act="pick" data-id="${esc(p.id)}">
        <img class="inv-av" src="${avatarUrl(p.avatar || 1, p.skin)}" alt=""><div class="grow"><b>${esc(p.name)}</b><div class="tiny muted">${p.tag}</div></div>
        <span class="tiny">${p.online ? '🟢 online' : '⚪ offline'}</span><span class="inv-ck">${picks.has(p.id) ? '✅' : '⬜'}</span></button>`).join('')}</div>
      <button class="btn primary block" data-act="send" ${picks.size ? '' : 'disabled'} style="margin-top:8px">📨 Enviar convite${picks.size > 1 ? 's' : ''} (${picks.size})</button>`
    : '<p class="muted">Você ainda não tem amigos nem guilda. Adicione amigos em 👥 Amigos para poder convidar.</p>';
  setModalBody('invite-pick', view());
  bindActions(ov, {
    pick: d => { if (picks.has(d.id)) picks.delete(d.id); else if (picks.size < 6) picks.add(d.id); setModalBody('invite-pick', view()); },
    send: async () => {
      try {
        const r = await api('feed', { op: 'invite', kind, to: [...picks], ...extra });
        toast(r.message, 'good');
        closeModal('invite-pick');
        if (kind === 'duel') window.dispatchEvent(new CustomEvent('pmhx-duel-invited', { detail: r }));
      } catch (e) { toast(e.message, 'bad'); }
    }
  });
}

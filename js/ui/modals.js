import { tmPickerHtml, setTmSlot } from './common.js';
import { dexEntryHtml } from './dexentry.js';
import { COMPANIONS } from '../../shared/data/companions.js';
// Janelas da partida: loja, PC, mochila, voo, Pokédex, ficha do treinador, detalhes do Pokémon e regras.
import { SPECIES_LIST, getSpecies } from '../../shared/data/pokemon.js';
import { evoSummary } from '../../shared/data/evolution.js';
import { MEGAS, MEGA_KEYS } from '../../shared/data/megas.js';
import { getSpace } from '../../shared/data/board.js';
import { ITEMS, shopFor } from '../../shared/data/items.js';
import { GYMS } from '../../shared/data/trainers.js';
import { natureLabel } from '../../shared/data/natures.js';
import { movesOf, ROLE_LABELS, possibleSecondMoves } from '../../shared/data/moves.js';
import { TYPE_COLORS } from '../../shared/rules/types.js';
import { canUse, badgesNeeded, BADGES_TO_USE } from '../../shared/rules/helpers.js';
import { STATUS, TYPE_STATUS } from '../../shared/rules/battle.js';
import { monView, xpToNext, defIvOf } from '../../shared/rules/monsters.js';
import { against, TYPES } from '../../shared/rules/types.js';
import { score } from '../../shared/engine.js';
import { esc, openModal, closeModal, setModalBody, bindActions } from './dom.js';
import { monSprite, itemUrl, badgeUrl, typeLabel, leaderUrl, moveIcon } from '../config.js';
import { monCard, statCard, typeChips, avatarImg, playerColor, hpBar, miniMon, titleHtml } from './common.js';
import { openTradeBuilder } from './trade.js';

const me = session => session.state.players.find(p => p.id === session.viewerId());

function refreshOnChange(session, id, render) {
  const off = session.on(() => { if (document.getElementById(id)) setModalBody(id, render()); else off(); });
}

// ---------------------------------------------------------------- loja
export function openShop(session, act) {
  const render = () => {
    const p = me(session);
    const sp = getSpace(p.pos);
    const offers = shopFor(sp.tier);
    return `<p class="small muted">Itens disponíveis numa cidade de tier ${sp.tier}. Cidades mais avançadas vendem itens melhores.</p>
      <div class="spread"><b>🪙 ${p.gold} de ouro</b></div>
      <div class="col" style="margin-top:8px">${offers.map(o => `
        <div class="shop-item"><img src="${itemUrl(o.id)}" alt="${esc(o.name)}">
          <div><b>${esc(o.name)}</b> <span class="chip gold">${o.price} 🪙</span> ${p.items[o.id] ? `<span class="chip">tem ${p.items[o.id]}</span>` : ''}<div class="tiny muted">${esc(o.desc)}</div></div>
          <div class="row">${o.kind === 'charm' ? '' : `<button class="btn sm" data-act="buy" data-item="${o.id}" data-qty="5" ${p.gold < o.price * 5 ? 'disabled' : ''}>×5</button>`}
            <button class="btn sm primary" data-act="buy" data-item="${o.id}" data-qty="1" ${p.gold < o.price ? 'disabled' : ''}>Comprar</button></div>
        </div>`).join('')}</div>`;
  };
  const ov = openModal('shop', '🛒 Poké Mart', render(), { wide: true });
  bindActions(ov, { buy: d => act({ type: 'city', op: 'buy', item: d.item, qty: Number(d.qty) }) });
  refreshOnChange(session, 'shop', render);
}

// ---------------------------------------------------------------- PC
// Compacto: ícones (toque para ver o card completo). Toque num da equipe e num do PC para trocar.
export function openPC(session, act) {
  let sel = null; // { from: 'team'|'box', index }
  const f = { q: '', sort: 'recent' };
  const render = () => {
    const p = me(session);
    if (sel && !(sel.from === 'team' ? p.team : p.box)[sel.index]) sel = null;
    const box = p.box.map((m, i) => ({ m, i })).filter(({ m }) => !f.q || (m.nick || getSpecies(m.sp).name).toLowerCase().includes(f.q));
    if (f.sort === 'lvl') box.sort((a, b) => b.m.lvl - a.m.lvl);
    else if (f.sort === 'name') box.sort((a, b) => getSpecies(a.m.sp).name.localeCompare(getSpecies(b.m.sp).name));
    else box.reverse(); // mais recentes primeiro
    const cur = sel ? (sel.from === 'team' ? p.team : p.box)[sel.index] : null;
    const actions = !cur ? '' : sel.from === 'team'
      ? `<button class="btn sm" data-act="deposit" data-index="${sel.index}" ${p.team.length <= 1 ? 'disabled' : ''}>💻 Guardar no PC</button>`
      : `<button class="btn sm primary" data-act="withdraw" data-index="${sel.index}" ${p.team.length >= 6 ? 'disabled title="Equipe cheia: toque num da equipe para trocar"' : ''}>➕ Pôr na equipe</button>
         <button class="btn sm red" data-act="release" data-index="${sel.index}">✕ Soltar</button>`;
    return `<p class="tiny muted">Toque num Pokémon para ver o card completo. Para <b>trocar</b>: toque num da equipe e depois num do PC (ou o contrário).</p>
      <div class="pc-sec"><b>Equipe (${p.team.length}/6)</b>
        <div class="mini-row">${p.team.map((m, i) => miniMon(m, { act: 'pick-team', index: i, owner: p, sel: sel?.from === 'team' && sel.index === i, extraCls: i === 0 ? 'lead' : '' })).join('')}</div></div>
      ${cur ? `<div class="pc-detail"><div class="pc-card">${statCard(cur, { owner: p, lead: sel.from === 'team' && sel.index === 0, anim: true })}</div>
        <div class="pc-acts">${actions}<button class="btn sm" data-act="unsel">Fechar</button>
        ${sel.from === 'box' && p.team.length >= 6 ? '<div class="tiny muted">Equipe cheia: toque em quem vai sair da equipe para trocar.</div>' : sel.from === 'team' && p.box.length ? '<div class="tiny muted">Toque num do PC para trocar com ele.</div>' : ''}</div></div>` : ''}
      <div class="pc-sec"><div class="spread"><b>💻 PC (${p.box.length})</b>
        ${p.box.length > 6 ? `<div class="row" style="gap:4px"><input class="input sm" id="pc-q" placeholder="Buscar" value="${esc(f.q)}" style="width:110px"><select class="input sm" id="pc-sort"><option value="recent" ${f.sort === 'recent' ? 'selected' : ''}>Recentes</option><option value="lvl" ${f.sort === 'lvl' ? 'selected' : ''}>Nível</option><option value="name" ${f.sort === 'name' ? 'selected' : ''}>Nome</option></select></div>` : ''}</div>
        <div class="mini-grid">${box.map(({ m, i }) => miniMon(m, { act: 'pick-box', index: i, owner: p, sel: sel?.from === 'box' && sel.index === i })).join('') || '<p class="muted small">Vazio. Pokémon capturados com a equipe cheia vêm para cá.</p>'}</div></div>`;
  };
  const ov = openModal('pc', '💻 PC de Armazenamento', render(), { wide: true });
  const redraw = () => {
    const q = document.activeElement?.id === 'pc-q';
    setModalBody('pc', render());
    if (q) { const el = ov.querySelector('#pc-q'); el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); }
  };
  const pick = (from, index) => {
    if (sel && sel.from !== from) { // troca equipe ↔ PC
      const team = from === 'team' ? index : sel.index, box = from === 'box' ? index : sel.index;
      sel = null;
      act({ type: 'pc', op: 'swap', team, box });
      return;
    }
    sel = sel && sel.from === from && sel.index === index ? null : { from, index };
    redraw();
  };
  ov.addEventListener('input', e => { if (e.target.id === 'pc-q') { f.q = e.target.value.trim().toLowerCase(); redraw(); } });
  ov.addEventListener('change', e => { if (e.target.id === 'pc-sort') { f.sort = e.target.value; redraw(); } });
  bindActions(ov, {
    'pick-team': d => pick('team', Number(d.index)),
    'pick-box': d => pick('box', Number(d.index)),
    unsel: () => { sel = null; redraw(); },
    deposit: d => { sel = null; act({ type: 'pc', op: 'deposit', team: Number(d.index) }); },
    withdraw: d => { sel = null; act({ type: 'pc', op: 'withdraw', box: Number(d.index) }); },
    release: d => { if (confirm('Soltar este Pokémon na natureza? (o Professor te dá um pouco de ouro)')) { sel = null; act({ type: 'pc', op: 'release', box: Number(d.index) }); } }
  });
  refreshOnChange(session, 'pc', render);
}

// ---------------------------------------------------------------- ➕ recém-capturado: equipe ou PC
export function openPlaceCaught(session, act, uid) {
  const render = () => {
    const p = me(session);
    if (!p?.lastPlaced || p.lastPlaced.uid !== uid) return null;
    const inTeam = p.team.findIndex(m => m.uid === uid), inBox = p.box.findIndex(m => m.uid === uid);
    const mon = inTeam >= 0 ? p.team[inTeam] : p.box[inBox];
    if (!mon) return null;
    const full = p.team.length >= 6;
    return `<div class="pl-new">${statCard(mon, { owner: p, anim: true })}</div>
      ${inTeam >= 0
        ? `<p class="small center">Ele entrou na <b>equipe</b>.</p>
           <div class="row wrap" style="justify-content:center;gap:6px"><button class="btn primary" data-act="pl-keep">✅ Fica na equipe</button><button class="btn" data-act="pl-box" ${p.team.length <= 1 ? 'disabled' : ''}>💻 Mandar para o PC</button><button class="btn red" data-act="pl-rel" ${p.team.length <= 1 ? 'disabled' : ''}>🕊️ Soltar (+${20 * mon.lvl} 🪙)</button></div>`
        : `<p class="small center">${full ? 'Sua equipe está cheia — ele foi para o <b>PC</b>. Quer trocar? Toque em quem sai da equipe:' : 'Ele está no PC.'}</p>
           ${full ? `<div class="mini-row">${p.team.map((m, i) => miniMon(m, { act: 'pl-swap', index: i, owner: p })).join('')}</div>` : ''}
           <div class="row" style="justify-content:center;gap:6px;margin-top:8px">${full ? '' : '<button class="btn primary" data-act="pl-team">➕ Pôr na equipe</button>'}<button class="btn" data-act="pl-keep">💻 Deixar no PC</button><button class="btn red" data-act="pl-rel">🕊️ Soltar (+${20 * mon.lvl} 🪙)</button></div>`}`;
  };
  const html = render();
  if (!html) return;
  const ov = openModal('placecaught', '🎉 Novo Pokémon!', html, { wide: true });
  const go = a => { closeModal('placecaught'); act({ type: 'place', ...a }); };
  bindActions(ov, {
    'pl-keep': () => go({ op: 'keep' }),
    'pl-box': () => go({ op: 'to_box' }),
    'pl-team': () => go({ op: 'to_team' }),
    'pl-swap': d => go({ op: 'to_team', swap: Number(d.index) }),
    'pl-rel': () => { if (confirm('Soltar este Pokémon na natureza? O Professor te dá um pouco de ouro.')) go({ op: 'release' }); }
  });
}

// ---------------------------------------------------------------- mochila
const USABLE = ['heal', 'revive', 'candy', 'stone', 'move_bonus', 'escape', 'fly', 'tm'];
export function openBag(session, act) {
  let pending = null; // item aguardando escolha de alvo
  let candyQ = 1; // 🍬 v66
  let tmIndex = null; // TM: Pokémon escolhido (falta escolher o golpe)
  const render = () => {
    const p = me(session);
    const entries = Object.entries(p.items).filter(([, n]) => n > 0);
    const list = entries.map(([id, n]) => {
      const it = ITEMS[id];
      if (!it) return '';
      const canUse = USABLE.includes(it.kind);
      return `<div class="shop-item"><img src="${itemUrl(id)}" alt="${esc(it.name)}">
        <div><b>${esc(it.name)}</b> <span class="chip">×${n}</span><div class="tiny muted">${esc(it.desc)}</div></div>
        <div>${canUse ? `<button class="btn sm primary" data-act="use" data-item="${id}">Usar</button>` : it.kind === 'ball' ? '<span class="tiny muted">em batalha</span>' : it.kind === 'boost' ? '<span class="tiny muted">em batalha</span>' : '<span class="tiny muted">passivo</span>'}</div></div>`;
    }).join('');
    const have = pending ? p.items[pending] || 0 : 0;
    if (pending && ITEMS[pending]?.kind === 'candy') candyQ = Math.max(1, Math.min(candyQ, have));
    const cq = pending && ITEMS[pending]?.kind === 'candy' && have > 1 // 🍬 v66: vários de uma vez
      ? `<div class="row wrap" style="gap:4px;margin:4px 0"><span class="small">Quantos:</span>${[...new Set([1, 3, 5, 10, have].filter(q => q <= have))].map(q => `<button class="btn sm ${q === candyQ ? 'primary' : ''}" data-act="cq" data-q="${q}">${q === have ? `Todos (${q})` : q}</button>`).join('')}</div>` : '';
    const target = pending && tmIndex === null ? `<div class="divider"></div><b>Usar ${ITEMS[pending]?.kind === 'candy' && candyQ > 1 ? `${candyQ}× ` : ''}${esc(ITEMS[pending].name)} em:</b>${cq}
      <div class="team bag-target">${p.team.map((m, i) => monCard(m, { index: i, act: 'target' })).join('')}</div>` : '';
    const tm = pending === 'tm' && tmIndex !== null && p.team[tmIndex] ? `<div class="divider"></div>${tmPickerHtml(p.team[tmIndex])}<button class="btn sm" data-act="tm-back">← Outro Pokémon</button>` : '';
    return `<p class="small muted">Itens fora de batalha só podem ser usados na sua vez. 🎒 No fim da partida, Pokébolas, Amuleto Shiny, TM, pedras e 🍬 Rare Candy que sobrarem vão para a Mochila da sua conta (Rare Candy comprado na loja não vai).</p><div class="col">${list || '<p class="muted">Mochila vazia.</p>'}</div>${target}${tm}`;
  };
  const ov = openModal('bag', '🎒 Mochila', render(), { wide: true });
  bindActions(ov, {
    use: d => {
      const it = ITEMS[d.item];
      if (['heal', 'revive', 'candy', 'stone', 'tm'].includes(it.kind)) { pending = d.item; tmIndex = null; setModalBody('bag', render()); return; }
      if (it.kind === 'fly') { closeModal('bag'); openFly(session, act); return; }
      act({ type: 'use_item', item: d.item });
    },
    target: d => {
      if (pending === 'tm') { tmIndex = Number(d.index); setModalBody('bag', render()); return; }
      const item = pending; pending = null; act({ type: 'use_item', item, index: Number(d.index), ...(ITEMS[item]?.kind === 'candy' ? { qty: candyQ } : {}) });
    },
    cq: d => { candyQ = Number(d.q) || 1; setModalBody('bag', render()); },
    'tm-move': d => { const index = tmIndex; pending = null; tmIndex = null; act({ type: 'use_item', item: 'tm', index, move: d.move, slot: Number(d.slot) }); },
    'tm-slot': d => { setTmSlot(d.slot); setModalBody('bag', render()); },
    'tm-back': () => { tmIndex = null; setModalBody('bag', render()); }
  });
  refreshOnChange(session, 'bag', render);
}

export function openFly(session, act) {
  const p = me(session);
  const cities = p.visited.filter(id => id !== p.pos).map(getSpace).filter(s => s && s.type === 'city');
  const ov = openModal('fly', '🕊️ Voar para...', cities.length
    ? `<div class="col">${cities.map(c => `<button class="btn" data-act="go" data-to="${c.id}">${esc(c.name)}</button>`).join('')}</div>`
    : '<p class="muted">Você ainda não visitou outras cidades.</p>');
  bindActions(ov, { go: d => { closeModal('fly'); act({ type: 'use_item', item: 'fly', to: Number(d.to) }); } });
}

// ---------------------------------------------------------------- Pokédex
const TIER_NAMES = { 1: 'Rosa', 2: 'Verde', 3: 'Azul', 4: 'Vermelho', 5: 'Lendário' };

/**
 * Pokédex: capturados (cor), apenas vistos (cinza, com "visto") e desconhecidos (silhueta ???), mais a Pokédex ✨ shiny.
 * session: partida (usa seen/caught do jogador); extraCaught/extraSeen: Pokédex da conta.
 * extra: { shinyCaught, shinySeen, vault } da conta (opcional).
 */
const WHERE_TIER = { 1: 'Casas Rosa (começo do mapa)', 2: 'Casas Verdes', 3: 'Casas Azuis', 4: 'Casas Vermelhas', 5: 'Casas Amarelas (Santuário), Raids e Ovo Ancestral' };
export function openDex(session, extraCaught = [], extraSeen = [], extra = {}) {
  const p = session ? me(session) : null;
  const caught = new Set([...(p?.caught || []), ...extraCaught]);
  const seen = new Set([...(p?.seen || []), ...extraSeen, ...caught]);
  const vault = extra.vault || [];
  const shinyCaught = new Set([...(p?.shinyCaught || []), ...(extra.shinyCaught || []), ...vault.filter(m => m.shiny).map(m => m.sp),
    ...(p ? [...p.team, ...p.box].filter(m => m.shiny).map(m => m.sp) : [])]);
  const shinySeen = new Set([...(p?.shinySeen || []), ...(extra.shinySeen || []), ...shinyCaught]);
  shinyCaught.forEach(id => caught.add(id)); shinySeen.forEach(id => seen.add(id));
  // 💎 Pokédex Mega (vistas / registradas = você Mega Evoluiu), normal e shiny
  const md = { seen: new Set(), used: new Set(), shinySeen: new Set(), shinyUsed: new Set() };
  for (const src of [extra.megaDex, p?.megaDex]) for (const k of Object.keys(md)) for (const v of src?.[k] || []) md[k].add(v);
  md.used.forEach(v => md.seen.add(v)); md.shinyUsed.forEach(v => { md.shinySeen.add(v); md.used.add(v); md.seen.add(v); }); md.shinySeen.forEach(v => md.seen.add(v));
  const f = { show: 'all', q: '', tier: 0, type: '', shinyArt: false };
  const pct = (a, b) => Math.round((a / b) * 100);
  const counts = `<div class="dex-stats">
      <span class="chip green">🔴 Capturados <b>${caught.size}</b></span>
      <span class="chip">👁️ Só vistos <b>${seen.size - caught.size}</b></span>
      <span class="chip">❔ Desconhecidos <b>${SPECIES_LIST.length - seen.size}</b></span>
      <span class="chip gold">${pct(caught.size, SPECIES_LIST.length)}% de ${SPECIES_LIST.length}</span>
      <span class="chip shiny-chip">✨ Shiny: <b>${shinyCaught.size}</b> capturados · <b>${shinySeen.size - shinyCaught.size}</b> só vistos</span>
      <span class="chip purple">💎 Megas: <b>${md.used.size}</b>/${MEGA_KEYS.length} registradas · ✨ <b>${md.shinyUsed.size}</b></span></div>
    <div class="dex-tiers">${[1, 2, 3, 4, 5].map(t => { const all = SPECIES_LIST.filter(s => s.tier === t); const c = all.filter(s => caught.has(s.id)).length;
      return `<div class="dex-tier t${t}" title="Tier ${t} · ${TIER_NAMES[t]}"><b>T${t}</b> ${c}/${all.length}<i style="width:${pct(c, all.length)}%"></i></div>`; }).join('')}</div>`;
  const controls = `<div class="dex-controls">
      <div class="seg">${[['all', 'Todos'], ['caught', 'Capturados'], ['seen', 'Só vistos'], ['unseen', 'Desconhecidos'], ['shiny', '✨ Shiny'], ['mega', '💎 Megas']].map(([k, l]) => `<button class="btn sm ${k === 'all' ? 'on' : ''}" data-act="dex-show" data-v="${k}">${l}</button>`).join('')}</div>
      <input class="input" id="dex-q" placeholder="Buscar nome ou nº" style="flex:1;min-width:120px">
      <select class="input" id="dex-tier"><option value="0">Todos os tiers</option>${[1, 2, 3, 4, 5].map(t => `<option value="${t}">Tier ${t} · ${TIER_NAMES[t]}</option>`).join('')}</select>
      <select class="input" id="dex-type"><option value="">Todos os tipos</option>${TYPES.map(t => `<option value="${t}">${esc(typeLabel(t))}</option>`).join('')}</select>
      <button class="btn sm" data-act="dex-art" title="Mostrar a forma shiny de quem você já viu shiny">✨ Arte shiny</button></div>`;

  const megaGrid = () => {
    const list = MEGA_KEYS.map(k => MEGAS[k]).filter(m => {
      const v = md.seen.has(m.key), base = getSpecies(m.base);
      if (f.tier && base.tier !== f.tier) return false;
      if (f.type && (!v || !m.types.includes(f.type))) return false;
      if (f.q) { const q = f.q.toLowerCase(); if (!(String(base.dex) === q.replace(/^#?0*/, '') || (v && m.name.toLowerCase().includes(q)))) return false; }
      return true;
    });
    return `<p class="tiny muted" style="grid-column:1/-1">👁️ <b>Vista</b>: você enfrentou ou viu alguém usar. ● <b>Registrada</b>: você Mega Evoluiu o seu próprio Pokémon. ✨ vale para a versão shiny. Use "✨ Arte shiny" para ver as cores shiny das que você já viu.</p>`
      + list.map(m => {
        const u = md.used.has(m.key), v = md.seen.has(m.key), su = md.shinyUsed.has(m.key), ss = md.shinySeen.has(m.key);
        const base = getSpecies(m.base);
        return `<div class="e ${u ? 'caught' : v ? 'seen' : 'unseen'} mega-e ${su ? 'shiny-c' : ss ? 'shiny-s' : ''}" data-act="dex-mega" data-id="${m.key}" title="${v ? esc(m.name) : '???'}">
          ${u ? '<span class="dex-ball" title="Registrada">●</span>' : v ? '<span class="dex-eye" title="Vista">👁️</span>' : ''}
          ${su ? '<span class="dex-shiny" title="Shiny registrada">✨</span>' : ss ? '<span class="dex-shiny seen" title="Shiny vista">✧</span>' : ''}
          <img src="${monSprite(m.sp, f.shinyArt && ss)}" alt="${v ? esc(m.name) : '?'}" loading="lazy">
          <div>#${String(base.dex).padStart(3, '0')} 💎</div><div><b>${v ? esc(m.name) : '???'}</b></div>${v ? `<div>${typeChips(m.types)}</div>` : ''}</div>`;
      }).join('');
  };
  const grid = () => f.show === 'mega' ? megaGrid() : SPECIES_LIST.filter(s => {
    const c = caught.has(s.id), v = seen.has(s.id);
    if (f.show === 'caught' && !c) return false;
    if (f.show === 'seen' && (c || !v)) return false;
    if (f.show === 'unseen' && v) return false;
    if (f.show === 'shiny' && !shinySeen.has(s.id)) return false;
    if (f.tier && s.tier !== f.tier) return false;
    if (f.type && (!v || !s.types.includes(f.type))) return false;
    if (f.q) {
      const q = f.q.toLowerCase();
      if (!(String(s.dex) === q.replace(/^#?0*/, '') || (v && s.name.toLowerCase().includes(q)))) return false;
    }
    return true;
  }).map(s => {
    const c = caught.has(s.id), v = seen.has(s.id), sc = shinyCaught.has(s.id), ss = shinySeen.has(s.id);
    const art = f.shinyArt && ss;
    return `<div class="e ${c ? 'caught' : v ? 'seen' : 'unseen'} t${s.tier} ${sc ? 'shiny-c' : ss ? 'shiny-s' : ''}" data-act="dex-open" data-id="${s.id}" title="${v ? esc(s.name) : '???'}">
      ${c ? '<span class="dex-ball" title="Capturado">●</span>' : v ? '<span class="dex-eye" title="Visto">👁️</span>' : ''}
      ${sc ? '<span class="dex-shiny" title="Shiny capturado">✨</span>' : ss ? '<span class="dex-shiny seen" title="Shiny visto">✧</span>' : ''}
      <img src="${monSprite(s.id, art)}" alt="${v ? esc(s.name) : '?'}" loading="lazy">
      <div>#${String(s.dex).padStart(3, '0')}</div><div><b>${v ? esc(s.name) : '???'}</b></div>${v ? `<div>${typeChips(s.types)}</div>` : ''}</div>`;
  }).join('') || '<p class="muted">Nada encontrado com esses filtros.</p>';

  const ov = openModal('dex', '📖 Pokédex', `${counts}${controls}<div class="dex" id="dex-grid">${grid()}</div>`, { wide: true });
  const redraw = () => { ov.querySelector('#dex-grid').innerHTML = grid(); };
  ov.querySelector('#dex-q').addEventListener('input', e => { f.q = e.target.value.trim(); redraw(); });
  ov.querySelector('#dex-tier').addEventListener('change', e => { f.tier = Number(e.target.value); redraw(); });
  ov.querySelector('#dex-type').addEventListener('change', e => { f.type = e.target.value; redraw(); });
  bindActions(ov, {
    'dex-show': d => { f.show = d.v; ov.querySelectorAll('[data-act="dex-show"]').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); redraw(); },
    'dex-art': (d, el) => { f.shinyArt = !f.shinyArt; ov.querySelector('[data-act="dex-art"]').classList.toggle('on', f.shinyArt); redraw(); },
    'dex-mega': d => {
      const m = MEGAS[d.id];
      if (!m || !md.seen.has(m.key)) return;
      const ss = md.shinySeen.has(m.key), b = getSpecies(m.base), ms = getSpecies(m.sp);
      openModal('dex-entry', `💎 ${esc(m.name)}`, `<div class="row" style="align-items:flex-start">
          <div class="dex-arts"><div><img class="mon-sprite mega" src="${monSprite(m.sp)}" alt=""><span class="tiny">Normal</span></div>${ss ? `<div><img class="mon-sprite mega" src="${monSprite(m.sp, true)}" alt=""><span class="tiny">✨ Shiny</span></div>` : ''}</div>
          <div class="grow small"><div>${typeChips(m.types)}</div>
            <p>Forma Mega de <b>${esc(b.name)}</b> (#${String(b.dex).padStart(3, '0')}). Precisa do 🔗 Bracelete Mega e da <b>${esc(m.stoneName)}</b> segurada.</p>
            <p>Na batalha: HP ×${m.mult.hp} · Ataque ×${m.mult.str} · Velocidade ×${m.mult.spe}${m.types.join() !== b.types.join() ? ` · muda de tipo (${b.types.map(typeLabel).join('/')} → ${m.types.map(typeLabel).join('/')})` : ''}.</p>
            <p>${md.used.has(m.key) ? '● <b>Registrada</b> (você já Mega Evoluiu)' : '👁️ Só vista — Mega Evolua o seu para registrar.'}${md.shinyUsed.has(m.key) ? ' · ✨ shiny registrada' : ss ? ' · ✧ shiny vista' : ''}</p>
            <p class="tiny muted">Fragmentos: 💎 Mega Raids e encontros com energia Mega. A pedra sai na 🔨 Oficina (Grão-Mestre).</p></div></div>`);
    },
    'dex-open': d => {
      if (!seen.has(d.id)) return;
      // 📖 v45: ficha completa (tocar na evolução abre a ficha dela)
      const ctx = { seen, caught, shinySeen, shinyCaught, vault, where: WHERE_TIER, badges: BADGES_TO_USE, tierNames: TIER_NAMES };
      const show = id => { const sp = getSpecies(id); const o = openModal('dex-entry', `📖 #${String(sp.dex).padStart(3, '0')} ${esc(sp.name)}`, dexEntryHtml(id, ctx), { wide: true }); bindActions(o, { 'dx-go': x => show(x.id) }); };
      show(d.id);
    }
  });
}

export function movesHtml(spId) {
  const sp = getSpecies(spId);
  return `<div class="moves-list">${movesOf(spId).map(m => `<span class="move-chip" style="--tc:${TYPE_COLORS[m.type]}" title="${esc(m.desc)}">${moveIcon(m)}<b>${esc(m.name)}</b> <span class="tiny">${esc(m.desc)}</span></span>`).join('')}
    ${sp?.role ? `<span class="chip">🛡️ Suporte: ${esc(ROLE_LABELS[sp.role])}</span>` : ''}</div>`;
}

// ---------------------------------------------------------------- treinador
export function openTrainer(session, pid) {
  const s = session.state;
  const p = s.players.find(x => x.id === pid);
  if (!p) return;
  const canTrade = session.act && pid !== session.viewerId() && s.options.trades !== false && s.status === 'playing' && !p.left
    && s.players.some(x => x.id === session.viewerId());
  const html = `<div class="trainer ${p.cosmetic?.card ? 'tcard tcard-' + esc(p.cosmetic.card) : ''}">${avatarImg(p, 'avatar', playerColor(s, p.id))}
      <div><h3 style="color:${playerColor(s, p.id)}">${esc(p.name)} ${p.isBot ? '<span class="chip">CPU</span>' : ''}</h3>${titleHtml(p.cosmetic)}
      <div class="small">🪙 ${p.gold} · 📖 ${p.caught.length} capturados · ✨ ${p.stats.shinies} shiny · ⭐ ${score(p)} pts</div>
      <div class="small muted">📍 ${esc(getSpace(p.pos).name)} · vitórias ${p.stats.wins} · PvP ${p.stats.pvpWins}</div></div></div>
    <div class="row" style="margin:10px 0">${GYMS.map(g => `<img src="${badgeUrl(g.id)}" alt="${esc(g.badge)}" title="${esc(g.badge)} (${esc(g.leader)})" style="width:34px;height:34px;object-fit:contain;${p.badges.includes(g.id) ? '' : 'filter:grayscale(1) brightness(.4)'}">`).join('')}
      ${p.eliteStage ? `<span class="chip gold">👑 Elite ${p.eliteStage}/4</span>` : ''}</div>
    <b>Equipe</b><div class="pk-grid" style="margin-top:6px">${p.team.map((m, i) => statCard(m, { owner: p, lead: i === 0 })).join('')}</div>
    ${p.box.length ? `<details style="margin-top:8px"><summary class="small"><b>💻 Banco / PC (${p.box.length})</b> — toque para ver</summary><div class="mini-grid" style="margin-top:6px">${p.box.map(m => miniMon(m, { owner: p })).join('')}</div></details>` : ''}
    ${p.companion && COMPANIONS[p.companion] ? `<div class="comp-box" style="margin-top:8px"><img class="comp-img" src="${leaderUrl(COMPANIONS[p.companion].sprite)}" alt=""><div><b>${COMPANIONS[p.companion].icon} ${esc(COMPANIONS[p.companion].name)}</b><div class="tiny muted">${esc(COMPANIONS[p.companion].desc)}</div></div></div>` : ''}
    ${(p.captureLog || []).length ? `<div class="small" style="margin-top:8px"><b>🔴 Últimas capturas</b><div class="row" style="gap:4px;margin-top:4px">${p.captureLog.slice(-12).reverse().map(c => `<img src="${monSprite({ sp: c.sp, shiny: c.shiny })}" title="${esc(getSpecies(c.sp).name)}${c.shiny ? ' ✨' : ''}" style="width:34px;height:34px;object-fit:contain">`).join('')}</div></div>` : ''}
    ${canTrade ? `<button class="btn primary block" data-act="trade-with" style="margin-top:10px">🤝 Propor troca (Pokémon, itens, ouro)</button>` : ''}`;
  const ov = openModal('trainer', '🪪 Ficha do Treinador', html, { wide: true });
  bindActions(ov, { 'trade-with': () => { closeModal('trainer'); openTradeBuilder(session, pid); } });
}

// ---------------------------------------------------------------- Pokémon
export function openMon(session, act, index) {
  const p = me(session);
  const mon = p.team[index];
  if (!mon) return;
  const v = monView(mon);
  const sp = getSpecies(mon.sp);
  const weak = TYPES.map(t => [t, against(t, sp.types)]).filter(([, m]) => m !== 1).sort((a, b) => b[1] - a[1]);
  const evo = evoSummary(sp.id) || 'não evolui';
  const myTurn = session.state.players[session.state.current].id === p.id && !session.state.battle;
  const html = `<div class="mon-detail">
      ${statCard(mon, { owner: p, lead: index === 0, anim: true })}
      <div class="col grow small">
        <div>${typeChips(v.types)} <span class="chip">#${String(sp.dex).padStart(3, '0')}</span>${mon.aura ? ` <span class="chip gold">aura ${esc(mon.aura)}</span>` : ''}</div>
        <div>Natureza: <b>${esc(natureLabel(mon.nature))}</b></div>
        <div>Potencial (IV): HP <b>${mon.iv?.hp ?? '?'}</b> · ATQ <b>${mon.iv?.atk ?? '?'}</b> · DEF <b>${mon.iv ? defIvOf(mon) : '?'}</b> · VEL <b>${mon.iv?.spe ?? '?'}</b> <span class="muted">(0 a 31 — cada Pokémon nasce com os seus)</span></div>
        <div>Golpes: 3 por Pokémon — o 1º é sempre um rápido do tipo; o 2º e o 3º são a variação deste indivíduo (★ exclusivos da família existem). Outros ${esc(v.name)} podem vir com: ${possibleSecondMoves(mon.sp).slice(0, 24).map(m => esc(m.name)).join(', ')}…</div>
        ${badgesNeeded(mon) ? `<div>${canUse(p, mon) ? '✅' : '🔒'} Obedece com ${badgesNeeded(mon)} insígnia${badgesNeeded(mon) > 1 ? 's' : ''} (você tem ${p.badges.length})</div>` : ''}
        <div>Evolução: ${esc(evo)}</div>
      </div></div>
    <div class="divider"></div>
    <b class="small">Efetividade contra ${esc(v.name)}</b>
    <div class="row" style="margin-top:6px">${weak.map(([t, m]) => `<span class="chip ${m > 1 ? 'red' : 'green'}">${esc(typeLabel(t))} x${m}</span>`).join('')}</div>
    ${myTurn && index > 0 ? `<div class="divider"></div><button class="btn primary" data-act="lead">⬆️ Colocar na frente (entra primeiro nas batalhas)</button>` : ''}`;
  const ov = openModal('mon', 'Pokémon', html);
  bindActions(ov, { lead: () => { closeModal('mon'); act({ type: 'reorder', index }); } });
}

// ---------------------------------------------------------------- regras
export function openHelp() {
  openModal('help', '❔ Como jogar', `
    <div class="small col">
      <p><b>Objetivo:</b> conquistar as 6 insígnias, vencer a Elite dos Quatro (Liga Pokémon) e derrotar o Campeão na Arena Final. Com limite de turnos, vence quem tiver mais pontos.</p>
      <p><b>Turno:</b> role o dado e escolha uma das casas piscando. Casas <b>coloridas</b> têm Pokémon do tier da cor (Rosa → Verde → Azul → Vermelha → Amarela). Casas <b>?</b> são eventos (ouro, itens, treinadores, Equipe Rocket, atalhos...). Nas casas de evento <b>Azuis e Vermelhas</b> pode surgir uma <b>RAID</b> contra um lendário: <b>solo</b> ou <b>em grupo</b> (todos escolhem 1 Pokémon e lutam juntos; o HP do lendário cresce com o grupo). Durante a luta em grupo dá para usar Potion/Super Potion ou X Attack no lugar do golpe. Pokébolas só depois de vencer: aí cada um escolhe a bola e tenta capturar, na ordem de quem causou mais dano. As casas de evento <b>Amarelas</b> só têm <b>eventos especiais</b>: Santuário Lendário, Ás da Liga, Chuva de Estrelas (shiny garantido), Tesouro da Liga, Bênção de Mew e Ovo Ancestral. <b>Cidades</b> têm Centro Pokémon (cura grátis), Loja, PC e ginásio.</p>
      <p><b>Batalha:</b> cada rodada os dois lados agem. Dano = ataque × 0,7 + 🎲, multiplicado pela vantagem de tipo (tabela oficial de 18 tipos; tipo duplo multiplica: x4, x2, x0,5, x0,25 ou x0). 🎲6 = crítico (x1,5); 🎲1 = golpe fraco (x0,5). Quem tem mais <b>Velocidade</b> (nível × natureza) ataca primeiro.</p>
      <p><b>Golpes:</b> cada Pokémon tem 2 golpes. O 1º é um golpe rápido do 1º tipo (nunca erra). O 2º é um golpe forte do 2º tipo (ou do mesmo tipo) com 140% de poder, mas erra no 🎲1. Golpe do mesmo tipo do Pokémon ganha +20%. Pokémon de suporte trocam o golpe forte por <b>Recover</b> (cura 40%), <b>Swords Dance</b> (+40% de ataque), <b>Intimidate</b> (−30% no ataque do rival) ou <b>Giga Drain</b> (dano que cura). Escolher o golpe certo para o tipo do rival faz toda a diferença.</p>
      <p><b>💎 Loja — novidades:</b> ✨ <b>Efeito de captura</b> (12 animações que explodem quando você captura: Estrelas, Relâmpago, Anel de Fogo, Galáxia, Onda Master Ball, Coroa Dourada...), 👣 <b>Rastro do peão</b> (12 tipos de partículas saindo do seu peão no tabuleiro: Chamas, Notas Musicais, Moedas de Ouro, Sakura...), 🖼️ <b>16 molduras</b> (novas: Galáxia, Sakura, Trovão, Cristal, Dragão, Pokébola, Oceano e Real com coroa) e todos os 12 <b>brilhos dos capturados</b>. Toque em "ver" para testar o efeito antes de comprar. Tudo só visual — todos os outros jogadores veem.</p>
      <p><b>📖 Ficha da Pokédex:</b> toque num Pokémon que você já viu para abrir a ficha completa: arte normal e shiny, status base (HP, ATQ, DEF oficial, VEL), habilidade (passiva), dano recebido por tipo (fraquezas ×2/×4, resistências e imunidades — inclusive por habilidade), linha evolutiva (toque para abrir a ficha da evolução), golpes com todos os efeitos, Megas e onde aparece.</p>
      <p><b>⚔️ Golpes com dados reais:</b> cada golpe usa a precisão, a prioridade e os efeitos oficiais dos jogos. Precisão 95–100% nunca erra; 85–90% erra no 🎲1; 70–80% erra no 🎲1–2; 50–60% erra no 🎲1–3. O poder segue a categoria (rápido, preciso, forte, pesado) e varia um pouco conforme o poder oficial. Efeitos: ⚡ prioridade (Quick Attack, Aqua Jet, Mach Punch... atacam primeiro), 🔥/⚡/🧊/☠️ chance oficial de condição (ex.: Ember 10% de queimar, Thunder 30% de paralisar — golpes que não causam condição nos jogos também não causam aqui), 😵 hesitar (Bite, Waterfall, Rock Slide... se atacar antes, o alvo pode perder a vez), 🎯 crítico alto (Karate Chop, Stone Edge, Night Slash: crítico no 🎲5 ou 6), ↩️ recuo (Double-Edge, Brave Bird, Wild Charge, Head Smash), 🔻 o próprio ataque cai (Overheat, Leaf Storm, Draco Meteor) e 😮‍💨 recarga (Hydro Cannon, Giga Impact: descansa na rodada seguinte). Os chips aparecem no card e nos botões da batalha.</p>
      <p><b>Condições:</b> golpes podem deixar o rival 🔥 <b>Queimado</b> (Fogo: perde HP e ataca mais fraco), ☠️ <b>Envenenado</b> (Veneno: perde 1/8 do HP por rodada), ⚡ <b>Paralisado</b> (Elétrico: 25% de não agir, mais lento), 💤 <b>Dormindo</b> (Planta/Fantasma: perde 1–3 rodadas) ou 🧊 <b>Congelado</b> (Gelo: não age até descongelar). Golpes fortes e pesados têm mais chance. Pokémon do mesmo tipo são imunes. <b>Full Heal</b> (loja) cura qualquer condição durante a luta; ao fim da batalha as condições somem.</p>
      <p><b>🎯 Missões e 🤝 Companheiros:</b> na aba Metas ficam 3 missões fixas (capturar tipos, derrotar tipos, vencer treinadores, Raids...). Ao completar você ganha ouro, itens ou um <b>companheiro</b> (fica na sua conta). O companheiro anda ao lado do seu peão e dá um bônus (Misty em golpes de Água, Blaine chance de queimar, Prof. Oak XP, Enfermeira Joy poções, Jessie &amp; James ouro...). Troque na aba Metas ou no 🤝 do início.</p>
      <p><b>💞 Laço:</b> cada partida salva na conta com o mesmo companheiro dá pontos de laço (mais se você vencer, capturar, ganhar insígnias e completar missões). O bônus cresce do Nv. 1 (ex.: +4% de dano) ao Nv. 10 (+13%). No Nv. 10 vocês ficam <b>❤️ Íntimos</b>: aparece um coração no seu peão e, de vez em quando (12% por rodada, até 2 vezes por batalha), ele entra na batalha com o Pokémon dele e usa um golpe especial — ataque, cura, aumento de Ataque, queda de Ataque do adversário ou uma condição. Não vale no Duelo, Copa e Competitivo.</p>
      <p><b>🏅 Insígnias no mapa:</b> as cidades mostram a insígnia do ginásio — colorida se você já tem, apagada se falta, e a <b>próxima mais perto</b> brilha com a distância. Toque numa insígnia da aba Metas para centralizar o mapa.</p>
      <p><b>🎮 Tipos de partida</b> (todos com versão Balanceada — todos começam com inicial — e versão Coleção — cada um leva seu time):</p>
      <p>🗺️ <b>Clássico:</b> insígnias, Liga e Campeão.</p>
      <p>⚔️ <b>Battle Royale:</b> sempre na <b>Arena Royale</b>, um mapa simétrico: cada um começa numa Base na borda, todos à mesma distância do Coliseu Central (Rosa na borda, Amarelo/lendários só perto do centro), com inicial no Nv. 12 e todos os Pokémon obedecendo. A partir da rodada 3 uma <b>tempestade</b> fecha o mapa em direção ao centro (🎯); quem fica dentro dela perde 20% do HP de cada Pokémon por rodada. Parar na casa de outro treinador = batalha obrigatória, e <b>perder o PvP elimina</b>. Perder para selvagem só volta para a cidade. Cada Centro Pokémon cura você uma vez, e não funciona dentro da tempestade. Ginásios fechados. Último de pé vence. Baús aparecem mais.</p>
      <p>🏰 <b>Conquista:</b> as 6 cidades de ginásio começam neutras. Vença o líder para dominar e escolha até 3 Pokémon (da equipe ou do PC) para ficar defendendo — eles saem do seu time. Outro jogador que atacar luta contra a guarnição (CPU); se vencer, toma a cidade e os seus defensores voltam para o seu PC machucados. Cada cidade rende ouro por rodada (50 × tier) e dá +10% nos golpes do tipo dela. A guarnição se recupera um pouco a cada rodada e cura quando você visita. Vence quem dominar todas — ou quem tiver mais cidades no turno 40.</p>
      <p><b>🗺️ Mapas:</b> <b>Kanto</b> (o clássico) ou <b>Expedição</b> (um mapa novo a cada partida). As rotas desenhadas são exatamente por onde dá para andar. Cada região tem um ambiente — mar, floresta, deserto, caverna, neve, vulcão — e os Pokémon de lá aparecem mais (ex.: mar → Água, caverna → Pedra).</p>
      <p><b>🧭 Caminhos escondidos:</b> casas com ícone exigem uma habilidade: 🌊 Surf (Água), 🌿 Cortar (Planta/Inseto), 🪨 Quebra-Pedra (Lutador/Pedra), 💡 Flash (Elétrico/Psíquico), ⛰️ Escalada (Terra/Dragão), 🔥 Queimar (Fogo), 🪶 Voar (Voador). Vale ter um Pokémon de pé desse tipo <b>ou</b> com um golpe desse tipo. Lá dentro os Pokémon são de tier maior.</p>
      <p><b>☁️ Clima:</b> muda a cada 3–5 rodadas. ☀️ Sol: Fogo +30%, Água −30%. 🌧️ Chuva: Água +30%, Fogo −30%. ⛈️ Tempestade: Elétrico +30%, paralisia 2×. 🌨️ Nevasca: Gelo +30%, quem não é Gelo perde HP. 🏜️ Areia: Pedra/Terra +20%, quem não é Pedra/Terra/Aço perde HP. 🌫️ Neblina: Fantasma/Psíquico/Sombrio +20% e Pokémon mais raros. O clima também muda quem aparece.</p>
      <p><b>🪙 Ouro da conta:</b> no fim de cada partida, 1/4 do ouro que sobrou vira ouro da conta. No modo Coleção você pode levar ouro da conta para a partida (o que sobrar volta no fim). Também serve no Mercado.</p>
      <p><b>🌾 Fazenda:</b> coloque Pokémon da Coleção soltos nos biomas: eles ganham XP com o tempo (até o Nv. 50, evoluem no caminho; do 50 ao 60 só batalhando ou com 🍬 Doce Raro da Oficina; bioma certo e felicidade alta rendem mais; limite diário), produzem recursos (🍓🫧🔥⛏️💠🌑🪶) e ficam felizes com carinho e Frutinhas. Visite amigos para curtir ❤️ e cuidar 🤝 (1 vez por dia cada). Vagas sobem com o nível da Fazenda; diamantes só compram decoração. 🏡 Casinha (grátis): seu companheiro equipado mora nela e cuida da Fazenda — felicidade cai 40% mais devagar, +20% de XP nos Pokémon do tipo dele e cada carinho dá +3 de laço. ♂/♀: os Pokémon agora têm sexo.</p>
      <p><b>🥚 Creche (na Fazenda):</b> um macho ♂ e uma fêmea ♀ da mesma família ou com um tipo em comum (ou Ditto com qualquer um) botam um ovo a cada 6 h (até 4 por dia, incubadora de 3). O filhote nasce no Nv. 5 na forma básica, herda 3 dos 4 potenciais dos pais (e a natureza, gastando 3 💠) e pode herdar o 2º golpe do pai. Mutações raras: ✨ shiny (1/150; 1/40 com pais shiny), 🌈 aura (1/40) e 💯 potencial máximo (1/80). Lendários e Míticos não fazem ovos.</p>
      <p><b>🔨 Oficina (na Fazenda):</b> transforme recursos em itens nas bancadas (levam horas; +1 bancada no Nv. 4 e no Nv. 7 da Fazenda). Receitas boas pedem recursos de vários biomas. Fabricar e entregar os 📋 Pedidos do dia sobem o Nível de Artesão (Aprendiz → Artesão → Mestre → Grão-Mestre), que libera Ultra/Rainbow Ball, Doce Raro, Amuleto de Incubação, Incenso Brilhante (shiny ×3 nos ovos), TM, Bola da Confiança e Master Ball (1 por semana) e decorações exclusivas.</p>
      <p><b>🛡️ Defesa (DEF):</b> cada espécie tem a Defesa oficial dos jogos (média de Defesa e Defesa Especial — ex.: Shuckle 230, Steelix 132, Snorlax 88, Alakazam 70, Caterpie 28). Ela não sobe com o nível: é a resistência da espécie. No dano, DEF 70 recebe o dano normal; DEF alta recebe menos (até −40%) e DEF baixa recebe mais (até +40%). Natureza, potencial (IV) e shiny (+5%) mexem um pouco na DEF; Megas têm +20%. Pokémon antigos ganharam um IV de DEF fixo.</p>
      <p><b>⚔️ Itens de batalha:</b> feitos na 🔨 Oficina e segurados por um Pokémon da Coleção (botão 🎒/💎 no card — 1 item por Pokémon: Megapedra <i>ou</i> item de batalha). 🐾 Garra Rápida (20% de chance de agir primeiro), 🎗️ Faixa de Foco (com HP cheio aguenta um golpe fatal com 1 HP, 1 vez por batalha), 🔷 Placa de Tipo (+20% nos golpes do tipo escolhido), 🍎 Restos (recupera 1/12 do HP por rodada) e 🎀 Faixa Escolhida (+25% de dano, mas só golpes de ataque). Restos e Faixa Escolhida: 1 por semana. O item não se gasta.</p>
      <p><b>✨ Habilidades:</b> cada espécie tem a habilidade real dos jogos (dados oficiais do PokeAPI) — a primeira dela que funciona no jogo de dado; cerca de 80% dos Pokémon têm uma. São 72, por exemplo: 😠 Intimidação, 🎈 Levitação, 🪨 Robustez, 🔥 Chama / 🌊 Torrente / 🌿 Supercrescimento / 🐝 Enxame (+50% com pouco HP), 💧 Absorve Água e ⚡ Absorve Volt (o golpe cura), 🌩️ Para-raios, 🐋 Gordura Espessa, 🐉 Multiescamas, ⚡ Estática e 🔥 Corpo Chamejante (quem bate pode ficar paralisado/queimado), 🦈 Pele Áspera (quem bate se machuca), 💪 Força Enorme, 😤 Coragem, 🎯 Técnico, 🍀 Sorte Grande (crítico no 🎲5 e 6), 🥊 Sem Guarda (ninguém erra), 💎 Corpo Puro (ataque não cai), 💉 Imunidade e 👀 Insônia (imune a condições), ♻️ Regenerador e 🌸 Cura Natural (ao trocar), 🏊 Nado Veloz e ☀️ Clorofila (velocidade ×2 no clima), 🔨 Quebra-Molde (ignora as habilidades de defesa) e, nos muito fortes, 🦥 Preguiça (Slaking) e 🐢 Início Lento (Regigigas). A habilidade aparece no card e no painel da batalha — toque para ler o que faz. Vale também para selvagens, treinadores e CPUs.</p>
      <p><b>🕊️ Soltar Pokémon:</b> no card da Coleção (✕), o Professor paga ouro pela raridade — 🪙 15 (comum) até 200 (raríssimo), 600–900 para Lendários/Míticos/Ultra Criaturas, ×4 se for ✨ shiny, um pouco mais quanto maior o nível. Ele vai para "↩️ Saíram da Coleção": para recuperar, devolve o mesmo ouro.</p>
      <p><b>🗼 Torre de Batalha:</b> no menu, escolha 3 Pokémon da Coleção (todos lutam no Nv. 50, com itens segurados e — com o 🔗 Bracelete — Mega Evolução), pague 🪙 2.000 e enfrente 7 treinadores seguidos; o 7º é o 👑 Mestre da Torre, com lendário e Mega. Perder acaba a sequência; ganhar os 7 completa a série e dá para entrar de novo continuando a sequência, contra adversários cada vez mais fortes. Vitórias dão 🏅 PB (Pontos de Batalha) para a 🛒 Loja PB: Doce Raro, TM, Garra Rápida, Faixa de Foco, Placas, Restos, Faixa Escolhida, Ultra Balls, Master Ball e Amuleto Lendário.</p>
      <p><b>🌿 Zona Safári:</b> no menu, pague 🪙 3.000 de entrada (até 3× por dia) e escolha a zona: 🌾 Planície, 🌊 Lago, 🌲 Floresta ou ⛰️ Montanha. Você tem 30 Safari Balls e 25 passos; ande pela grama até achar um Pokémon. Sem batalha: 🥎 jogue a bola, 🪨 pedra (mais fácil de capturar, mas ele pode fugir), 🍓 isca (fica mais tempo, mas é mais difícil) ou 🏃 fuja. Cada zona tem raros próprios (Chansey, Lapras, Dratini, Scyther, Riolu, Larvitar, Gible, Deino...) e shiny ×2. Capturados vão direto para a 📦 Coleção.</p>
      <p><b>🏡 Casa por dentro:</b> toque em 🚪 Entrar na casa. Compre móveis, papel de parede e piso com ouro na 🛒 Loja de móveis e arrume do seu jeito (✏️ Arrumar). Seu companheiro mora lá — 💬 Conversar 1× por dia dá laço (o dobro com 🔥 Lareira). Escolha um ⭐ Pokémon favorito para morar com você — 🎾 Brincar 1× por dia dá XP (o dobro com 🧸 Baú). Com um 🍳 Fogão, a cozinha libera pratos (🧊 Geladeira: 2 ao mesmo tempo).</p>
      <p><b>🍳 Comidas:</b> ingredientes vêm da 🌱 Horta (novas: Baga Sitrus, Lum e Starf) e do ❤️ Carinho (Miltank e Tauros dão 🥛 leite, Chansey e Togepi 🥚 ovo, Combee e Teddiursa 🍯 mel; Pokémon Normal, Voador, Inseto e Fada às vezes dão também). Pratos: 🍰 Bolo Brilhante (shiny ×2), 🥞 Panqueca do Potencial (selvagens com IV mínimo 12), 🍛 Curry de Tipo (golpes do tipo +15% e mais Pokémon dele), 🍮 Pudim da Amizade (laço em dobro) e 🥤 Vitamina Turbo (+30% de XP). Leve 1 por partida pela 🎒 Mochila: é comida quando a partida começa e vale a partida toda.</p>
      <p><b>🏵️ Amuleto Lendário:</b> feito na 🔨 Oficina (Grão-Mestre, 1 por semana) ou comprado na Loja PB da 🗼 Torre. Vale <b>1 semana</b>: ative na 🎒 Mochila da conta (ou leve na partida — ele ativa sozinho quando você passa do limite). Enquanto estiver ativo, não existe limite de lendários das casas Amarelas em nenhuma partida. Ativar outro soma +7 dias; o tempo corre mesmo sem jogar.</p>
      <p><b>☠️ Lendários Corrompidos:</b> Mewtwo Armadura (Psíquico/Aço), Mewtwo Sombrio (Psíquico/Sombrio) e Lugia Sombrio (Sombrio/Voador). Aparecem raramente nas casas Amarelas (contam no limite de lendários), nunca saem de ovos e <b>não existem shiny</b>.</p>
      <p><b>📦 Coleção compacta:</b> a Coleção abre em mini-cartões (nome, nível e selos). Toque no Pokémon para ver os status completos e as ações (favoritar, fazenda, pedras, apelido, soltar). O botão 🃏 Ver como cartas volta ao modo antigo.</p>
      <p><b>Pokébola ao lado do nome:</b> nos Pokémon selvagens (tabuleiro, batalha e Safari), a Pokébola <b>colorida</b> indica que você já capturou essa espécie; <b>cinza</b>, que ainda falta.</p>
      <p><b>⚡ Modo leve:</b> o botão ⚡ na partida desliga animações pesadas (pulsos das casas, auras, vagalumes, desfoque). Ele já liga sozinho em celulares mais fracos. Deixe ligado se o jogo travar.</p>
      <p><b>🏡 Casa (v61):</b> os móveis aparecem no tamanho da sprite (📏 ajuste o tamanho em ✏️ Arrumar). 🧱 Paredes (pacote de 10, até 80 pedaços, não contam no limite de móveis) criam cômodos. Toque na 🧊 Geladeira para ver pratos, colheita e consumíveis; na 📺 TV para ver o Ranking ou escolher música.</p>
      <p><b>🎵 Música:</b> no botão 🎵 (partida ou menu) cole um link de música ou playlist do YouTube: um mini player toca enquanto você joga (▁ minimiza, ✖ para). Os links ficam salvos no aparelho.</p>
      <p><b>🧭 Habilidades de campo:</b> antes de rolar o dado, Pokémon da sua equipe (de pé e que obedeçam) podem ajudar — 1 por turno, com recarga: 🌀 Teletransporte (Psíquico Nv.18+: vai a uma cidade já visitada · 8 turnos), 🌸 Aroma Doce (Grama/Fada Nv.12+: atrai um selvagem na casa 🌿 onde você está · 5), 💨 Vento a Favor (Voador Nv.12+: +2 casas · 4), 🌊 Surfar (Água Nv.15+: rola 2 vezes e fica com o maior · 5), ⛏️ Escavar (Terra/Pedra Nv.15+: acha um item · 7).</p>
      <p><b>🤝 Companheiro na batalha:</b> ele aparece ao seu lado. A partir do Laço Nv.5 pode ajudar raramente (3% a 7% por rodada, 1 vez); no Nv.10 (íntimo), 12% por rodada, até 2 vezes. Novos companheiros por mapa (missão "Capture Pokémon de tier 3+"): Elaine (Kanto), Leon (Expedição), Brendan (Arquipélago), Adaman (Terras de Fogo), Cynthia (Picos Gelados), Acerola (Mata Profunda).</p>
      <p><b>🎾 Bolas elementais:</b> +3 no próprio elemento — Flame (Fogo, Terra, Pedra), Aqua (Água, Gelo), Volt (Elétrico, Aço, Voador), Shadow (Fantasma, Sombrio, Veneno), Mystic (Psíquico, Fada, Dragão); +1 nos demais.</p>
      <p><b>🔄 Celular deitado:</b> gire o celular (ou toque em 🔄 para tela cheia deitada): o tabuleiro fica à esquerda, o painel à direita e a equipe embaixo do tabuleiro.</p>
      <p><b>🏟️ Ginásios de cada mapa:</b> Kanto (Brock, Misty, Lt. Surge, Erika, Blaine, Koga) · Expedição/Galar (Gordie, Nessa, Raihan, Milo, Kabu, Piers) · Arquipélago/Hoenn (Roxanne, Juan, Wattson, Winona, Flannery, Tate & Liza) · Terras de Fogo/Sinnoh (Roark, Crasher Wake, Volkner, Gardenia, Maylene, Fantina) · Picos Gelados/Unova (Clay, Brycen, Elesa, Cilan, Lenora, Roxie) · Mata Profunda/Kalos (Grant, Valerie, Clemont, Ramos, Korrina, Olympia).</p>
      <p><b>🗺️ Cada mapa tem a sua Liga:</b> Elite dos Quatro e Campeão diferentes (Kanto: Blue · Expedição: Leon · Arquipélago Coral: Brendan · Terras de Fogo: Turo · Picos Gelados: Cynthia · Mata Profunda: Calem). Os Pokémon da geração do mapa aparecem 3× mais, e cada mapa tem <b>lendários em destaque</b> que aparecem muito mais nas casas Amarelas e Raids de lá (e ficam raros nos outros mapas). Veja quais ao escolher o mapa.</p>
      <p><b>🕊️ Soltar vários / 🗑️ Jogar fora vários:</b> na Coleção, toque em "Soltar vários" e escolha os Pokémon; na Mochila, "Jogar fora vários". Favoritos, o time da Liga e quem está na Fazenda/Creche não podem ser soltos nem vendidos (tire de lá antes). O item segurado volta para a Mochila.</p>
      <p><b>🎒 Itens levados:</b> se você sair da partida (fora do Hardcore) ou ela for encerrada sem fim, o que você trouxe da Mochila e não gastou volta para a conta.</p>
      <p><b>🧬 Mutações da Creche:</b> ✨ Shiny (1/150; 1/40 com os pais shiny), 🌈 Aura (1/40), 💯 Potencial máximo (1/80), 💪 Potencial alto (1/30), 💿 Golpe herdado do pai (40%) e 🎲 Golpe raro (1/25). Aparecem no card do Pokémon.</p>
      <p><b>✨ Eevee:</b> evolui só com item — Água, Trovão, Fogo, Folha, Gelo, Sol (Espeon), Lua (Umbreon) e Brilhante (Sylveon).</p>
      <p><b>🏗️ Expansões da Fazenda:</b> use o ouro para comprar vagas extras de Pokémon, canteiros, bancada da Oficina, espaço de decoração e incubadora. Cada compra fica mais cara.</p>
      <p><b>🌾 Fazenda viva:</b> os enfeites se mexem (árvores e flores balançam, a roda-gigante gira, a fonte espirra água, a fogueira solta faíscas, a casinha solta fumaça, a lanterna acende à noite) e fazem um efeitinho quando você toca neles. De dia passam borboletas; à noite aparecem vagalumes.</p>
      <p><b>🖌️ Ateliê:</b> desenhe seus próprios enfeites em pixel art 16×16 (16 cores, lápis, balde, borracha, conta-gotas, espelho, virar e desfazer) — até 8 desenhos. Eles aparecem no 🎨 Decorar junto com os outros enfeites (dá para mover, virar e mudar o tamanho). Quem visita a sua Fazenda vê os desenhos; desenhos impróprios podem ser apagados pela moderação.</p>
      <p><b>🌱 Horta e 🏭 Construções (na Fazenda):</b> plante sementes com ouro (Trigo, Oran, Pecha, Razz, Abóbora — as melhores liberam com o nível da Fazenda), regue e colha horas depois. Mais canteiros a cada 2 níveis (até 8). Pokémon de Água na Fazenda regam sozinhos e os de Planta aceleram a horta; amigos que cuidam da sua Fazenda também regam. Construa o 🌀 Moinho (Nv. 3: trigo → farinha) e a 🍳 Cozinha (Nv. 5: Poffins e Torta); um Pokémon do tipo certo na Fazenda trabalha nelas e deixa tudo mais rápido. Poffins: 🍬 Oran (+felicidade), 🍑 Pecha (+XP nos Pokémon da Fazenda), 🍓 Razz (+laço do companheiro) e 🥧 Torta (+XP da Fazenda). Nada disso dá força em batalha.</p>
      <p><b>✏️ Editar decoração:</b> em Decorar, toque num enfeite para selecionar e arraste para mover; use ↔️ Virar, ➖/➕ tamanho, 📄 Copiar, 📦 Guardar e ↩️ Desfazer. Só vale depois de 💾 Salvar.</p>
      <p><b>🏅 Títulos de conquista:</b> em Minha conta → Títulos. Não se compram: se ganham completando a Pokédex (100, 300, todas), juntando shinies (10, 50), no pódio ou como campeão da Série A da Liga, vencendo o Campeão 10 vezes, registrando Megas (10, todas), com curtidas na Fazenda (50, 200) e chegando ao laço máximo com um companheiro (cada um tem um título exclusivo). Cada título tem um efeito animado e aparece no seu cartão, no peão e no cartão que os outros veem. Usa 1 por vez.</p>
      <p><b>🔴 Gigantamax:</b> funciona como a Mega e divide com ela o "1 por batalha" (ou Mega, ou Gigantamax). Precisa da <b>🔴 Pulseira Dynamax</b> (cai em 🔴 Raids Gigantamax, raríssima, ou na 🛒 Loja PB da 🗼 Torre por 350 PB; não pode ser trocada), de um Pokémon com o <b>✨ Fator Gigantamax</b> (🔴 no card) e de uma batalha com Megas/Gigantamax liberados. O botão "🔴 Gigantamax" não gasta a rodada: o Pokémon fica gigante por 3 rodadas (HP ×1,5 mantendo a %, golpes ×1,2) e volta ao normal no fim delas ou se sair de campo. O Fator vem de capturar o chefe de uma Raid Gigantamax, de selvagens raros (1%) ou da <b>🍲 Sopa Max</b>: cozinhe no 🍳 Fogão da casa com 3 🍄 Cogumelos Max (caem nas Raids Gigantamax) + leite, ovo, mel e Lum, e dê ao Pokémon pela Coleção (botão 🎒). Só os 34 Pokémon com forma Gigantamax nos jogos (Charizard, Pikachu, Snorlax, Gengar, Lapras, Eevee, Meowth, Machamp, Corviknight, Urshifu, Toxtricity...).</p>
      <p><b>💎 Mega Evolução:</b> precisa de 3 coisas — o <b>🔗 Bracelete Mega</b> (cai em 💎 Mega Raids, raríssimo, ou na 🛒 Loja PB da 🗼 Torre por 400 PB; não pode ser trocado), a <b>Megapedra</b> certa segurada pelo Pokémon (equipe na 🎒 Mochila da conta) e uma batalha onde as Megas estão liberadas: salas do modo 📦 Coleção com "💎 Megas liberadas" (inclusive o Treino com time) e a Liga das Séries B e A. Na batalha, o botão "💎 Mega Evoluir" não gasta a rodada e vale 1 vez por batalha; a forma Mega fica mais forte (e às vezes muda de tipo) até a batalha acabar. Megapedras saem na 🔨 Oficina (Grão-Mestre, 1 por semana): 10 💠 Fragmentos da pedra + recursos + ouro. Fragmentos caem nas 💎 Mega Raids (casas de Raid/Santuário: às vezes o chefe vem Mega) e em raros encontros com energia Mega nas casas Vermelhas (não dá para capturar — vença para ganhar fragmentos). Pedras e fragmentos podem ir ao 🏪 Mercado. A Megapedra é equipada <b>no Pokémon</b> (botão 💎 no card dele na Coleção, ou pela Mochila) e aparece no card de status dele. Na 📖 Pokédex, a aba "💎 Megas" mostra as 68 formas: 👁️ vista (enfrentou ou viu alguém usar) e ● registrada (você Mega Evoluiu o seu), normal e ✨ shiny.</p>
      <p><b>⚡ Eventos relâmpago:</b> de vez em quando surge um ícone numa casa de evento — 🎁 <b>Baú do Tesouro</b> (ouro e itens), 🔥 <b>Raid Relâmpago</b> ou ❔ <b>Pokémon Misterioso</b> (silhueta de um Pokémon mais forte, com mais chance de shiny). O ⏳ mostra quantas rodadas faltam para sumir; quem parar na casa primeiro ativa.</p>
      <p><b>📖 Pokédex:</b> mostra as 806 espécies com tier (cor da casa onde aparece), insígnias para obedecer, condições que os golpes causam e variações de golpe. Registra também os <b>shinies</b>: ✧ visto e ✨ capturado (filtro “✨ Shiny” e botão “Arte shiny”).</p>
      <p><b>💎 Loja de Diamantes:</b> só visual e conveniência — dado personalizado, cenário de batalha, cartão de treinador, efeito de vitória, +50 vagas na Coleção e apelidos para Pokémon. Ninguém fica mais forte por comprar.</p>
      <p><b>👀 Assistir:</b> durante a batalha de outro jogador, toque em “Assistir a batalha” (ou marque “Abrir sempre”) para ver os golpes, o banco de cada lado e a captura com a animação da Pokébola. Sem assistir, as capturas dos outros aparecem num cartãozinho no canto. Na ficha do treinador aparecem o PC e as últimas capturas.</p>
      <p><b>Trocas:</b> toque no peão ou no nome de outro treinador → 🤝 Propor troca. Dá para trocar Pokémon, itens e ouro (não vale no modo Competitivo). Pokémon recebido em troca precisa das insígnias para lutar.</p>
      <p><b>Raridade:</b> shiny é raríssimo (1 em 450). <b>⚡ Captura lendária:</b> lendários e míticos repelem a bola com o HP acima de 50%; abaixo disso rolam 2 dados e precisam de 14+ (Mítico 15+). A bola conta no máximo +2, HP baixo até +2 e condição +1 (teto +5) — com Ultra Ball e HP baixo é ~17%, com sono/paralisia ~28%. 1+1 sempre falha e, a cada erro, ele foge 65% das vezes. Só a Master Ball é garantida.</p>
      <p><b>Cada Pokémon é único:</b> além da natureza, nasce com <b>potencial (IV)</b> de 0 a 31 em HP, Ataque, Defesa e Velocidade (até ±8%) — veja as estrelas ★ no card — e com uma <b>variação de golpes</b>: o 2º golpe pode ser forte (140%, erra no 🎲1), pesado (170%, erra no 🎲1–2), de outro tipo (cobertura, ex.: Pikachu com Iron Tail) ou de suporte. Vale a pena capturar de novo atrás de um melhor!</p>
      <p><b>Natureza:</b> cada Pokémon nasce com uma das 25 naturezas dos jogos: +10% em um atributo (HP, Ataque, Defesa ou Velocidade) e −10% em outro. 5 são neutras. As de Defesa seguem os jogos: Bold, Impish, Calm, Careful, Relaxed, Sassy e Lax.</p>
      <p><b>Obediência:</b> Pokémon de casas 🌸 Rosa e 🟢 Verde obedecem sempre. 🔵 Azul precisa de 1 insígnia, 🔴 Vermelho de 2 e 🟡 Amarelo (lendários) de 3. O inicial e os capturados na <b>🤝 Bola da Confiança</b> obedecem sempre. Os que não obedecem aparecem com 🔒.</p>
      <p><b>🤝 Bola da Confiança:</b> raríssima (baús, eventos de casas altas, Raids e convites de viagem — não é vendida), com chance normal de captura. Quem for capturado nela confia em você e luta sem precisar de insígnias, até lendários — e continua assim na sua Coleção.</p>
      <p><b>🟡 Casas Amarelas:</b> cada mapa tem <b>3 ou 4 casas de encontro lendário</b>, espalhadas pelo fim do mapa. As cartas Amarelas (Santuário, Raids, Chuva de Estrelas) continuam iguais. <b>⚡ Limite:</b> cada jogador captura no máximo <b>4 lendários/míticos das casas Amarelas por partida</b>; depois disso ainda dá para lutar e ganhar XP, mas não capturar. Raids, eventos e Megas não entram nesse limite.</p>
      <p><b>⚔️ Golpes (v64):</b> cada Pokémon sabe <b>3 golpes</b> — o 1º é um golpe rápido do tipo dele; o 2º e o 3º variam de um indivíduo para outro. São ~580 golpes reais: ataques com efeitos (prioridade ⚡, recuo, crítico alto, hesitar…), golpes de condição (🌀 Thunder Wave, Will-O-Wisp, Toxic, Spore: só causam a condição) e <b>★ golpes exclusivos</b> da família (Volt Tackle, Blast Burn, Psystrike…). <b>💎 Na forma Mega</b> o Pokémon ganha um <b>4º golpe</b> (o exclusivo dele ou um golpe forte do novo tipo) até a batalha acabar. Pokémon antigos ganharam um 3º golpe fixo.</p>
      <p><b>💎 Mega e 🔴 Gigantamax selvagens:</b> não dá para capturar, mas vencer dá prêmios pela raridade da espécie: Mega → fragmentos e chance da própria Megapedra (2% a 12%) e, raríssimo, o 🔗 Bracelete; Gigantamax → 🍄 Cogumelos Max, chance de 🍲 Sopa Max e, raríssimo, a 🔴 Pulseira Dynamax. Mega Raids e Raids Gigantamax ficaram mais frequentes.</p>
      <p><b>🎯 Bolas de tipo:</b> Flame/Aqua/Volt/Shadow/Mystic dão +3 só contra os tipos delas (+1 nos outros) — o botão mostra o bônus real contra o Pokémon da batalha. Com 1 dado o máximo é 83% (o 🎲1 sempre falha); nos lendários o bônus da bola tem teto de +2. Na Raid, a bola de tipo só dá o bônus grande se o chefe for de um dos tipos dela.</p>
      <p><b>🤝 Duplas e Trios (v65):</b> na sala (ou no Treino com CPUs) escolha "Duplas" ou "Trios". O time vence junto (no limite de turnos, ganha o time com mais pontos somados). Aliados não se desafiam; dá para <b>passar até 2 itens por turno</b> para um aliado na mesma casa ou vizinha; quem se cura no Centro Pokémon cura também o aliado que está na mesma cidade; um aliado por perto pode <b>entrar na sua batalha</b> (1× por batalha, 35% por rodada); e cada um tem 1 <b>🎲 Dado de Apoio</b> por partida (rola 2 dados e fica com o maior).</p>
      <p><b>🏰 Guerra de Regiões:</b> Conquista em times — as cidades são do time, não dá para atacar a cidade de um aliado, e cada cidade a mais do time aumenta a renda de todos em +15%. Vence o time com mais cidades (ou que dominar todas).</p>
      <p><b>🐉 Raid em Grupo:</b> sem tabuleiro. Até 4 treinadores (ou com CPUs) entram cada um com 1 Pokémon da Coleção e um papel: ⚔️ Atacante (+20% de dano), 💚 Suporte (cura o aliado mais ferido toda rodada) ou 🌀 Controle (condições derrubam o chefe 2 níveis). O chefe tem 3 fases (75%, 50%, 25% do HP): fica mais forte e ataca mais alvos. Vencendo: ouro, Doce Raro, prêmios de Mega/Gigantamax, 🏅 MVP para quem causou mais dano e a captura (+8% de chance).</p>
      <p><b>🛡️ Guildas:</b> funde (🪙 5.000) ou entre numa guilda de até 8. Partidas, insígnias, capturas, vitórias, Torre e Raids somam Pontos de Guilda na semana (de segunda a domingo). A guilda campeã da semana passada resgata 20 💎 por membro.</p>
      <p><b>🤝 Torre em Dupla:</b> na Torre, escolha "Em Dupla" e um amigo: o time de defesa dele na Liga das Séries (ou os 3 mais fortes) luta junto com o seu, 6 contra 6. PB ×1,5, sequência e recorde próprios, e o amigo ganha 1 PB por vitória.</p>
      <p><b>🎒 Usar itens pela Mochila (v64d):</b> na 🎒 Mochila da conta, o botão verde usa o item direto num Pokémon da Coleção: ✨ pedras e itens de evolução (só aparecem os Pokémon que evoluem com ele), 🧬 Doce Genético, 🍬 Doce Raro, 🍲 Sopa Max e ⚔️ itens de batalha. <b>🏡 Casa:</b> toque no 🍳 Fogão para abrir a Cozinha; no ✏️ Arrumar, arraste os móveis, o companheiro e o favorito para onde quiser e salve.</p>
      <p><b>📊 Comparativo dos status:</b> no card do Pokémon, o risquinho branco em cada barra é como estaria um Pokémon <b>normal</b> da mesma espécie e nível (potencial médio e natureza neutra). Ao lado vem quanto ele está acima (verde) ou abaixo (vermelho) disso, e embaixo a média dos 4 status. Natureza, potencial (IVs), shiny e mutações da Creche mudam esse número.</p>
      <p><b>🧬 Doce Genético:</b> feito na 🍳 Cozinha (12 h) ou na 🔨 Oficina da Fazenda (Artesão), ou achado em eventos raros. Na ficha do Pokémon da Coleção (botão 🎒/✨) dá para dar o Doce: os IVs (HP, ATQ, DEF, VEL) são sorteados de novo — cada um tenta 2 vezes e fica o melhor, mas pode cair. Na mesma ficha: TM, itens de evolução, Megapedra, itens de batalha e Sopa Max.</p>
      <p><b>⏱️ Duração:</b> Treino e Online sempre terminam (30, 40, 45 ou 60 turnos). O "até o Campeão" ficou só no Offline, que não salva na conta.</p>
      <p><b>🌟 Míticos:</b> Mew, Celebi, Jirachi, Darkrai, Arceus e outros têm categoria própria. Não aparecem soltos como os lendários: só numa aparição mítica rara nas casas Amarelas (4%), em Raids e como prêmio (campeão da Série A). Nunca saem de ovos. 🌀 Ultracriaturas também ganharam rótulo.</p>
      <p><b>🎟️ Passe de Raid (v72):</b> cada 🐉 Raid em Grupo (pelo menu) gasta 1 passe de cada treinador. Todo dia (meia-noite de Brasília) você ganha 1 passe grátis. Para mais Raids no mesmo dia, compre o item Passe de Raid na tela da Raid (🪙 3.000 da conta, até 3 por dia) ou troque 30 PB na 🗼 Torre. As Raids que aparecem no tabuleiro não gastam passe.</p>
      <p><b>⚡ Boost (v75):</b> na Coleção, o botão ⚡ refina um Pokémon do +1 ao +10 (como o refino de equipamento dos MMORPGs). Cada nível dá mais HP, ATQ, DEF e VEL (+2% por nível até o +5; +10 = +25%) e usa Pedras de Evolução do <b>tipo principal</b> (Fogo → Pedra do Fogo, Água → Pedra da Água, Elétrico → Trovão, Planta/Inseto → Folha, Gelo → Gelo, Fada/Veneno/Normal → Lua, Lutador/Terra/Pedra → Sol, Aço/Dragão/Voador → Brilhante, Sombrio/Fantasma → Crepúsculo, Psíquico → Alvorada) + ouro. Até o +5 sempre dá certo. Do +6 ao +10 pode falhar (75%, 65%, 50%, 40%, 30%): perde o material e, do +8 em diante, volta 1 nível. O 🔮 Catalisador de Boost (🔨 Oficina ou 🍳 Cozinha da Fazenda) soma +10% cada, até 3 por tentativa. No Sem Restrição, cada nível de Boost custa +1 no orçamento.</p>
      <p><b>✨ Amuleto Shiny (v75):</b> agora é passivo de verdade: basta ter na Mochila da conta (não precisa levar). Vale nos selvagens do tabuleiro, Raids, Zona Safári e ovos da Creche: shiny 1 em 150 em vez de 1 em 450. Na partida aparece o selo ✨ Amuleto no seu nome.</p>
      <p><b>🏪 Mercado (v75):</b> dá para vender e comprar cartas do 🃏 Álbum (aba Vender → 🃏 Vender cartas, ou o botão na carta).</p>
      <p><b>🃏 Álbum de Cartas (v74):</b> colecione as cartas das coleções do TCG (a primeira é <b>Dragons Exalted</b>, 128 cartas). Um 📦 pacote custa 15 💎 e traz 10 cartas: 6 comuns, 3 incomuns e 1 rara — que pode sair Holo, EX ou, bem raro, Full Art. No tabuleiro, capturar um Pokémon que tem carta às vezes dá a carta dele (shiny dá mais chance) e insígnias também podem dar cartas (até 3 por partida). Prêmios: virar Campeão da Liga, vencer a 🏟️ Copa (com outros treinadores), fechar 7 duelos na 🗼 Torre e o pódio das Séries dão cartas especiais — as <b>Secretas</b> douradas só saem assim. Toque numa carta e arraste o dedo para ver o brilho. É só coleção: não muda nada nas batalhas.</p>
      <p><b>⚔️ Batalha (v74):</b> cada caixa de vida fica junto do seu Pokémon — a do adversário embaixo dele, a sua em cima do seu. O seu Pokémon aparece maior (está mais perto) e o do adversário menor (mais longe).</p>
      <p><b>📨 Convites (v73):</b> na sala, na guilda e no ⚔️ Duelo PVP tem o botão <b>📨 Convidar</b>. Escolha amigos ou membros da guilda (até 6) — eles recebem um aviso no canto da tela e, ao aceitar, vão direto para a sala, a guilda ou o duelo (sala com PIN deixa o convidado entrar sem senha). Para não virar spam: a mesma pessoa só pode ser convidada de novo depois de 1 minuto, no máximo 12 convites a cada 10 minutos, e o aviso some em 5 minutos. Recebendo muitos? Toque em 🔕 para silenciar por 30 minutos.</p>
      <p><b>🐾 Safari (v73):</b> os Pokémon de cada zona mudam todo dia (meia-noite de Brasília) e o mesmo Pokémon não aparece seguido. Quem leva time da Coleção não ganha inicial novo.</p>
      <p><b>🧸 Poké Doll (v72):</b> se um evento for roubar um item seu (ex.: Meowth Ladrão), o ladrão leva o Poké Doll no lugar — ele é gasto. Vende nas lojas das cidades e na Torre (2 por 6 PB); o que sobrar vai para a Mochila e dá para levar até 3 para a partida.</p>
      <p><b>🔓 Sem Restrição (v71):</b> no Treino (📦 Levar time da Coleção) ou numa sala do modo Coleção, ligue "Sem Restrição" e escolha o orçamento (100, 150 ou 250). Todos os seus Pokémon obedecem desde o início, mas o time precisa caber no orçamento: cada um custa pela raridade + nível/5 (comum 4 · incomum 8 · raro 14 · muito raro 24 · lendário 70 · mítico 75; +6 se segura Megapedra, +4 com Fator Gigantamax). O mapa acompanha a força da sala: selvagens e treinadores sobem de nível, Líderes vêm com 4 a 6 Pokémon e Elite/Campeão com 6 e uma Mega. Quem tem o time mais fraco ganha 💪 +1 no dado de captura e +20% de ouro nas vitórias. XP e ouro da conta valem 70%, mas cada Líder (+3), membro da Elite (+5) e o Campeão (+15) dão PB da 🗼 Torre.</p>
      <p><b>🤝 Modo equipe (v70):</b> 🎖️ a insígnia que um conquista vale para o time todo (no placar conta uma vez). 🤝 <b>Batalha em dupla:</b> se o aliado estiver <b>na mesma casa</b> quando você enfrenta Ginásio, Elite, Campeão, Raid ou um lendário, o Pokémon da frente dele luta ao seu lado e ataca toda rodada (às vezes o inimigo acerta ele; ele não derruba o selvagem que você quer capturar). 🛡️ Aliado a 1 casa pode entrar 1× na batalha. 💗 <b>Pulso de Cura</b> (Chansey, Blissey, Audino, Clefable, Togekiss, Comfey, Hatterene…, Nv.12+): antes de rolar, cura 50% da equipe dos aliados a até 3 casas (recarga 6 turnos). No placar dos times aparece a quantas casas está cada aliado.</p>
      <p><b>🎨 Batalha (v70):</b> toque num Pokémon do banco (embaixo dos golpes) para trocar. 💎 Mega / 🔴 Gigantamax ficam à esquerda dos golpes; à direita fica o golpe novo que a forma libera (o da Mega ou o golpe G-Max) — antes de evoluir ele aparece bloqueado 🔒. Como é 1 Mega OU 1 Gigantamax por batalha, um espaço basta.</p>
      <p><b>⚔️ Duelo PVP (v69):</b> no menu, ⚔️ Duelo PVP → "📣 Chamar todos para um duelo". Todo mundo online recebe um aviso no canto da tela por 3 minutos; o primeiro que tocar em ⚔️ Aceitar duela com você. O time é escolhido sozinho (o que você salvou em ✏️ Escolher o time, ou os 6 mais fortes, Nv. máx 50). Você pode continuar jogando enquanto espera. Vale Elo. Ao terminar, cada um volta para onde estava. Não dá para aceitar no meio da sua vez numa partida (jogue primeiro) nem durante uma partida offline. Sua partida do tabuleiro continua correndo enquanto você duela.</p>
      <p><b>📦 Limites (v68):</b> cada item da Mochila da conta e cada recurso/produto da 🌾 Fazenda guarda até 999 (antes 99). Recurso que passa do limite na Fazenda se perde — colete antes.</p>
      <p><b>💎🔴 Mega/Gigantamax por modo (v67):</b> 📦 Coleção (Treino/Online), 🏟️ Copa e ⚔️ Duelo — o criador da sala escolhe "Mega e Gigantamax liberados"; ⚔️ Torneio — escolha "Com Mega e Gigantamax" antes de procurar (só encontra quem escolheu igual); 🗼 Torre — sempre; ⚽ Liga das Séries — Séries A e B. Precisa do 🔗 Bracelete + Megapedra segurada (Mega) ou da 🔴 Pulseira + Pokémon com o Fator (Gigantamax); 1 dos dois por batalha.</p>
      <p><b>🍬 Rare Candy e 🪙 ouro (v66):</b> o Rare Candy ficou mais raro; os que sobram no fim da partida vão para a 🎒 Mochila da conta (os comprados na loja da cidade não vão) e dá para dar vários de uma vez — na partida e na Coleção (ficha ✨/🎒 do Pokémon ou Mochila). No fim da partida, 1/4 do ouro que sobrou vai para o ouro da conta (até 🪙 4.000, mais insígnias e vitória); partida encerrada antes do fim também paga. Na 💎 Loja, +50 vagas na Coleção pode ser comprado várias vezes (até 1.300).</p>
      <p><b>📱 Mapa no celular (v65d):</b> arraste com um dedo (pode começar em cima de uma casa ou peão), afaste/aproxime com dois dedos, ◎ centraliza no seu peão e ⤢ mostra o mapa inteiro. O mapa passa um pouco da borda para as casas da beirada saírem de trás dos botões.</p>
      <p><b>🗺️ Mapas:</b> Kanto, Expedição (novo a cada partida), 🏝️ Arquipélago Coral, 🌋 Terras de Fogo, 🏔️ Picos Gelados, 🌳 Mata Profunda e os mapas criados no painel admin. Os mapas temáticos e a Expedição têm o tamanho de Kanto (ou mais), cheios de bifurcações e voltas, com o ambiente do tema dominando e áreas escondidas no mar, na lava, nos picos ou na mata fechada.</p>
      <p><b>⚽ Liga das Séries:</b> Série D → C → B → A, uma temporada por mês. Inscreva 6 Pokémon como time de defesa; desafie quem está na sua série (até 5 ataques por dia) num duelo contra a defesa dele — ninguém precisa estar online. Vitória no ataque +3, defesa segurada +1. Cada série tem 20 times — dê nome e escudo ao seu. Os 4 primeiros sobem e os 4 últimos caem; 1º e 2º ganham troféu (🏆 Sala de Troféus) e um prêmio especial da série, o pódio ganha 💎 e o campeão da Série A ganha um Mítico.</p>
      <p><b>🎒 Mochila da conta:</b> no fim de cada partida salva, Pokébolas, Amuleto Shiny e TM que sobraram vão para a Mochila da conta (menu inicial). Poções, Revive, X Attack, doces e pedras são só da partida. No modo 📦 Coleção dá para levar até 20 Pokébolas (Master Ball 1), 1 Amuleto e 3 TM. Itens da Mochila também podem ser vendidos no 🏪 Mercado.</p>
      <p><b>💿 TM:</b> item raro (Raids e eventos de casas altas, nunca vendido nas lojas). Troca o 2º ou o 3º golpe (você escolhe) por um golpe dos tipos dele — são ~580 golpes reais no jogo. Use na partida ou na Mochila da conta.</p>
      <p><b>🧬 Transformar (Ditto e Mew):</b> o golpe Transformar copia o Pokémon adversário (tipos, atributos e golpes; o HP fica na mesma proporção). Durante a batalha dá para voltar à forma, guardar a forma (até 3) e usar uma forma guardada. Ditto shiny transformado bate 10% mais forte. Ao fim da batalha ele volta à forma original.</p>
      <p><b>✨ Amuleto Shiny:</b> não é mais vendido nas cidades — vem de Raids lendárias e eventos raros.</p>
      <p><b>👑 Battle Royale:</b> selvagens comuns (até casas Azuis) aparecem perto do nível do seu Pokémon mais forte. Lendários e casas Vermelhas continuam fortes.</p>
      <p><b>✨ Shiny:</b> além da cor rara, é mais forte: +15% de HP e Ataque e +10% de Velocidade.</p>
      <p><b>👴 Ajuda do Professor:</b> a cada 4 rodadas, quem tem menos Pokémon (pelo menos 2 a menos que o líder) ganha um Pokémon da região, Great Balls e Potions. Se também estiver 2+ insígnias atrás, ganha uma <b>Insígnia de Incentivo</b> (uma vez por partida).</p>
      <p><b>☠️ Hardcore</b> (opção em qualquer modo): se toda a sua equipe for derrotada, você está fora da partida e perde tudo o que ganhou nela — capturas, níveis, ouro e até o ouro que trouxe da conta. Quem sobrevive até o fim ganha o dobro de ouro da conta. Sair da partida também conta como cair.</p>
      <p><b>🙋 Entrar no meio / 🚫 Remover:</b> nas salas online (menos Battle Royale e Competitivo) dá para entrar numa partida em andamento pela lista de salas: o novato começa na cidade inicial com o inicial perto do nível da mesa e uma ajuda de ouro. O anfitrião pode remover um jogador na hora pela aba Jogadores (🚫), sem esperar a CPU.</p>
      <p><b>🏆 Liga Ranqueada:</b> Competitivo e Duelo ranqueado valem Pontos de Liga (PL). Bronze, Prata, Ouro, Platina e Diamante têm as divisões III, II e I; depois vêm Mestre e Grão-Mestre. 100 PL sobe de divisão; abaixo de 0 cai (depois de subir você tem 3 partidas de proteção). Temporada nova todo mês, com 💎 pela melhor divisão.</p>
      <p><b>🗺️ Convite de viagem:</b> carta de evento que pede para visitar uma cidade onde você ainda não foi em até 6 rodadas. Chegando lá: ouro, Ultra Balls e Rare Candy (ou, com muita sorte, uma Bola da Confiança).</p>
      <p><b>Prêmios de insígnia:</b> 1ª kit de bolas e poções · 2ª ovo tier 2 · 3ª ovo tier 3 + Ultra Balls · 4ª ovo tier 4 + Rare Candy · 5ª kit de elite · 6ª ovo lendário + Master Ball.</p>
      <p><b>Equipe cheia:</b> com 6 Pokémon na equipe, novas capturas e ovos vão direto para o PC (abra o PC numa cidade para trocar).</p>
      <p><b>Captura:</b> jogue a Pokébola no selvagem. Precisa tirar no dado: Rosa 3+, Verde 4+, Azul 5+, Vermelho 6+, Lendário 7+ (shiny +1). Bônus: bola (+1 a +3), HP do selvagem abaixo de 50% (+1) ou 25% (+2), seu Pokémon 5+ níveis acima (+1). 🎲1 sempre falha e ele pode fugir. Derrotar (desmaiar) não captura!</p>
      <p><b>Shiny:</b> 1 em 40 (1 em 8 para o Pokémon do Dia; Amuleto Shiny triplica). Shinies têm +10% de status, valem mais XP e pontos.</p>
      <p><b>XP:</b> quem derrota ganha tudo, quem participou 60% e o resto da equipe 40%. Vencer Pokémon muito mais fracos rende pouco. Evolução como nos jogos: por nível, ou com o item certo (veja abaixo).</p>
      <p><b>📖 Pokédex completa (Gen 1–9):</b> 1.025 Pokémon + formas regionais (Alola, Galar, Hisui, Paldea) e de batalha (Rotom, Deoxys, Therian, Origem, Kyurem, Necrozma, Calyrex, Urshifu, Lycanroc, Oricorio...), cada uma com tipo, status e habilidade próprios. Fêmeas têm sprite própria quando existe, e alguns Pokémon (Vivillon, Unown, Alcremie, Minior, Furfrou, Flabébé, Pikachu de boné...) nascem com uma variação visual para colecionar.</p>
      <p><b>✨ Evoluções e itens:</b> cada Pokémon evolui do jeito dos jogos — nível, 🔥💧⚡🍃🌙☀️❄️✨🌆🌅 Pedras, itens de troca (Revestimento Metálico, Pedra do Rei, Escama de Dragão, Protetor...), 🔗 Cabo de Conexão (quem evoluía por troca: Kadabra, Machoke, Graveler, Haunter...), sexo (Gallade ♂, Froslass ♀), dia/noite (Espeon/Umbreon, horário de Brasília) e itens da Gen 8–9 (Maçãs, Bule Rachado, Pergaminhos, Armaduras...). Use o item na 🎒 Mochila da partida ou na Coleção (botão ✨/🎒 do Pokémon). Pedras são vendidas nas cidades Azuis+, itens de troca nas Vermelhas+ e os da Gen 8–9 nas Amarelas; também caem em eventos do tabuleiro. Sobras ficam na Mochila da conta (leve até 3 de cada). A antiga Pedra Evolutiva virou rara e evolui qualquer um.</p>
      <p><b>PvP:</b> parou na mesma casa de outro treinador? Desafie! Quem perde paga 15% do ouro.</p>
      <p><b>Derrota:</b> se a equipe inteira desmaiar, você volta à última cidade, perde 10% do ouro e a equipe é curada.</p>
      <p><b>Online:</b> todos os dados são rolados no servidor. Se alguém sumir por 90s, os outros podem deixar uma CPU jogar a vez dele.</p>
    </div>`, { wide: true });
}

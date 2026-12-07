// 🃏 v74 — Álbum de Cartas: coleções, pacotes com animação de abrir e cartas com brilho (holo, EX, Full Art, Secreta).
// Só coleção (nada de força no jogo). Imagens no GitHub Pages (cardUrl). Na conta: stats.tcg (ver shared/data/tcg.js).
import { api } from '../api.js';
import { esc, toast, openModal, closeModal, setModalBody, bindActions } from './dom.js';
import { cardUrl } from '../config.js';
import { TCG_SETS, TCG_SET_LIST, TCG_PACK_PRICE, RARITY, KIND, countsOf, setProgress, cardOf, pad3, PRIZE_ONLY } from '../../shared/data/tcg.js';
import { confetti } from './fx.js';

const HOLO = r => RARITY[r]?.holo || '';
const lite = () => document.documentElement.classList.contains('lite') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Carta (grande ou miniatura) com a camada de brilho certa para a raridade. */
export function cardHtml(set, c, { thumb = false, cls = '' } = {}) {
  const h = HOLO(c.r);
  return `<div class="tcg-card ${h ? 'holo h-' + h : ''} ${thumb ? 'thumb' : ''} ${cls}" data-r="${c.r}">
    <img src="${cardUrl(set, c.n, thumb)}" alt="${esc(c.name)}" loading="lazy" decoding="async" draggable="false" onerror="this.parentNode.classList.add('noimg')">
    <span class="tcg-fallback"><b>${esc(c.name)}</b><small>${pad3(c.n)} · ${esc(RARITY[c.r].name)}</small></span>
    ${h ? '<i class="tcg-shine"></i><i class="tcg-glare"></i>' : ''}</div>`;
}

/** Fileira de miniaturas (resultado da partida, prêmios). list = [[set, n], ...] */
export function cardStripHtml(list) {
  if (!list?.length) return '';
  return `<div class="tcg-strip">${list.map(([set, n]) => { const c = cardOf(set, n); return c ? `<div class="tcg-strip-i" title="${esc(c.name)} · ${esc(RARITY[c.r].name)}">${cardHtml(set, c, { thumb: true })}</div>` : ''; }).join('')}</div>`;
}

/** Inclinação 3D + brilho seguindo o dedo/mouse. */
function bindTilt(el) {
  if (!el || lite()) return;
  const move = e => {
    const r = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`); el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    el.style.setProperty('--rx', `${((x - 0.5) * 26).toFixed(1)}deg`); el.style.setProperty('--ry', `${((0.5 - y) * 26).toFixed(1)}deg`);
    el.style.setProperty('--pos', `${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%`);
    el.classList.add('touching');
  };
  const leave = () => { el.classList.remove('touching'); ['--rx', '--ry'].forEach(k => el.style.setProperty(k, '0deg')); };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerdown', move);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
}

// ---------------------------------------------------------------- detalhe de uma carta
function openCard(set, n, counts, list, profile = null) {
  const S = TCG_SETS[set];
  let idx = list.indexOf(n);
  const view = () => {
    const c = cardOf(set, list[idx]);
    const i = S.cards.findIndex(x => x.n === c.n);
    return `<div class="tcg-detail">
      <div class="tcg-stage">${cardHtml(set, c, { cls: 'big' })}</div>
      <div class="tcg-info">
        <h3 style="margin:0">${esc(c.name)}</h3>
        <div class="small muted">${esc(S.name)} · ${c.n > S.total ? `${c.n}/${S.total} (secreta)` : `${pad3(c.n)}/${S.total}`}</div>
        <div class="row wrap" style="gap:4px;margin:6px 0"><span class="chip tcg-r r-${c.r}">${RARITY[c.r].icon} ${esc(RARITY[c.r].name)}</span><span class="chip">${KIND[c.k]}</span>${PRIZE_ONLY.includes(c.r) ? '<span class="chip gold">🏆 só prêmio</span>' : ''}</div>
        <div class="small">Você tem <b>${counts[i]}</b> ${counts[i] === 1 ? 'cópia' : 'cópias'}.</div>
        <p class="tiny muted">Toque e arraste na carta para ver o brilho.</p>
        ${profile ? '<button class="btn sm" data-act="sell" style="margin-bottom:6px">🏷️ Vender no Mercado</button>' : ''}
        <div class="row" style="gap:6px"><button class="btn sm" data-act="prev" ${idx > 0 ? '' : 'disabled'}>◀</button><span class="tiny muted" style="align-self:center">${idx + 1}/${list.length}</span><button class="btn sm" data-act="next" ${idx < list.length - 1 ? '' : 'disabled'}>▶</button></div>
      </div></div>`;
  };
  const ov = openModal('tcg-card', '🃏 Carta', view(), { wide: true });
  const redraw = () => { setModalBody('tcg-card', view()); bindTilt(ov.querySelector('.tcg-card.big')); };
  bindTilt(ov.querySelector('.tcg-card.big'));
  bindActions(ov, { sell: async () => { const { openMarket } = await import('./market.js'); closeModal('tcg-card'); closeModal('album'); openMarket(profile, null, { tab: 'sell', sellKind: 'cards', card: { set, n: list[idx] } }); }, prev: () => { if (idx > 0) { idx--; redraw(); } }, next: () => { if (idx < list.length - 1) { idx++; redraw(); } } });
}

// ---------------------------------------------------------------- abrir pacote
function packOpening(set, pull, before, onDone) {
  const S = TCG_SETS[set];
  // pré-carrega as imagens grandes enquanto o pacote treme
  for (const [, n] of pull) { const im = new Image(); im.src = cardUrl(set, n); }
  const seen = new Set();
  const isNew = n => { const i = S.cards.findIndex(c => c.n === n); if (before[i] === 0 && !seen.has(n)) { seen.add(n); return true; } return false; };
  const cards = pull.map(([, n]) => ({ c: cardOf(set, n), fresh: isNew(n) }));
  let step = -1; // -1 = pacote fechado
  const ov = openModal('tcg-pack', `📦 Pacote ${S.name}`, '', { wide: true, closable: false });
  const box = ov.querySelector('.modal');
  box.classList.add('tcg-pack-modal');
  const packHtml = () => `<div class="tcg-pack-stage"><button class="tcg-pack" data-act="tear" aria-label="Abrir o pacote">
      <span class="tp-top"></span><span class="tp-body"><span class="tp-emoji">${S.emoji}</span><b>${esc(S.name)}</b><small>${esc(S.series)} · ${S.code}</small><small>${pull.length} cartas</small></span>
    </button><p class="small muted center">Toque no pacote para rasgar!</p></div>`;
  const revealHtml = () => {
    const cur = cards[step];
    const big = cur.c.r !== 'C' && cur.c.r !== 'U';
    return `<div class="tcg-reveal">
      <div class="tcg-left">${cards.length - step - 1} restantes</div>
      <button class="tcg-flip ${big ? 'rare r-' + cur.c.r : ''}" data-act="next" aria-label="Próxima carta">
        <span class="tcg-back"></span>${cardHtml(set, cur.c, { cls: 'front' })}
        ${cur.fresh ? '<span class="tcg-new">NOVA!</span>' : ''}
      </button>
      <div class="small center"><b>${esc(cur.c.name)}</b> · <span class="tcg-r r-${cur.c.r}">${RARITY[cur.c.r].icon} ${esc(RARITY[cur.c.r].name)}</span></div>
      <p class="tiny muted center">Toque para a próxima</p></div>`;
  };
  const summaryHtml = () => `<div class="tcg-sum">${cards.map(x => `<div class="tcg-sum-i">${cardHtml(set, x.c, { thumb: true })}${x.fresh ? '<span class="tcg-new sm">NOVA</span>' : ''}</div>`).join('')}</div>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn primary grow" data-act="again">📦 Abrir outro (${TCG_PACK_PRICE} 💎)</button><button class="btn grow" data-act="close">📖 Ver no Álbum</button></div>`;
  const draw = () => {
    setModalBody('tcg-pack', step < 0 ? packHtml() : step < cards.length ? revealHtml() : summaryHtml());
    const flip = ov.querySelector('.tcg-flip');
    if (flip) {
      requestAnimationFrame(() => requestAnimationFrame(() => flip.classList.add('open')));
      const r = cards[step].c.r;
      if (['EX', 'UR', 'SR'].includes(r)) setTimeout(() => confetti(r === 'SR' ? 140 : r === 'UR' ? 100 : 50), 450);
      bindTilt(flip.querySelector('.tcg-card'));
    }
  };
  draw();
  bindActions(ov, {
    tear: () => {
      const p = ov.querySelector('.tcg-pack');
      if (!p || p.classList.contains('torn')) return;
      p.classList.add('torn');
      setTimeout(() => { step = 0; draw(); }, lite() ? 50 : 700);
    },
    next: () => { step++; draw(); },
    again: () => { closeModal('tcg-pack'); onDone('again'); },
    close: () => { closeModal('tcg-pack'); onDone('close'); }
  });
}

// ---------------------------------------------------------------- álbum
export function openAlbum(profile, onProfile) {
  let setId = TCG_SET_LIST[0].id, filter = 'all', busy = false;
  let tcg = { ...(profile?.stats?.tcg || {}) }, diamonds = profile?.diamonds || 0;
  const view = () => {
    const S = TCG_SETS[setId];
    const counts = countsOf(tcg, setId);
    const pr = setProgress(tcg, setId);
    const pct = Math.round(pr.have / pr.total * 100);
    const show = S.cards.map((c, i) => ({ c, have: counts[i] })).filter(x => filter === 'all' || (filter === 'have' ? x.have : filter === 'miss' ? !x.have : RARITY[x.c.r].order >= 3));
    return `<div class="tcg-top">
        <div class="tcg-sets">${TCG_SET_LIST.map(s => { const p = setProgress(tcg, s.id); return `<button class="btn sm ${s.id === setId ? 'primary' : ''}" data-act="set" data-id="${s.id}">${s.emoji} ${esc(s.name)} <span class="tiny">${p.have}/${p.total}</span></button>`; }).join('')}</div>
        <span class="chip gold">💎 ${diamonds}</span></div>
      <div class="tcg-head"><div class="grow"><b>${S.emoji} ${esc(S.name)}</b> <span class="tiny muted">${esc(S.series)} · ${S.code} · ${S.year}</span>
        <div class="tcg-bar"><i style="width:${pct}%"></i></div><div class="tiny muted">${pr.have} de ${pr.total} cartas (${pct}%) · ${pr.copies} no total</div></div>
        <button class="btn primary" data-act="buy" ${busy ? 'disabled' : ''}>📦 Abrir pacote<br><small>${TCG_PACK_PRICE} 💎 · 10 cartas</small></button></div>
      <details class="hub-info"><summary>ℹ️ Como ganhar cartas</summary><div class="tiny muted">
        📦 <b>Pacote</b> (${TCG_PACK_PRICE} 💎): 6 comuns, 3 incomuns e 1 rara — a rara pode virar Holo, EX ou, bem raro, Full Art.<br>
        🎲 <b>No tabuleiro</b>: capturar um Pokémon que tem carta às vezes dá a carta dele (shiny dá mais chance); insígnias também podem dar uma carta.<br>
        🏆 <b>Prêmios</b>: virar Campeão da Liga numa partida, vencer a 🏟️ Copa, fechar uma série de 7 na 🗼 Torre e o pódio das Séries dão cartas especiais. As <b>Secretas</b> (douradas) só saem assim.<br>
        As cartas são só coleção: não mudam nada nas batalhas.</div></details>
      <div class="tabs" style="margin:6px 0">${[['all', 'Todas'], ['have', 'Tenho'], ['miss', 'Faltam'], ['rare', '✨ Raras']].map(([k, l]) => `<button class="btn sm ${filter === k ? 'primary' : ''}" data-act="filter" data-f="${k}">${l}</button>`).join('')}</div>
      <div class="tcg-grid">${show.map(({ c, have }) => have
        ? `<button class="tcg-slot has" data-act="card" data-n="${c.n}">${cardHtml(setId, c, { thumb: true })}${have > 1 ? `<span class="tcg-qty">×${have}</span>` : ''}</button>`
        : `<div class="tcg-slot miss"><span class="tcg-num">${pad3(c.n)}</span><span class="tcg-nm">${esc(c.name)}</span><span class="tcg-rr r-${c.r}">${RARITY[c.r].icon}</span></div>`).join('')}</div>`;
  };
  const ov = openModal('album', '🃏 Álbum de Cartas', view(), { wide: true });
  const redraw = () => setModalBody('album', view());
  const buy = async () => {
    if (busy) return;
    if (diamonds < TCG_PACK_PRICE) return toast(`Precisa de ${TCG_PACK_PRICE} 💎. Ganhe 💎 na Copa, nas Guildas e nas Séries.`, 'bad');
    busy = true; redraw();
    try {
      const before = countsOf(tcg, setId);
      const r = await api('profile', { op: 'tcg_open', set: setId });
      tcg = r.tcg; diamonds = r.diamonds;
      if (profile) { profile.stats = { ...(profile.stats || {}), tcg }; profile.diamonds = diamonds; onProfile?.(profile); }
      busy = false; redraw();
      packOpening(setId, r.pull, before, what => { redraw(); if (what === 'again') buy(); });
    } catch (e) { busy = false; redraw(); toast(e.message, 'bad'); }
  };
  bindActions(ov, {
    set: d => { setId = d.id; redraw(); },
    filter: d => { filter = d.f; redraw(); },
    buy,
    card: d => {
      const counts = countsOf(tcg, setId);
      const owned = TCG_SETS[setId].cards.filter((c, i) => counts[i] > 0).map(c => c.n);
      openCard(setId, Number(d.n), counts, owned, profile ? { ...profile, stats: { ...(profile.stats || {}), tcg } } : null);
    }
  });
}

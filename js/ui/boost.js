// ⚡ v75 — Boost (refino): +1 até +10 num Pokémon da Coleção, com Pedras do tipo principal + ouro.
import { api } from '../api.js';
import { esc, toast, openModal, closeModal, setModalBody, bindActions } from './dom.js';
import { monSprite, itemUrl } from '../config.js';
import { getSpecies } from '../../shared/data/pokemon.js';
import { ITEMS } from '../../shared/data/items.js';
import { BOOST_MAX, BOOST_PCT, BOOST_SAFE, CATALYST_ID, CATALYST_MAX, CATALYST_BONUS, boostOf, boostCost, boostChance } from '../../shared/data/boost.js';
import { confetti } from './fx.js';

/** Selo "+N" (vazio se 0). */
export const boostTag = m => (boostOf(m) ? `<span class="bst-tag b${Math.min(10, boostOf(m))}">+${boostOf(m)}</span>` : '');

export function openBoost(profile, uid, onDone) {
  let cats = 0, busy = false, last = null;
  const view = () => {
    const m = (profile.vault || []).find(x => x.uid === uid);
    if (!m) return '<p class="muted">Pokémon não encontrado.</p>';
    const sp = getSpecies(m.sp);
    const b = boostOf(m);
    const c = boostCost(b, sp.types);
    const bag = profile.stats?.bag || {};
    const gold = profile.gold || 0;
    const haveSt = c ? bag[c.stone] || 0 : 0, haveCat = bag[CATALYST_ID] || 0;
    if (c && cats > Math.min(CATALYST_MAX, haveCat)) cats = Math.min(CATALYST_MAX, haveCat);
    const chance = c ? boostChance(c.to, c.risky ? cats : 0) : 0;
    const can = c && haveSt >= c.stones && gold >= c.gold && !busy;
    return `<div class="bst">
      <div class="bst-stage ${last ? (last.ok ? 'ok' : 'fail') : ''}">
        <img class="bst-mon" src="${monSprite(m)}" alt="">
        <div class="bst-lv">+${b}</div>
        ${last ? `<div class="bst-res">${last.ok ? `✨ SUCESSO! +${last.to}` : last.to < last.from ? `💥 Falhou… voltou para +${last.to}` : '💥 Falhou…'}</div>` : ''}
      </div>
      <div class="bst-info">
        <b>${esc(m.nick || sp.name)}</b> ${m.shiny ? '✨' : ''} <span class="tiny muted">Nv.${m.lvl}</span>
        <div class="bst-bar">${Array.from({ length: BOOST_MAX }, (_, i) => `<i class="${i < b ? 'on' : ''} ${i >= BOOST_SAFE ? 'risk' : ''}" title="+${i + 1}: +${BOOST_PCT[i + 1]}%"></i>`).join('')}</div>
        <div class="small">Bônus atual: <b>+${BOOST_PCT[b]}%</b> em HP, ATQ, DEF e VEL${c ? ` · próximo: <b>+${BOOST_PCT[c.to]}%</b>` : ''}</div>
        ${c ? `<div class="bst-cost">
            <div class="bst-ci ${haveSt >= c.stones ? '' : 'miss'}"><img src="${itemUrl(c.stone)}" alt=""><span>${c.stones}x ${esc(ITEMS[c.stone].name)}<br><small>você tem ${haveSt} · tipo ${esc(sp.types[0])}</small></span></div>
            <div class="bst-ci ${gold >= c.gold ? '' : 'miss'}"><span class="bst-ic">🪙</span><span>${c.gold} ouro<br><small>você tem ${gold}</small></span></div>
          </div>
          ${c.risky ? `<div class="bst-cat"><img src="${itemUrl(CATALYST_ID)}" alt="" onerror="this.replaceWith(document.createTextNode('🔮'))"><div class="grow small"><b>🔮 Catalisador</b> (+${Math.round(CATALYST_BONUS * 100)}% cada) · você tem ${haveCat}</div>
              <div class="row" style="gap:4px">${Array.from({ length: CATALYST_MAX + 1 }, (_, k) => `<button class="btn sm ${cats === k ? 'primary' : ''}" data-act="cat" data-k="${k}" ${k > haveCat ? 'disabled' : ''}>${k}</button>`).join('')}</div></div>` : ''}
          <div class="bst-chance ${c.risky ? 'risk' : ''}">Chance de dar certo: <b>${Math.round(chance * 100)}%</b>${c.risky ? (c.drops ? ' · se falhar: perde o material e <b>volta 1 nível</b>' : ' · se falhar: perde o material (fica no mesmo nível)') : ' · até o +5 sempre dá certo'}</div>
          <button class="btn ${c.risky ? 'red' : 'primary'} block" data-act="go" ${can ? '' : 'disabled'}>${busy ? '<span class="spinner"></span>' : `⚡ Boost para +${c.to}`}</button>`
        : '<p class="bst-chance">🏆 Boost máximo (+10)!</p>'}
        <p class="tiny muted">Pedras de evolução caem em eventos do tabuleiro e são vendidas nas lojas das cidades (sobras ficam na Mochila). O 🔮 Catalisador é feito na 🔨 Oficina (Artesão) ou na 🍳 Cozinha da Fazenda.</p>
      </div></div>`;
  };
  const ov = openModal('mboost', '⚡ Boost', view(), { wide: true });
  const redraw = () => setModalBody('mboost', view());
  bindActions(ov, {
    cat: d => { cats = Number(d.k) || 0; redraw(); },
    go: async () => {
      const m = (profile.vault || []).find(x => x.uid === uid);
      const c = m && boostCost(boostOf(m), getSpecies(m.sp).types);
      if (!c || busy) return;
      if (c.drops && !confirm(`Tentar o +${c.to}? Chance ${Math.round(boostChance(c.to, cats) * 100)}%. Se falhar, perde o material e volta para +${boostOf(m) - 1}.`)) return;
      busy = true; last = null; redraw();
      ov.querySelector('.bst-stage')?.classList.add('charging');
      try {
        const [r] = await Promise.all([api('profile', { op: 'boost', uid, catalysts: cats }), new Promise(res => setTimeout(res, 1100))]);
        profile = r.profile; last = r.boost; busy = false; redraw();
        if (last.ok) { confetti(last.to >= 8 ? 120 : 50); toast(`⚡ +${last.to}!`, 'good'); } else toast(last.to < last.from ? `💥 Falhou e voltou para +${last.to}.` : '💥 O Boost falhou.', 'bad');
        onDone?.(profile);
      } catch (e) { busy = false; redraw(); toast(e.message, 'bad'); }
    }
  });
}

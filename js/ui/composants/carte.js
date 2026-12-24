/**
 * La carte à deux bords : glisser, toucher ou clavier (design/specs/05-cartes.md § 2).
 * La description est construite par `ecrans/cartes.js`.
 */
import { el, surEvenement } from '../dom.js';
import { attendre, calme } from '../anim.js';
import { illustration } from '../dessins/illustrations.js';
import { logErreur } from '../../commun/journal.js';

const VERROU_MS = 450; // un double appui ne joue pas deux cartes
const SEUIL = 95; // distance qui valide
const SEUIL_VIF = 45; // distance minimale d'un geste rapide
const VITESSE = 0.55; // px par ms
const ART_MIN = 40;

const puces = (liste) => liste.map((p) => el('span', { class: p.ton ?? 'neutre' }, p.texte));

/** Un bord : le verbe et le prix, lisibles avant tout geste. */
function bouton(b, clic) {
  // Choix impossible : montré avec sa raison, mais ce n'est plus un bouton.
  if (b.bloque) {
    return el('div', { class: `bloque ${b.cote}`, 'aria-disabled': 'true' },
      el('span', { class: 'verbe' }, b.verbe), el('span', { class: 'fx' }, b.bloque));
  }
  const fleche = { g: ['←\u00a0', ''], d: ['', '\u00a0→'], seul: ['', ''] }[b.cote];
  return el('button', { type: 'button', class: `bord ${b.cote}`, 'aria-disabled': 'true', clic },
    el('span', { class: 'verbe' }, `${fleche[0]}${b.verbe}${fleche[1]}`),
    b.puces?.length ? el('span', { class: 'fx' }, puces(b.puces)) : null);
}

/**
 * Crée la carte et la place dans `zone`. `voile` est le calque coloré, `viser(prevu)`
 * met à jour le HUD, `jeter()` est appelé avant l'action choisie.
 */
export function poserCarte(zone, desc, { voile, viser, ajustee }) {
  let libre = false;
  const bords = desc.bords;
  const seul = bords.length === 1 ? bords[0] : null;
  const gris = Boolean(seul) || desc.grave;
  const tampon = el('div', { class: 'tampon', 'aria-hidden': 'true' });
  const art = desc.art ? el('div', { class: 'art' }) : null;
  if (art) art.innerHTML = illustration(desc.art, desc.gens); // dessins constants, aucune donnée saisie

  const boutons = bords.map((b) => bouton(b, (e) => {
    // detail 0 = clavier : un glisser avorté juste avant ne doit pas avaler l'appui.
    if (e.detail === 0 || !aGlisse) choisir(b);
    aGlisse = false;
  }));
  const rangee = el('div', { class: 'actions bords' }, boutons);
  const jouables = boutons.filter((x) => x.tagName === 'BUTTON');
  const interieur = el('div', { class: 'interieur' },
    desc.type ? el('p', { class: 'type' }, desc.type) : null,
    art,
    el('h1', { tabindex: '-1' }, desc.titre),
    (desc.recit ?? []).filter(Boolean).map((t) => el('p', { class: 'recit' }, t)),
    desc.aide ? el('p', { class: 'aide' }, el('strong', {}, 'À savoir : '), desc.aide)
      : desc.replique && !desc.grave ? el('p', { class: 'mouette' }, `« ${desc.replique} »`) : null,
    desc.extra ?? null,
    rangee);
  const carte = el('article', {
    class: `carte${desc.resultat ? ' resultat' : ''}${desc.grave ? ' grave' : ''}${desc.fete ? ' fete' : ''}`, tabindex: '0',
    'aria-label': [desc.titre, ...(desc.recit ?? [])].filter(Boolean).join('. '),
  }, interieur, tampon);

  const poserVoile = (dx) => {
    const force = Math.min(1, Math.abs(dx) / 110);
    const cote = dx > 0 ? 'd' : 'g';
    const b = seul ?? bords.find((x) => x.cote === cote);
    // La couleur dit la conséquence du choix (`ton`), pas le côté ; le côté place le dégradé.
    const ton = gris ? 'gris' : b.ton ?? 'gris';
    voile.className = dx ? ton : '';
    voile.dataset.cote = cote;
    voile.style.opacity = String(dx ? force * (ton === 'gris' ? 0.28 : 0.5) : 0);
    tampon.className = `tampon ${ton} vers-${cote}`;
    tampon.textContent = dx ? b.bloque || b.verbe : '';
    tampon.style.opacity = String(dx ? force : 0);
    rangee.className = `actions bords${dx && !seul ? ` vise-${cote}` : ''}`;
    viser(Math.abs(dx) > 24 ? b.prevu ?? {} : {});
  };

  /** Jette la carte du côté choisi, puis joue l'action. */
  async function choisir(b) {
    if (!libre || b.bloque) { if (b.bloque) reposer(); return; }
    libre = false;
    for (const x of jouables) x.setAttribute('aria-disabled', 'true');
    try {
      const sens = b.cote === 'g' ? -1 : 1;
      poserVoile(110 * sens);
      await attendre(calme() ? 120 : 260);
      carte.classList.add('jetee');
      carte.style.transform = `translateX(${sens * zone.clientWidth * 1.4}px) rotate(${calme() ? 0 : sens * 16}deg)`;
      await attendre(calme() ? 0 : 300);
    } catch (erreur) {
      logErreur('ui.carte', 'sortie de carte impossible', null, erreur);
    }
    voile.style.opacity = '0';
    try { b.choisir(); } catch (erreur) { logErreur('ui.carte', 'choix impossible', b.verbe, erreur); }
  }

  let depart = null; // { x, y, t } tant que le doigt est posé
  let dx = 0;
  let aGlisse = false;
  const reposer = () => {
    carte.style.transition = '';
    carte.style.transform = '';
    dx = 0;
    poserVoile(0);
  };
  surEvenement(carte, 'pointerdown', (e) => {
    aGlisse = false;
    if (!libre) return;
    depart = { x: e.clientX, y: e.clientY, t: performance.now() };
    dx = 0;
    carte.classList.add('posee');
  });
  surEvenement(carte, 'pointermove', (e) => {
    if (!depart) return;
    dx = e.clientX - depart.x;
    if (!aGlisse) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - depart.y)) return;
      aGlisse = true;
      carte.setPointerCapture?.(e.pointerId);
    }
    carte.style.transition = 'none';
    carte.style.transform = `translateX(${dx}px) rotate(${calme() ? 0 : dx / 22}deg)`;
    poserVoile(dx);
  });
  const lacher = (e) => {
    if (!depart) return;
    const vif = Math.abs(dx) > SEUIL_VIF && Math.abs(dx) / (performance.now() - depart.t) > VITESSE;
    depart = null;
    if (!aGlisse) return;
    const b = seul ?? bords.find((x) => x.cote === (dx > 0 ? 'd' : 'g'));
    if (e.type === 'pointerup' && (Math.abs(dx) > SEUIL || vif)) choisir(b);
    else reposer();
  };
  surEvenement(carte, 'pointerup', lacher);
  surEvenement(carte, 'pointercancel', lacher);
  surEvenement(carte, 'keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    if (e.repeat) return; // une touche maintenue ne joue qu'une carte
    const b = seul ?? bords.find((x) => x.cote === (e.key === 'ArrowLeft' ? 'g' : 'd'));
    if (b) choisir(b);
  });

  voile.style.opacity = '0';
  zone.replaceChildren(carte);
  const mesurer = () => {
    ajuster(zone, interieur, carte);
    ajustee?.(zone.offsetTop);
  };
  mesurer();
  // La police arrivée après coup change les hauteurs : on remesure.
  if (document.fonts?.status === 'loading') {
    document.fonts.ready.then(() => { if (carte.isConnected) mesurer(); })
      .catch((erreur) => logErreur('ui.carte', 'police non chargée', null, erreur));
  }
  carte.focus({ preventScroll: true });
  setTimeout(() => {
    libre = true;
    for (const b of jouables) b.removeAttribute('aria-disabled');
  }, VERROU_MS);
}

/** Le texte n'est jamais coupé : la carte grandit vers le haut, puis abandonne la réplique. */
export function ajuster(zone, interieur, carte) {
  zone.style.top = '';
  const manque = () => interieur.scrollHeight - interieur.clientHeight;
  // Le HUD et la rangée « cap / route » restent visibles : la carte s'arrête dessous.
  const hudBas = Math.max(100, ...['#hud', 'button#route', 'button#cap', '#reperes'].map((sel) => {
    const n = document.querySelector(sel);
    return n?.offsetHeight ? n.offsetTop + n.offsetHeight + 4 : 0;
  }));
  if (manque() > 0) zone.style.top = `${Math.max(hudBas, zone.offsetTop - manque() - 4)}px`;
  if (manque() > 0) carte.classList.add('serree');
  // Un filet d'illustration ne montre rien : autant l'enlever.
  const art = interieur.querySelector('.art');
  if (art && art.clientHeight < ART_MIN) art.hidden = true;
}

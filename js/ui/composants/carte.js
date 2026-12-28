/**
 * La carte à deux bords : glisser, toucher ou clavier (design/specs/05-cartes.md § 2).
 * La description est construite par `ecrans/cartes.js`.
 */
import { el, surEvenement } from '../dom.js';
import { attendre, calme } from '../anim.js';
import { illustration } from '../dessins/illustrations.js';
import { icone } from './icones.js';
import { logErreur } from '../../commun/journal.js';

const VERROU_MS = 450; // un double appui ne joue pas deux cartes
const SEUIL = 95; // distance qui valide
const SEUIL_VIF = 45; // distance minimale d'un geste rapide
const VITESSE = 0.55; // px par ms
const SEUIL_HAUT = 80; // glisser vers le haut
const ART_MIN = 40;
const ART_PART = 0.6; // part d'une image en pixels d'art en dessous de laquelle on la retire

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
 * Le troisième choix, pleine largeur sous les deux bords (réparer le radeau). Au toucher ou au clavier seulement ;
 * `libre()` porte le verrou d'arrivée de la carte.
 */
function tiers(t, libre) {
  return el('button', { type: 'button', class: 'tiers', clic: () => { if (libre()) t.choisir(); } },
    el('span', { class: 'verbe' }, icone(t.icone), t.verbe,
      el('span', { class: 'fx' }, puces(t.puces))),
    el('small', {}, t.note));
}

/** Cadres en place : un par zone, avec son contenu courant et le geste en cours. */
const cadres = new WeakMap();

/** Vrai si le bas du contenu est atteint (toujours le cas d'une carte qui ne défile pas). */
const enBas = (c) => c.interieur.scrollHeight - c.interieur.clientHeight - c.interieur.scrollTop <= 2;

/** La flèche « ↑ » du bouton n'est montrée que quand le geste est possible : à mettre à jour au défilement. */
function poserFleche(carte, c) {
  carte.classList.toggle('en-bas', Boolean(c.haut) && enBas(c));
}

/** Voile gris et tampon au verbe du bouton pendant le glisser vers le haut (`dy` négatif). */
function poserVoileHaut(etat, dy) {
  const c = etat.courant;
  const force = Math.min(1, -dy / 110);
  c.voile.className = dy ? 'gris' : '';
  c.voile.style.opacity = String(force * 0.28);
  etat.tampon.className = 'tampon gris vers-haut';
  etat.tampon.textContent = dy ? c.seul.verbe : '';
  etat.tampon.style.opacity = String(force);
}

/**
 * Crée le cadre permanent : un seul jeu d'écouteurs, qui lit toujours le contenu
 * courant (`etat.courant`). Sans contenu libre, aucun geste ne fait rien.
 */
function creerCadre() {
  const tampon = el('div', { class: 'tampon', 'aria-hidden': 'true' });
  const carte = el('article', { class: 'carte', tabindex: '0' }, tampon);
  const etat = { carte, tampon, courant: null, depart: null, dx: 0, aGlisse: false };
  const bordVers = (cote) => {
    const c = etat.courant;
    // Une carte à liste (tempête) ne se balaie pas : le geste enverrait « personne » par mégarde.
    return c && !c.sansGlisse ? c.seul ?? c.bords.find((x) => x.cote === cote) : null;
  };

  surEvenement(carte, 'pointerdown', (e) => {
    etat.aGlisse = false;
    if (!etat.courant?.libre || etat.courant.sansGlisse) return;
    etat.depart = { x: e.clientX, y: e.clientY, t: performance.now() };
    etat.dx = 0;
  });
  surEvenement(carte, 'pointermove', (e) => {
    if (!etat.depart) return;
    etat.dx = e.clientX - etat.depart.x;
    if (!etat.aGlisse) {
      if (Math.abs(etat.dx) < 8 || Math.abs(etat.dx) < Math.abs(e.clientY - etat.depart.y)) return;
      etat.aGlisse = true;
      carte.setPointerCapture?.(e.pointerId);
    }
    carte.style.transition = 'none';
    carte.style.transform = `translateX(${etat.dx}px) rotate(${calme() ? 0 : etat.dx / 22}deg)`;
    poserVoile(etat, etat.dx);
  });
  const lacher = (e) => {
    if (!etat.depart) return;
    const { dx } = etat;
    const vif = Math.abs(dx) > SEUIL_VIF && Math.abs(dx) / (performance.now() - etat.depart.t) > VITESSE;
    etat.depart = null;
    if (!etat.aGlisse) return;
    const b = bordVers(dx > 0 ? 'd' : 'g');
    if (e.type === 'pointerup' && b && (Math.abs(dx) > SEUIL || vif)) choisir(etat, b);
    else reposer(etat);
  };
  surEvenement(carte, 'pointerup', lacher);
  surEvenement(carte, 'pointercancel', lacher);
  surEvenement(carte, 'keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    if (e.repeat) return; // une touche maintenue ne joue qu'une carte
    const b = bordVers(e.key === 'ArrowLeft' ? 'g' : 'd');
    if (b) choisir(etat, b);
  });

  // Carte sans choix (`haut`, design/specs/10-glisser-haut.md) : glisser vers le haut continue. Une carte
  // qui défile se lit d'abord : le geste ne vaut que s'il part alors que le bas est déjà atteint.
  let montee = null; // { x, y, t, c, dy, verticale }
  const debuter = (x, y) => {
    const c = etat.courant;
    montee = c?.libre && c.haut && enBas(c) ? { x, y, t: performance.now(), c, dy: 0, verticale: null } : null;
  };
  /** Suit le pointeur ; l'axe est fixé après 8 px. Renvoie true si le geste monte (il est alors à nous). */
  const suivre = (x, y) => {
    const m = montee;
    if (!m || etat.courant !== m.c) return false;
    const dx = x - m.x;
    const dy = y - m.y;
    if (m.verticale === null) {
      if (Math.hypot(dx, dy) < 8) return dy < 0 && Math.abs(dy) > Math.abs(dx);
      m.verticale = dy < 0 && Math.abs(dy) > Math.abs(dx);
    }
    if (!m.verticale) return false;
    // Le geste est vertical : ni balayage de côté, ni clic sur le bouton d'où il part.
    etat.depart = null;
    etat.aGlisse = true;
    m.dy = Math.min(0, dy);
    carte.style.transition = 'none';
    carte.style.transform = `translateY(${m.dy}px)`;
    poserVoileHaut(etat, m.dy);
    return true;
  };
  /** `valide` faux (geste annulé) : la carte revient sans rien choisir. */
  const finir = (valide) => {
    const m = montee;
    montee = null;
    if (!m?.verticale || etat.courant !== m.c) return;
    const dy = -m.dy;
    const vif = dy > SEUIL_VIF && dy / (performance.now() - m.t) > VITESSE;
    if (valide && (dy >= SEUIL_HAUT || vif)) choisir(etat, m.c.seul, true);
    else reposer(etat);
  };
  // Au doigt : événements tactiles. `preventDefault` seulement quand le geste monte depuis le bas,
  // pour que le navigateur ne le prenne pas pour un défilement.
  surEvenement(carte, 'touchstart', (e) => {
    if (e.touches.length === 1) debuter(e.touches[0].clientX, e.touches[0].clientY);
    else finir(false);
  }, { passive: true });
  carte.addEventListener('touchmove', (e) => {
    try {
      if (suivre(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault();
    } catch (erreur) {
      logErreur('ui.carte', 'glisser vers le haut impossible', null, erreur);
    }
  }, { passive: false });
  surEvenement(carte, 'touchend', () => finir(true), { passive: true });
  surEvenement(carte, 'touchcancel', () => finir(false), { passive: true });
  // À la souris : mêmes règles.
  surEvenement(carte, 'pointerdown', (e) => { if (e.pointerType === 'mouse') debuter(e.clientX, e.clientY); });
  surEvenement(carte, 'pointermove', (e) => { if (e.pointerType === 'mouse' && e.buttons === 1) suivre(e.clientX, e.clientY); });
  surEvenement(carte, 'pointerup', (e) => { if (e.pointerType === 'mouse') finir(true); });
  // Au clavier : flèche du haut, au bas de la carte seulement ; ailleurs elle fait défiler.
  surEvenement(carte, 'keydown', (e) => {
    const c = etat.courant;
    if (e.key !== 'ArrowUp' || !c?.haut || !enBas(c)) return;
    e.preventDefault();
    if (!e.repeat) choisir(etat, c.seul);
  });

  // Un doigt qui a parcouru 8 px ou plus depuis un nom (défilement) ne l'envoie pas.
  let appui = null;
  let traine = false;
  surEvenement(carte, 'pointerdown', (e) => { appui = { x: e.clientX, y: e.clientY }; traine = false; });
  surEvenement(carte, 'pointermove', (e) => {
    if (appui && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) >= 8) traine = true;
  });
  surEvenement(carte, 'pointerup', () => { appui = null; });
  surEvenement(carte, 'pointercancel', () => { appui = null; });
  // Capture : le clic est arrêté avant le gestionnaire du bouton (detail 0 : clavier).
  surEvenement(carte, 'click', (e) => {
    if (traine && e.detail !== 0 && e.target.closest?.('button.envoi')) {
      e.stopPropagation();
      e.preventDefault();
    }
    traine = false;
  }, true);
  cadres.set(carte, etat);
  return etat;
}

/** Voile coloré, tampon et HUD pour un déplacement de `dx` px (0 : tout est remis). */
function poserVoile(etat, dx) {
  const c = etat.courant;
  if (!c) return;
  const force = Math.min(1, Math.abs(dx) / 110);
  const cote = dx > 0 ? 'd' : 'g';
  const b = c.seul ?? c.bords.find((x) => x.cote === cote);
  // La couleur dit la conséquence du choix (`ton`), pas le côté ; le côté place le dégradé.
  const ton = c.gris ? 'gris' : b?.ton ?? 'gris';
  c.voile.className = dx ? ton : '';
  c.voile.dataset.cote = cote;
  c.voile.style.opacity = String(dx ? force * (ton === 'gris' ? 0.28 : 0.5) : 0);
  etat.tampon.className = `tampon ${ton} vers-${cote}`;
  etat.tampon.textContent = dx && b ? b.bloque || b.verbe : '';
  etat.tampon.style.opacity = String(dx ? force : 0);
  c.rangee.className = `actions bords${dx && !c.seul ? ` vise-${cote}` : ''}`;
  c.viser(Math.abs(dx) > 24 ? b?.prevu ?? {} : {});
}

/** Le cadre revient à sa place, sans choix. */
function reposer(etat) {
  etat.carte.style.transition = '';
  etat.carte.style.transform = '';
  etat.dx = 0;
  poserVoile(etat, 0);
}

/** Le contenu part du côté choisi, ou vers le haut (`haut`) ; le cadre reste, puis l'action est jouée. */
async function choisir(etat, b, haut = false) {
  const c = etat.courant;
  if (!c?.libre || b.bloque) { if (b.bloque) reposer(etat); return; }
  c.libre = false;
  for (const x of c.verrous()) x.setAttribute('aria-disabled', 'true');
  const sens = b.cote === 'g' ? -1 : 1;
  try {
    if (!haut) poserVoile(etat, 110 * sens);
    if (!c.vite) await attendre(calme() ? 120 : 260);
    etat.carte.style.transition = '';
    etat.carte.style.transform = '';
    c.interieur.classList.add('part');
    if (c.vite) c.interieur.classList.add('vite');
    else c.interieur.style.transform = haut ? 'translateY(-70%)' : `translateX(${sens * 70}%)`;
    await attendre(calme() ? 0 : c.vite ? 150 : 300);
  } catch (erreur) {
    logErreur('ui.carte', 'sortie de carte impossible', null, erreur);
  }
  // Un autre contenu a pu être posé entre-temps : le choix ne le concerne plus.
  if (etat.courant !== c) return;
  c.voile.style.opacity = '0';
  etat.tampon.style.opacity = '0';
  try { b.choisir(); } catch (erreur) { logErreur('ui.carte', 'choix impossible', b.verbe, erreur); }
  // Rien n'a remplacé le contenu : il revient, le joueur garde un geste possible.
  if (etat.courant === c && c.interieur.isConnected) {
    c.interieur.classList.remove('part', 'vite');
    c.interieur.style.transform = '';
    c.libre = true;
    for (const x of c.verrous()) x.removeAttribute('aria-disabled');
  }
}

/**
 * Pose la carte `desc` dans `zone`. Le cadre n'est créé qu'une fois ; seul le contenu
 * est remplacé. `voile` est le calque coloré, `viser(prevu)` met à jour le HUD,
 * `plancher()` donne l'ordonnée au-dessus de laquelle la carte ne monte pas,
 * `ajustee()` est appelée une fois la carte à sa place.
 */
export function poserCarte(zone, desc, { voile, viser, plancher, ajustee, scene }) {
  const present = zone.querySelector(':scope > .carte');
  const neuf = !cadres.has(present);
  const etat = neuf ? creerCadre() : cadres.get(present);
  const { carte, tampon } = etat;
  const bords = desc.bords;
  const seul = bords.length === 1 ? bords[0] : null;
  const art = desc.art ? el('div', { class: 'art' }) : null;
  if (art) {
    art.innerHTML = illustration(desc.art, desc.gens, scene); // dessins constants, aucune donnée saisie
    // Le pixel art garde sa taille : la place de l'image est calculée autrement.
    if (art.firstElementChild?.classList.contains('px-art')) art.classList.add('pixel');
  }

  // `vite` : « Continuer » ne choisit rien, inutile de montrer le tampon avant de partir.
  const contenu = { vite: Boolean(desc.resultat && seul), bords, seul, gris: Boolean(seul) || desc.grave, voile, viser, libre: false, sansGlisse: Boolean(desc.probleme),
    // Ni le choix du chef ni une mission de la tempête : ceux-là sont des choix.
    haut: Boolean(seul) && !desc.chef && !desc.probleme && !seul.bloque };
  const boutons = bords.map((b) => bouton(b, (e) => {
    // detail 0 = clavier : un glisser avorté juste avant ne doit pas avaler l'appui.
    if ((e.detail === 0 || !etat.aGlisse) && etat.courant === contenu) choisir(etat, b);
    etat.aGlisse = false;
  }));
  contenu.rangee = el('div', { class: 'actions bords' }, boutons, desc.tiers ? tiers(desc.tiers, () => contenu.libre) : null);
  contenu.interieur = el('div', { class: `interieur${neuf ? '' : ' arrive'}` },
    desc.type ? el('p', { class: 'type' }, desc.type, desc.marque ?? null) : null,
    art,
    el('h1', { tabindex: '-1' }, desc.titre),
    (desc.recit ?? []).filter(Boolean).map((t) => el('p', { class: 'recit' }, t)),
    desc.aide ? el('p', { class: 'aide' }, el('strong', {}, 'À savoir : '), desc.aide)
      : desc.replique && !desc.grave ? el('p', { class: 'mouette' }, `« ${desc.replique} »`) : null,
    desc.extra ?? null,
    contenu.rangee);
  // Les noms de la tempête engagent : même verrou que les bords.
  contenu.verrous = () => [...boutons.filter((x) => x.tagName === 'BUTTON'),
    ...contenu.interieur.querySelectorAll('button.envoi, button.tiers')];
  for (const x of contenu.interieur.querySelectorAll('button.envoi')) {
    // Le verrou d'arrivée vaut aussi ici : un double appui n'envoie pas deux personnes.
    surEvenement(x, 'click', (e) => { if (!contenu.libre) e.stopImmediatePropagation(); }, true);
  }
  for (const x of contenu.verrous()) x.setAttribute('aria-disabled', 'true');

  // Un geste commencé sur le contenu précédent ne vaut pas pour celui-ci.
  etat.courant = contenu;
  etat.depart = null;
  etat.aGlisse = false;
  // « posee » : le cadre déjà là ne rejoue pas son animation d'arrivée.
  carte.className = `carte${neuf ? '' : ' posee'}${desc.probleme ? ' probleme' : ''}${desc.orage ? ' orage' : ''}${desc.chef ? ' choix-chef' : ''}${desc.quai ? ' quai' : ''}${desc.resultat ? ' resultat' : ''}${desc.grave ? ' grave' : ''}${desc.fete ? ' fete' : ''}${contenu.haut ? ' haut' : ''}`;
  carte.style.transition = '';
  carte.style.transform = '';
  carte.setAttribute('aria-label', [desc.titre, ...(desc.recit ?? [])].filter(Boolean).join('. '));
  tampon.style.opacity = '0';
  carte.replaceChildren(contenu.interieur, tampon);
  voile.style.opacity = '0';
  if (neuf) zone.replaceChildren(carte);

  const mesurer = () => {
    ajuster(zone, contenu.interieur, carte, plancher?.() ?? 0);
    ajustee?.();
  };
  mesurer();
  poserFleche(carte, contenu);
  surEvenement(contenu.interieur, 'scroll', () => poserFleche(carte, contenu), { passive: true });
  // La police arrivée après coup change les hauteurs : on remesure.
  if (document.fonts?.status === 'loading') {
    document.fonts.ready.then(() => { if (contenu.interieur.isConnected) { mesurer(); poserFleche(carte, contenu); } })
      .catch((erreur) => logErreur('ui.carte', 'police non chargée', null, erreur));
  }
  contenu.interieur.querySelector('h1').focus({ preventScroll: true });
  // Le minuteur ne déverrouille que son propre contenu, jamais le suivant.
  setTimeout(() => {
    if (etat.courant !== contenu) return;
    contenu.libre = true;
    for (const x of contenu.verrous()) x.removeAttribute('aria-disabled');
  }, VERROU_MS);
}

/**
 * Vide le cadre pendant une séquence : il reste en place, sans bouton ni geste, et
 * reprend sa hauteur normale pour laisser voir le monde. Sans cadre, la zone est vidée.
 */
export function attendreCarte(zone) {
  const carte = zone.querySelector(':scope > .carte');
  const etat = cadres.get(carte);
  zone.style.top = '';
  if (!etat) { zone.replaceChildren(); return; }
  etat.courant = null;
  etat.depart = null;
  etat.tampon.style.opacity = '0';
  carte.className = 'carte posee attente';
  carte.style.transition = '';
  carte.style.transform = '';
  carte.removeAttribute('aria-label');
  carte.replaceChildren(el('div', { class: 'interieur' }), etat.tampon);
  // Le focus reste sur le cadre : il ne retombe pas sur la page.
  carte.focus({ preventScroll: true });
}

/**
 * Le texte n'est jamais perdu : la carte grandit vers le haut jusqu'au `plancher`
 * (bas du radeau) ou aux repères, abandonne réplique et image, puis défile.
 */
export function ajuster(zone, interieur, carte, plancher = 0) {
  zone.style.top = '';
  // Remise à plat avant de remesurer (police arrivée, écran redimensionné).
  carte.classList.remove('defile');
  const cache = interieur.querySelector('.art');
  if (cache) cache.hidden = false;
  const manque = () => interieur.scrollHeight - interieur.clientHeight;
  // Le HUD, la rangée « cap / route » et le radeau restent visibles : la carte s'arrête dessous.
  const limite = Math.ceil(Math.max(100, plancher, ...['#hud', 'button#route', 'button#cap', '#reperes'].map((sel) => {
    const n = document.querySelector(sel);
    return n?.offsetHeight ? n.offsetTop + n.offsetHeight + 4 : 0;
  })));
  // Jamais plus bas que sa place ordinaire.
  const monter = () => { zone.style.top = `${Math.min(zone.offsetTop, Math.max(limite, zone.offsetTop - manque() - 4))}px`; };
  // « Qui monte ? » : quand la carte déborde même montée jusqu'au radeau, les portraits s'effacent :
  // on compare les deux personnes sans défiler.
  const portraits = interieur.querySelectorAll('.candidat .art');
  for (const n of portraits) n.hidden = false;
  if (manque() > 0 && portraits.length) {
    monter();
    if (manque() > 0) for (const n of portraits) n.hidden = true;
    zone.style.top = '';
  }
  // « Juste avant » est la première chose retirée quand la place manque.
  const passe = interieur.querySelector('.juste-avant');
  if (passe) {
    passe.hidden = false;
    const art = interieur.querySelector('.art');
    if (manque() > 0 || (art && !art.hidden && art.clientHeight < ART_MIN)) passe.hidden = true;
  }
  if (manque() > 0) monter();
  if (manque() > 0) carte.classList.add('serree');
  // Une image en pixels d'art rognée de plus d'un quart : la réplique lui cède la place.
  const rognee = (n, part) => Boolean(n) && n.clientHeight < n.firstElementChild.clientHeight * part;
  const image = interieur.querySelector('.art.pixel');
  if (rognee(image, 0.75)) carte.classList.add('serree');
  // Un filet d'illustration, ou un sujet coupé, ne montre rien : autant l'enlever.
  const art = interieur.querySelector('.art');
  if (art && (art.clientHeight < ART_MIN || rognee(image, ART_PART))) art.hidden = true;
  // Encore trop haute : l'intérieur défile, les boutons du bas restent collés sous le pouce.
  if (manque() > 0) {
    carte.classList.add('defile');
    // Sur une carte qui défile, l'image cède la place au texte à lire. La fête ne perd la sienne
    // que si une annonce (personnage débloqué) resterait cachée sous les boutons.
    const bords = interieur.querySelector('.bords');
    const annonce = [...interieur.querySelectorAll('.tablee-change')].at(-1);
    const cachee = () => annonce && bords && annonce.getBoundingClientRect().bottom > bords.getBoundingClientRect().top;
    if (art && (!carte.classList.contains('fete') || cachee())) art.hidden = true;
  }
}

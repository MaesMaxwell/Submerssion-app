/**
 * Entre les toits (mini-jeu n° 7, design/specs/15) : les bâtiments descendent vers le radeau ; pouce posé à
 * gauche ou à droite, le radeau glisse ; levé, il reste. Sans mouvement : 3 carrefours immobiles, on choisit le
 * côté sans remous. Aucun gain calculé ici : chaque obstacle franchi est signalé au cadre.
 */
import { el, surEvenement } from '../dom.js';
import { images } from '../../contenu/images.js';
import { sprite, choisirCase } from './sprite.js';

const CHUTE = 150; // pixels par seconde
const ENTRE = 1400; // ms entre deux obstacles
const GLISSE = 160; // pixels par seconde sous le pouce
const RADEAU = 80; // largeur du radeau qui compte
const MARGE = 6; // tolérance : les bâtiments sont pointus
const PREMIER = 800; // ms avant que le premier obstacle entre
const ANNONCE = 1000; // ms : chevron avant l'entrée
const IMAGE_MAX = 50; // ms comptées au plus par image : aucun saut après une coupure
const BATIS = ['toit_petit', 'toit_moyen', 'toit_grand', 'clocher_petit', 'clocher_moyen', 'clocher_grand'];

/** `outils` : { essai, attendre, annuler, calme }. Rend { maj(m), arreter(), reprendre() }. */
export function toits(zone, m, outils) {
  return m.disposition.calme ? carrefours(zone, m, outils) : descente(zone, m, outils);
}

/** La version qui bouge. */
function descente(zone, m, outils) {
  const d = m.disposition;
  const radeau = sprite('radeau_face', 0, 'toits-radeau');
  const chevron = el('span', { class: 'toits-chevron', hidden: '' }, '▼');
  const eclat = sprite('choc', 0, 'toits-choc');
  const rivages = el('span', { class: 'toits-rangees' });
  const aire = el('span', { class: 'toits-aire' }, rivages, radeau, eclat, chevron);
  const gauche = el('span', { class: 'toits-repere' }, `‹ ${m.mots.gauche}`);
  const droite = el('span', { class: 'toits-repere' }, `${m.mots.droite} ›`);
  // Toute la zone est la commande : les deux moitiés, repères compris.
  const commande = el('button', { type: 'button', class: 'jeu-cible toits', 'aria-label': m.consigne }, aire,
    el('span', { class: 'toits-reperes' }, gauche, droite));
  zone.append(commande);

  let vue = m;
  let actif = true;
  let image = 0;
  let dernier = 0;
  let t = 0; // temps de jeu écoulé, hors pauses
  let x = 0.5; // place du radeau, en part de la largeur
  let finEclat = 0;
  const appuis = new Map(); // toucher ou touche -> -1 ou 1 ; le dernier posé gagne
  const rangees = new Map(); // numéro d'obstacle -> { noeud, largeur }

  // La taille de l'aire, lue une seule fois par image : sur téléphone modeste, chaque lecture compte.
  let large = 300;
  let haut = 276;
  const mesurer = () => {
    large = aire.clientWidth || 300;
    haut = Math.max(120, (aire.clientHeight || 300) - 24);
  };
  const largeur = () => large;
  const hauteurRadeau = () => haut;
  /** Instant où la ligne d'eau de l'obstacle `i` atteint celle du radeau. */
  const arrivee = (i) => PREMIER + (hauteurRadeau() / CHUTE) * 1000 + i * ENTRE;
  /** Instant où il entre par le haut. */
  const entree = (i) => arrivee(i) - (hauteurRadeau() / CHUTE) * 1000;
  const centre = (i, l) => d.passage / 2 + d.obstacles[i].x * Math.max(0, l - d.passage);

  /** Les bâtiments de part et d'autre du passage, jusqu'aux bords. */
  function batir(i, l) {
    const noeud = el('span', { class: 'toits-rangee' });
    const g = centre(i, l);
    const sortes = d.obstacles[i].batis;
    for (const cote of [-1, 1]) {
      let bord = g + (cote * d.passage) / 2;
      for (let k = cote < 0 ? 0 : 1; cote < 0 ? bord > 0 : bord < l; k += 1) {
        const nom = BATIS[sortes[k % sortes.length] % BATIS.length];
        const w = images[`minijeux/${nom}`]?.l ?? 40;
        const bati = sprite(nom, 0, 'toits-bati');
        bati.style.left = `${cote < 0 ? bord - w : bord}px`;
        noeud.append(bati);
        bord += cote * w;
      }
    }
    return noeud;
  }

  /** Place les rangées visibles ; seul `transform` change d'une image à l'autre. */
  function dessiner() {
    const l = largeur();
    const ligne = hauteurRadeau();
    d.obstacles.forEach((_, i) => {
      const y = ligne + ((t - arrivee(i)) / 1000) * CHUTE;
      const visible = y > 0 && y < ligne + 130;
      let r = rangees.get(i);
      if (r && (!visible || r.largeur !== l)) { r.noeud.remove(); rangees.delete(i); r = null; }
      if (!visible) return;
      if (!r) {
        r = { noeud: batir(i, l), largeur: l };
        rivages.append(r.noeud);
        rangees.set(i, r);
      }
      r.noeud.style.transform = `translate3d(0, ${Math.round(y)}px, 0)`;
    });
    radeau.style.transform = `translate3d(${Math.round(x * l)}px, 0, 0) translateX(-50%)`;
    eclat.style.transform = `translate3d(${Math.round(x * l)}px, 0, 0) translateX(-50%)`;
    // Chevron (2 Marins) : où sera le passage, une seconde avant qu'il n'entre.
    const suivant = d.annonce ? d.obstacles.findIndex((_, i) => t >= entree(i) - ANNONCE && t < entree(i)) : -1;
    chevron.hidden = suivant < 0;
    if (suivant >= 0) chevron.style.transform = `translate3d(${Math.round(centre(suivant, l))}px, 0, 0) translateX(-50%)`;
    if (finEclat && t >= finEclat) { finEclat = 0; aire.classList.remove('secousse', 'touche'); }
    else if (finEclat) choisirCase(eclat, Math.min(2, Math.floor((t - (finEclat - 300)) / 100)));
  }

  /** La direction tenue : celle du dernier toucher posé. */
  const sens = () => [...appuis.values()].at(-1) ?? 0;

  function marquer() {
    gauche.classList.toggle('tenu', sens() < 0);
    droite.classList.toggle('tenu', sens() > 0);
  }

  /** Le radeau est-il hors du passage quand l'obstacle `i` arrive sur lui ? */
  function juger(i) {
    const l = largeur();
    const choc = Math.abs(x * l - centre(i, l)) > (d.passage - RADEAU) / 2 + MARGE;
    if (choc) {
      aire.classList.add('secousse', 'touche');
      finEclat = t + 300;
    }
    if (!outils.essai(choc ? 0 : 1, choc ? vue.mots.choc : '', choc ? 'mauvais' : '')) {
      // Essai non enregistré : la rangée revient, rien n'est perdu.
      t = entree(i);
    }
  }

  function boucle(maintenant) {
    if (!actif) return;
    const dt = Math.min(IMAGE_MAX, dernier ? maintenant - dernier : 0);
    dernier = maintenant;
    t += dt;
    mesurer();
    const l = largeur();
    const bord = Math.min(0.5, RADEAU / 2 / l);
    x = Math.min(1 - bord, Math.max(bord, x + (sens() * GLISSE * dt) / 1000 / l));
    // Un seul obstacle jugé par image, dans l'ordre : le moteur dit lequel est le suivant.
    const i = vue.touches.length;
    if (!vue.fini && i < d.obstacles.length && t >= arrivee(i)) juger(i);
    dessiner();
    if (actif) image = requestAnimationFrame(boucle);
  }

  function lancer() {
    actif = true;
    dernier = 0;
    mesurer();
    image = requestAnimationFrame(boucle);
  }

  const cote = (e) => {
    const r = commande.getBoundingClientRect();
    return e.clientX < r.left + r.width / 2 ? -1 : 1;
  };
  const poser = (id, valeur) => { appuis.delete(id); appuis.set(id, valeur); marquer(); };
  const lever = (id) => { appuis.delete(id); marquer(); };

  surEvenement(commande, 'pointerdown', (e) => {
    e.preventDefault();
    poser(e.pointerId, cote(e));
    commande.setPointerCapture?.(e.pointerId);
  });
  // Le pouce qui passe d'une moitié à l'autre change de direction sans se lever.
  surEvenement(commande, 'pointermove', (e) => {
    if (appuis.has(e.pointerId) && appuis.get(e.pointerId) !== cote(e)) { appuis.set(e.pointerId, cote(e)); marquer(); }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) surEvenement(commande, type, (e) => lever(e.pointerId));
  // Un appui long n'ouvre pas de menu sur téléphone.
  surEvenement(commande, 'contextmenu', (e) => e.preventDefault());
  const FLECHES = { ArrowLeft: -1, ArrowRight: 1 };
  surEvenement(commande, 'keydown', (e) => {
    if (!FLECHES[e.key]) return;
    e.preventDefault();
    if (!e.repeat) poser(e.key, FLECHES[e.key]);
  });
  surEvenement(commande, 'keyup', (e) => { if (FLECHES[e.key]) lever(e.key); });
  surEvenement(commande, 'blur', () => { appuis.clear(); marquer(); });

  lancer();
  return {
    maj(suivante) {
      vue = suivante;
      // Fini : la scène reste en place sous le dernier mot.
      if (vue.fini) { actif = false; appuis.clear(); marquer(); }
    },
    /** Pause ou fermeture. */
    arreter() {
      actif = false;
      cancelAnimationFrame(image);
      appuis.clear();
      marquer();
    },
    /** L'obstacle en cours repart de son entrée. */
    reprendre() {
      t = Math.min(t, entree(vue.touches.length));
      lancer();
      commande.focus({ preventScroll: true });
    },
  };
}

/** Mouvement réduit : un carrefour à la fois, immobile et sans chronomètre ; les remous marquent le mauvais côté. */
function carrefours(zone, m, outils) {
  let vue = m;
  const image = el('div', { class: 'toits-carrefour', role: 'img' });
  const boutons = [m.mots.gauche, m.mots.droite].map((nom, choix) => el('button', {
    type: 'button', class: 'jeu-cible toits-cote',
    clic: () => {
      if (vue.fini) return;
      const bon = vue.disposition.carrefours[vue.touches.length] === choix;
      outils.essai(choix, bon ? '' : vue.mots.choc, bon ? '' : 'mauvais');
    },
  }, nom));
  zone.append(image, el('div', { class: 'toits-choix' }, boutons));

  function dessiner() {
    const sur = vue.disposition.carrefours[vue.touches.length];
    if (vue.fini || sur === undefined) return;
    const mauvais = 1 - sur;
    image.setAttribute('aria-label', `${[vue.mots.gauche, vue.mots.droite][mauvais]} : ${vue.mots.remous}`);
    image.replaceChildren(...[0, 1].map((c) => el('span', { class: 'toits-passe' },
      sprite(c ? 'toit_grand' : 'clocher_grand', 0), c === mauvais ? sprite('remous', 0, 'toits-remous') : null)),
    sprite('radeau_face', 0, 'toits-radeau-fixe'));
  }

  dessiner();
  return {
    maj(suivante) { vue = suivante; dessiner(); },
    arreter() {},
  };
}

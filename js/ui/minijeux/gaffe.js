/**
 * La gaffe (mini-jeu n° 5) : glisser du radeau vers ce qui dérive. Sans mouvement : objet immobile, choisir une
 * des 3 trajectoires selon le courant, sans chronomètre. Aucun gain calculé ici : chaque lancer est signalé au cadre.
 */
import { el, surEvenement } from '../dom.js';
import { images } from '../../contenu/images.js';
import { sprite, choisirCase } from './sprite.js';

const PERIODE = 4200; // ms pour un aller-retour de l'objet
const VOL = 350; // ms entre le lancer et l'arrivée du crochet
const GLISSE = 30; // pixels vers le haut pour qu'un geste compte

/** L'objet qui dérive ; image inconnue : un élément vide, jamais une erreur. */
function objet() {
  const img = images['scene/objets/epave'];
  return img ? el('img', { class: 'gaffe-objet', src: img.src, width: img.l, height: img.h, alt: '' }) : el('span', { class: 'gaffe-objet' });
}

/** `outils` : { essai, choisir(choix), attendre, annuler, calme }. Rend { maj(m), arreter(), reprendre() }. */
export function gaffe(zone, m, outils) {
  if (outils.calme) return surImage(zone, m, outils);
  const cible = objet();
  const radeau = sprite('radeau_face', 0, 'gaffe-radeau');
  const corde = el('span', { class: 'gaffe-corde' });
  const crochet = sprite('crochet', 0, 'gaffe-crochet');
  // Le crochet se voit à la largeur qu'il a vraiment.
  crochet.style.setProperty('--large', m.disposition.largeur);
  const eau = el('button', { type: 'button', class: 'jeu-cible gaffe-eau', 'aria-label': m.consigne }, cible, corde, crochet, radeau);
  zone.append(eau);
  let vue = m;
  let actif = true;
  let enVol = false;
  let appui = null;
  let image = 0;
  // Temps de dérive écoulé : arrêté pendant la pause, pour reprendre au même endroit.
  let cumul = 0;
  let depart = performance.now();

  /** Abscisse du centre de l'objet à l'instant donné, dans l'eau. */
  const abscisse = () => {
    const t = cumul + (depart ? performance.now() - depart : 0);
    const amplitude = Math.max(0, (eau.clientWidth - cible.offsetWidth) / 2);
    const sens = vue.disposition.courant === 'gauche' ? -1 : 1;
    return eau.clientWidth / 2 + sens * amplitude * Math.sin((2 * Math.PI * t) / PERIODE);
  };

  function deriver() {
    cible.style.transform = `translateX(${abscisse() - cible.offsetWidth / 2}px)`;
    image = eau.isConnected && depart ? requestAnimationFrame(deriver) : 0;
  }

  function ranger() {
    enVol = false;
    corde.style.height = '0';
    crochet.style.visibility = 'hidden';
  }

  /** `pente` : décalage horizontal pour un pixel monté. Le crochet part du radeau. */
  function lancer(pente) {
    if (!actif || enVol || vue.fini) return;
    enVol = true;
    const hauteur = radeau.offsetTop - (cible.offsetTop + cible.offsetHeight / 2);
    const dx = pente * hauteur;
    const longueur = Math.hypot(dx, hauteur);
    const angle = Math.atan2(dx, hauteur);
    corde.style.cssText = `height:${longueur}px;transform:rotate(${angle}rad)`;
    crochet.style.visibility = 'visible';
    crochet.style.left = `${eau.clientWidth / 2 + dx}px`;
    crochet.style.top = `${radeau.offsetTop - hauteur}px`;
    outils.attendre(VOL, () => {
      // Pris : le crochet tombe sur le dessin, un peu à côté aussi quand des Bricoleurs aident.
      const pris = Math.abs(eau.clientWidth / 2 + dx - abscisse()) <= (cible.offsetWidth / 2) * vue.disposition.largeur;
      choisirCase(radeau, 1);
      if (!outils.essai(pris ? 1 : 0, pris ? vue.mots.pris : vue.mots.manque, pris ? 'bon' : 'mauvais')) ranger();
      else outils.attendre(400, () => { choisirCase(radeau, 0); ranger(); });
    });
  }

  surEvenement(eau, 'pointerdown', (e) => {
    appui = { x: e.clientX, y: e.clientY };
    eau.setPointerCapture?.(e.pointerId);
  });
  surEvenement(eau, 'pointerup', (e) => {
    if (!appui) return;
    const dx = e.clientX - appui.x;
    const dy = appui.y - e.clientY;
    appui = null;
    if (dy >= GLISSE) lancer(dx / dy);
  });
  surEvenement(eau, 'pointercancel', () => { appui = null; });
  // Au clavier : lancer droit devant, quand l'objet passe.
  surEvenement(eau, 'keydown', (e) => {
    if (['Enter', ' ', 'ArrowUp'].includes(e.key) && !e.repeat) { e.preventDefault(); lancer(0); }
  });

  ranger();
  deriver();
  return {
    maj(suivante) {
      vue = suivante;
      if (vue.fini) actif = false;
    },
    arreter() {
      if (depart) cumul += performance.now() - depart;
      depart = 0;
      cancelAnimationFrame(image);
      appui = null;
      outils.annuler();
      ranger();
    },
    reprendre() { depart = performance.now(); deriver(); eau.focus({ preventScroll: true }); },
  };
}

/** Sans mouvement : objet immobile, flèche du courant et trois trajectoires rangées dans le sens du courant. */
function surImage(zone, m, outils) {
  const gauche = m.disposition.courant === 'gauche';
  let fait = false;
  const boutons = m.mots.zones.map((nom, choix) => el('button', {
    type: 'button', class: 'jeu-cible repecher-zone',
    clic: () => { if (!fait) fait = outils.choisir(choix); },
  }, el('strong', {}, nom)));
  zone.append(el('div', { class: 'repecher-image' },
    el('p', { class: 'jeu-indice' }, m.mots.courant.replace('{sens}', m.disposition.courant)),
    sprite('courant', 0, `repecher-courant${gauche ? ' vers-gauche' : ''}`), objet()),
  el('div', { class: 'repecher-zones' }, gauche ? [...boutons].reverse() : boutons));
  return { maj() {}, arreter() {} };
}

/**
 * Écoper (mini-jeu n° 6) : glisser vers le haut pour jeter un seau, 8 secondes. Sans mouvement : toucher, sans
 * chronomètre. Le moteur compte les gestes et donne les rations.
 */
import { el, surEvenement } from '../dom.js';
import { sprite, choisirCase } from './sprite.js';

const DUREE = 8000;
const GLISSE = 30; // pixels vers le haut pour qu'un geste compte
const ENTRE = 150; // pas deux seaux à la fois

/** `outils` : { essai, fin(), attendre, annuler, calme }. Rend { maj(m), arreter(), reprendre() }. */
export function ecoper(zone, m, outils) {
  const eau = el('span', { class: 'ecoper-eau' });
  const seau = sprite('seau', 0, 'ecoper-seau');
  const compte = el('span', { class: 'ecoper-compte' });
  const temps = el('span', { class: 'ecoper-temps' });
  const pont = el('button', { type: 'button', class: 'jeu-cible ecoper-pont', 'aria-label': m.consigne },
    compte, seau, eau, outils.calme ? null : temps);
  zone.append(pont);
  let vue = m;
  let reste = DUREE;
  let depart = 0;
  let actif = true;
  let appui = null;
  let dernier = 0;

  /** L'eau baisse avec les gestes : pleine, à moitié, presque sèche. */
  function dessiner() {
    const { reussites, disposition: d } = vue;
    const niveau = reussites >= d.reussi ? 'bas' : reussites >= d.moyen ? 'moitie' : 'haut';
    eau.replaceChildren(sprite(`eau_pont_${niveau}`, 0));
    compte.textContent = `${Math.min(reussites, d.reussi)} / ${d.reussi}`;
  }

  /** Le temps restant ; au bout, le moteur note ce qui a été fait. */
  function compterTemps() {
    if (outils.calme) return;
    depart = performance.now();
    temps.style.cssText = `--reste:${reste / DUREE};--duree:${reste}ms`;
    temps.classList.add('court');
    outils.attendre(reste, () => { actif = false; outils.fin(); });
  }

  function geste() {
    const maintenant = performance.now();
    if (!actif || vue.fini || maintenant - dernier < ENTRE) return;
    dernier = maintenant;
    choisirCase(seau, 2);
    setTimeout(() => choisirCase(seau, 0), ENTRE);
    outils.essai(1, vue.mots.plus, 'bon');
  }

  surEvenement(pont, 'pointerdown', (e) => {
    if (outils.calme) { geste(); return; }
    appui = e.clientY;
    pont.setPointerCapture?.(e.pointerId);
  });
  // Compté dès que le pouce est assez monté : pas besoin de le lever.
  surEvenement(pont, 'pointermove', (e) => {
    if (appui === null || appui - e.clientY < GLISSE) return;
    appui = null;
    geste();
  });
  surEvenement(pont, 'pointerup', () => { appui = null; });
  surEvenement(pont, 'keydown', (e) => {
    if (['Enter', ' ', 'ArrowUp'].includes(e.key) && !e.repeat) { e.preventDefault(); geste(); }
  });

  dessiner();
  compterTemps();
  return {
    maj(suivante) {
      vue = suivante;
      dessiner();
      if (vue.fini) { actif = false; outils.annuler(); }
    },
    /** Pause : le temps qui reste est gardé. */
    arreter() {
      if (!outils.calme && depart) reste = Math.max(0, reste - (performance.now() - depart));
      depart = 0;
      appui = null;
      temps.classList.remove('court');
      outils.annuler();
    },
    reprendre() { compterTemps(); pont.focus({ preventScroll: true }); },
  };
}

/**
 * Le poisson qui saute (mini-jeu n° 1) : toucher pendant que le poisson est en l'air. L'ombre prévient.
 * Toucher avant le saut fait fuir ce poisson (sinon il suffirait de marteler l'écran). Ne calcule aucun gain.
 */
import { el, surEvenement } from '../dom.js';
import { sprite, choisirCase } from './sprite.js';

const DUREE_SAUT = 900; // fenêtre de toucher : 0,6 s au moins (design/mini-jeux.md)
const PAUSE = 600; // après un essai, avant le saut suivant

/** `outils` : { essai(choix, mot, classe), attendre(ms, puis), annuler() }. Rend { maj(m), arreter(), toucher() }. */
export function poisson(zone, m, outils) {
  const eau = el('button', { type: 'button', class: 'jeu-cible poisson-eau', 'aria-label': m.consigne });
  zone.append(eau);
  let vue = m;
  let etat = 'repos'; // repos, attente (avant le saut), saut

  /** Prépare l'occasion courante depuis son début (aussi après une pause). */
  function occasion() {
    eau.replaceChildren();
    const saut = vue.disposition.sauts[vue.touches.length];
    if (!saut || vue.fini) { etat = 'repos'; return; }
    etat = 'attente';
    const place = `left:${12 + saut.x * 60}%`;
    const avance = vue.disposition.avance;
    outils.attendre(saut.attente, () => {
      const ombre = sprite('ombre', 0, 'poisson-ombre');
      ombre.style.cssText += `;${place}`;
      eau.append(ombre);
      outils.attendre(avance, () => {
        etat = 'saut';
        const corps = sprite('poisson', 0, 'poisson-corps');
        corps.style.cssText += `;${place}`;
        eau.append(corps);
        outils.attendre(DUREE_SAUT / 3, () => choisirCase(corps, 1));
        outils.attendre((2 * DUREE_SAUT) / 3, () => choisirCase(corps, 2));
        outils.attendre(DUREE_SAUT, () => compter(0, vue.mots.tard));
      });
    });
  }

  function compter(choix, mot) {
    if (etat === 'repos') return;
    etat = 'repos';
    outils.annuler();
    eau.replaceChildren(sprite('eclaboussure', 1, 'poisson-eclat'));
    // Essai refusé : la même occasion revient, sinon plus aucun poisson ne sauterait.
    if (!outils.essai(choix, mot, choix ? 'bon' : 'mauvais')) outils.attendre(PAUSE, occasion);
  }

  const toucher = () => {
    if (etat === 'saut') compter(1, vue.mots.pris);
    else if (etat === 'attente') compter(0, vue.mots.tot);
  };
  // Au doigt dès l'appui, au clavier sur la touche : le délai d'un « clic » fausserait le moment.
  surEvenement(eau, 'pointerdown', toucher);
  surEvenement(eau, 'keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); toucher(); }
  });

  outils.attendre(800, occasion);
  return {
    maj(suivante) {
      vue = suivante;
      outils.attendre(PAUSE, occasion);
    },
    /** Pause : l'occasion en cours repartira de son début. */
    arreter() { etat = 'repos'; outils.annuler(); eau.replaceChildren(); },
    reprendre() { outils.attendre(PAUSE, occasion); },
    toucher,
  };
}

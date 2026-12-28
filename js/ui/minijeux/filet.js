/**
 * Le filet (mini-jeu n° 2) : toucher une des 3 zones d'eau. Bulles, ombres et mouette posée sont des indices.
 * Ne calcule aucun gain : chaque jet est signalé au cadre, qui l'envoie au moteur.
 */
import { el } from '../dom.js';
import { sprite, choisirCase } from './sprite.js';

/**
 * `outils` : { essai(choix, mot, classe) → compté ou non, calme, attendre(ms, puis), annuler() }. Rend { maj(m), arreter() }.
 * La vue `m` porte la disposition : le jet courant est le premier sans marque.
 */
export function filet(zone, m, outils) {
  const eau = el('div', { class: 'filet-zones' });
  zone.append(el('p', { class: 'jeu-indice' }, m.indice), eau);
  let vue = m;
  let verrou = false;

  function dessiner() {
    const jet = vue.disposition.jets[vue.touches.length];
    // Redessiner enlève le bouton qui a le focus : on retient sa zone pour le clavier.
    const zoneActive = eau.contains(document.activeElement) ? Number(document.activeElement.dataset.zone) : null;
    eau.replaceChildren();
    if (!jet) return;
    vue.mots.zones.forEach((nom, z) => {
      const barree = jet.barree === z;
      const b = el('button', { type: 'button', class: `jeu-cible filet-zone${barree ? ' barree' : ''}`, 'data-zone': z, clic: () => jeter(b, z) },
        jet.bulles?.includes(z) ? [sprite('bulles', 0, 'indice bulles'), sprite('ombre', 0, 'indice ombre')] : null,
        jet.mouette === z ? sprite('mouette_posee', 0, 'indice mouette') : null,
        el('span', { class: 'filet-nom' }, barree ? vue.mots.barree : nom));
      // Le texte dit les mêmes indices que le dessin : jouable sans les voir.
      const signes = [jet.bulles?.includes(z) ? 'bulles' : '', jet.mouette === z ? 'mouette posée' : ''].filter(Boolean);
      b.setAttribute('aria-label', [nom, ...signes, barree ? vue.mots.barree : ''].filter(Boolean).join(', '));
      if (barree) b.disabled = true;
      eau.append(b);
    });
    if (zoneActive !== null) {
      // La même zone, sauf si elle est barrée au jet suivant.
      const cible = eau.children[zoneActive]?.disabled === false ? eau.children[zoneActive] : eau.querySelector('button:not([disabled])');
      cible?.focus({ preventScroll: true });
    }
  }

  function jeter(bouton, z) {
    // Un jeu fini ou un filet encore en l'air : le toucher ne compte pas.
    if (verrou || vue.fini) return;
    verrou = true;
    const plein = z === vue.disposition.jets[vue.touches.length].banc;
    const image = sprite('filet', 0, 'lance');
    bouton.append(image);
    if (!outils.calme) outils.attendre(120, () => choisirCase(image, 1));
    outils.attendre(outils.calme ? 0 : 260, () => choisirCase(image, 2));
    if (!outils.essai(z, plein ? vue.mots.plein : vue.mots.vide, plein ? 'bon' : 'mauvais')) {
      // Jet refusé : il ne compte pas, les zones se rouvrent.
      outils.annuler();
      verrou = false;
      dessiner();
    }
  }

  dessiner();
  return {
    maj(suivante) {
      vue = suivante;
      // Le filet lancé reste un instant à l'écran avant les indices du jet suivant.
      outils.attendre(700, () => { if (!vue.fini) { verrou = false; dessiner(); } });
    },
    // Pause : les minuteurs sont arrêtés, les indices du jet courant reviennent.
    arreter() { verrou = false; if (!vue.fini) dessiner(); },
  };
}

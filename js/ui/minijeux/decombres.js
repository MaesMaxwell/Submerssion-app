/**
 * Les décombres (mini-jeu n° 8) : toucher quelques cachettes devant le quai. Ce qui brille ou goutte mérite un
 * coup d'œil. Ni chronomètre ni mouvement : le même écran sert avec et sans animations. Aucun gain calculé ici.
 */
import { el } from '../dom.js';
import { sprite, choisirCase } from './sprite.js';

// Dans l'ordre des noms de `mots.cachettes` (contenu/minijeux.js).
const DESSINS = ['coffre', 'tonneau', 'jarre', 'valise', 'volet', 'bache'];

/** `outils` : { essai(choix, mot, classe) }. Rend { maj(m), arreter() }. */
export function decombres(zone, m, outils) {
  let vue = m;
  const boutons = m.disposition.cachettes.map((c, i) => {
    const nom = m.mots.cachettes[c.sorte] ?? '';
    const corps = sprite(`cachette_${DESSINS[c.sorte]}`, 0);
    const indice = c.indice ? sprite(c.indice, 0, 'cachette-indice') : null;
    const bouton = el('button', {
      type: 'button', class: 'jeu-cible cachette',
      'aria-label': c.indice ? `${nom} ${m.mots[c.indice]}` : nom,
    }, corps, indice);

    /** La cachette ouverte : son dessin et le mot, qui se lit aussi sans la couleur. */
    const ouvrir = () => {
      choisirCase(corps, 1);
      indice?.remove();
      bouton.disabled = true;
      bouton.classList.toggle('garnie', c.bonne);
      bouton.append(el('small', {}, c.bonne ? m.mots.trouve : m.mots.vide));
    };
    if (vue.touches.includes(i)) ouvrir();
    bouton.addEventListener('click', () => {
      if (bouton.disabled || vue.fini) return;
      // La cachette ne s'ouvre qu'une fois l'essai compté.
      if (!outils.essai(i, c.bonne ? m.mots.trouve : m.mots.vide, c.bonne ? 'bon' : 'mauvais')) return;
      ouvrir();
      // Au clavier : la cachette ouverte perd le focus, il passe à la suivante.
      boutons.find((b) => !b.disabled)?.focus({ preventScroll: true });
    });
    return bouton;
  });
  zone.append(el('p', { class: 'jeu-indice' }, m.indice),
    el('div', { class: 'decombres' }, ...boutons), sprite('bande_quai', 0, 'decombres-quai'));
  return { maj(suivante) { vue = suivante; }, arreter() {} };
}

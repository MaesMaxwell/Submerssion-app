/** Les disparus : portrait, nom, cause et épitaphe. Sobre, sans animation festive. */
import { el } from '../dom.js';
import { visage } from '../dessins/personnages.js';
import { logErreur } from '../../commun/journal.js';

const VERROU_MS = 450; // un double appui ne doit pas escamoter l'écran

/**
 * Montre `tombes` ({ id, nom, cause, epitaphe }) dans `hote` et attend « Continuer ».
 * Ne lève jamais : en cas de panne, la partie continue et le journal garde les noms.
 */
export async function saluer(hote, tombes) {
  if (!tombes.length) return;
  const titreAvant = hote.getAttribute('aria-label');
  try {
    hote.setAttribute('aria-label', 'Disparus');
    hote.classList.add('ouvert');
    await new Promise((fini) => {
      const debut = performance.now();
      const continuer = el('button', { type: 'button', class: 'embarque', clic: () => {
        if (performance.now() - debut >= VERROU_MS) fini();
      } }, 'Continuer');
      hote.replaceChildren(el('div', { class: 'tirage-scene revele deuil' },
        el('h2', {}, tombes.length > 1 ? `${tombes.length} disparus` : 'Une place vide'),
        el('ul', { class: `tombes${tombes.length > 1 ? ' plusieurs' : ''}` }, tombes.map((t) => el('li', {},
          visage(t.id),
          el('div', {},
            el('strong', {}, t.nom), el('br'),
            t.cause ? el('span', {}, t.cause) : null, t.cause ? el('br') : null,
            el('em', {}, t.epitaphe))))),
        continuer));
      continuer.focus({ preventScroll: true });
    });
  } catch (erreur) {
    logErreur('ui.deuil', 'écran des disparus impossible', tombes.length, erreur);
  } finally {
    hote.classList.remove('ouvert');
    hote.replaceChildren();
    hote.setAttribute('aria-label', titreAvant ?? 'Nouvelle recrue');
  }
}

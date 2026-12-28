/**
 * Le voyage vu de l'écran : ce qui sépare deux vues (docs/PLAN_REFONTE.md § 1).
 * Fonctions pures : ni DOM ni horloge. Une entrée incomplète ne lève jamais.
 */
import { logErreur } from '../../commun/journal.js';

const borner = (v) => Math.min(1, Math.max(0, v));
const LIEUX = ['ile', 'mer'];

const lisible = (v) => LIEUX.includes(v?.lieu) && Number.isFinite(v.bandeau?.progresEtape)
  && Number.isFinite(v.bandeau.jour) && Number.isFinite(v.bandeau.joursTotal) && Boolean(v.scene);

/**
 * Suite de segments à jouer d'une vue à la suivante :
 * `quitter`, `avancer {de, a}` (a < de : recul), `accoster`, `jour {de, a}`.
 * Tableau vide si rien ne bouge ou si une vue est incomplète.
 */
export function trajet(avant, vue) {
  try {
    if (!lisible(avant) || !lisible(vue)) return [];
    const de = borner(avant.bandeau.progresEtape);
    const a = borner(vue.bandeau.progresEtape);
    const segments = [];
    const avancer = (x, y) => segments.push({ type: 'avancer', de: x, a: y });
    if (avant.lieu === 'ile' && vue.lieu === 'mer') {
      segments.push({ type: 'quitter' });
      avancer(0, a);
    } else if (avant.lieu === 'mer' && vue.lieu === 'mer') {
      if (de !== a) avancer(de, a);
    } else if (avant.lieu === 'mer') {
      if (de < 1) avancer(de, 1);
      segments.push({ type: 'accoster' });
    } else if (avant.scene.ileId !== vue.scene.ileId) {
      // D'une île à l'autre en une seule action : toute la traversée d'un trait.
      segments.push({ type: 'quitter' });
      avancer(0, 1);
      segments.push({ type: 'accoster' });
    }
    const { jour, joursTotal } = vue.bandeau;
    if (jour > avant.bandeau.jour) segments.push({ type: 'jour', de: avant.bandeau.jour, a: Math.min(jour, joursTotal) });
    return segments;
  } catch (erreur) {
    logErreur('ui.monde', 'trajet impossible', null, erreur);
    return [];
  }
}

/**
 * Où dessiner la destination pour une avancée `q` (0 à 1, valeurs hors bornes ramenées) :
 * palier (`loin`, `mi`, `quai`), abscisse en fraction de la largeur et taille relative.
 */
export function approche(q) {
  const k = borner(Number.isFinite(q) ? q : 0);
  let palier = 'loin';
  if (k >= 1) palier = 'quai';
  else if (k >= 0.5) palier = 'mi';
  return { palier, q: k, x: 0.64 + 0.12 * k, taille: 0.3 + 0.7 * k };
}

const NUIT = ['rapport', 'soins', 'corps', 'sacrifices'];
const MATIN = ['bilanNuit', 'prologue', 'planification', 'butin'];

/**
 * La lumière d'une vue : `matin`, `apresMidi`, `tempete` ou `nuit` (§ 3.2, la première
 * règle qui s'applique). `precedente` : celle d'avant, gardée par un résultat (en attente
 * ou porté par la carte du soir) et par un recrutement (null après un rechargement).
 */
export function lumiere(vue, precedente = null) {
  try {
    if (vue.ecran.fin?.victoire) return 'matin';
    // La tempête du jour, sur la carte qui l'annonce (repère posé par le moteur).
    if (vue.scene?.meteo === 'tempete') return 'tempete';
    const { type } = vue.ecran;
    // La carte de résultat raconte encore le moment précédent.
    if (vue.resultat?.attente) return precedente ?? (vue.lieu === 'mer' ? 'apresMidi' : 'matin');
    // « Le soir » qui porte encore le résultat d'un évènement : la nuit attend que cette carte soit jouée.
    if (type === 'rapport' && vue.resultat && !vue.resultat.note) {
      if (precedente && precedente !== 'nuit') return precedente;
      return 'apresMidi';
    }
    if (NUIT.includes(type)) return 'nuit';
    if (type === 'arrivee') return 'apresMidi';
    if (MATIN.includes(type)) return 'matin';
    if (type === 'recrutement') return precedente ?? (vue.lieu === 'mer' ? 'apresMidi' : 'matin');
    return 'apresMidi';
  } catch (erreur) {
    logErreur('ui.monde', 'lumière inconnue', null, erreur);
    return 'apresMidi';
  }
}

/**
 * L'objet de rencontre de la scène : `{ rang, place }` (`devant` : près du radeau ;
 * `derriere` : dépassé) ou null. `precedent` : celui d'avant ; `suite` : vrai quand
 * le joueur vient d'agir. Gardé en mémoire seulement. Jamais sur une carte grave.
 */
export function rencontre(precedent, vue, suite = false) {
  try {
    const e = vue.ecran;
    if (e.grave || e.morts?.length || e.fin || vue.resultat?.grave) return null;
    const attente = Boolean(vue.resultat?.attente);
    if (!attente && e.type === 'apparition') {
      const rang = /^loin:(\d+)$/.exec(e.art ?? '')?.[1];
      return rang === undefined ? null : { rang: Number(rang) % 6, place: 'devant' };
    }
    if (!attente && e.type === 'dilemme') {
      // Le titre dit maintenant ce qu'on voit : l'identifiant choisit l'image.
      const id = e.art ?? null;
      return precedent || id ? { rang: 0, ...precedent, place: 'devant', ...(id ? { id } : {}) } : null;
    }
    if (!precedent || !suite) return precedent ?? null;
    // Le choix est fait : l'objet reste derrière le temps d'une carte, puis s'en va.
    return precedent.place === 'devant' ? { ...precedent, place: 'derriere' } : null;
  } catch (erreur) {
    logErreur('ui.monde', 'rencontre inconnue', null, erreur);
    return null;
  }
}

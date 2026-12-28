/**
 * Quelle musique, quelle ambiance et quel bruitage, d'après la vue du moteur
 * (PLAN_V6 § F). Fonctions pures : le moteur du jeu ignore le son.
 * Les identifiants ci-dessous sont les « declencheur » de web/audio/fiche.json.
 */
import { ok, echec } from '../../commun/resultat.js';
import { logErreur } from '../../commun/journal.js';

/** Les épreuves et les mini-jeux qui ont leur musique (les mini-jeux n'existent pas encore). */
export const EPREUVES = ['tempete', 'pirates', 'douane', 'brouillard', 'feu', 'fievre', 'paquebot', 'bete',
  'clochers', 'rats', 'calme', 'pluie', 'naufrages'];
export const JEUX = ['poisson', 'filet', 'marchandage', 'mouette', 'gaffe', 'ecoper', 'toits', 'decombres',
  'voile', 'chanson', 'repecher'];
/** À ces musiques s'ajoute `mus_ile_<id de l'île>`, une par île et par refuge. */
export const MUSIQUES = ['mus_menu', 'mus_mer', 'mus_mer_large', 'mus_ile', 'mus_soir', 'mus_refuge', 'mus_epreuve',
  ...EPREUVES.map((id) => `mus_epreuve_${id}`), ...JEUX.map((id) => `mus_jeu_${id}`)];

/** Les musiques à essayer, dans l'ordre, si `musique` manque à la fiche. */
function secoursDe(musique, ile) {
  if (musique?.startsWith('mus_ile_')) return ['mus_ile'];
  if (musique?.startsWith('mus_epreuve_')) return ['mus_epreuve'];
  if (musique === 'mus_mer_large') return ['mus_mer'];
  if (musique?.startsWith('mus_jeu_')) return ile ? [`mus_ile_${ile}`, 'mus_ile'] : ['mus_mer'];
  return [];
}
export const AMBIANCES = ['amb_vagues', 'amb_vent', 'amb_pluie', 'amb_ile'];
export const BRUITAGES = ['ui_carte', 'ui_choix', 'sfx_repas', 'sfx_recrue', 'sfx_fouille', 'sfx_objet',
  'sfx_reussie', 'sfx_moitie', 'sfx_ratee', 'sfx_a_l_eau', 'sfx_competence', 'sfx_victoire'];

/** La fête de victoire est à l'écran (pas seulement derrière une carte de résultat). */
const fete = (vue) => Boolean(vue?.ecran?.fin?.victoire) && !vue.resultat?.attente;
/** La carte « à l'eau » est à l'écran (pas encore cachée par une carte de résultat). */
const aLEau = (vue) => vue?.ecran?.type === 'aLEau' && !vue.resultat?.attente;
const mort = (vue) => Boolean(vue.ecran.morts?.length || vue.resultat?.morts?.length);

/**
 * data : { musique, secours, eau, amb_vagues, amb_vent, amb_pluie, amb_ile } ; les ambiances sont
 * des niveaux de 0 à 1 qui multiplient le volume de la fiche. `vue` null : hors partie.
 * `lumiere` : celle de la scène dessinée ; `avant` : la musique précédente ;
 * `eauHaute` : la carte montre de la pluie à cause de la montée de l'eau.
 * `epreuve` : remplace l'épreuve lue dans la vue ; `jeu` : mini-jeu affiché, pour les lots à venir.
 */
export function sceneSonore(vue, { lumiere = null, avant = null, eauHaute = false, epreuve = null, jeu = null } = {}) {
  try {
    if (!vue) return ok({ musique: 'mus_menu', secours: [], eau: 0, amb_vagues: 0.6, amb_vent: 0.15, amb_pluie: 0, amb_ile: 0 });
    const { type, fin } = vue.ecran;
    const attente = Boolean(vue.resultat?.attente);
    // Deuil et famine : la musique se tait, il ne reste que les vagues.
    const grave = mort(vue) || Boolean(vue.resultat?.grave) || (!attente && ['corps', 'sacrifices'].includes(type));
    const ile = vue.lieu === 'ile';
    const ileId = ile ? vue.scene.ileId : null;
    // En mer, les deux thèmes alternent d'une traversée à l'autre (rien à enregistrer :
    // le nombre d'îles atteintes dit quelle traversée on fait).
    const large = (vue.bandeau?.iles ?? 0) % 2 === 1;
    // Sur une île, sa musique dure toute la visite.
    const lieu = ile ? (ileId ? `mus_ile_${ileId}` : 'mus_ile') : large ? 'mus_mer_large' : 'mus_mer';
    const enEpreuve = epreuve ?? (type === 'epreuve' ? vue.ecran.epreuve?.id ?? null : null);
    let musique;
    if (grave) musique = null;
    // Carte de résultat : la suite n'est pas encore montrée, le son ne l'annonce pas.
    else if (attente) musique = avant && avant !== 'mus_menu' ? avant : lieu;
    else if (fin) musique = fin.victoire ? 'mus_refuge' : null;
    // Fouiller les décombres sur une île garde la musique de l'île.
    else if (jeu && !(ile && jeu === 'decombres')) musique = `mus_jeu_${jeu}`;
    else if (enEpreuve) musique = `mus_epreuve_${enEpreuve}`;
    // La nuit à terre garde la musique de l'île, sans coupure jusqu'au départ ; `mus_soir` est pour la mer.
    else musique = lumiere === 'nuit' && !ile ? 'mus_soir' : lieu;
    const orage = lumiere === 'tempete' && !(attente && type === 'epreuve');
    const fond = {
      musique, secours: secoursDe(musique, ileId), eau: vue.niveauEau, amb_vagues: ile ? 0.5 : 1, amb_vent: ile ? 0.15 : 0.3,
      amb_pluie: eauHaute ? 0.3 : 0, amb_ile: ile ? 1 : 0,
    };
    if (orage) Object.assign(fond, { amb_vagues: 1, amb_vent: 1, amb_pluie: 1 });
    if (grave) Object.assign(fond, { amb_vent: 0, amb_pluie: 0, amb_ile: 0 });
    return ok(fond);
  } catch (erreur) {
    logErreur('ui.son.scene', 'ambiance inconnue', null, erreur);
    return echec('Ambiance inconnue.');
  }
}

/** Niveau d'une mission envoyée : le moteur l'a écrit avant le choix. */
const MISSION = { gain: 'sfx_reussie', reussi: 'sfx_reussie', moitie: 'sfx_moitie', rate: 'sfx_ratee' };

/**
 * data : le bruitage du geste, ou null (silence). Un geste, un seul son : le plus
 * important l'emporte. `action` null : la carte de résultat est jetée.
 */
export function bruitDuGeste(action, avant, vue) {
  try {
    if (fete(vue) && !fete(avant)) return ok('sfx_victoire');
    // Avant le bruit de carte : elle arrive souvent en jetant un résultat.
    if (aLEau(vue) && !aLEau(avant)) return ok('sfx_a_l_eau');
    if (!action) return ok('ui_carte');
    // Une mort se passe de bruitage.
    if (mort(vue)) return ok(null);
    const passagers = new Set(avant.scene.passagers);
    if (vue.scene.passagers.some((id) => !passagers.has(id))) return ok('sfx_recrue');
    if (action.type === 'ENVOYER') {
      const t = avant.ecran.epreuve;
      const envoi = action.id === null ? t?.aucun : t?.personnes.find((x) => x.id === action.id);
      return ok(MISSION[envoi?.cle] ?? 'ui_choix');
    }
    // L'objet trouvé l'emporte sur le bruit de la fouille.
    if (vue.resultat?.objet) return ok('sfx_objet');
    if (action.type === 'EXPLORER') return ok('sfx_fouille');
    if (vue.resultat?.repas !== undefined) return ok('sfx_repas');
    return ok('ui_choix');
  } catch (erreur) {
    logErreur('ui.son.bruit', 'bruitage inconnu', action?.type ?? null, erreur);
    return echec('Bruitage inconnu.');
  }
}

/** Porte d'entrée du contenu : assemble les familles et les valide. */
import { equipiers, femmes } from './equipiers.js';
import { iles, refuges } from './iles.js';
import { dilemmes } from './dilemmes.js';
import { textes } from './textes.js';
import { arbres } from './arbres.js';
import { evenementsEquipe } from './evenements-equipe.js';
import { images } from './images.js';
import { tablees } from './tablees.js';
import { combos } from './combos.js';
import { activites } from './activites.js';
import { epreuves } from './epreuves.js';
import { objets } from './objets.js';
import { deblocages } from './deblocages.js';
import { chefs, plus } from './chefs.js';
import { minijeux } from './minijeux.js';
import { negociations, negociationsCommun } from './negociations.js';
import { validerContenu } from './validation.js';

export const contenu = { equipiers, iles, refuges, dilemmes, evenementsEquipe, arbres, textes, images, tablees, combos, activites, epreuves, objets, deblocages, chefs, plus, minijeux, negociations, negociationsCommun, femmes };

/** Valide le contenu (par défaut celui du jeu). Renvoie ok(contenu) ou echec(liste lisible). */
export function chargerContenu(donnees = contenu) {
  return validerContenu(donnees);
}

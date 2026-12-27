/** Porte d'entrée du contenu : assemble les familles et les valide. */
import { equipiers } from './equipiers.js';
import { iles, refuges } from './iles.js';
import { dilemmes } from './dilemmes.js';
import { textes } from './textes.js';
import { competences } from './competences.js';
import { evenementsEquipe } from './evenements-equipe.js';
import { images } from './images.js';
import { tablees } from './tablees.js';
import { tempete } from './tempete.js';
import { deblocages } from './deblocages.js';
import { chefs, plus } from './chefs.js';
import { validerContenu } from './validation.js';

export const contenu = { equipiers, iles, refuges, dilemmes, evenementsEquipe, competences, textes, images, tablees, tempete, deblocages, chefs, plus };

/** Valide le contenu (par défaut celui du jeu). Renvoie ok(contenu) ou echec(liste lisible). */
export function chargerContenu(donnees = contenu) {
  return validerContenu(donnees);
}

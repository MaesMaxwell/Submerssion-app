/** Porte d'entrée du contenu : assemble les familles et les valide. */
import { equipiers } from './equipiers.js';
import { iles, refuges } from './iles.js';
import { dilemmes } from './dilemmes.js';
import { textes } from './textes.js';
import { competences } from './competences.js';
import { evenementsEquipe } from './evenements-equipe.js';
import { images } from './images.js';
import { tablees } from './tablees.js';
import { boss } from './boss.js';
import { validerContenu } from './validation.js';

export const contenu = { equipiers, iles, refuges, dilemmes, evenementsEquipe, competences, textes, images, tablees, boss };

/** Valide le contenu (par défaut celui du jeu). Renvoie ok(contenu) ou echec(liste lisible). */
export function chargerContenu(donnees = contenu) {
  return validerContenu(donnees);
}

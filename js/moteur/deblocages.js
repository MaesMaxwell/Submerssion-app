/**
 * Personnages à débloquer (PLAN_V4, lot D) : ce que le profil mesure d'une partie à l'autre,
 * les conditions, et l'annonce. Un déblocage est gagné même si la partie est perdue.
 */
import { TEMPETE, reussis } from './epreuves.js';

/**
 * Compare avant et après une action et avance les compteurs du profil. Chaque fait n'est compté
 * qu'à l'action où il se produit : recharger ou abandonner ne compte rien deux fois.
 */
export function mesurer(avant, apres, action) {
  const m = apres.profil.mesures;
  if (action.type === 'EXPLORER') m.fouilles += 1;
  const ouverte = (e) => e.ecran.type === 'epreuve' || e.ecran.suite?.type === 'epreuve';
  if (ouverte(apres) && !ouverte(avant)) {
    m.epreuvesVecues += 1;
    if (apres.epreuves.courante.id === TEMPETE) m.tempetesAtteintes += 1;
  }
  if (apres.ecran.type === 'epreuve' && apres.ecran.phase === 'bilan' && apres.epreuves.courante.id === TEMPETE) {
    m.meilleureTempete = Math.max(m.meilleureTempete, reussis(apres));
  }
  // « Passer la tempête » : toucher une île après elle.
  if (apres.epreuves.tempete !== null && !apres.epreuves.comptee && apres.ilesAtteintes > avant.ilesAtteintes) {
    apres.epreuves.comptee = true;
    m.tempetesPassees += 1;
  }
  if (apres.fin && !avant.fin) {
    m.parties += 1;
    if (apres.fin.victoire) {
      m.victoires += 1;
      if (apres.chef && !apres.profil.chefsGagnants.includes(apres.chef)) apres.profil.chefsGagnants.push(apres.chef);
    }
  }
}

/** Valeur actuelle d'une mesure du profil. */
export const valeurDe = (profil, mesure) => (mesure === 'chefsGagnants'
  ? profil.chefsGagnants?.length ?? 0 : profil.mesures?.[mesure] ?? 0);

/** Débloque ce qui doit l'être ; renvoie les identifiants nouveaux. Modifie le profil. */
export function debloquer(profil, contenu) {
  const neufs = contenu.deblocages
    .filter((d) => !profil.debloques.includes(d.id) && valeurDe(profil, d.mesure) >= d.valeur)
    .map((d) => d.id);
  profil.debloques.push(...neufs);
  // Chacun se présentera à la prochaine attente au quai.
  profil.aPresenter.push(...neufs);
  return neufs;
}

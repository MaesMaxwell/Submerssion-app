/**
 * Personnages à débloquer (PLAN_V4, lot D) : ce que le profil mesure d'une partie à l'autre,
 * les conditions, et l'annonce. Un déblocage est gagné même si la partie est perdue.
 */
import { reussis } from './tempete.js';

/**
 * Compare avant et après une action et avance les compteurs du profil. Chaque fait n'est compté
 * qu'à l'action où il se produit : recharger ou abandonner ne compte rien deux fois.
 */
export function mesurer(avant, apres, action) {
  const m = apres.profil.mesures;
  if (action.type === 'EXPLORER') m.fouilles += 1;
  const tempete = (e) => e.ecran.type === 'tempete' || (e.ecran.suite?.type === 'tempete');
  if (tempete(apres) && !tempete(avant) && apres.ecran.phase === 'ouverture') m.tempetesAtteintes += 1;
  if (apres.ecran.type === 'tempete' && apres.ecran.phase === 'bilan') {
    m.meilleureTempete = Math.max(m.meilleureTempete, reussis(apres));
  }
  // « Passer la tempête » : toucher l'île d'après celle où elle vous dépose (la récompense y mène).
  if (action.type !== 'BUTIN' && apres.tempete.faite && !apres.tempete.comptee && apres.ilesAtteintes > avant.ilesAtteintes) {
    apres.tempete.comptee = true;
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

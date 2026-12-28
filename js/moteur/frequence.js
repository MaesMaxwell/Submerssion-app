/**
 * Fréquence des mini-jeux (design/mini-jeux.md § 4) : une règle commune aux jeux de la mer et à ceux du soir.
 */
import { REGLES } from './constantes.js';

/** Les jeux de pêche comptent ensemble pour la fréquence. */
export const PECHE = ['poisson', 'filet', 'filetNuit'];

/**
 * Vrai si le jeu `id` peut s'ouvrir aujourd'hui : jamais le 1er jour, ni le jour d'une négociation ou d'une
 * épreuve, deux jours d'écart entre deux jeux, et le même jeu (les pêches ensemble) pas trop souvent.
 */
export function jeuPermis(etat, id) {
  const { ecartJours, memeJeuJours, memeJeuMax } = REGLES.miniJeux;
  if (etat.jour <= 1) return false;
  if ((etat.negociationsVues ?? []).some((x) => x.jour === etat.jour)) return false;
  if (etat.epreuves?.courante?.jour === etat.jour) return false;
  const liste = Array.isArray(etat.miniJeuxJoues) ? etat.miniJeuxJoues : [];
  const famille = PECHE.includes(id) ? PECHE : [id];
  const memes = liste.filter((x) => famille.includes(x.id));
  if (memes.length >= memeJeuMax) return false;
  return liste.every((x) => etat.jour - x.jour >= ecartJours) && memes.every((x) => etat.jour - x.jour >= memeJeuJours);
}

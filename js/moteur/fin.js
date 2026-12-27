/** Fin de partie (ARCHI § 5) : vérifiée après chaque action. */

/** Déclare la fin ; la première raison trouvée l'emporte. */
export function terminer(etat, victoire, motif) {
  if (!etat.fin) etat.fin = { victoire, motif };
}

/** Équipage vide : défaite, même si le refuge vient d'être atteint. */
export function verifierPopulation(etat) {
  if (etat.chef && !etat.equipage.length) etat.fin = { victoire: false, motif: 'population' };
}

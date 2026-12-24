/**
 * Logger structuré : "contexte | raison | data=…", suivi de l'erreur s'il y en a une.
 * Ne lève jamais : un log qui échoue ne doit pas interrompre la partie.
 */
export function logErreur(contexte, raison, data = null, erreur = undefined) {
  let texte;
  try {
    texte = JSON.stringify(data);
  } catch {
    texte = '[non sérialisable]'; // donnée cyclique : on le dit au lieu de planter
  }
  const ligne = `${contexte} | ${raison} | data=${texte}`;
  if (erreur === undefined) console.error(ligne);
  else console.error(ligne, erreur);
}

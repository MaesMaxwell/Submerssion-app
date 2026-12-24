/**
 * Seul endroit qui calcule les tablées et leurs bonus (PLAN_V3 § 3 et 10).
 * Tout se déduit des noms à bord : aucun compteur à tenir à jour.
 */

export const SEUIL_TABLEE = 3;
export const SEUIL_COMPLET = 4;

/** Tablée d'un équipier, ou undefined. */
export const tableeDe = (contenu, id) => contenu.tablees.find((t) => t.membres.includes(id));

/** Membres à bord par tablée : { mer: 2, cambuse: 3, … }. */
export function comptes(etat, contenu) {
  return Object.fromEntries(contenu.tablees.map((t) => [t.id, etat.equipage.filter((m) => t.membres.includes(m.id)).length]));
}

/** Niveau d'une tablée : 0 (éteinte), 1 (trois membres) ou 2 (quatre et plus). */
export function niveauDe(n) {
  if (n >= SEUIL_COMPLET) return 2;
  return n >= SEUIL_TABLEE ? 1 : 0;
}

/** Niveau d'une tablée dans l'équipage courant. */
export function niveau(etat, contenu, id) {
  const t = contenu.tablees.find((x) => x.id === id);
  return t ? niveauDe(etat.equipage.filter((m) => t.membres.includes(m.id)).length) : 0;
}

/** Gens de mer : +6 % de vitesse par niveau. */
export const bonusVitesse = (etat, contenu) => 1 + 0.06 * niveau(etat, contenu, 'mer');
/** Gens de mer au complet : plus de noyade pendant les tempêtes. */
export const sansNoyade = (etat, contenu) => niveau(etat, contenu, 'mer') === 2;
/** Cambuse : −8 % sur le repas par niveau. */
export const bonusRepas = (etat, contenu) => 1 - 0.08 * niveau(etat, contenu, 'cambuse');
/** Cambuse au complet : moral gagné à chaque repas servi. */
export const moralRepasBonus = (etat, contenu) => (niveau(etat, contenu, 'cambuse') === 2 ? 2 : 0);
/** Atelier : la guérison naturelle passe de 20 % à 40 % par nuit. */
export const bonusGuerison = (etat, contenu) => (niveau(etat, contenu, 'atelier') ? 2 : 1);
/** Atelier au complet : une guérison certaine chaque nuit. */
export const guerisonCertaine = (etat, contenu) => niveau(etat, contenu, 'atelier') === 2;

/** Vrai si ce risque de décision ne fait que du mal. */
const toutMauvais = (effets) => Object.entries(effets).every(([cle, v]) => {
  const bas = Array.isArray(v) ? v[0] : v;
  return ['blesses', 'malades', 'morts', 'risque'].includes(cle) ? bas > 0 : bas < 0;
});

/** Probabilité réelle d'un risque : les Rescapés écartent un tiers des coups du sort. */
export function probaRisque(etat, contenu, r) {
  return niveau(etat, contenu, 'rescapes') && toutMauvais(r.effets) ? (r.p * 2) / 3 : r.p;
}

/**
 * Rescapés au complet : la première mort après chaque île est évitée.
 * Un sacrifice ordonné par le joueur n'est jamais évité. Marque l'usage.
 */
export function mortEvitee(etat, contenu, cause) {
  if (cause === 'cannibalisme' || etat.mortEvitee || niveau(etat, contenu, 'rescapes') < 2) return false;
  etat.mortEvitee = true;
  return true;
}

/** Tablées qui changent de niveau entre deux états : [{ tablee, de, vers }]. */
export function changementsDeTablees(avant, apres, contenu) {
  return contenu.tablees
    .map((t) => ({ tablee: t, de: niveau(avant, contenu, t.id), vers: niveau(apres, contenu, t.id) }))
    .filter((c) => c.de !== c.vers);
}

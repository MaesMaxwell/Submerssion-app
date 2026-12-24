/** Résultats structurés renvoyés par toutes les fonctions publiques (ARCHI § 3.1). */

/** Succès : porte la donnée produite. */
export const ok = (data = null) => ({ ok: true, error: null, data });

/** Échec : porte un message ; aucune donnée partielle. */
export const echec = (error) => ({ ok: false, error: String(error), data: null });

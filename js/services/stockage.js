/**
 * Accès au stockage du navigateur (ARCHI § 4.3). Aucune fonction ne lève :
 * chacune renvoie { ok, error, data } et logue ses échecs.
 */
import { ok, echec } from '../commun/resultat.js';
import { logErreur } from '../commun/journal.js';

export const CLES = {
  partie: 'submerssion.partie.v1',
  profil: 'submerssion.profil.v1',
  reglages: 'submerssion.reglages.v1',
};

/** `support` : objet de type localStorage (celui du navigateur par défaut). */
export function creerStockage(support) {
  /** Le simple accès à localStorage peut lever (navigation privée, réglage bloquant). */
  const acces = () => support ?? globalThis.window?.localStorage ?? null;

  function proteger(contexte, cle, travail) {
    try {
      const s = acces();
      if (!s) {
        logErreur(contexte, 'aucun stockage sur cet appareil', cle);
        return echec('Stockage indisponible.');
      }
      return travail(s);
    } catch (erreur) {
      logErreur(contexte, 'stockage en échec', cle, erreur);
      return echec('Stockage indisponible.');
    }
  }

  return {
    /** ok() si l'on peut réellement écrire ; absent hors navigateur. */
    disponible: () => proteger('services.stockage.disponible', null, (s) => {
      s.setItem('submerssion.essai', '1');
      s.removeItem('submerssion.essai');
      return ok();
    }),
    /** data : la valeur décodée, ou null si rien n'est enregistré. */
    lire: (cle) => proteger('services.stockage.lire', cle, (s) => {
      const texte = s.getItem(cle);
      return ok(texte === null || texte === undefined ? null : JSON.parse(texte));
    }),
    ecrire: (cle, valeur) => proteger('services.stockage.ecrire', cle, (s) => {
      s.setItem(cle, JSON.stringify(valeur));
      return ok();
    }),
    effacer: (cle) => proteger('services.stockage.effacer', cle, (s) => {
      s.removeItem(cle);
      return ok();
    }),
  };
}

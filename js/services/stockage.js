/**
 * Accès au stockage du navigateur (ARCHI § 4.3). Aucune fonction ne lève :
 * chacune renvoie { ok, error, data } et logue ses échecs.
 */
import { ok, echec } from '../commun/resultat.js';
import { logErreur } from '../commun/journal.js';

export const CLES = {
  partie: 'submerssion.partie.v4',
  profil: 'submerssion.profil.v2',
  reglages: 'submerssion.reglages.v1', // l'avertissement déjà accepté reste acquis
};

/**
 * Version annoncée par le message d'arrêt (PLAN_V6 § B) : une partie d'une version antérieure est arrêtée
 * avec un message, une seule fois.
 */
export const ARRET_VERSION = 3;

/** Partie d'avant les épreuves : arrêtée avec le message. */
export const CLE_PARTIE_V3 = 'submerssion.partie.v3';

/** Partie d'avant le chef et le quai : annoncée « arrêtée », pas « tout a été effacé ». */
export const CLE_PARTIE_V2 = 'submerssion.partie.v2';

/** Clés d'avant la version 2 : effacées une fois la remise à zéro annoncée. */
export const ANCIENNES_CLES = ['submerssion.partie.v1', 'submerssion.profil.v1'];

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
    /** data : vrai si une valeur est enregistrée, même illisible. */
    existe: (cle) => proteger('services.stockage.existe', cle, (s) => ok(s.getItem(cle) !== null && s.getItem(cle) !== undefined)),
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

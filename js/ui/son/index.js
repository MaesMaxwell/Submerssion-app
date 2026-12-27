/**
 * Le son dans le navigateur (PLAN_V6 § F) : démarrage au premier toucher, silence quand
 * la page est cachée, réglages. Aucune fonction ne lève ; sans audio, le jeu se joue muet.
 */
import { ok, echec } from '../../commun/resultat.js';
import { logErreur } from '../../commun/journal.js';
import { creerSourceAudio } from '../../services/audio.js';
import { creerMoteur } from './moteur.js';

/**
 * Gestes qui autorisent le son. Au doigt, les navigateurs n'acceptent que la levée
 * (`pointerup`, `touchend`) : `pointerdown` seul ne suffit pas sur téléphone.
 */
const GESTES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];

/**
 * Renvoie { suivre(scene), jouer(nom), regler(reglages), etat(), arreter() }.
 * `fenetre` et `source` (les fichiers son) sont remplaçables pour les vérifications.
 */
export function creerSon({ fenetre = globalThis.window, reglages = {}, source = creerSourceAudio() } = {}) {
  let choix = { musique: reglages.musique !== false, bruitages: reglages.bruitages !== false };
  let scene = null;
  let ctx = null;
  let moteur = null;
  let perdu = false; // ce navigateur ne peut pas jouer de son : on n'insiste pas

  const doc = fenetre?.document;
  const muet = () => !choix.musique && !choix.bruitages;
  const cachee = () => doc?.visibilityState === 'hidden';

  const protege = (contexte, travail) => {
    try {
      return travail() ?? ok();
    } catch (erreur) {
      logErreur(contexte, 'son impossible', null, erreur);
      return echec('Son impossible.');
    }
  };

  /** Met en pause : la lecture reprendra là où elle s'est arrêtée. */
  function dormir() {
    ctx?.suspend().catch((erreur) => logErreur('ui.son.dormir', 'pause refusée', null, erreur));
  }

  /** Crée le contexte au besoin et relance la lecture. Sans effet si tout est coupé. */
  function eveiller() {
    if (perdu || muet() || cachee()) return ok();
    if (!ctx) {
      const Contexte = fenetre?.AudioContext ?? fenetre?.webkitAudioContext;
      if (!Contexte) {
        perdu = true;
        console.warn('ui.son.eveiller | audio absent de ce navigateur | data=null');
        return echec('Audio absent.');
      }
      try {
        ctx = new Contexte();
      } catch (erreur) {
        perdu = true;
        logErreur('ui.son.eveiller', 'contexte audio refusé', null, erreur);
        return echec('Audio absent.');
      }
      const cree = creerMoteur(ctx, source);
      if (!cree.ok) {
        perdu = true;
        return cree;
      }
      moteur = cree.data;
      moteur.regler(choix);
      if (scene) moteur.appliquer(scene);
      moteur.charger(); // ne rejette jamais ; les sons arrivent quand ils sont prêts
    }
    // Refusé hors d'un geste (ou interrompu par un appel) : le geste suivant réessaiera.
    if (ctx.state !== 'running') ctx.resume().catch((erreur) => logErreur('ui.son.eveiller', 'reprise refusée', null, erreur));
    return ok();
  }

  const geste = () => protege('ui.son.geste', () => eveiller());
  const visibilite = () => protege('ui.son.visibilite', () => {
    if (!ctx) return;
    if (cachee()) dormir();
    else eveiller();
  });

  protege('ui.son.creer', () => {
    for (const g of GESTES) fenetre.addEventListener(g, geste, { capture: true, passive: true });
    doc.addEventListener('visibilitychange', visibilite);
  });

  return {
    /** La scène à faire entendre ; retenue même avant le premier toucher. */
    suivre: (nouvelle) => protege('ui.son.suivre', () => {
      scene = nouvelle;
      return moteur?.appliquer(nouvelle);
    }),
    /** Un bruitage. Avant le premier toucher ou bruitages coupés : silence, sans erreur. */
    jouer: (nom) => protege('ui.son.jouer', () => {
      if (!nom || !choix.bruitages || cachee() || ctx?.state !== 'running') return ok();
      return moteur.effet(nom);
    }),
    /** `parGeste` : appelé depuis un toucher, qui autorise alors à démarrer le son. */
    regler: (nouveaux, { parGeste = false } = {}) => protege('ui.son.regler', () => {
      choix = { musique: nouveaux?.musique !== false, bruitages: nouveaux?.bruitages !== false };
      moteur?.regler(choix);
      if (muet()) dormir();
      else if (ctx || parGeste) eveiller();
    }),
    /** data : ce que le son est en train de faire (vérifications). */
    etat: () => protege('ui.son.etat', () => ok({
      contexte: ctx?.state ?? null, reglages: { ...choix }, scene: scene && { ...scene },
      ...(moteur?.etat().data ?? {}),
    })),
    arreter: () => protege('ui.son.arreter', () => {
      for (const g of GESTES) fenetre.removeEventListener(g, geste, { capture: true });
      doc.removeEventListener('visibilitychange', visibilite);
      moteur?.arreter();
      ctx?.close().catch((erreur) => logErreur('ui.son.arreter', 'fermeture refusée', null, erreur));
      ctx = null;
      moteur = null;
    }),
  };
}

/**
 * Animations et attentes, toutes interruptibles : pendant une séquence, un toucher
 * ou une touche du clavier la termine immédiatement (design/specs/05-cartes.md § 4).
 */
import { logErreur } from '../commun/journal.js';

let saute = false;
const enAttente = new Set(); // fonctions qui terminent les attentes en cours

/** Vrai si le joueur demande moins de mouvement. */
export const calme = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const doux = (k) => (k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2);

/** Attend `ms`, ou moins si la séquence est sautée. */
export function attendre(ms) {
  if (saute || !(ms > 0)) return Promise.resolve();
  return new Promise((fini) => {
    const finir = () => { clearTimeout(minuteur); enAttente.delete(finir); fini(); };
    const minuteur = setTimeout(finir, ms);
    enAttente.add(finir);
  });
}

/** Appelle `f(k)` avec k de 0 à 1 ; en mouvement réduit ou après un saut, f(1) directement. */
export function animer(ms, f) {
  return new Promise((fini) => {
    let debut = null;
    const pas = (t) => {
      try {
        debut ??= t;
        const k = saute || calme() || !ms ? 1 : Math.min(1, Math.max(0, (t - debut) / ms));
        f(doux(k));
        if (k < 1) requestAnimationFrame(pas);
        else fini();
      } catch (erreur) {
        logErreur('ui.anim', 'animation interrompue', null, erreur);
        fini();
      }
    };
    if (saute || calme() || !ms) pas(0);
    else requestAnimationFrame(pas);
  });
}

/**
 * Arrête le clic du toucher en cours : la séquence peut se terminer avant qu'il
 * n'arrive, et le bouton sous le doigt serait alors actionné.
 */
function avalerClic() {
  const bloquer = (e) => {
    if (e.detail === 0) return; // clavier
    e.stopPropagation();
    e.preventDefault();
    retirer();
  };
  const retirer = () => {
    document.removeEventListener('click', bloquer, true);
    document.removeEventListener('pointerdown', retirer, true);
  };
  document.addEventListener('click', bloquer, true);
  // Geste sans clic (glisser) : le blocage tombe au toucher suivant.
  setTimeout(() => document.addEventListener('pointerdown', retirer, true));
}

/** Exécute une suite d'animations que le joueur peut sauter ; ne lève jamais. */
export async function sequence(travail) {
  saute = false;
  const passer = (e) => {
    // Le toucher ou la touche qui passe la séquence ne joue rien d'autre.
    if (e?.type === 'pointerdown') avalerClic();
    else if (e?.key === 'Enter' || e?.key === ' ') e.preventDefault();
    saute = true;
    for (const finir of [...enAttente]) finir();
  };
  document.addEventListener('pointerdown', passer, true);
  document.addEventListener('keydown', passer, true);
  try {
    await travail();
  } catch (erreur) {
    logErreur('ui.sequence', 'séquence interrompue', null, erreur);
  } finally {
    document.removeEventListener('pointerdown', passer, true);
    document.removeEventListener('keydown', passer, true);
    saute = false;
  }
}

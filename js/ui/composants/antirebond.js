/**
 * Anti double appui. Après un toucher, l'écran change : le bouton qui arrive sous
 * le doigt est neutralisé un court instant (aria-disabled), les autres restent libres.
 */
const DUREE_MS = 450; // couvre un double appui, sans gêner un joueur qui a lu
const MARGE_PX = 24; // un second appui tombe rarement au même pixel

/** Renvoie { proteger } : à appeler après chaque changement d'affichage. */
export function antirebond(doc) {
  let dernier = null;
  // Capture : on note le point et on bloque avant le gestionnaire du bouton.
  doc.addEventListener('click', (e) => {
    if (e.target.closest?.('button[aria-disabled="true"]')) {
      e.stopPropagation();
      e.preventDefault();
    } else if (e.detail > 0) { // detail 0 : clavier, sans position
      dernier = { x: e.clientX, y: e.clientY, t: performance.now() };
    }
  }, true);

  return {
    /** Neutralise les boutons de `racine` situés près du dernier appui. */
    proteger(racine) {
      if (!dernier) return;
      const reste = DUREE_MS - (performance.now() - dernier.t);
      if (reste <= 0) return;
      // Un bouton déjà indisponible le reste : on ne doit pas le réactiver ensuite.
      for (const bouton of racine.querySelectorAll('button:not([aria-disabled])')) {
        const r = bouton.getBoundingClientRect();
        if (dernier.x < r.left - MARGE_PX || dernier.x > r.right + MARGE_PX
          || dernier.y < r.top - MARGE_PX || dernier.y > r.bottom + MARGE_PX) continue;
        bouton.setAttribute('aria-disabled', 'true');
        setTimeout(() => bouton.removeAttribute('aria-disabled'), reste);
      }
    },
  };
}

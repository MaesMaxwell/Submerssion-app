/**
 * Écran de négociation (design/specs/13) : la phrase de l'autre, la jauge à 5 cases, les trois résultats et
 * trois répliques au pouce. Aucune règle ici : chaque réplique est envoyée au moteur, qui tire et enregistre.
 */
import { el, bouton, surEvenement } from '../dom.js';
import { logErreur } from '../../commun/journal.js';

const VERROU_MS = 600; // pas de double réplique
const FIN_MS = 900; // la dernière réaction reste lisible ; un toucher abrège

/** Pose le dialogue dans `hote`. `envoyer(action)` rend la vue suivante de la négociation, ou null. */
export function ouvrirDialogue(hote, vueInitiale, { envoyer }) {
  let n = vueInitiale;
  let ferme = false;
  let minuteur = 0;
  let conclu = false;

  const tete = el('header', { class: 'nego-tete' });
  const autre = el('p', { class: 'nego-autre', tabindex: '-1' });
  const jauge = el('div', { class: 'nego-jauge' });
  const resultats = el('ul', { class: 'nego-resultats' });
  const qui = el('p', { class: 'nego-qui' });
  const reaction = el('p', { class: 'nego-reaction', role: 'status' });
  const choix = el('div', { class: 'nego-choix' });
  const racine = el('div', { id: 'negociation', role: 'dialog', 'aria-label': n.titre }, tete, autre, jauge, resultats, qui, reaction, choix);

  function dessiner() {
    tete.replaceChildren(el('h1', {}, n.titre), el('span', {}, n.phase === 'fin' ? '' : n.tour));
    autre.textContent = n.muet ? n.situation : n.autre;
    jauge.replaceChildren(
      el('span', { class: 'nego-cases', role: 'img', 'aria-label': `Accord : ${n.jauge} sur ${n.max}` },
        Array.from({ length: n.max }, (_, i) => el('i', { class: i < n.jauge ? 'pleine' : '' }))),
      el('b', {}, `${n.jauge} sur ${n.max}`), el('small', {}, n.regle));
    // La ligne en cours est marquée d'un « > » et en gras : lisible sans couleur.
    resultats.replaceChildren(...n.resultats.map((r) => el('li', { class: r.courant ? 'courant' : '' },
      `${r.courant ? '> ' : ''}${r.cases}  ${r.nom} : ${r.effet}`)));
    qui.textContent = n.orateur;
    reaction.textContent = n.reaction?.texte ?? '';
    choix.replaceChildren(...(n.phase === 'dialogue' ? n.repliques.map((r, i) => el('button', {
      type: 'button', class: 'replique', clic: () => dire(i),
    }, el('span', { class: 'replique-risque' }, `${r.nom.toUpperCase()} ${'■'.repeat(r.carres)}  ${r.gain}${r.versAccord ? `  ${r.versAccord}` : ''}`),
    el('span', { class: 'replique-texte' }, r.texte))) : []));
  }

  /** Minuteur protégé : une panne après un délai est loguée, jamais relancée nue. */
  const plusTard = (ms, puis) => setTimeout(() => {
    try { puis(); } catch (erreur) { logErreur('ui.negociation', 'suite impossible', n.id, erreur); }
  }, ms);

  const verrouiller = (oui) => { for (const b of choix.querySelectorAll('button')) b.disabled = oui; };

  function dire(i) {
    if (ferme || n.phase !== 'dialogue') return;
    const suite = envoyer({ type: 'REPLIQUE', choix: i });
    if (!suite) return;
    n = suite;
    dessiner();
    if (n.phase === 'fin') { terminer(); return; }
    verrouiller(true);
    clearTimeout(minuteur);
    minuteur = plusTard(VERROU_MS, () => {
      verrouiller(false);
      // Le focus reste sur la réplique utilisée.
      choix.querySelectorAll('button')[i]?.focus({ preventScroll: true });
    });
  }

  /** Dernière réaction lisible, puis le résultat ; un toucher ou une touche abrège. */
  function terminer() {
    if (conclu) return;
    conclu = true;
    const conclure = () => {
      if (ferme) return;
      clearTimeout(minuteur);
      envoyer({ type: 'CONTINUER' });
    };
    const suivant = bouton('Continuer', conclure, '', 'principal');
    choix.replaceChildren(suivant);
    suivant.focus({ preventScroll: true });
    minuteur = plusTard(FIN_MS, conclure);
  }

  surEvenement(racine, 'keydown', (e) => {
    if (e.repeat || !['1', '2', '3', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const boutons = [...choix.querySelectorAll('button:not([disabled])')];
    if (e.key.startsWith('Arrow')) {
      const i = boutons.indexOf(document.activeElement);
      const pas = e.key === 'ArrowDown' ? 1 : -1;
      boutons[i < 0 ? 0 : (i + pas + boutons.length) % boutons.length]?.focus();
    } else if (boutons.length === 3) boutons[Number(e.key) - 1].click();
  });

  try {
    hote.append(racine);
    dessiner();
    // Reprise sur une conclusion (rechargement, retour au menu) : on va au résultat.
    if (n.phase === 'fin') terminer();
    else autre.focus({ preventScroll: true });
  } catch (erreur) {
    logErreur('ui.negociation', 'dialogue impossible', n.id, erreur);
    racine.remove();
    return null;
  }
  return { fermer: () => { ferme = true; clearTimeout(minuteur); racine.remove(); } };
}

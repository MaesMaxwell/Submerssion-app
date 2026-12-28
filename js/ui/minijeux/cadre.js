/**
 * Cadre commun des mini-jeux (design/specs/12) : présentation, jeu, pause et fin. Il signale chaque essai au
 * moteur par `envoyer` et ne calcule aucun gain. Le temps ne court qu'après « Commencer » ; page cachée : pause.
 */
import { el, bouton, surEvenement } from '../dom.js';
import { calme } from '../anim.js';
import { logErreur } from '../../commun/journal.js';
import { filet } from './filet.js';
import { poisson } from './poisson.js';
import { repecher } from './sauvetage.js';
import { ecoper } from './ecoper.js';
import { voile } from './voile.js';
import { chanson } from './chanson.js';
import { gaffe } from './gaffe.js';
import { mouette } from './mouette.js';
import { decombres } from './decombres.js';
import { toits } from './toits.js';

const JEUX = { filet, filetNuit: filet, poisson, repecher, ecoper, voile, chanson, gaffe, mouette, decombres, toits };
const FIN_MS = 900; // le dernier mot reste lisible avant la carte de résultat

/**
 * Pose le cadre dans `hote`. `envoyer(action)` rend la vue suivante (ou null si refusé) ;
 * `toujoursPasser()` enregistre le réglage ; `quitter()` revient au menu si le jeu ne peut pas continuer.
 * Rend { fermer() }. Un jeu inconnu rend null.
 */
export function ouvrirCadre(hote, vueInitiale, { envoyer, toujoursPasser, quitter }) {
  let m = vueInitiale;
  let jeu = null;
  let minuteurs = new Set();
  let enPause = false;
  let ferme = false;
  const calmeIci = calme();

  const titre = el('h1', { tabindex: '-1' }, '');
  const consigne = el('p', { class: 'jeu-consigne' });
  const enjeu = el('p', { class: 'jeu-enjeu' });
  const aide = el('p', { class: 'jeu-aide' });
  const marques = el('p', { class: 'jeu-marques' });
  const mot = el('p', { class: 'jeu-mot', role: 'status' });
  const zone = el('div', { class: 'jeu-zone' });
  const pied = el('div', { class: 'jeu-pied' });
  const racine = el('div', { id: 'minijeu', role: 'dialog', 'aria-label': m.titre ?? 'Mini-jeu' },
    el('div', { class: 'jeu-plaque' }, titre, consigne, enjeu, aide, marques), zone, mot, pied);

  /** Tous les minuteurs passent ici : la pause et la fermeture les arrêtent d'un coup. */
  const attendre = (ms, puis) => {
    const id = setTimeout(() => {
      minuteurs.delete(id);
      try { puis(); } catch (erreur) { logErreur('ui.minijeu', 'étape du jeu impossible', m.id, erreur); }
    }, ms);
    minuteurs.add(id);
  };
  const annuler = () => { for (const id of minuteurs) clearTimeout(id); minuteurs = new Set(); };

  function plaque() {
    titre.textContent = m.mots.titre;
    consigne.textContent = calmeIci ? m.consigneReduite : m.consigne;
    enjeu.textContent = m.enjeu;
    aide.textContent = m.aide;
    // Repêcher et la gaffe sans mouvement : un seul choix, aucun essai à compter.
    // Entre les toits en mouvement : on compte les chocs, pas les obstacles.
    if (m.id === 'toits' && !m.disposition.calme) {
      marques.textContent = jeu ? m.mots.chocs.replace('{n}', m.chocs) : '';
      return;
    }
    marques.textContent = jeu && m.essais && !(calmeIci && (m.id === 'repecher' || m.id === 'gaffe'))
      ? `Essai ${Math.min(m.essais, m.touches.length + 1)} sur ${m.essais}  `
        + Array.from({ length: m.essais }, (_, i) => (i >= m.marques.length ? '○' : m.marques[i] ? '●' : '✗')).join(' ')
      : '';
  }

  /** « Passer » garde sa place une fois disparu : rien ne remonte sous le pouce. */
  function poserPied() {
    pied.replaceChildren(m.passer ? bouton(m.passer, () => agir({ type: 'MINI_PASSER' }), '', 'jeu-passer') : '');
  }

  /** Envoie l'action ; une action finale ferme le cadre (l'application reprend la main). */
  function agir(action) {
    if (ferme) return null;
    const suite = envoyer(action);
    if (suite) { m = suite; plaque(); poserPied(); }
    return suite;
  }

  /** Sortie de dernier recours : le jeu reste enregistré, on le retrouvera en reprenant la partie. */
  const versLeMenu = () => el('button', { type: 'button', class: 'lien', clic: () => quitter() }, m.commun.menu);

  /**
   * Fin du jeu refusée ou en échec : plus rien ne se joue, mais l'écran garde un bouton pour réessayer
   * et un lien vers le menu.
   */
  function secours(reessayer) {
    annuler();
    jeu?.arreter();
    jeu = null;
    mot.textContent = m.commun.panne;
    mot.className = 'jeu-mot mauvais';
    const encore = bouton(m.commun.reessayer, reessayer, '', 'principal jeu-commencer');
    zone.replaceChildren(el('div', { class: 'jeu-depart' }, encore, versLeMenu()));
    encore.focus({ preventScroll: true });
  }

  const outils = {
    calme: calmeIci,
    attendre,
    annuler,
    essai(choix, texte, classe) {
      mot.textContent = texte;
      mot.className = `jeu-mot ${classe ?? ''}`;
      const suite = agir({ type: 'MINI_ESSAI', choix });
      if (!suite) {
        // Essai non compté : le mot est retiré, le jeu se rouvre ; sans « Passer », le menu reste la sortie.
        if (!ferme) {
          mot.textContent = m.commun.panne;
          mot.className = 'jeu-mot mauvais';
          if (!m.passer) pied.replaceChildren(versLeMenu());
        }
        return false;
      }
      jeu.maj(suite);
      if (suite.fini) attendre(FIN_MS, conclure);
      return true;
    },
    /** Repêcher sans mouvement : l'endroit choisi donne le résultat. */
    choisir(choix) {
      const suite = agir({ type: 'MINI_ZONE', choix });
      if (suite?.fini) attendre(FIN_MS, conclure);
      else if (!suite && !ferme) mot.textContent = m.commun.panne;
      return Boolean(suite);
    },
    /** Temps écoulé (écoper) : le moteur note ce qui a été fait. */
    fin() {
      const suite = agir({ type: 'MINI_FIN' });
      if (suite?.fini) {
        zone.replaceChildren(); // après un « Réessayer » réussi, le bouton ne doit pas rester
        attendre(FIN_MS, conclure);
      } else if (!suite && !ferme) secours(outils.fin);
    },
  };

  function conclure() {
    annuler();
    mot.textContent = m.resultat;
    mot.className = 'jeu-mot';
    // Réussie, l'action ferme le cadre ; sinon il faut laisser un geste au joueur.
    if (!agir({ type: 'MINI_CONCLURE' }) && !ferme) secours(conclure);
  }

  function lancer() {
    zone.replaceChildren();
    mot.textContent = '';
    const monter = JEUX[m.id];
    jeu = monter(zone, m, outils);
    plaque();
    zone.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
  }

  function presentation() {
    const commencer = bouton(m.commun.commencer, lancer, '', 'principal jeu-commencer');
    zone.replaceChildren(el('div', { class: 'jeu-depart' }, commencer,
      m.jouees === 3 && m.id !== 'repecher' ? el('button', { type: 'button', class: 'lien', clic: () => { toujoursPasser(); agir({ type: 'MINI_PASSER' }); } }, m.commun.toujoursPasser) : null));
    commencer.focus({ preventScroll: true });
  }

  function pause() {
    if (enPause || !jeu || m.fini) return;
    enPause = true;
    jeu.arreter();
    annuler();
    const reprendre = bouton(m.commun.reprendre, () => {
      enPause = false;
      voilePause.remove();
      if (jeu.reprendre) jeu.reprendre();
      else zone.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
    }, '', 'principal');
    const voilePause = el('div', { class: 'jeu-pause' }, el('p', {}, m.commun.pause), reprendre);
    racine.append(voilePause);
    reprendre.focus({ preventScroll: true });
  }

  const surVisibilite = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', surVisibilite);
  surEvenement(racine, 'keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (m.passer) agir({ type: 'MINI_PASSER' });
      else pause();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const cibles = [...zone.querySelectorAll('button:not([disabled])')];
      if (cibles.length < 2) return;
      e.preventDefault();
      const i = cibles.indexOf(document.activeElement);
      cibles[(i + (e.key === 'ArrowRight' ? 1 : cibles.length - 1) + cibles.length) % cibles.length].focus();
    }
  });

  const fermer = () => {
    if (ferme) return;
    ferme = true;
    annuler();
    jeu?.arreter();
    document.removeEventListener('visibilitychange', surVisibilite);
    racine.remove();
  };

  try {
    if (!JEUX[m.id]) {
      logErreur('ui.minijeu', 'jeu inconnu', m.id);
      return null;
    }
    hote.append(racine);
    // Mouvement réduit, avant tout essai : le poisson laisse sa place au filet, les mouettes se posent,
    // les toits deviennent des carrefours.
    if (calmeIci && (m.id === 'poisson' || ((m.id === 'mouette' || m.id === 'toits') && !m.disposition.calme)) && !m.touches.length) {
      const suite = envoyer({ type: 'MINI_CALME' });
      if (suite) m = suite;
    }
    plaque();
    poserPied();
    // Jeu déjà fini (dernier essai fait puis retour au menu) : on conclut.
    if (m.fini) attendre(FIN_MS, conclure);
    else presentation();
  } catch (erreur) {
    logErreur('ui.minijeu', 'cadre impossible', m.id, erreur);
    racine.remove();
    return null;
  }
  return { fermer };
}

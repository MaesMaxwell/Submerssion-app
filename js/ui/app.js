/** Assemble les écrans. L'interface ne parle qu'à la couche service. */
import { ok, echec } from '../commun/resultat.js';
import { logErreur } from '../commun/journal.js';
import { el, bouton, surEvenement } from './dom.js';
import { menu, avertissement, difficulte } from './ecrans/accueil.js';
import { jeu } from './ecrans/jeu.js';
import { bandeau } from './composants/bandeau.js';
import { panneau, journal, explications } from './composants/panneau.js';
import { equipage } from './composants/equipe.js';
import { savoirs } from './composants/savoirs.js';
import { icone } from './composants/icones.js';
import { antirebond } from './composants/antirebond.js';

/** Lance l'application dans `racine`. */
export function demarrerApp(racine, service) {
  if (!(racine instanceof Element) || typeof service?.accueil !== 'function') {
    logErreur('ui.demarrerApp', 'racine ou service invalide', null);
    return echec('Affichage impossible.');
  }
  const garde = antirebond(racine.ownerDocument);
  let page = 'menu';
  let message = '';
  let avant = null; // bandeau et niveau d'eau précédents, pour animer ce qui change
  let niveauAvant = 0;

  /** Renvoie data, ou affiche le message d'échec sans interrompre la partie. */
  function lire(resultat) {
    if (resultat.ok) return resultat.data;
    message = resultat.error;
    logErreur('ui.app', 'action refusée', resultat.error);
    return null;
  }

  function aller(cible) {
    page = cible;
    rendre();
  }

  let panneauOuvert = null; // { element, fermer }

  /** Ouvre un panneau ; `boutons(fermer)` remplace le bouton Fermer. */
  function ouvrir(nom, contenu, boutons) {
    panneauOuvert?.fermer();
    const origine = document.activeElement;
    const fermer = () => {
      panneauOuvert = null;
      p.remove();
      racine.inert = false;
      // Le focus revient au bouton qui a ouvert le panneau, s'il existe encore.
      if (origine?.isConnected) origine.focus({ preventScroll: true });
      garde.proteger(racine);
    };
    const p = panneau(nom, contenu, fermer, boutons?.(fermer));
    surEvenement(p, 'keydown', (e) => { if (e.key === 'Escape') fermer(); });
    document.body.append(p);
    racine.inert = true; // le jeu derrière ne reçoit plus ni toucher ni clavier
    p.querySelector('h2').focus();
    garde.proteger(p);
    panneauOuvert = { element: p, fermer };
    return p;
  }

  /** Panneau dont le contenu change après une action (équipage, savoirs). */
  function ouvrirVivant(nom, composer) {
    let zone = null;
    let message = null;
    const redessiner = (retour = '') => {
      const contenu = composer(redessiner);
      if (!zone || contenu === null) return;
      const defilement = zone.scrollTop;
      const corps = zone.querySelector('.corps');
      corps.replaceChildren(...[contenu].flat(Infinity).filter(Boolean));
      message.textContent = retour;
      zone.scrollTop = defilement;
      garde.proteger(zone);
    };
    message = el('p', { class: 'retour', role: 'status' });
    const p = ouvrir(nom, [message, el('div', { class: 'corps' })]);
    zone = p.querySelector('.zone');
    redessiner();
  }

  /** Membres du panneau d'équipe : un geste redessine le jeu puis le panneau. */
  function ouvrirEquipe(deplierMalades = false) {
    const ouverts = new Set();
    // Venu du bouton « Soigner » : les fiches à soigner sont déjà ouvertes.
    if (deplierMalades === true) {
      for (const m of lire(service.vue())?.equipe ?? []) if (m.inapte) ouverts.add(m.id);
    }
    ouvrirVivant('Équipage', (redessiner) => {
      const vue = lire(service.vue());
      if (!vue) return null;
      return [el('p', { class: 'discret' }, `À bord : ${vue.equipe.length}. Médicaments : ${vue.bandeau.medicaments}. Touchez un nom.`),
        equipage(vue.equipe, ouverts, (action) => {
          const suite = lire(service.envoyer(action));
          const dernier = suite?.journal.at(-1)?.texte ?? message;
          rendre(false);
          redessiner(dernier);
        })];
    });
    if (deplierMalades === true) document.querySelector('.panneau details[open]')?.scrollIntoView({ block: 'nearest' });
  }

  function ouvrirSavoirs() {
    ouvrirVivant('Savoirs', (redessiner) => {
      const v = lire(service.savoirs());
      if (!v) return null;
      const apres = (resultat, retour) => {
        lire(resultat);
        rendre(false);
        redessiner(resultat.ok ? retour : resultat.error);
      };
      const oublier = () => ouvrir('Tout oublier ?', el('p', {}, 'Vos savoirs et votre expérience seront effacés.'),
        (fermer) => [bouton('Effacer', () => { lire(service.oublier()); fermer(); rendre(false); ouvrirSavoirs(); }),
          bouton('Garder', () => { fermer(); ouvrirSavoirs(); }, '', 'principal')]);
      return savoirs(v, (id) => apres(service.apprendre(id), 'Savoir appris.'), oublier);
    });
  }

  /** Données d'accueil ; en cas d'échec, affiche le message et renvoie null. */
  function accueilOuMessage() {
    const accueil = lire(service.accueil());
    if (!accueil) rendre();
    return accueil;
  }

  /** Explications, placées sur l'entrée `cle` si elle est demandée. */
  const aide = (cle, bandeauActuel) => {
    const accueil = accueilOuMessage();
    if (!accueil) return;
    const p = ouvrir('Ce que ça veut dire', explications(accueil.regles, bandeauActuel));
    if (typeof cle === 'string') p.querySelector(`[data-cle="${cle}"]`)?.scrollIntoView({ block: 'start' });
  };

  const detail = (chiffres) => ouvrir('Détail de la traversée',
    el('ul', { class: 'lignes' }, chiffres.map((c) => el('li', {}, `${c.nom} : ${c.valeur}`))));

  const nouvellePartie = () => {
    const accueil = accueilOuMessage();
    if (accueil) aller(accueil.avertissementAccepte ? 'difficulte' : 'avertissement');
  };

  const nav = {
    menu: () => aller('menu'),
    reprendre: () => aller('jeu'),
    nouvelle: () => {
      if (!accueilOuMessage()?.enCours) return nouvellePartie();
      return ouvrir('Abandonner la partie en cours ?', el('p', {}, 'Elle sera remplacée par la nouvelle.'),
        (fermer) => [bouton('Abandonner', () => { fermer(); nouvellePartie(); }),
          bouton('Garder', fermer, '', 'principal')]);
    },
    avertissement: () => aller('avertissement'),
    aide: () => aide(),
    equipe: () => ouvrirEquipe(),
    soigner: () => ouvrirEquipe(true),
    savoirs: () => ouvrirSavoirs(),
    /** Aucun sacrifice en un seul appui. */
    confirmerSacrifice: (libelle, envoi) => ouvrir('Confirmer', el('p', {}, 'C\'est irréversible.'),
      (fermer) => [bouton(libelle, () => { fermer(); envoi(); }), bouton('Revenir', fermer, '', 'principal')]),
  };

  function commencer(niveau) {
    if (lire(service.commencer(niveau))) aller('jeu');
    else rendre();
  }

  function envoyer(action) {
    lire(service.envoyer(action));
    rendre();
  }

  function composer() {
    const accueil = lire(service.accueil());
    // Sans données d'accueil, seul le message d'échec et un nouvel essai restent affichables.
    if (!accueil) return { noeuds: [el('button', { type: 'button', class: 'action', clic: rendre }, 'Réessayer')] };
    if (page === 'menu') return { noeuds: [menu(accueil, nav)] };
    if (page === 'avertissement') {
      const accepter = () => { lire(service.accepterAvertissement()); aller('difficulte'); };
      return { noeuds: [avertissement(accueil, accepter, nav.menu)] };
    }
    if (page === 'difficulte') return { noeuds: [difficulte(accueil, commencer, nav.menu)] };
    const vue = lire(service.vue());
    if (!vue) return { noeuds: [menu(accueil, nav)] };
    const outil = (nom, libelle, clic, pastille = false) => el('button', { type: 'button', clic },
      icone(nom), libelle, pastille ? el('span', { class: 'pastille', 'aria-label': 'nouveau' }) : null);
    const aApprendre = vue.savoirs?.ouvert && vue.savoirs.rangs.some((r) => r.savoirs.some((x) => x.connu && !x.refus));
    const barre = el('nav', { class: 'barre' },
      vue.ecran.type === 'fin' ? null : outil('menu', 'Menu', nav.menu), // la fin a déjà son bouton Menu
      outil('equipage', 'Équipe', () => ouvrirEquipe()),
      outil('journal', 'Journal', () => ouvrir('Journal', journal(vue.journal))),
      outil('savoirs', 'Savoirs', ouvrirSavoirs, aApprendre),
      outil('aide', 'Aide', () => aide(null, vue.bandeau)));
    const tete = bandeau(vue.bandeau, (cle) => aide(cle, vue.bandeau), avant);
    return { noeuds: [tete, jeu(vue, envoyer, nav, detail), barre], vue };
  }

  /** Redessine l'écran ; renvoie false (et logue) si c'est impossible. */
  function rendre(focaliser = true) {
    try {
      const { noeuds, vue } = composer();
      racine.dataset.ecran = vue ? vue.ecran.type : page;
      racine.dataset.lieu = vue?.lieu ?? 'mer';
      racine.dataset.moment = vue?.moment ?? 'jour';
      // L'eau part de son ancien niveau puis monte, une fois le nouvel écran posé.
      const niveau = vue ? vue.niveauEau : 0.2;
      racine.style.setProperty('--niveau-eau', String(vue ? Math.min(niveauAvant, niveau) : niveau));
      racine.replaceChildren(...noeuds);
      requestAnimationFrame(() => requestAnimationFrame(() => racine.style.setProperty('--niveau-eau', String(niveau))));
      avant = vue?.bandeau ?? null;
      niveauAvant = vue ? niveau : 0;
      if (message) {
        racine.prepend(el('p', { class: 'message', role: 'status' }, message));
        message = '';
      }
      if (focaliser !== false) racine.querySelector('h1')?.focus({ preventScroll: true });
      garde.proteger(racine);
      return true;
    } catch (erreur) {
      logErreur('ui.rendre', 'affichage impossible', { page }, erreur);
      return false;
    }
  }

  return rendre() ? ok() : echec('Affichage impossible.');
}

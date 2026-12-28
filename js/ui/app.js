/**
 * Assemble l'interface : une scène permanente, un HUD et une carte. L'interface ne
 * parle qu'à la couche service ; les séquences animées ne sont que de l'affichage.
 */
import { ok, echec } from '../commun/resultat.js';
import { logErreur } from '../commun/journal.js';
import { el, bouton, surEvenement } from './dom.js';
import { menu, avertissement, remise, arret, majArbres } from './ecrans/accueil.js';
import { carte, pileNeuve, justeAvant } from './ecrans/cartes.js';
import { creerMer, hauteurEau } from './scene/mer.js';
import { trajet, lumiere, rencontre } from './scene/monde.js';
import { jauges, route, reperes } from './composants/hud.js';
import { poserCarte, attendreCarte } from './composants/carte.js';
import { recruter } from './composants/recrutement.js';
import { panneau, journal, explications, itineraire, ficheRadeau, groupesEtCombos, ficheJauge, ficheGroupe } from './composants/panneau.js';
import { equipage, objetsABord } from './composants/equipe.js';
import { arbre, choixInitial } from './composants/arbre.js';
import { antirebond } from './composants/antirebond.js';
import { boutonsSon, boutonMiniJeux } from './composants/reglages-son.js';
import { ouvrirCadre } from './minijeux/cadre.js';
import { ouvrirDialogue } from './composants/negociation.js';
import { creerSon } from './son/index.js';
import { sceneSonore, bruitDuGeste } from './son/choix.js';
import { saluer } from './composants/deuil.js';
import { quandCharge, habiller } from './scene/pixels.js';
import { attendre, calme, sequence } from './anim.js';

/** Lance l'application dans `racine`. */
export function demarrerApp(racine, service) {
  if (!(racine instanceof Element) || typeof service?.accueil !== 'function') {
    logErreur('ui.demarrerApp', 'racine ou service invalide', null);
    return echec('Affichage impossible.');
  }
  const garde = antirebond(racine.ownerDocument);
  // Une touche maintenue ne doit jamais enchaîner des choix (cartes, confirmations, boutons) :
  // la répétition automatique est arrêtée avant d'atteindre le moindre gestionnaire.
  racine.ownerDocument.addEventListener('keydown', (e) => {
    if (!e.repeat || !['Enter', ' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  // Au doigt, pas de contour de focus ; il revient à la première touche du clavier.
  const marque = racine.ownerDocument.documentElement.classList;
  racine.ownerDocument.addEventListener('pointerdown', () => marque.add('tactile'), true);
  racine.ownerDocument.addEventListener('keydown', () => marque.remove('tactile'), true);
  let page = 'menu';
  let message = '';
  let montree = null; // dernière vue de partie affichée : les séquences comparent avec elle
  let passe = ''; // ligne « Juste avant » de la carte en cours (perdue au rechargement)
  let objet = null; // objet de rencontre posé sur la mer (mémoire seulement)
  let eclairage = null; // lumière de la scène, gardée d'une vue à l'autre (§ 3.2)
  let jourDu = null; // jour perdu dans un évènement : l'écran reste à ce jour jusqu'à la fin de son résultat
  let local = pileNeuve();
  let occupe = false; // une séquence est en cours
  let miniJeux = 'jouer'; // réglage lu à l'accueil
  let calque = null; // mini-jeu ou dialogue ouvert par-dessus la mer : { type, fermer() }

  // Structure permanente.
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('id', 'scene');
  svg.setAttribute('aria-hidden', 'true');
  const hud = el('header', { id: 'hud' });
  const chemin = el('button', { type: 'button', id: 'route', 'aria-label': 'Route vers le refuge', clic: () => ouvrirRoute() });
  const cap = el('button', { type: 'button', id: 'cap', clic: () => ouvrirRoute() });
  const plus = el('button', { type: 'button', id: 'plus', 'aria-label': 'Menu du jeu', clic: () => ouvrirPlus() }, '…');
  const radeau = el('button', { type: 'button', id: 'radeau', 'aria-label': 'Voir l\'équipage', clic: () => ouvrirEquipe() });
  const rangee = el('div', { id: 'reperes' });
  const voile = el('div', { id: 'voile', 'aria-hidden': 'true' });
  const annonce = el('div', { id: 'annonce', role: 'status' });
  const zone = el('div', { id: 'zone' });
  const tirage = el('div', { id: 'tirage', role: 'dialog', 'aria-label': 'Nouvelle recrue' });
  const alerte = el('p', { id: 'message', role: 'status' });
  let mer = null;

  // Le son (PLAN_V6 § F) ne bloque jamais le jeu : toutes ses fonctions renvoient un résultat.
  let reglagesSon = { musique: true, bruitages: true }; // remplacés par ceux de l'accueil au premier affichage
  const son = creerSon({ reglages: reglagesSon });
  let musique = null; // gardée pendant les cartes de résultat
  /** Fait entendre la scène de `vue` (null : hors partie). */
  function sonoriser(vue) {
    const eauHaute = vue ? hauteurEau(jourDu ?? vue.bandeau.jour, vue.bandeau.joursTotal) / hauteurEau(2, 2) > 0.4 : false;
    const e = vue?.ecran;
    const parle = e?.type === 'negociation' && e.negociation.phase !== 'entree';
    // La pêche de nuit garde la musique du filet.
    const jeu = e?.type === 'miniJeu' ? e.miniJeu.id.replace('filetNuit', 'filet') : parle ? 'marchandage' : null;
    const r = sceneSonore(vue, { lumiere: eclairage, avant: musique, eauHaute, jeu });
    if (!r.ok) return;
    musique = r.data.musique;
    son.suivre(r.data);
  }
  const basculerSon = (cle) => {
    const suite = lire(service.reglerSon(cle, !reglagesSon[cle]));
    if (!suite) return dire();
    reglagesSon = suite;
    son.regler(suite, { parGeste: true });
    dire(); // un message d'échec d'enregistrement resterait en attente
  };
  const reglerMiniJeux = (valeur) => {
    const suite = lire(service.reglerMiniJeux(valeur));
    if (suite) miniJeux = suite;
    dire();
    // La carte « à l'eau » écrit un risque différent selon le réglage.
    if (suite && page === 'jeu' && montree?.ecran.type === 'aLEau' && !calque) changer();
  };
  const reglagesDuSon = () => [boutonsSon(() => reglagesSon, basculerSon),
    boutonMiniJeux(() => miniJeux, () => reglerMiniJeux(miniJeux === 'passer' ? 'jouer' : 'passer'))];

  // --- Calques : mini-jeux ---

  /** Ce qui reste derrière un calque ne reçoit ni toucher ni clavier. */
  const derriere = () => [hud, chemin, cap, plus, rangee, radeau, zone];

  function fermerCalque() {
    calque?.fermer();
    calque = null;
    racine.classList.remove('en-calque');
    for (const n of derriere()) n.inert = occupe && n !== zone;
  }

  /** Envoie une action faite dans un calque ; sans séquence tant qu'il reste ouvert. */
  function depuisCalque(action, type) {
    const avant = montree;
    let vue = null;
    try {
      vue = lire(service.envoyer(action));
    } catch (erreur) {
      // Le calque reste ouvert : il propose lui-même de réessayer.
      logErreur('ui.calque', 'action impossible', action?.type ?? null, erreur);
      message = 'Une erreur est survenue. Réessayez.';
    }
    dire();
    if (!vue) return null;
    if (vue.ecran.type === type && !vue.resultat?.attente) {
      montree = vue;
      poserHud(vue);
      return vue;
    }
    // Le calque se ferme : la suite se joue comme après une carte.
    fermerCalque();
    enchainer(avant, vue, action);
    return null;
  }

  /** Les écrans joués dans un calque : de quoi l'ouvrir et le geste de secours s'il est impossible. */
  const CALQUES = {
    miniJeu: {
      voulu: () => true,
      ouvrir: (vue) => ouvrirCadre(racine, vue.ecran.miniJeu, {
        envoyer: (action) => depuisCalque(action, 'miniJeu')?.ecran.miniJeu ?? null,
        toujoursPasser: () => reglerMiniJeux('passer'),
        quitter: () => nav.menu(),
      }),
      secours: { type: 'MINI_PASSER' },
    },
    negociation: {
      // La carte d'entrée reste une carte : seul le dialogue est un calque.
      voulu: (vue) => vue.ecran.negociation.phase !== 'entree',
      ouvrir: (vue) => ouvrirDialogue(racine, vue.ecran.negociation, {
        envoyer: (action) => depuisCalque(action, 'negociation')?.ecran.negociation ?? null,
      }),
      secours: null,
    },
  };

  /** Ouvre le calque de la vue, s'il n'est pas déjà là. Rend false si la vue n'en a pas. */
  function poserCalque(vue) {
    const c = CALQUES[vue.ecran.type];
    if (!c || vue.resultat?.attente || !c.voulu(vue)) { if (calque) fermerCalque(); return false; }
    if (calque) return true;
    attendreCarte(zone);
    const ouvert = c.ouvrir(vue);
    if (!ouvert) {
      // Sans écran, la partie ne doit pas rester bloquée.
      if (c.secours) depuisCalque(c.secours, vue.ecran.type);
      else { message = 'Affichage impossible. Rechargez la page.'; dire(); }
      return true;
    }
    calque = ouvert;
    racine.classList.add('en-calque');
    for (const n of derriere()) n.inert = true;
    return true;
  }

  /** Renvoie data, ou affiche le message d'échec sans interrompre la partie. */
  function lire(resultat) {
    if (resultat.ok) return resultat.data;
    message = resultat.error;
    logErreur('ui.app', 'action refusée', resultat.error);
    return null;
  }

  function dire() {
    alerte.textContent = message;
    message = '';
  }

  /** Pendant une séquence, les repères restent visibles mais ne répondent pas. */
  const figer = (oui) => {
    occupe = oui;
    racine.classList.toggle('en-sequence', oui);
    for (const n of [hud, chemin, cap, plus, rangee, radeau]) n.inert = oui;
  };

  /** La scène ne doit jamais empêcher de jouer : une panne de dessin est seulement loguée. */
  const dessiner = (travail) => {
    try { return mer ? travail(mer) : null; } catch (erreur) {
      logErreur('ui.scene', 'dessin impossible', null, erreur);
      return null;
    }
  };

  function aller(cible) {
    page = cible;
    if (cible !== 'jeu') montree = null; // `jourDu` est gardé : le menu ne finit pas l'évènement
    rendre();
  }

  // --- Panneaux ---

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
      garde.proteger(racine.querySelector('#hud'));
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

  /** Panneau dont le contenu change après une action (équipage). */
  function ouvrirVivant(nom, composer) {
    let cadre = null;
    let retourZone = null;
    const redessiner = (retour = '') => {
      const contenu = composer(redessiner);
      if (!cadre || contenu === null) return;
      const defilement = cadre.scrollTop;
      cadre.querySelector('.corps').replaceChildren(...[contenu].flat(Infinity).filter(Boolean));
      retourZone.textContent = retour;
      cadre.scrollTop = defilement;
      garde.proteger(cadre);
    };
    retourZone = el('p', { class: 'retour', role: 'status' });
    const p = ouvrir(nom, [retourZone, el('div', { class: 'corps' })]);
    cadre = p.querySelector('.zone');
    redessiner();
  }

  /** Membres du panneau d'équipe : un geste redessine la carte puis le panneau. */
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
        objetsABord(vue.objets),
        equipage(vue.equipe, ouverts, (action) => {
          const suite = lire(service.envoyer(action, { resultat: false }));
          const dernier = suite?.journal.at(-1)?.texte ?? message;
          if (suite) { son.jouer('ui_choix'); montrer(suite); }
          redessiner(dernier);
        })];
    });
    if (deplierMalades === true) document.querySelector('.panneau details[open]')?.scrollIntoView({ block: 'nearest' });
  }

  /** L'écran des compétences ; `cible` : la compétence à montrer (depuis l'écran de fin). */
  function ouvrirSavoirs(cible) {
    let vue = lire(service.savoirs());
    if (!vue) { dire(); return; }
    const choix = choixInitial(vue, cible);
    let p = null;
    let fermer = null;
    const redessiner = (focus) => {
      const contenu = arbre(vue, choix, gestes);
      const zoneArbre = p.querySelector('.zone');
      const defilement = zoneArbre.scrollTop;
      zoneArbre.querySelector('.corps').replaceChildren(...contenu.corps);
      p.querySelector('.points-arbre').textContent = contenu.points;
      p.querySelector('.actions').replaceChildren(...contenu.boutons);
      zoneArbre.scrollTop = defilement;
      if (focus) p.querySelector(focus)?.focus({ preventScroll: true });
      garde.proteger(p);
    };
    const gestes = {
      redessiner,
      fermer: () => fermer(),
      apprendre: (n) => {
        const resultat = service.apprendre(n.id);
        lire(resultat);
        if (resultat.ok) son.jouer('sfx_competence');
        const suite = lire(service.savoirs());
        if (suite) vue = suite;
        choix.acquis = resultat.ok ? `${n.nom} : acquis.` : resultat.error;
        // La carte derrière suit (points, prochaine compétence à l'écran de fin).
        if (page === 'jeu') { const v = lire(service.vue()); if (v) montrer(v); }
        redessiner(`[data-id="${n.id}"]`);
      },
      oublier: () => ouvrir('Tout oublier ?', el('p', {}, 'Vos compétences et vos points seront effacés.'),
        (f) => [bouton('Effacer', () => { lire(service.oublier()); f(); ouvrirSavoirs(); }),
          bouton('Garder', () => { f(); ouvrirSavoirs(); }, '', 'principal')]),
    };
    p = ouvrir('Compétences', el('div', { class: 'corps' }), (f) => { fermer = f; return []; });
    p.classList.add('panneau-arbre');
    p.querySelector('h2').after(el('span', { class: 'points-arbre' }));
    redessiner();
  }

  /** L'atelier : on choisit l'objet à fabriquer ; la carte du soir reste en place. */
  function ouvrirAtelier(objets) {
    ouvrir('L\'atelier', el('div', { class: 'liste' },
      el('p', {}, objets.some((o) => o.id === 'radeau') ? 'Une fois par partie : un objet, gardé jusqu\'au bout, ou le radeau à neuf.'
        : 'Une fois par partie. L\'objet est gardé jusqu\'au bout.'),
      objets.map((o) => bouton(o.nom, () => {
        panneauOuvert?.fermer();
        const vue = lire(service.envoyer({ type: 'FABRIQUER', id: o.id }, { resultat: false }));
        dire();
        if (vue) { son.jouer('ui_choix'); montrer(vue); }
      }))));
  }

  /** Données d'accueil ; en cas d'échec, affiche le message et renvoie null. */
  function accueilOuMessage() {
    const accueil = lire(service.accueil());
    if (!accueil) dire();
    return accueil;
  }

  /** « Comment jouer » : la légende générale, depuis le menu. */
  function aide() {
    const accueil = accueilOuMessage();
    if (!accueil) return;
    ouvrir('Comment jouer', explications(accueil.regles, page === 'jeu' ? montree?.bandeau : null));
  }

  /** Chaque case du haut ouvre son propre panneau ; « à bord » montre l'équipage. */
  function ouvrirJauge(cle) {
    if (cle === 'equipage') return ouvrirEquipe();
    const f = montree?.jauges?.[cle];
    if (!f) return logErreur('ui.jauge', 'panneau indisponible', cle);
    ouvrir(f.titre, ficheJauge(f));
  }

  /** Panneau d'un seul groupe, depuis son fanion. */
  function ouvrirGroupe(id) {
    const t = montree?.tablees.find((x) => x.id === id);
    if (!t) return logErreur('ui.groupe', 'groupe inconnu', id);
    ouvrir(`Groupe ${t.nom}`, ficheGroupe(t, ouvrirGroupes));
  }

  /** Destination et étapes restantes, depuis « Cap » ou la ligne de route. */
  function ouvrirRoute() {
    if (montree) ouvrir('La route et le radeau', el('div', {}, ficheRadeau(montree.route.radeau), itineraire(montree.route)));
  }

  /** Tous les groupes. */
  function ouvrirGroupes() {
    if (montree) ouvrir('Les groupes', groupesEtCombos(montree.tablees, montree.combos, montree.regleCombos, ouvrirGroupe));
  }

  /**
   * Confirmation d'un geste coûteux : `garder` (le bouton qui ne change rien) a le
   * focus, `Échap` revient aussi. Aucun balayage n'y répond : le jeu derrière est inerte.
   */
  function confirmer({ titre, textes = [], garder, agir: libelle, action }) {
    const p = ouvrir(titre, el('div', {}, textes.filter(Boolean).map((t) => el('p', {}, t))),
      (fermer) => [bouton(libelle, () => { fermer(); envoyer(action); }),
        bouton(garder, fermer, '', 'principal')]);
    p.querySelector('.actions .principal')?.focus({ preventScroll: true });
  }

  /** Entrées qui remplaçaient la barre du bas. */
  function ouvrirPlus() {
    if (!montree) return;
    const vue = montree;
    const aApprendre = vue.savoirs?.prochaine?.payable;
    const allumes = vue.combos.filter((c) => c.actif).length;
    ouvrir('Menu du jeu', el('div', { class: 'liste' },
      bouton('Équipage', () => ouvrirEquipe()),
      bouton('Groupes', ouvrirGroupes, allumes ? `${allumes} combo${allumes > 1 ? 's' : ''} allumé${allumes > 1 ? 's' : ''}` : ''),
      bouton('Journal', nav.journal),
      bouton('Compétences', () => ouvrirSavoirs(), aApprendre ? 'une compétence à débloquer' : ''),
      bouton('Aide', () => aide()),
      reglagesDuSon(),
      bouton('Menu principal', () => { panneauOuvert?.fermer(); nav.menu(); })));
  }

  const nouvellePartie = () => {
    const accueil = accueilOuMessage();
    if (!accueil) return;
    if (accueil.avertissementAccepte) commencer();
    else aller('avertissement');
  };

  const nav = {
    reglagesDuSon,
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
    fabriquer: (objets) => ouvrirAtelier(objets),
    savoirs: (cible) => ouvrirSavoirs(typeof cible === 'string' ? cible : undefined),
    groupes: () => ouvrirGroupes(),
    confirmer: (demande) => confirmer(demande),
    journal: () => { if (montree) ouvrir('Journal', journal(montree.journal)); },
    detail: (chiffres) => ouvrir('Détail de la traversée',
      el('ul', { class: 'lignes' }, chiffres.map((c) => el('li', {}, `${c.nom} : ${c.valeur}`)))),
  };

  // --- Affichage d'une partie ---

  const poserHud = (vue, prevu = {}, avant = null) => {
    // Un jour encore retenu ne se lit pas non plus dans « jours restants ».
    const bandeau = jourDu === null ? vue.bandeau
      : { ...vue.bandeau, joursRestants: vue.bandeau.joursTotal - jourDu + 1 };
    hud.replaceChildren(...jauges(bandeau, ouvrirJauge, prevu, avant));
    chemin.replaceChildren(...route(vue.bandeau, avant));
    const compte = vue.bandeau.fuite;
    chemin.setAttribute('aria-label', `Route vers le refuge. ${vue.route.radeau.repere}${compte ? ` Il coule dans ${compte} soir${compte > 1 ? 's' : ''}.` : ''}`);
    rangee.replaceChildren(...reperes(vue, ouvrirGroupe));
  };

  const poserAttributs = (vue) => {
    // Tant qu'un résultat attend, l'écran suivant n'est pas encore là (ni sa fête).
    const attente = Boolean(vue?.resultat?.attente);
    racine.classList.toggle('fete', !attente && Boolean(vue?.ecran.fin?.victoire));
    racine.dataset.ecran = vue ? (attente ? 'resultat' : vue.ecran.type) : page;
    racine.dataset.lieu = vue?.lieu ?? 'mer';
    racine.dataset.moment = vue?.moment ?? 'jour';
    racine.classList.toggle('hors-jeu', !vue);
    cap.textContent = vue?.scene.destination && !vue.ecran.fin ? `Direction : ${vue.scene.destination.nom}` : '';
  };

  const etatScene = (vue) => ({
    decor: vue.scene.decor, cap: vue.scene.destination?.decor ?? null, passagers: vue.scene.passagers,
    approche: vue.bandeau.progresEtape,
    eau: hauteurEau(jourDu ?? vue.bandeau.jour, vue.bandeau.joursTotal), lumiere: eclairage, objet,
    fete: Boolean(vue.ecran.fin?.victoire),
    arrivee: hauteurEau(vue.scene.jourArrivee ?? vue.bandeau.jour, vue.bandeau.joursTotal),
    lieuId: vue.scene.ileId ?? null, capId: vue.scene.destination?.id ?? null,
    comptes: vue.scene.comptes, planches: vue.scene.planches,
  });

  /** Carte suivante d'une pile, sans action du moteur (règles, soins, chef). */
  const changer = () => { son.jouer('ui_carte'); poserLaCarte(montree); };

  function poserLaCarte(vue) {
    if (poserCalque(vue)) return;
    const desc = carte(vue, {
      envoyer, jeter, local, nav, avant: passe, changer, jouer: miniJeux !== 'passer',
    });
    const pluie = eclairage === 'tempete' || hauteurEau(jourDu ?? vue.bandeau.jour, vue.bandeau.joursTotal) / hauteurEau(2, 2) > 0.4;
    poserCarte(zone, desc, {
      voile, viser: (prevu) => poserHud(montree, prevu),
      scene: { lumiere: eclairage, pluie, equipage: vue.scene.passagers },
      // La carte s'arrête sous le radeau et défile ; au choix du chef le radeau est masqué.
      // Une épreuve ou un sauvetage se lit d'un seul coup d'oeil : la carte peut aussi couvrir le radeau.
      plancher: () => (desc.chef || desc.couvre ? 0 : dessiner((m) => m.basRadeau()) ?? 0),
      ajustee: () => {
        // L'île déjà en grand dans le décor n'est pas répétée sur la carte.
        const art = zone.querySelector('.interieur > .art');
        const redite = vue.scene.ileId && desc.art?.startsWith('ile:') && desc.art.endsWith(`:${vue.scene.ileId}`)
          && dessiner((m) => m.ileEnGrand());
        if (art && redite) art.hidden = true;
      },
    });
  }

  /** Affiche la vue sans animation (reprise, geste depuis un panneau). */
  function montrer(vue) {
    montree = vue;
    poserAttributs(vue);
    poserHud(vue);
    eclairage = lumiere(vue, eclairage);
    objet = rencontre(objet, vue);
    sonoriser(vue);
    dessiner((m) => m.montrer(etatScene(vue)));
    poserLaCarte(vue);
  }

  /** Écrans d'un évènement : l'épreuve, la rencontre à qui l'on parle, les jeux et leur récompense. */
  const EVENEMENT = ['epreuve', 'negociation', 'miniJeu', 'aLEau', 'butin', 'recrutement'];
  /** Vrai si la vue porte le résultat d'un choix, encore à lire. */
  const resultatALire = (v) => Boolean(v.resultat && !v.resultat.note);

  /**
   * Règle unique pour un jour perdu pendant un évènement (épreuve, négociation, et tout ce qui les
   * suit) : la mer, la nuit, « Jour N » et « jours restants » attendent la fin de l'évènement et de
   * son résultat. La nuit et le quai font passer le jour normalement. Renvoie les segments à jouer.
   */
  function reporterJour(avant, vue, segments) {
    const jour = segments.find((x) => x.type === 'jour');
    let reste = segments;
    // Un jeu du soir appartient à la nuit : le jour qui suit passe normalement.
    const soir = avant.ecran.type === 'miniJeu' && Boolean(avant.ecran.miniJeu?.nuit);
    // Au quai, la dernière arrivée fait passer le jour : ce n'est pas un jour perdu dans un évènement.
    if (jour && !soir && EVENEMENT.includes(avant.ecran.type) && !(avant.ecran.type === 'recrutement' && vue.ecran.type === 'quai')) {
      jourDu ??= jour.de;
      reste = segments.filter((x) => x !== jour);
    }
    if (jourDu === null) return reste;
    // Fini : on est hors évènement, et le joueur quitte une carte de résultat ou n'en a aucune à lire. Le
    // résultat d'un mini-jeu posé devant la récompense (ou une recrue) ne termine donc pas l'évènement.
    const fini = !EVENEMENT.includes(vue.ecran.type) && (resultatALire(avant) || !resultatALire(vue));
    if (!fini) return reste;
    const du = { type: 'jour', de: jourDu, a: Math.min(vue.bandeau.jour, vue.bandeau.joursTotal) };
    jourDu = null;
    return [...reste.filter((x) => x.type !== 'jour'), du];
  }

  /** Joue ce qui sépare deux vues : voyage, jour, morts, recrues ; la carte vient ensuite. */
  async function transition(avant, vue) {
    figer(true);
    attendreCarte(zone);
    voile.style.opacity = '0';
    poserAttributs(vue);
    const passagers = vue.scene.passagers;
    const morts = avant.scene.passagers.filter((id) => !passagers.includes(id));
    const neufs = passagers.filter((id) => !avant.scene.passagers.includes(id));
    let segments = reporterJour(avant, vue, trajet(avant, vue));
    // La dernière arrivée du quai fait passer le jour : on l'accueille d'abord, le jour avance ensuite.
    const apresRecrues = neufs.length && ['recrutement', 'quai'].includes(avant.ecran.type)
      ? segments.filter((x) => x.type === 'jour') : [];
    segments = segments.filter((x) => !apresRecrues.includes(x));
    // Tant que le jour n'avance pas à l'écran, les jauges restent celles d'avant.
    if (apresRecrues.length) poserHud(avant);
    else poserHud(vue, {}, avant.bandeau);
    const accoste = segments.some((x) => x.type === 'accoster');
    eclairage = lumiere(vue, eclairage);
    // Sur un deuil ou une carte grave, l'objet disparaît d'un coup, sans mouvement.
    const grave = morts.length > 0 || vue.ecran.grave;
    if (grave) dessiner((m) => m.retirerObjet());
    objet = grave ? null : rencontre(objet, vue, true);
    const scene = etatScene(vue);
    sonoriser(vue);

    const phrases = vue.phrases ?? [];
    const jouerMer = (liste) => dessiner((m) => m.jouer(liste, {
      annonce, apres: scene,
      trajetDit: { titre: accoste ? 'Terre !' : 'En mer', phrase: accoste ? vue.scene.ileNom : `Direction : ${vue.scene.destination?.nom ?? 'le refuge'}` },
      // Une phrase par jour, sans répétition dans une partie.
      jourDit: { total: vue.bandeau.joursTotal, phrase: phrases[Math.max(0, vue.bandeau.jour - 2) % Math.max(1, phrases.length)] ?? '' },
    }));

    await sequence(async () => {
      await jouerMer(segments);
      if (morts.length) await dessiner((m) => m.effacer(morts));
      // Temps écoulé : le radeau quitte l'écran par le haut avant l'écran de fin.
      if (vue.bandeau.jour > vue.bandeau.joursTotal && !vue.ecran.fin?.victoire) {
        await dessiner((m) => m.engloutir(scene.eau));
      }
      if (vue.ecran.fin && !vue.ecran.fin.victoire && vue.bandeau.equipage) {
        racine.classList.add('submerge');
        await attendre(calme() ? 600 : 1800);
        racine.classList.remove('submerge');
      }
    });
    if (morts.length) {
      // Les morts ont leur propre moment : portrait, nom, épitaphe.
      racine.classList.add('tirage-en-cours');
      await saluer(tirage, (vue.tombes ?? []).filter((t) => morts.includes(t.id)));
      racine.classList.remove('tirage-en-cours');
    }
    if (neufs.length) {
      racine.classList.add('tirage-en-cours');
      await recruter(tirage, revelations(avant, vue, neufs));
      racine.classList.remove('tirage-en-cours');
      await sequence(async () => { await dessiner((m) => m.accueillir(passagers, neufs)); });
    }
    if (apresRecrues.length) {
      poserHud(vue, {}, avant.bandeau);
      await sequence(async () => { await jouerMer(apresRecrues); });
    }
    annonce.classList.remove('vu');
    dessiner((m) => m.montrer(scene));
    figer(false);
    if (page === 'jeu' && montree === vue) poserLaCarte(vue);
  }

  /**
   * Les nouveaux venus et, pour la révélation, où en sont les combos de leur groupe : ceux que leur arrivée
   * allume, sinon le plus avancé (à 3 sur 5 ou plus). Chaque combo n'est annoncé qu'une fois.
   */
  function revelations(avant, vue, neufs) {
    const deja = new Set(avant.combos.filter((c) => c.actif).map((c) => c.id));
    const dits = new Set();
    return vue.equipe.filter((m) => neufs.includes(m.id)).map((m) => {
      const siens = vue.combos.filter((c) => c.groupes.some((g) => m.groupes.includes(g)) && !dits.has(c.id));
      const allumes = siens.filter((c) => c.actif && !deja.has(c.id));
      const proche = allumes.length ? null : siens.find((c) => !c.actif && c.compte >= 3);
      for (const c of [...allumes, proche].filter(Boolean)) dits.add(c.id);
      return { ...m, allumes, proche };
    });
  }

  /** Passe de la vue `avant` à `vue`, avec son bruit et sa séquence. */
  function enchainer(avant, vue, action) {
    if (vue.ecran.type !== avant.ecran.type) local = pileNeuve();
    passe = justeAvant(avant, vue);
    montree = vue;
    son.jouer(bruitDuGeste(action, avant, vue).data);
    transition(avant, vue).catch((erreur) => {
      logErreur('ui.transition', 'séquence impossible', null, erreur);
      figer(false);
      montrer(vue);
    });
  }

  /** Demande `travail()` au service puis joue la séquence ; `apres()` si elle a réussi. */
  function agir(travail, action, apres) {
    const type = action?.type ?? 'jeterResultat';
    if (occupe) return;
    const avant = montree;
    try {
      const vue = lire(travail());
      if (vue) apres?.();
      dire();
      if (!vue) { if (avant) poserLaCarte(avant); return; }
      enchainer(avant, vue, action);
    } catch (erreur) {
      logErreur('ui.envoyer', 'action impossible', type, erreur);
      // La carte jetée est reposée : le joueur garde toujours un geste possible.
      occupe = false;
      message = 'Une erreur est survenue. Réessayez.';
      dire();
      try { if (avant) poserLaCarte(avant); } catch (secours) {
        logErreur('ui.envoyer', 'carte non reposée', null, secours);
      }
    }
  }

  const envoyer = (action, { apres } = {}) => agir(() => service.envoyer(action), action, apres);
  const jeter = () => agir(() => service.jeterResultat(), null);

  function commencer() {
    const vue = lire(service.commencer());
    if (vue) { local = pileNeuve(); jourDu = null; aller('jeu'); } else rendre();
  }

  /** Scène de fond des écrans hors partie. */
  const FOND = { decor: 'clocher', lieuId: 'clocher-noye', cap: null, passagers: ['capitaine-dubois', 'marcel', 'emma', 'marguerite', 'paul', 'julie'], eau: 40, neuf: true };

  function composer() {
    const accueil = lire(service.accueil());
    // Sans données d'accueil, seul le message d'échec et un nouvel essai restent affichables.
    if (!accueil) return { page: el('button', { type: 'button', class: 'action', clic: rendre }, 'Réessayer') };
    if (accueil.son) {
      reglagesSon = accueil.son;
      son.regler(accueil.son);
    }
    if (accueil.miniJeux) miniJeux = accueil.miniJeux;
    // Avant tout : les anciennes données ne sont effacées qu'à la fermeture du message.
    if (accueil.remiseAZero) {
      return { page: remise(accueil, () => { lire(service.acquitterRemise()); rendre(); }) };
    }
    if (accueil.partieArretee) {
      return { page: arret(accueil, () => { lire(service.acquitterArret()); rendre(); }) };
    }
    if (accueil.majArbres) {
      return { page: majArbres(accueil, () => { lire(service.acquitterArbres()); rendre(); }) };
    }
    if (page === 'menu') return { page: menu(accueil, nav) };
    if (page === 'avertissement') {
      const accepter = () => { lire(service.accepterAvertissement()); commencer(); };
      return { page: avertissement(accueil, accepter, nav.menu) };
    }
    const vue = lire(service.vue());
    return vue ? { vue } : { page: menu(accueil, nav) };
  }

  /** Redessine l'écran courant ; renvoie false (et logue) si c'est impossible. */
  function rendre() {
    try {
      const rendu = composer();
      annonce.classList.remove('vu');
      fermerCalque();
      if (rendu.vue) {
        montrer(rendu.vue);
      } else {
        montree = null;
        eclairage = null;
        passe = '';
        objet = null;
        poserAttributs(null);
        sonoriser(null);
        voile.style.opacity = '0';
        zone.style.top = '';
        dessiner((m) => m.montrer(FOND));
        zone.replaceChildren(rendu.page);
        rendu.page.querySelector?.('h1')?.focus({ preventScroll: true });
        garde.proteger(zone);
      }
      dire();
      return true;
    } catch (erreur) {
      logErreur('ui.rendre', 'affichage impossible', { page }, erreur);
      return false;
    }
  }

  try {
    racine.replaceChildren(svg, radeau, hud, chemin, cap, plus, rangee, voile, annonce, zone, tirage, alerte);
    mer = creerMer(racine, svg);
    dessiner((m) => m.dessiner());
    // Images arrivées après le démarrage : la scène et la carte passent au pixel art.
    quandCharge(() => {
      habiller();
      if (occupe) return;
      dessiner((m) => m.dessiner());
      if (montree) poserLaCarte(montree);
    });
    let largeur = racine.clientWidth;
    let hauteur = racine.clientHeight;
    window.addEventListener('resize', () => {
      try {
        if (occupe || (racine.clientWidth === largeur && racine.clientHeight === hauteur)) return;
        largeur = racine.clientWidth;
        hauteur = racine.clientHeight;
        habiller(); // un changement de zoom change aussi la taille du pixel d'art
        dessiner((m) => m.dessiner());
        if (montree) poserLaCarte(montree);
      } catch (erreur) {
        logErreur('ui.redimensionnement', 'nouvelle mise en page impossible', null, erreur);
      }
    });
  } catch (erreur) {
    logErreur('ui.demarrerApp', 'structure impossible', null, erreur);
    return echec('Affichage impossible.');
  }
  return rendre() ? ok() : echec('Affichage impossible.');
}

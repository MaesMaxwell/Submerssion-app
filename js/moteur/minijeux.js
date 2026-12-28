/**
 * Mini-jeux (PLAN_V6, annexe L) : fréquence, disposition, aide de l'équipage et gain. L'interface joue et
 * signale chaque toucher compté ; elle ne calcule aucun gain. Tout est rangé dans `etat.miniJeu`, enregistré à
 * l'ouverture et à chaque toucher : recharger ne permet jamais de rejouer.
 * `etat.miniJeu` : { id, disposition, touches, reussites, suite, issue } ; `issue` non nulle : le jeu est fini.
 */
import { REGLES } from './constantes.js';
import { suivant, entier, chance, choisir, melanger } from './hasard.js';
import { comptes, niveauDe } from './combos.js';
import { sauver, envoiSur } from './sauvetage.js';
import { fiche } from './equipage.js';
import { aObjet } from './objets.js';
import { jeuPermis } from './frequence.js';
import { avancer } from './chanson.js';
import { changerMoral } from './moral.js';
import { gagnerDemiJournee } from './activites.js';

export const RATE = 0;
export const MOYEN = 1;
export const REUSSI = 2;
const NOMS_ISSUE = ['rate', 'moyen', 'reussi'];
/** Le filet de jour et celui du soir (« Pêche de nuit ») se jouent de la même façon. */
export const estFilet = (id) => id === 'filet' || id === 'filetNuit';
/** Les épreuves qui laissent le radeau au milieu des toits. */
const APRES_TOITS = ['clochers', 'brouillard'];

/**
 * Hasard à part, tiré de la graine, du jour et d'un sel : les mini-jeux et les négociations ne décalent pas
 * le hasard de la partie, et le même jour redonne la même chose après un rechargement.
 */
export function deAnnexe(etat, sel) {
  const porteur = { hasard: (etat.graine ^ Math.imul(sel + 1, 0x9e3779b1) ^ Math.imul(etat.jour, 0x85ebca6b)) | 0 };
  return () => suivant(porteur);
}

/** Niveau d'aide (0 à 3) du groupe demandé par le jeu `id`. */
export const aideDe = (etat, contenu, id) => niveauDe(comptes(etat, contenu)[contenu.minijeux[id].groupe] ?? 0);

const joues = (etat) => (Array.isArray(etat.miniJeuxJoues) ? etat.miniJeuxJoues : []);

/** Les deux indices et la zone barrée d'un jet de filet : le banc, la mouette (parfois fausse), les bulles. */
function jetDeFilet(rng, niveau) {
  const banc = entier(rng, 0, 2);
  const autres = [0, 1, 2].filter((z) => z !== banc);
  const mouette = chance(rng, 2 / 3) ? banc : choisir(rng, autres);
  const jet = { banc, mouette };
  // 2e indice : des bulles sur deux zones, dont la bonne.
  if (niveau >= 1) jet.bulles = [banc, choisir(rng, autres)];
  if (niveau >= 2) jet.barree = choisir(rng, autres);
  return jet;
}

/**
 * Entre les toits : la place de chaque passage (`x`, 0 à 1) et les bâtiments qui le bordent ; `carrefours` sert
 * sans mouvement (côté sûr : 0 gauche, 1 droite). Deux passages de suite restent à portée l'un de l'autre.
 */
function disposerToits(rng, niveau) {
  const { obstacles, carrefours, passage, parMarin } = REGLES.miniJeux.toits;
  let x = 0.5;
  return {
    niveau, calme: false, passage: passage + (niveau >= 1 ? parMarin : 0), annonce: niveau >= 2, pardon: niveau >= 3 ? 1 : 0,
    obstacles: Array.from({ length: obstacles }, () => {
      // Au plus 0,65 de la largeur d'écart : atteignable au pouce entre deux obstacles.
      const bas = Math.max(0, x - 0.65);
      const haut = Math.min(1, x + 0.65);
      x = Math.round((bas + rng() * (haut - bas)) * 100) / 100;
      // Chaque bâtiment : 0 à 2 toit (petit, moyen, grand), 3 à 5 clocher.
      return { x, batis: Array.from({ length: 4 }, () => entier(rng, 0, 5)) };
    }),
    carrefours: Array.from({ length: carrefours }, () => entier(rng, 0, 1)),
  };
}

/** Chocs comptés entre les toits : le premier est pardonné à 3 Marins (pas sans mouvement). */
export const chocs = (m) => Math.max(0, m.touches.length - m.reussites - (m.disposition.calme ? 0 : m.disposition.pardon));

/** La disposition tirée à l'ouverture, selon l'aide à bord. */
function disposer(rng, id, niveau) {
  if (id === 'gaffe') {
    const { lancers, parBricoleur } = REGLES.miniJeux.gaffe;
    return { niveau, lancers: lancers + (niveau >= 3 ? 1 : 0), largeur: 1 + parBricoleur * niveau, courant: rng() < 0.5 ? 'gauche' : 'droite' };
  }
  if (id === 'toits') return disposerToits(rng, niveau);
  if (id === 'mouette') {
    const { oiseaux, enMoins, lenteur, voleuses } = REGLES.miniJeux.mouette;
    const n = oiseaux - (niveau >= 3 ? enMoins : 0);
    return {
      niveau, calme: false, lenteur: 1 + lenteur * niveau,
      // En vol : `x` la place d'arrivée dans le ciel (0 à 1).
      oiseaux: Array.from({ length: n }, () => ({ x: Math.round(rng() * 100) / 100 })),
      // Sans mouvement : les oiseaux posés ; vrai = bec tourné vers la caisse.
      voleuses: melanger(rng, Array.from({ length: n }, (_, i) => i < voleuses)),
    };
  }
  if (id === 'decombres') {
    const { cachettes, bonnes, essais, indices } = REGLES.miniJeux.decombres;
    const places = melanger(rng, Array.from({ length: cachettes }, (_, i) => i));
    const garnies = places.slice(0, bonnes);
    // Les indices ne désignent que des cachettes garnies ; ils ignorent tout de l'objet caché de l'île.
    const montrees = garnies.slice(0, indices + niveau);
    // Six dessins pour huit places : chacun sert au moins une fois.
    const sortes = melanger(rng, Array.from({ length: cachettes }, (_, i) => i % 6));
    return {
      niveau, essais: essais + (niveau >= 3 ? 1 : 0),
      cachettes: sortes.map((sorte, i) => ({
        sorte, bonne: garnies.includes(i), indice: montrees.includes(i) ? (rng() < 0.5 ? 'reflet' : 'goutte') : null,
      })),
    };
  }
  if (id === 'chanson') {
    // Instruments 0 à 2. Rescapés : revoir (1), suite écrite (2), une fausse note pardonnée (3).
    const couplets = REGLES.miniJeux.chanson.couplets.map((n) => Array.from({ length: n }, () => entier(rng, 0, 2)));
    return { niveau, pardon: niveau >= 3 ? 1 : 0, couplets };
  }
  if (id === 'voile') {
    // `ordre[i]` : l'emplacement du trou n° i + 1 sur la toile.
    const { trous, duree, parBricoleur } = REGLES.miniJeux.voile;
    return { niveau, duree: niveau >= 3 ? 0 : duree + parBricoleur * niveau, ordre: melanger(rng, Array.from({ length: trous }, (_, i) => i)) };
  }
  if (estFilet(id)) return { niveau, jets: Array.from({ length: niveau >= 3 ? 3 : 2 }, () => jetDeFilet(rng, niveau)) };
  // Poisson : un saut par occasion ; `x` sa place (0 à 1), `attente` le calme avant, `avance` l'ombre (ms).
  return {
    niveau,
    avance: [0, 200, 400, 600][niveau],
    sauts: Array.from({ length: niveau >= 3 ? 6 : 5 }, () => ({ x: Math.round(rng() * 100) / 100, attente: entier(rng, 500, 1300) })),
  };
}

/** Ouvre le jeu `id` ; `suite` dit ce qui reprendra ensuite. Rend le nouvel écran. */
export function ouvrirMini(ctx, id, suite) {
  const { etat, contenu } = ctx;
  const niveau = aideDe(etat, contenu, id);
  etat.miniJeu = { id, disposition: disposer(deAnnexe(etat, 11), id, niveau), touches: [], reussites: 0, suite, issue: null };
  // Le sort d'un « Moyen » incertain est tiré à l'ouverture : recharger ne le change pas.
  if (suite.type === 'veillee') etat.miniJeu.tirage = ctx.rng();
  // La gaffe du soir accroche du bois ; en mer, l'épave.
  if (id === 'gaffe') etat.miniJeu.disposition.bois = suite.type === 'veillee';
  etat.miniJeuxJoues = [...joues(etat), { id, jour: etat.jour }];
  ctx.ligne(contenu.minijeux[id].titre);
  return { type: 'miniJeu' };
}

/** Une pêche à la place d'une rencontre, ou null : le filet ou le poisson. */
export function proposerPeche(ctx, suite) {
  if (!jeuPermis(ctx.etat, 'filet')) return null;
  const rng = deAnnexe(ctx.etat, 7);
  if (!chance(rng, REGLES.miniJeux.chance)) return null;
  return ouvrirMini(ctx, chance(rng, 0.5) ? 'poisson' : 'filet', suite);
}

/** La mouette à la place d'une rencontre, ou null : jamais sous la réserve de rations. */
export function proposerMouette(ctx, suite) {
  if (ctx.etat.vivres < REGLES.miniJeux.mouette.reserve || !jeuPermis(ctx.etat, 'mouette')) return null;
  if (!chance(deAnnexe(ctx.etat, 17), REGLES.miniJeux.mouette.chance)) return null;
  return ouvrirMini(ctx, 'mouette', suite);
}

/** Oiseaux passés (ou mauvais oiseaux touchés sans mouvement). */
const passes = (m) => m.touches.length - m.reussites;

/**
 * Les décombres après la fouille, ou null : la première fouille d'une île sur deux (les 1re, 3e, 5e atteintes),
 * jamais un jour de mort. `debut` : la photo d'avant la fouille, pour que le rapport en dise tout le bilan.
 */
export function proposerDecombres(ctx, rapport, debut, premiere) {
  const { etat } = ctx;
  if (!premiere || etat.ilesAtteintes % 2 !== 1 || !etat.equipage.length || etat.jourDeuil === etat.jour
    || !jeuPermis(etat, 'decombres')) return null;
  // `apresJeu` : la carte « Le soir » qui reviendra se lit encore de jour (ui/scene/monde.js, `lumiere`).
  return ouvrirMini(ctx, 'decombres', { ...rapport, debut, apresJeu: true });
}

// --- Repêcher et écoper (étapes I2 et I3) ---

/**
 * « Quelqu'un à l'eau » joué : la victime, l'envoi et le tirage de survie sont enregistrés avant le premier
 * geste. `etat.aLEau` reste posé jusqu'à la conclusion. Hors des limites de fréquence.
 */
export function ouvrirSauvetage(ctx, envoi) {
  const { etat, contenu } = ctx;
  const { vague, fenetre, parMarin } = REGLES.miniJeux.sauvetage;
  // La personne à l'eau n'est plus « à bord » : elle n'aide pas à se repêcher.
  const aBord = { ...etat, equipage: etat.equipage.filter((m) => m.id !== etat.aLEau.victime) };
  const marins = comptes(aBord, contenu)[contenu.minijeux.repecher.groupe] ?? 0;
  const niveau = niveauDe(marins);
  etat.miniJeu = {
    id: 'repecher',
    disposition: {
      niveau, vague, fenetre: fenetre + parMarin * niveau, marins,
      courant: deAnnexe(etat, 13)() < 0.5 ? 'gauche' : 'droite',
    },
    touches: [], reussites: 0, suite: { type: 'aLEau' }, issue: null,
    envoi, victime: etat.aLEau.victime, tirage: ctx.rng(), sur: envoiSur(etat, contenu, envoi),
  };
  ctx.ligne(contenu.minijeux.repecher.titre.replace('{nom}', fiche(contenu, etat.aLEau.victime).nom));
  return { type: 'miniJeu' };
}

/** Gestes à faire pour écoper : la pompe divise par deux, chaque niveau de Bricoleurs en retire un. */
export function seuilsEcopage(etat, contenu) {
  const { moyen, reussi } = REGLES.miniJeux.ecopage;
  const pompe = aObjet(etat, 'pompe');
  const niveau = aideDe(etat, contenu, 'ecoper');
  const seuil = (n, plancher) => Math.max(plancher, (pompe ? Math.ceil(n / 2) : n) - niveau);
  return { pompe, niveau, moyen: seuil(moyen, 1), reussi: seuil(reussi, 2) };
}

/** Écoper après un bilan qui a coûté des rations (`perdues`), ou null : limites de fréquence comprises. */
export function proposerEcopage(ctx, perdues, suite) {
  const { etat, contenu } = ctx;
  const liste = joues(etat);
  if (!(perdues > 0) || !etat.equipage.length || !permisApresBilan(etat, 'ecoper')) return null;
  const { niveau, pompe, moyen, reussi } = seuilsEcopage(etat, contenu);
  etat.miniJeu = {
    id: 'ecoper', disposition: { niveau, pompe, moyen, reussi, max: REGLES.miniJeux.ecopage.max, perdues },
    touches: [], reussites: 0, suite, issue: null,
  };
  etat.miniJeuxJoues = [...liste, { id: 'ecoper', jour: etat.jour }];
  ctx.ligne(contenu.minijeux.ecoper.titre);
  return { type: 'miniJeu' };
}

/**
 * Entre les toits après le bilan de la Forêt de clochers ou du Brouillard (`epreuve`), ou null : limites de
 * fréquence comprises (le jour d'épreuve ne compte pas, comme pour écoper). Jamais sans personne à bord.
 */
export function proposerToits(ctx, epreuve, suite) {
  const { etat } = ctx;
  if (!APRES_TOITS.includes(epreuve) || !etat.equipage.length || etat.lieu !== 'mer'
    || !permisApresBilan(etat, 'toits')) return null;
  return ouvrirMini(ctx, 'toits', suite);
}

/** Les limites de fréquence d'un jeu d'après bilan : écart entre deux jeux, et le même pas trop souvent. */
function permisApresBilan(etat, id) {
  const { ecartJours, memeJeuJours, memeJeuMax } = REGLES.miniJeux;
  const liste = joues(etat);
  const memes = liste.filter((x) => x.id === id);
  return memes.length < memeJeuMax && liste.every((x) => etat.jour - x.jour >= ecartJours)
    && memes.every((x) => etat.jour - x.jour >= memeJeuJours);
}

/** Nombre d'occasions du jeu. */
export function occasions(m) {
  if (m.id === 'toits') return m.disposition[m.disposition.calme ? 'carrefours' : 'obstacles'].length;
  if (m.id === 'decombres') return m.disposition.essais;
  if (m.id === 'mouette') {
    return m.disposition.calme ? REGLES.miniJeux.mouette.voleuses : m.disposition.oiseaux.length;
  }
  if (m.id === 'gaffe') return m.disposition.lancers;
  if (m.id === 'chanson') return m.disposition.couplets.flat().length + m.disposition.pardon;
  if (m.id === 'voile') return m.disposition.ordre.length;
  if (estFilet(m.id)) return m.disposition.jets.length;
  if (m.id === 'poisson') return m.disposition.sauts.length;
  return m.id === 'ecoper' ? m.disposition.max : REGLES.miniJeux.sauvetage.essais;
}

/** Les valeurs qu'un toucher compté peut prendre maintenant. Filet : une zone ; poisson : pris (1) ou manqué (0). */
export function choixDEssai(m) {
  if (m.issue !== null) return [];
  if (m.id === 'chanson') return [0, 1, 2];
  if (m.id === 'decombres') return m.disposition.cachettes.map((_, i) => i).filter((i) => !m.touches.includes(i));
  if (m.id === 'mouette') {
    // En vol, un choix vaut 2 × oiseau + (1 : chassé, 0 : passé) ; posées, le rang de l'oiseau touché.
    const { calme, oiseaux } = m.disposition;
    const restants = oiseaux.map((_, i) => i).filter((i) => !m.touches.some((x) => (calme ? x : Math.floor(x / 2)) === i));
    return calme ? restants : restants.flatMap((i) => [2 * i, 2 * i + 1]);
  }
  // La voile : seul le trou suivant compte.
  if (m.id === 'voile') return [m.disposition.ordre[m.reussites]];
  if (estFilet(m.id)) {
    const barree = m.disposition.jets[m.touches.length]?.barree;
    return [0, 1, 2].filter((z) => z !== barree);
  }
  return m.id === 'ecoper' ? [1] : [0, 1];
}

/** Ce que valent les touchers déjà faits. */
export function note(m) {
  if (m.id === 'toits') {
    // Sans mouvement : 3 bons carrefours, réussi ; 2, moyen.
    if (m.disposition.calme) return m.reussites >= 3 ? REUSSI : m.reussites === 2 ? MOYEN : RATE;
    if (chocs(m) >= REGLES.miniJeux.toits.chocs) return RATE;
    return chocs(m) ? MOYEN : REUSSI;
  }
  if (m.id === 'mouette') {
    if (passes(m) >= REGLES.miniJeux.mouette.passent) return RATE;
    return passes(m) ? MOYEN : REUSSI;
  }
  if (['chanson', 'gaffe', 'decombres'].includes(m.id)) return Math.min(REUSSI, m.reussites);
  if (m.id === 'voile') {
    if (m.reussites >= m.disposition.ordre.length) return REUSSI;
    return m.reussites >= REGLES.miniJeux.voile.moyen ? MOYEN : RATE;
  }
  if (estFilet(m.id) || m.id === 'repecher') return Math.min(REUSSI, m.reussites);
  if (m.id === 'ecoper') {
    if (m.reussites >= m.disposition.reussi) return REUSSI;
    return m.reussites >= m.disposition.moyen ? MOYEN : RATE;
  }
  if (m.reussites >= 4) return REUSSI;
  return m.reussites >= 2 ? MOYEN : RATE;
}

/** Vrai quand plus aucune occasion ne peut changer le résultat. */
const fini = (m) => m.touches.length >= occasions(m)
  // Entre les toits : plus rien à changer après 3 chocs (sans mouvement : après 2 erreurs).
  || (m.id === 'toits' && (m.disposition.calme ? m.touches.length - m.reussites >= 2 : chocs(m) >= REGLES.miniJeux.toits.chocs))
  || (m.id === 'chanson' && avancer(m).fini)
  || (m.id === 'mouette' && passes(m) >= REGLES.miniJeux.mouette.passent)
  || ((estFilet(m.id) || ['repecher', 'gaffe', 'decombres'].includes(m.id)) && m.reussites >= 2)
  || (m.id === 'ecoper' && m.reussites >= m.disposition.reussi);

/** Actions permises pendant un mini-jeu. */
export function actionsDuJeu(etat) {
  const m = etat.miniJeu;
  if (!m) return [];
  if (m.issue !== null) return [{ type: 'MINI_CONCLURE' }];
  const liste = choixDEssai(m).map((choix) => ({ type: 'MINI_ESSAI', choix }));
  // « Passer » disparaît au premier essai compté : on ne peut pas effacer un échec.
  if (!m.touches.length) {
    liste.push({ type: 'MINI_PASSER' });
    if (m.id === 'poisson' || (['mouette', 'toits'].includes(m.id) && !m.disposition.calme)) liste.push({ type: 'MINI_CALME' });
    // Sans mouvement, on lit le courant : un seul choix ; un Marin à bord retient le mauvais.
    if (m.id === 'repecher') liste.push(...(m.disposition.marins ? [1, 2] : [0, 1, 2]).map((choix) => ({ type: 'MINI_ZONE', choix })));
    // La gaffe sans mouvement : la trajectoire choisie vaut l'issue (0 raté, 1 moyen, 2 réussi).
    if (m.id === 'gaffe') liste.push(...[0, 1, 2].map((choix) => ({ type: 'MINI_ZONE', choix })));
  }
  // Le temps d'écoper est écoulé.
  if (m.id === 'ecoper' || (m.id === 'voile' && m.disposition.duree)) liste.push({ type: 'MINI_FIN' });
  liste.push({ type: 'MINI_INTERROMPU' });
  return liste;
}

/** Enregistre un toucher compté. */
export function essai(ctx, choix) {
  const m = ctx.etat.miniJeu;
  let reussi = choix === 1;
  if (estFilet(m.id)) reussi = choix === m.disposition.jets[m.touches.length].banc;
  else if (m.id === 'voile') reussi = choix === m.disposition.ordre[m.reussites];
  else if (m.id === 'decombres') reussi = m.disposition.cachettes[choix].bonne;
  else if (m.id === 'mouette') reussi = m.disposition.calme ? m.disposition.voleuses[choix] : choix % 2 === 1;
  // Sans mouvement : le côté choisi, comparé au côté sûr du carrefour.
  else if (m.id === 'toits' && m.disposition.calme) reussi = choix === m.disposition.carrefours[m.touches.length];
  m.touches.push(choix);
  // La chanson compte les couplets entiers, pas les notes.
  if (m.id === 'chanson') m.reussites = avancer(m).couplet;
  else if (reussi) m.reussites += 1;
  if (fini(m)) m.issue = note(m);
  return { type: 'miniJeu' };
}

/** Termine le jeu sur un résultat : temps écoulé (écoper) ou endroit choisi (repêcher sans mouvement). */
export function finir(ctx, issue = null) {
  const m = ctx.etat.miniJeu;
  m.issue = issue ?? note(m);
  return { type: 'miniJeu' };
}

/**
 * Mouvement réduit, avant tout essai : le poisson est remplacé par le filet ; les mouettes se posent ; les toits
 * deviennent trois carrefours.
 */
export function versLeCalme(ctx) {
  const { etat, contenu } = ctx;
  const m = etat.miniJeu;
  if (m.id === 'mouette' || m.id === 'toits') {
    m.disposition.calme = true;
    return { type: 'miniJeu' };
  }
  m.id = 'filet';
  m.disposition = disposer(deAnnexe(etat, 12), 'filet', aideDe(etat, contenu, 'filet'));
  const dernier = etat.miniJeuxJoues.at(-1);
  if (dernier) dernier.id = 'filet';
  return { type: 'miniJeu' };
}

/** Le résultat que donne la façon de conclure : joué jusqu'au bout, passé ou interrompu. */
function issueRetenue(m, facon) {
  if (m.issue !== null) return m.issue;
  if (facon === 'passer' || !m.touches.length) return MOYEN;
  // Rechargement : les essais faits comptent, Moyen au plus.
  return Math.min(MOYEN, note(m));
}

/**
 * La clé du mot de fin pour l'issue `issue`. Un « Moyen » incertain (voile) dit s'il a réussi, d'après le tirage
 * fait à l'ouverture.
 */
export function cleDeFin(m, issue) {
  if (m.id === 'voile' && issue === MOYEN) return m.tirage < REGLES.miniJeux.voile.chance ? 'moyenOui' : 'moyenNon';
  if (m.id === 'gaffe' && m.disposition.bois) {
    if (issue === MOYEN) return m.tirage < REGLES.miniJeux.gaffe.chanceBois ? 'boisMoyenOui' : 'boisMoyenNon';
    return issue === REUSSI ? 'boisReussi' : 'boisRate';
  }
  return NOMS_ISSUE[issue];
}

/** Ce que rapporte un jeu du soir, et le mot qui le dit. */
function conclureSoir(ctx, m, issue) {
  const texte = ctx.contenu.minijeux[m.id];
  const cle = cleDeFin(m, issue);
  let bon = issue !== RATE;
  if (m.id === 'voile') {
    bon = cle === 'reussi' || cle === 'moyenOui';
    if (bon) gagnerDemiJournee(ctx);
  } else if (m.id === 'chanson') {
    changerMoral(ctx, REGLES.miniJeux.chanson.moral[issue]);
    bon = true;
  } else if (m.id === 'gaffe') {
    const { rations, outils } = REGLES.miniJeux.gaffe;
    if (m.disposition.bois) {
      bon = cle === 'boisReussi' || cle === 'boisMoyenOui';
      if (bon) ctx.etat.inventaire.outils += outils;
    } else {
      if (issue >= MOYEN) ctx.etat.vivres += rations;
      if (issue === REUSSI) ctx.etat.inventaire.outils += outils;
    }
  }
  ctx.ligne(texte[cle], bon ? 'bon' : 'neutre');
  return m.suite;
}

/**
 * Donne le gain et ferme le jeu. `facon` : 'fin', 'passer' ou 'interrompu'. Rend la `suite` à reprendre.
 */
export function conclureMini(ctx, facon) {
  const { etat, contenu } = ctx;
  const m = etat.miniJeu;
  const issue = issueRetenue(m, facon);
  const texte = contenu.minijeux[m.id];
  if (facon === 'interrompu' && m.issue === null) ctx.ligne(contenu.minijeux.commun.recharge);
  etat.miniJeu = null;
  if (m.id === 'repecher') {
    const { arret } = sauver(ctx, m.envoi, { issue, tirage: m.tirage });
    return { ...m.suite, arret };
  }
  if (m.id === 'ecoper') {
    // Jamais plus que les rations perdues dans l'épreuve.
    const gain = Math.min(m.disposition.perdues, REGLES.miniJeux.ecoper[issue]);
    etat.vivres += gain;
    ctx.ligne(texte[NOMS_ISSUE[issue]].replace('{n}', `${gain} ration${gain > 1 ? 's' : ''}`), gain ? 'bon' : 'neutre');
    return m.suite;
  }
  if (['voile', 'chanson', 'gaffe'].includes(m.id)) return conclureSoir(ctx, m, issue);
  if (m.id === 'toits') {
    if (issue === MOYEN) etat.vivres += REGLES.miniJeux.toits.rations;
    if (issue === REUSSI) gagnerDemiJournee(ctx);
    ctx.ligne(texte[NOMS_ISSUE[issue]], issue === RATE ? 'neutre' : 'bon');
    return m.suite;
  }
  if (m.id === 'decombres') {
    const { rations, outils } = REGLES.miniJeux.decombres;
    etat.vivres += rations[issue];
    if (issue === REUSSI) etat.inventaire.outils += outils;
    ctx.ligne(texte[NOMS_ISSUE[issue]], issue === RATE ? 'neutre' : 'bon');
    return m.suite;
  }
  if (m.id === 'mouette') {
    const { pertes, moral } = REGLES.miniJeux.mouette;
    etat.vivres = Math.max(0, etat.vivres - pertes[issue]);
    if (issue === REUSSI) changerMoral(ctx, moral);
    ctx.ligne(texte[NOMS_ISSUE[issue]], issue === REUSSI ? 'bon' : 'mauvais');
    return m.suite;
  }
  // La pêche de nuit rapporte moins : elle remplace un tirage du soir, pas une rencontre.
  etat.vivres += REGLES.miniJeux[m.id === 'filetNuit' ? 'filetNuit' : 'peche'][issue];
  ctx.ligne(texte[NOMS_ISSUE[issue]], issue === RATE ? 'neutre' : 'bon');
  return m.suite;
}

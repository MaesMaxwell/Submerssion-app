/**
 * Mini-jeux (PLAN_V6, annexe L) : fréquence, disposition, aide de l'équipage et gain. L'interface joue et
 * signale chaque toucher compté ; elle ne calcule aucun gain. Tout est rangé dans `etat.miniJeu`, enregistré à
 * l'ouverture et à chaque toucher : recharger ne permet jamais de rejouer.
 * `etat.miniJeu` : { id, disposition, touches, reussites, suite, issue } ; `issue` non nulle : le jeu est fini.
 */
import { REGLES } from './constantes.js';
import { suivant, entier, chance, choisir } from './hasard.js';
import { comptes, niveauDe } from './combos.js';
import { sauver, envoiSur } from './sauvetage.js';
import { fiche } from './equipage.js';
import { aObjet } from './objets.js';

export const RATE = 0;
export const MOYEN = 1;
export const REUSSI = 2;
const NOMS_ISSUE = ['rate', 'moyen', 'reussi'];
/** Les deux jeux de pêche comptent ensemble pour la fréquence. */
const PECHE = ['poisson', 'filet'];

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

/** Vrai si une pêche est permise aujourd'hui (limites de design/mini-jeux.md § 4). */
export function pechePermise(etat) {
  const { ecartJours, memeJeuJours, memeJeuMax } = REGLES.miniJeux;
  if (etat.jour <= 1) return false;
  // Jamais le jour d'une négociation.
  if ((etat.negociationsVues ?? []).some((x) => x.jour === etat.jour)) return false;
  const liste = joues(etat);
  const peches = liste.filter((x) => PECHE.includes(x.id));
  if (peches.length >= memeJeuMax) return false;
  return liste.every((x) => etat.jour - x.jour >= ecartJours) && peches.every((x) => etat.jour - x.jour >= memeJeuJours);
}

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

/** La disposition tirée à l'ouverture, selon l'aide à bord. */
function disposer(rng, id, niveau) {
  if (id === 'filet') return { niveau, jets: Array.from({ length: niveau >= 3 ? 3 : 2 }, () => jetDeFilet(rng, niveau)) };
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
  etat.miniJeuxJoues = [...joues(etat), { id, jour: etat.jour }];
  ctx.ligne(contenu.minijeux[id].titre);
  return { type: 'miniJeu' };
}

/** Une pêche à la place d'une rencontre, ou null : le filet ou le poisson. */
export function proposerPeche(ctx, suite) {
  if (!pechePermise(ctx.etat)) return null;
  const rng = deAnnexe(ctx.etat, 7);
  if (!chance(rng, REGLES.miniJeux.chance)) return null;
  return ouvrirMini(ctx, chance(rng, 0.5) ? 'poisson' : 'filet', suite);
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
  const { ecartJours, memeJeuJours, memeJeuMax } = REGLES.miniJeux;
  const liste = joues(etat);
  const memes = liste.filter((x) => x.id === 'ecoper');
  if (!(perdues > 0) || !etat.equipage.length || memes.length >= memeJeuMax
    || !liste.every((x) => etat.jour - x.jour >= ecartJours) || !memes.every((x) => etat.jour - x.jour >= memeJeuJours)) return null;
  const { niveau, pompe, moyen, reussi } = seuilsEcopage(etat, contenu);
  etat.miniJeu = {
    id: 'ecoper', disposition: { niveau, pompe, moyen, reussi, max: REGLES.miniJeux.ecopage.max, perdues },
    touches: [], reussites: 0, suite, issue: null,
  };
  etat.miniJeuxJoues = [...liste, { id: 'ecoper', jour: etat.jour }];
  ctx.ligne(contenu.minijeux.ecoper.titre);
  return { type: 'miniJeu' };
}

/** Nombre d'occasions du jeu. */
export function occasions(m) {
  if (m.id === 'filet') return m.disposition.jets.length;
  if (m.id === 'poisson') return m.disposition.sauts.length;
  return m.id === 'ecoper' ? m.disposition.max : REGLES.miniJeux.sauvetage.essais;
}

/** Les valeurs qu'un toucher compté peut prendre maintenant. Filet : une zone ; poisson : pris (1) ou manqué (0). */
export function choixDEssai(m) {
  if (m.issue !== null) return [];
  if (m.id === 'filet') {
    const barree = m.disposition.jets[m.touches.length]?.barree;
    return [0, 1, 2].filter((z) => z !== barree);
  }
  return m.id === 'ecoper' ? [1] : [0, 1];
}

/** Ce que valent les touchers déjà faits. */
export function note(m) {
  if (m.id === 'filet' || m.id === 'repecher') return Math.min(REUSSI, m.reussites);
  if (m.id === 'ecoper') {
    if (m.reussites >= m.disposition.reussi) return REUSSI;
    return m.reussites >= m.disposition.moyen ? MOYEN : RATE;
  }
  if (m.reussites >= 4) return REUSSI;
  return m.reussites >= 2 ? MOYEN : RATE;
}

/** Vrai quand plus aucune occasion ne peut changer le résultat. */
const fini = (m) => m.touches.length >= occasions(m)
  || ((m.id === 'filet' || m.id === 'repecher') && m.reussites >= 2)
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
    if (m.id === 'poisson') liste.push({ type: 'MINI_CALME' });
    // Sans mouvement, on lit le courant : un seul choix ; un Marin à bord retient le mauvais.
    if (m.id === 'repecher') liste.push(...(m.disposition.marins ? [1, 2] : [0, 1, 2]).map((choix) => ({ type: 'MINI_ZONE', choix })));
  }
  // Le temps d'écoper est écoulé.
  if (m.id === 'ecoper') liste.push({ type: 'MINI_FIN' });
  liste.push({ type: 'MINI_INTERROMPU' });
  return liste;
}

/** Enregistre un toucher compté. */
export function essai(ctx, choix) {
  const m = ctx.etat.miniJeu;
  const reussi = m.id === 'filet' ? choix === m.disposition.jets[m.touches.length].banc : choix === 1;
  m.touches.push(choix);
  if (reussi) m.reussites += 1;
  if (fini(m)) m.issue = note(m);
  return { type: 'miniJeu' };
}

/** Termine le jeu sur un résultat : temps écoulé (écoper) ou endroit choisi (repêcher sans mouvement). */
export function finir(ctx, issue = null) {
  const m = ctx.etat.miniJeu;
  m.issue = issue ?? note(m);
  return { type: 'miniJeu' };
}

/** Mouvement réduit : le poisson est remplacé par le filet, avant tout essai. */
export function versLeFilet(ctx) {
  const { etat, contenu } = ctx;
  const m = etat.miniJeu;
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
  etat.vivres += REGLES.miniJeux.peche[issue];
  ctx.ligne(texte[NOMS_ISSUE[issue]], issue === RATE ? 'neutre' : 'bon');
  return m.suite;
}

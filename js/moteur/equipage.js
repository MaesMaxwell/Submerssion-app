/** Équipage : tirage, talents, qualité, recrues, victimes et deuil (ARCHI § 6.1 et 6.2). */
import { REGLES } from './constantes.js';
import { entier, reel, chance, choisir, pondere, melanger } from './hasard.js';
import { mod } from './competences.js';

const RANGS = ['D', 'C', 'B', 'A', 'S', 'SS'];
const AGES = { enfant: 0.6, jeune: 1.1, adulte: 1.2, vieux: 0.9 };
const rang = (fiche) => RANGS.indexOf(fiche.rang);
export const aUnTalent = (fiche) => rang(fiche) >= RANGS.indexOf('B');

/**
 * Fiche d'un équipier, sous le nom à afficher : la fiche d'origine reste intacte,
 * seuls les noms qui répétaient le métier sont remplacés (textes.noms).
 */
export function fiche(contenu, id) {
  const f = contenu.equipiers.find((e) => e.id === id);
  const nom = contenu.textes?.noms?.[id];
  return f && nom ? { ...f, nom } : f;
}

/** Blessés ou malades, chacun compté une fois. */
export const inaptes = (etat) => etat.equipage.filter((m) => m.estBlesse || m.estMalade).length;

/** Talents actifs à bord (rang B ou plus) ; deux porteurs ne se cumulent pas. */
export function talents(etat, contenu) {
  return new Set(etat.equipage.map((m) => fiche(contenu, m.id)).filter(aUnTalent).map((f) => f.talent));
}
export const aTalent = (etat, contenu, nom) => talents(etat, contenu).has(nom);

/** Qualité d'équipe Q, bornée à [0,7 ; 1,5] puis modulée par les savoirs. */
export function qualite(etat, contenu) {
  const pop = etat.equipage.length;
  if (!pop) return 1;
  const somme = etat.equipage.reduce((s, m) => {
    const f = fiche(contenu, m.id);
    return s + f.efficacite * AGES[f.age];
  }, 0);
  const t = talents(etat, contenu);
  let synergies = 0;
  if (t.size >= 3) synergies += 0.5;
  if (t.size >= 5) synergies += 0.5;
  if (t.has('Navigateur') && t.has('Marin')) synergies += 0.3;
  if (t.has('Medecin') && t.has('Cuisinier')) synergies += 0.2;
  return Math.min(1.5, Math.max(0.7, (somme + synergies) / (0.95 * pop))) * mod(etat, contenu, 'CrewEfficiency');
}

/** Ce que mange une personne [ORIG, TeamMate.cs]. */
export function consommation(contenu, m) {
  const f = fiche(contenu, m.id);
  let c = f.consommation;
  if (f.age === 'enfant') c *= 0.7;
  if (m.estMalade) c *= 0.8;
  if (m.moral < 30) c *= 0.9;
  if (m.moral > 70) c *= 1.1;
  return c;
}

/** Ajoute un souvenir, 10 au plus [ORIG]. */
export function souvenir(membre, texte) {
  membre.souvenirs.push(texte);
  if (membre.souvenirs.length > 10) membre.souvenirs.shift();
}

function creerMembre(rng, id, jour) {
  return {
    id, estBlesse: false, estMalade: false, moral: entier(rng, 45, 64), jourArrivee: jour,
    traits: {
      optimisme: reel(rng, 0.2, 0.9), courage: reel(rng, 0.3, 0.8), loyaute: reel(rng, 0.4, 0.9),
      sociabilite: reel(rng, 0.2, 0.8), resilience: reel(rng, 0.3, 0.7),
    },
    souvenirs: [],
  };
}

/** Tirage d'origine : chacun passe selon son apparition, puis choix uniforme. */
function tirerFiche(rng, pioche, contenu, bonusRares = 1) {
  const passent = pioche.filter((id) => {
    const f = fiche(contenu, id);
    return rng() < Math.min(1, f.apparition * (aUnTalent(f) ? bonusRares : 1));
  });
  return passent.length ? choisir(rng, passent) : pioche[0];
}

/** Équipe de départ sans doublon, avec au moins un talent [DÉC-2]. */
export function creerEquipe(rng, contenu, taille) {
  let pioche = melanger(rng, contenu.equipiers.map((e) => e.id));
  const ids = [];
  while (ids.length < taille && pioche.length) {
    const id = tirerFiche(rng, pioche, contenu);
    ids.push(id);
    pioche = pioche.filter((p) => p !== id);
  }
  if (!ids.some((id) => aUnTalent(fiche(contenu, id)))) {
    const talentueux = pioche.filter((id) => aUnTalent(fiche(contenu, id)));
    if (talentueux.length) {
      const elu = pondere(rng, talentueux, (id) => fiche(contenu, id).apparition);
      const remplace = ids.pop();
      pioche = pioche.filter((p) => p !== elu).concat(remplace);
      ids.push(elu);
    }
  }
  return { equipage: ids.map((id) => creerMembre(rng, id, 1)), pioche };
}

/** Ajoute une recrue ; à défaut (équipage plein ou pioche vide), 2 vivres [DÉC-3]. */
export function recruter(ctx) {
  const { etat, contenu, rng } = ctx;
  if (chance(rng, 1 - mod(etat, contenu, 'RecruitEscaping'))) {
    ctx.ligne('La personne préfère repartir de son côté.', 'neutre');
    return;
  }
  if (etat.equipage.length >= REGLES.equipageMax || !etat.pioche.length) {
    etat.vivres += REGLES.vivresParRecrueImpossible;
    ctx.ligne('Personne ne peut embarquer de plus. Le radeau récupère quelques vivres.', 'neutre');
    return;
  }
  const id = tirerFiche(rng, melanger(rng, etat.pioche), contenu, 2 * mod(etat, contenu, 'RecruitChance'));
  etat.pioche = etat.pioche.filter((p) => p !== id);
  const membre = creerMembre(rng, id, etat.jour);
  etat.equipage.push(membre);
  souvenir(membre, `A embarqué le jour ${etat.jour}.`);
  const mots = contenu.textes.repliques.recrue;
  ctx.ligne(`${fiche(contenu, id).nom} rejoint l'équipage : « ${mots[etat.compteurs.recrues % mots.length]} »`, 'bon');
  etat.compteurs.recrues += 1;
}

/** Poids d'un équipier comme victime [ORIG] ; la fragilité s'applique aux noyades et accidents [CORR]. */
function poidsVictime(contenu, m, cause) {
  const f = fiche(contenu, m.id);
  let p = 1;
  if (m.estMalade) p *= 3;
  if (m.estBlesse) p *= 2;
  if (f.age === 'vieux') p *= 1.5;
  if (f.age === 'enfant') p *= 1.3;
  if (m.moral < 30) p *= 1.2;
  if (rang(f) >= RANGS.indexOf('A')) p *= 0.7;
  if (m.traits.resilience > 0.7) p *= 0.8;
  if (aUnTalent(f) && f.talent === 'Survivant') p *= 0.3;
  if (cause === 'noyade') p *= f.noyade;
  if (cause === 'accident') p *= f.accident;
  return p;
}

/** Tire une victime parmi `candidats` (tout l'équipage par défaut), ou null. */
export function choisirVictime(ctx, cause, candidats = ctx.etat.equipage) {
  if (!candidats.length) return null;
  return pondere(ctx.rng, candidats, (m) => poidsVictime(ctx.contenu, m, cause));
}

/** Retire un équipier et accumule le deuil, appliqué une fois à la fin de l'action. */
export function tuer(ctx, membre, cause, phrase) {
  const { etat, contenu } = ctx;
  const f = fiche(contenu, membre.id);
  etat.equipage = etat.equipage.filter((m) => m.id !== membre.id);
  ctx.deuil += 5 + (membre.traits.sociabilite > 0.7 ? 3 : 0) + (membre.traits.loyaute > 0.8 ? 2 : 0)
    + rang(f) + 0.2 * (etat.jour - membre.jourArrivee);
  const compteur = { famine: 'famine', maladie: 'maladie', cannibalisme: 'sacrifies' }[cause] ?? 'accident';
  etat.compteurs[compteur] += 1;
  etat.causes[membre.id] = cause === 'infection' ? 'maladie' : cause;
  // Les phrases tournent : deux morts de même cause ne se disent pas pareil.
  const variantes = contenu.textes.morts[cause];
  const texte = phrase ?? variantes[(etat.compteurs[compteur] - 1) % variantes.length];
  ctx.ligne(`${f.nom} ${texte}`, 'mauvais');
}

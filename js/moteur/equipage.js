/** Équipage : tirage, talents, qualité, recrues, victimes et deuil (ARCHI § 6.1 et 6.2). */
import { REGLES } from './constantes.js';
import { entier, reel, chance, choisir, pondere, melanger } from './hasard.js';
import { mod } from './competences.js';
import { mortEvitee } from './combos.js';

export const RANGS = ['D', 'C', 'B', 'A', 'S', 'SS'];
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
  // Les anciennes synergies cachées ont disparu : les combos sont les tablées (combos.js).
  return Math.min(1.5, Math.max(0.7, somme / (0.95 * pop))) * mod(etat, contenu, 'CrewEfficiency');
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

/** Membre neuf : moral et caractère tirés au sort. */
export function creerMembre(rng, id, jour) {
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
export function tirerFiche(rng, pioche, contenu, bonusRares = 1) {
  const passent = pioche.filter((id) => {
    const f = fiche(contenu, id);
    return rng() < Math.min(1, f.apparition * (aUnTalent(f) ? bonusRares : 1));
  });
  return passent.length ? choisir(rng, passent) : pioche[0];
}

/** Places de départ par tablée : aucune n'est allumée, la première recrue peut en allumer une. */
const REPARTITION = [2, 2, 1, 1];

/** Équipe de départ 2 / 2 / 1 / 1 entre les tablées, sans doublon, avec au moins un talent. */
export function creerEquipe(rng, contenu) {
  let pioche = melanger(rng, contenu.equipiers.map((e) => e.id));
  const ids = [];
  melanger(rng, contenu.tablees).forEach((tablee, i) => {
    for (let n = 0; n < REPARTITION[i]; n += 1) {
      const id = tirerFiche(rng, pioche.filter((p) => tablee.membres.includes(p)), contenu);
      ids.push(id);
      pioche = pioche.filter((p) => p !== id);
    }
  });
  if (!ids.some((id) => aUnTalent(fiche(contenu, id)))) {
    // Le remplaçant vient de la même tablée : la répartition ne bouge pas.
    const tablee = contenu.tablees.find((t) => t.membres.includes(ids[ids.length - 1]));
    const talentueux = pioche.filter((id) => tablee.membres.includes(id) && aUnTalent(fiche(contenu, id)));
    const candidats = talentueux.length ? talentueux : pioche.filter((id) => aUnTalent(fiche(contenu, id)));
    if (candidats.length) {
      const elu = pondere(rng, candidats, (id) => fiche(contenu, id).apparition);
      const remplace = ids.pop();
      pioche = pioche.filter((p) => p !== elu).concat(remplace);
      ids.push(elu);
    }
  }
  return { equipage: ids.map((id) => creerMembre(rng, id, 1)), pioche };
}

/**
 * Une recrue est gagnée : elle attend le choix entre deux candidats (recrutement.js).
 * Équipage plein ou pioche vide : 2 vivres [DÉC-3].
 */
export function recruter(ctx, rangMin) {
  const { etat, contenu, rng } = ctx;
  if (chance(rng, 1 - mod(etat, contenu, 'RecruitEscaping'))) {
    ctx.ligne('La personne préfère repartir de son côté.', 'neutre');
    return;
  }
  const libre = etat.equipage.length + etat.enAttente.length < REGLES.equipageMax && etat.pioche.length > etat.enAttente.length;
  if (!libre) {
    etat.vivres += REGLES.vivresParRecrueImpossible;
    ctx.ligne('Personne d\'autre ne peut monter à bord. Le radeau récupère quelques rations.', 'neutre');
    return;
  }
  etat.enAttente.push({ genre: 'recrue', ...(rangMin ? { rangMin } : {}) });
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

/**
 * Retire un équipier et accumule le deuil, appliqué une fois à la fin de l'action.
 * Renvoie false si la mort a été évitée (Rescapés au complet).
 */
export function tuer(ctx, membre, cause, phrase) {
  const { etat, contenu } = ctx;
  const f = fiche(contenu, membre.id);
  if (mortEvitee(etat, contenu, cause)) {
    ctx.ligne(`Coup de chance : ${f.nom} s'en sort. Une fois, jusqu'à la prochaine île.`, 'bon');
    return false;
  }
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
  return true;
}

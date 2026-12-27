/** Équipage : tirage, qualité, recrues, victimes et deuil (ARCHI § 6.1 et 6.2). */
import { REGLES } from './constantes.js';
import { entier, reel, chance, pondere } from './hasard.js';
import { mod } from './competences.js';
import { mortEvitee } from './combos.js';

export const RANGS = ['D', 'C', 'B', 'A', 'S', 'SS'];
const rang = (fiche) => RANGS.indexOf(fiche.rang);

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

/** Qualité d'équipe : la même pour tous, seuls les bonus achetés comptent (PLAN_V4). */
export const qualite = (etat, contenu) => mod(etat, contenu, 'CrewEfficiency');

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

/**
 * Une recrue est gagnée : elle attend le choix entre deux candidats (recrutement.js).
 * Équipage plein ou pioche vide : 2 vivres [DÉC-3].
 */
export function recruter(ctx) {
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
  etat.enAttente.push({ genre: 'recrue' });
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
  const sauf = mortEvitee(etat, contenu, cause);
  if (sauf) {
    ctx.ligne(`Coup de chance : ${f.nom} s'en sort. ${sauf === 'chef' ? 'La seule fois de la partie.' : 'Une fois, jusqu\'à la prochaine île.'}`, 'bon');
    return false;
  }
  etat.equipage = etat.equipage.filter((m) => m.id !== membre.id);
  ctx.deuil += 5 + (membre.traits.sociabilite > 0.7 ? 3 : 0) + (membre.traits.loyaute > 0.8 ? 2 : 0)
    + rang(f) + 0.2 * (etat.jour - membre.jourArrivee);
  const compteur = { famine: 'famine', maladie: 'maladie', cannibalisme: 'sacrifies', enlevement: 'enlevement' }[cause] ?? 'accident';
  etat.compteurs[compteur] += 1;
  etat.causes[membre.id] = cause === 'infection' ? 'maladie' : cause;
  // Les phrases tournent : deux morts de même cause ne se disent pas pareil.
  const variantes = contenu.textes.morts[cause];
  const texte = phrase ?? variantes[(etat.compteurs[compteur] - 1) % variantes.length];
  ctx.ligne(`${f.nom} ${texte}`, 'mauvais');
  if (membre.id === etat.chef) ctx.ligne(`${f.nom}, votre chef, n'est plus là. Son bonus est perdu.`, 'mauvais');
  return true;
}

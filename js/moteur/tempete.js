/**
 * La grande tempête (PLAN_V4) : tirage des problèmes, personnes disponibles, issue et envoi.
 * `issue()` sert à la fois à l'aperçu et à l'application : ce qui est écrit est ce qui arrive.
 * Elle ne tire jamais au sort ; seule l'identité des blessés, des malades et de la personne à
 * l'eau est tirée. La tempête ne termine jamais la partie.
 */
import { REGLES } from './constantes.js';
import { choisir, melanger } from './hasard.js';
import { fiche, tuer } from './equipage.js';
import { changerMoralDe } from './moral.js';
import { comptes, groupesDe, mortEvitable, mortEvitee } from './combos.js';
import { gagnerXp } from './competences.js';
import { bonusChef, plusDe } from './bonus.js';

export const problemeParId = (contenu, id) => contenu.tempete.find((p) => p.id === id);
export const NIVEAUX = { gain: 'Réussi + gain', reussi: 'Réussi', moitie: 'À moitié', rate: 'Raté' };

const enfant = (contenu, id) => fiche(contenu, id)?.age === 'enfant';

/** Vrai tant que la tempête reste à passer. */
export const aVenir = (etat) => !etat.tempete.faite;
/** Vrai si le prochain départ ouvre la tempête (dernière île avant elle). */
export const auBord = (etat) => aVenir(etat) && etat.ilesAtteintes === REGLES.etapeTempete - 1;

/** Toutes les combinaisons de `k` éléments de `liste`, dans l'ordre. */
function combinaisons(liste, k, debut = 0) {
  if (!k) return [[]];
  return liste.slice(debut).flatMap((x, i) => combinaisons(liste, k - 1, debut + i + 1).map((r) => [x, ...r]));
}

/**
 * 4 problèmes distincts, 2 au plus par groupe, 3 groupes au moins, et jamais plus de problèmes
 * d'un groupe que de personnes débloquées qu'on puisse y envoyer. `ids` : personnes débloquées.
 */
export function tirerProblemes(rng, contenu, ids) {
  const { problemes: k, maxParGroupe, groupesMin } = REGLES.tempete;
  const envoyables = Object.fromEntries(contenu.tablees.map((t) => [t.id,
    t.membres.filter((id) => ids.includes(id) && !enfant(contenu, id)).length]));
  const valable = (liste) => {
    const n = {};
    for (const p of liste) n[p.groupe] = (n[p.groupe] ?? 0) + 1;
    return Object.keys(n).length >= groupesMin
      && Object.entries(n).every(([g, v]) => v <= Math.min(maxParGroupe, envoyables[g]));
  };
  const toutes = combinaisons(contenu.tempete, k);
  const bonnes = toutes.filter(valable);
  // Secours si le contenu ne permet aucune combinaison : la partie continue quand même.
  return melanger(rng, choisir(rng, bonnes.length ? bonnes : toutes)).map((p) => p.id);
}

/** Nombre de fois qu'une personne peut partir dans la tempête. */
const sorties = (etat, id) => etat.tempete.partis.filter((x) => x === id).length;

/** Pourquoi `id` ne peut pas partir sur le problème `probleme`, ou '' s'il le peut. */
export function indisponibilite(etat, contenu, id, probleme) {
  const m = etat.equipage.find((x) => x.id === id);
  if (!m) return 'Absent du bord.';
  if (probleme === 'eau' && etat.tempete.victime === id) return 'Dans l\'eau.';
  if (enfant(contenu, id)) return 'Trop jeune.';
  if (m.estBlesse) return 'Blessure : reste à bord.';
  if (m.estMalade) return 'Malade : reste à bord.';
  if (sorties(etat, id) >= (plusDe(contenu, id)?.cle === 'deuxSorties' ? 2 : 1)) return 'A déjà aidé.';
  return '';
}

/** La personne à l'eau, encore à bord, ou undefined. */
const aLEau = (etat) => etat.equipage.find((m) => m.id === etat.tempete.victime);

/** Ce qui arrive à la personne à l'eau : protections et cas où elle ne peut pas mourir. */
function sortDeLaVictime(etat, contenu, voulu) {
  const v = aLEau(etat);
  if (!v) return {};
  if (voulu !== 'meurt') return { victime: voulu };
  // La tempête ne termine jamais la partie : il doit rester quelqu'un d'autre qu'un enfant.
  if (!etat.equipage.some((m) => m.id !== v.id && !enfant(contenu, m.id))) return { victime: 'blessee' };
  if (bonusChef(etat, contenu, 'sansNoyade')) return { victime: 'blessee' };
  if (mortEvitable(etat, contenu, 'noyade')) return { victime: 'sauvee' };
  return { victime: 'meurt' };
}

/** Effets réels : protections et planchers compris. */
function bornes(etat, contenu, effets) {
  const e = { ...effets };
  if (e.victime) {
    delete e.victime;
    Object.assign(e, sortDeLaVictime(etat, contenu, effets.victime));
  }
  // Il reste toujours au moins 1 jour.
  if (e.jours < 0) e.jours = -Math.min(-e.jours, Math.max(0, etat.joursTotal - etat.jour));
  if (e.vivres < 0) e.vivres = -Math.min(-e.vivres, etat.vivres);
  if (e.blesses) e.blesses = Math.min(e.blesses, etat.equipage.filter((m) => !m.estBlesse).length);
  if (e.malades) e.malades = Math.min(e.malades, etat.equipage.filter((m) => !m.estMalade).length);
  for (const [cle, v] of Object.entries(e)) if (v === 0) delete e[cle];
  return e;
}

/**
 * Résultat d'un envoi (`id`, ou null pour personne) : { niveau, effets }.
 * Ne modifie rien et ne tire rien.
 */
export function issue(etat, contenu, probleme, id) {
  const p = problemeParId(contenu, probleme);
  let niveau = 'rate';
  if (id !== null) {
    if (!groupesDe(etat, contenu, id).includes(p.groupe)) niveau = 'moitie';
    else niveau = (comptes(etat, contenu)[p.groupe] ?? 0) >= 2 ? 'gain' : 'reussi';
  }
  const brut = niveau === 'reussi' ? {} : p[niveau] ?? {};
  const effets = bornes(etat, contenu, brut);
  // Chef Henri : tout le dégât du premier problème à moitié ou raté est annulé.
  if ((niveau === 'moitie' || niveau === 'rate') && !etat.tempete.annule && Object.keys(effets).length
    && bonusChef(etat, contenu, 'premierDegat')) return { niveau, effets: {}, annule: true };
  return { niveau, effets };
}

const s = (n) => (n > 1 ? 's' : '');
const signe = (n) => (n > 0 ? `+${n}` : `−${-n}`);

/** La ligne écrite à côté d'un nom, puis dans le bilan. `victime` : nom de la personne à l'eau. */
export function enClair(effets, victime) {
  const parts = [];
  const { jours, vivres, moral, blesses, malades, medicaments, outils, vent } = effets;
  if (jours) parts.push(`${signe(jours)} jour${s(Math.abs(jours))}`);
  if (vivres) parts.push(`${signe(vivres)} ration${s(Math.abs(vivres))}`);
  if (moral) parts.push(`${signe(moral)} de moral`);
  if (blesses) parts.push(`${blesses} blessé${s(blesses)}`);
  if (malades) parts.push(`${malades} malade${s(malades)}`);
  if (medicaments) parts.push(`+${medicaments} médicament${s(medicaments)}`);
  if (outils) parts.push(`+${outils} outil${s(outils)}`);
  if (vent) parts.push('Prochain trajet : environ 1 jour de moins');
  if (effets.victime === 'meurt') parts.push(`${victime} meurt`);
  if (effets.victime === 'blessee') parts.push(`${victime} revient avec une blessure`);
  if (effets.victime === 'sauvee') parts.push(`${victime} revient à bord`);
  return parts.length ? `${parts.join(' et ')}.` : 'Aucun dégât.';
}

/** Ouvre la tempête : le jour passe et la personne à l'eau est tirée, pour être affichée. */
export function ouvrir(ctx) {
  const { etat, contenu } = ctx;
  const t = etat.tempete;
  etat.lieu = 'mer';
  etat.jour = Math.min(etat.joursTotal, etat.jour + 1);
  Object.assign(t, { index: 0, partis: [], resultats: [], victime: null, annule: false, comptee: false });
  const possibles = etat.equipage.filter((m) => !enfant(contenu, m.id));
  if (t.problemes.includes('eau') && possibles.length) t.victime = choisir(ctx.rng, possibles).id;
  ctx.ligne('La grande tempête !', 'mauvais', { meteo: 'tempete' });
  return { type: 'tempete', phase: 'ouverture' };
}

/** `n` personnes encore valides sont atteintes ; leur identité seule est tirée. */
function atteindre(ctx, n, drapeau, phrase, notion) {
  for (let i = 0; i < n; i += 1) {
    const valides = ctx.etat.equipage.filter((m) => !m[drapeau]);
    if (!valides.length) return;
    const membre = choisir(ctx.rng, valides);
    membre[drapeau] = true;
    ctx.nouveaute(notion);
    ctx.ligne(`${ctx.nom(membre)} ${phrase}`, 'mauvais');
  }
}

/** Applique les effets calculés par `issue`. */
function appliquerIssue(ctx, effets) {
  const { etat, contenu } = ctx;
  etat.jour -= effets.jours ?? 0; // `jours` est négatif : des jours perdus
  etat.vivres += effets.vivres ?? 0;
  etat.inventaire.medicaments += effets.medicaments ?? 0;
  etat.inventaire.outils += effets.outils ?? 0;
  if (effets.vent) etat.tempete.vent = true;
  // Le moral de la tempête s'applique tel quel à chacun, sans les caractères.
  if (effets.moral) for (const m of etat.equipage) changerMoralDe(m, effets.moral);
  const v = aLEau(etat);
  if (v && effets.victime === 'meurt') tuer(ctx, v, 'noyade');
  else if (v && effets.victime === 'blessee') v.estBlesse = true;
  else if (v && effets.victime === 'sauvee') mortEvitee(etat, contenu, 'noyade');
  atteindre(ctx, effets.blesses ?? 0, 'estBlesse', 'se blesse.', 'blessure');
  atteindre(ctx, effets.malades ?? 0, 'estMalade', 'tombe malade.', 'maladie');
}

/** Envoie `id` (ou personne) sur le problème en cours, puis passe au suivant. */
export function envoyer(ctx, id) {
  const { etat, contenu } = ctx;
  const t = etat.tempete;
  const probleme = t.problemes[t.index];
  const { niveau, effets, annule } = issue(etat, contenu, probleme, id);
  const victime = t.victime ? fiche(contenu, t.victime).nom : '';
  if (annule) t.annule = true;
  t.resultats.push({ probleme, id, niveau, texte: annule ? 'Aucun dégât : Henri l\'annule.' : enClair(effets, victime) });
  if (id !== null) t.partis.push(id);
  appliquerIssue(ctx, effets);
  t.index += 1;
  return { type: 'tempete', phase: t.index < t.problemes.length ? 'probleme' : 'bilan' };
}

/** Problèmes réussis (avec ou sans gain). */
export const reussis = (etat) => etat.tempete.resultats.filter((r) => r.niveau === 'gain' || r.niveau === 'reussi').length;

/** La tempête est finie : la récompense suit. */
export function terminerTempete(ctx) {
  ctx.etat.tempete.faite = true;
  gagnerXp(ctx, REGLES.xp.tempete);
  return { type: 'butin' };
}

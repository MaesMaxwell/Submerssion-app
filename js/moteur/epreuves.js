/**
 * Les épreuves (PLAN_V6, lot D) : la grande tempête à chaque partie et 1 à 3 autres, jamais annoncées.
 * Programme, ouverture, personnes disponibles, issue et envoi. `issue()` sert à la fois à l'aperçu et à
 * l'application : ce qui est écrit est ce qui arrive. Elle ne tire jamais au sort ; l'identité des blessés,
 * des malades et de la personne perdue est tirée au moment du résultat, et pas avant.
 * Une épreuve ne termine jamais la partie.
 */
import { REGLES } from './constantes.js';
import { choisir, melanger, entier, chance } from './hasard.js';
import { fiche, tuer } from './equipage.js';
import { changerMoralDe } from './moral.js';
import { comptes, groupesDe, mortEvitable, mortEvitee } from './combos.js';
import { gagnerXp, atout } from './competences.js';
import { bonusChef, plusDe } from './bonus.js';
import { aObjet } from './objets.js';
import { abimer } from './radeau.js';

export const TEMPETE = 'tempete';
export const NIVEAUX = { gain: 'Réussi + gain', reussi: 'Réussi', moitie: 'À moitié', rate: 'Raté' };

export const epreuveParId = (contenu, id) => contenu.epreuves.find((e) => e.id === id);
export const missionParId = (contenu, id) => {
  for (const e of contenu.epreuves) {
    const m = e.missions.find((x) => x.id === id);
    if (m) return m;
  }
  return undefined;
};

export const enfant = (contenu, id) => fiche(contenu, id)?.age === 'enfant';
/** Vrai si la mission peut faire disparaître quelqu'un quand on n'envoie personne. */
export const mortelle = (mission) => Boolean(mission?.rate?.disparu);

/** État des épreuves d'une partie neuve. `programme` est tiré en quittant le quai. */
export const epreuvesNeuves = () => ({
  programme: null, courante: null, vent: false, vecues: 0, tempete: null, comptee: false,
});

// --- Programme ---

/** Toutes les combinaisons de `k` éléments de `liste`, dans l'ordre. */
function combinaisons(liste, k, debut = 0) {
  if (!k) return [[]];
  return liste.slice(debut).flatMap((x, i) => combinaisons(liste, k - 1, debut + i + 1).map((r) => [x, ...r]));
}

/**
 * Les missions d'une épreuve. La tempête en tire 4 parmi 8 : 2 au plus par groupe, 3 groupes au moins,
 * et jamais plus d'un groupe que de personnes débloquées qu'on puisse y envoyer (`ids`).
 * Les autres épreuves ont leurs 4 missions, dans l'ordre écrit.
 */
export function tirerMissions(rng, contenu, epreuve, ids) {
  const { problemes: k, maxParGroupe, groupesMin } = REGLES.tempete;
  if (epreuve.missions.length <= k) return epreuve.missions.map((m) => m.id);
  const envoyables = Object.fromEntries(contenu.tablees.map((t) => [t.id,
    t.membres.filter((id) => ids.includes(id) && !enfant(contenu, id)).length]));
  const valable = (liste) => {
    const n = {};
    for (const p of liste) n[p.groupe] = (n[p.groupe] ?? 0) + 1;
    return Object.keys(n).length >= groupesMin
      && Object.entries(n).every(([g, v]) => v <= Math.min(maxParGroupe, envoyables[g]));
  };
  const toutes = combinaisons(epreuve.missions, k);
  const bonnes = toutes.filter(valable);
  // Secours si le contenu ne permet aucune combinaison : la partie continue quand même.
  return melanger(rng, choisir(rng, bonnes.length ? bonnes : toutes)).map((p) => p.id);
}

/**
 * Tire le programme de la partie : la tempête et 1 à 3 autres épreuves, sans répétition ni reprise de celles
 * de la partie précédente, sur des traversées différentes (jamais la première).
 */
export function programmer(ctx) {
  const { etat, contenu, rng } = ctx;
  const { traversees, autres } = REGLES.epreuves;
  const vues = new Set(etat.profil.dernieresEpreuves ?? []);
  const tirage = rng();
  let n = 0;
  for (let cumul = 0; n < autres.length - 1; n += 1) {
    cumul += autres[n];
    if (tirage < cumul) break;
  }
  const possibles = melanger(rng, contenu.epreuves.map((e) => e.id).filter((id) => id !== TEMPETE && !vues.has(id)));
  const choisies = possibles.slice(0, n + 1);
  const places = melanger(rng, traversees);
  etat.profil.dernieresEpreuves = [...choisies];
  etat.epreuves.programme = [TEMPETE, ...choisies]
    .map((id, i) => ({ id, traversee: places[i], faite: false }))
    .sort((a, b) => a.traversee - b.traversee);
}

/** L'épreuve encore à vivre pendant la traversée en cours (ou qui commence), ou undefined. */
export const prevue = (etat) => etat.epreuves.programme?.find((x) => !x.faite && x.traversee === etat.ilesAtteintes + 1);

/** Jour de traversée (1 = le départ) où éclate l'épreuve : entre 1 et la durée estimée moins un. */
export const tirerJour = (rng, estimation) => entier(rng, 1, Math.max(1, estimation - 1));

/** Arrivée avant le jour prévu : une autre épreuve que la tempête passe à la prochaine traversée libre, sinon est perdue. */
export function reporter(etat, entree) {
  const prises = new Set(etat.epreuves.programme.filter((x) => !x.faite && x !== entree).map((x) => x.traversee));
  const libre = REGLES.epreuves.traversees.find((t) => t > entree.traversee && !prises.has(t));
  if (libre) entree.traversee = libre;
  else entree.faite = true;
}

// --- Personnes et issue ---

/** Nombre de fois qu'une personne peut partir dans cette épreuve. */
const sorties = (etat, id) => etat.epreuves.courante.partis.filter((x) => x === id).length;

/** Vrai si `id` est un objet que cette mission accepte à la place d'une personne, et qu'on l'a. */
export const envoiObjet = (etat, mission, id) => Boolean(mission?.envoisObjet?.includes(id)) && aObjet(etat, id);

/** Pourquoi la personne `id` ne peut pas partir, ou '' si elle le peut. */
export function indisponibilite(etat, contenu, id) {
  const m = etat.equipage.find((x) => x.id === id);
  if (!m) return 'Absent du bord.';
  if (enfant(contenu, id)) return 'Trop jeune.';
  if (m.estMalade && m.estBlesse) return 'Blessure : reste à bord.';
  if (m.estBlesse && !atout(etat, contenu, 'tenirDebout')) return 'Blessure : reste à bord.';
  if (m.estMalade) return 'Malade : reste à bord.';
  if (sorties(etat, id) >= (plusDe(contenu, id)?.cle === 'deuxSorties' ? 2 : 1)) return 'A déjà aidé.';
  return '';
}

/**
 * Qui empêche la disparition, ou ce qui la remplace. Leclerc (noyade seulement) et le dernier adulte la changent
 * en blessure ; Noé et les Rescapés à 3 l'annulent.
 */
function sortDisparition(etat, contenu, cause) {
  if (cause === 'noyade' && bonusChef(etat, contenu, 'sansNoyade')) return { protege: 'leclerc', blesses: 1 };
  if (etat.equipage.filter((m) => !enfant(contenu, m.id)).length <= 1) return { protege: 'dernierAdulte', blesses: 1 };
  if (mortEvitable(etat, contenu, cause)) return { protege: bonusChef(etat, contenu, 'premiereMort') && !etat.mortAnnulee ? 'noe' : 'rescapes', cause };
  return { disparu: cause };
}

/** Effets réels : protections et planchers compris. */
function bornes(etat, contenu, effets) {
  let e = { ...effets };
  if (e.disparu) {
    const cause = e.disparu;
    delete e.disparu;
    e = { ...e, ...sortDisparition(etat, contenu, cause) };
  }
  // Il reste toujours au moins 1 jour.
  if (e.jours < 0) e.jours = -Math.min(-e.jours, Math.max(0, etat.joursTotal - etat.jour));
  // Nerfs solides : le moral perdu en mission est réduit de moitié.
  if (e.moral < 0 && atout(etat, contenu, 'nerfsSolides')) e.moral = -Math.round(-e.moral * REGLES.atouts.nerfsSolides);
  // Bocaux : les rations perdues dans une mission sont plafonnées.
  if (e.vivres < 0 && atout(etat, contenu, 'bocaux')) e.vivres = Math.max(e.vivres, -REGLES.atouts.bocaux);
  if (e.vivres < 0) e.vivres = -Math.min(-e.vivres, etat.vivres);
  for (const cle of ['medicaments', 'outils']) if (e[cle] < 0) e[cle] = -Math.min(-e[cle], etat.inventaire[cle]);
  if (e.blesses) e.blesses = Math.min(e.blesses, etat.equipage.filter((m) => !m.estBlesse).length);
  if (e.malades) e.malades = Math.min(e.malades, etat.equipage.filter((m) => !m.estMalade).length);
  for (const [cle, v] of Object.entries(e)) if (v === 0) delete e[cle];
  return e;
}

/**
 * Résultat d'un envoi (`id` : personne, objet accepté, ou null) : { niveau, effets, annule? }.
 * Ordre : objet manquant (plafond « à moitié »), groupe, gain à 2, planchers. Ne modifie rien et ne tire rien.
 */
export function issue(etat, contenu, idMission, id) {
  const p = missionParId(contenu, idMission);
  let niveau = 'rate';
  if (id !== null) {
    const bon = envoiObjet(etat, p, id) || groupesDe(etat, contenu, id).includes(p.groupe);
    // Tenir debout : un blessé part, mais ne fait jamais mieux qu'à moitié.
    const blesse = Boolean(etat.equipage.find((m) => m.id === id)?.estBlesse);
    if (!bon || blesse || (p.objet && !aObjet(etat, p.objet))) niveau = 'moitie';
    else niveau = (comptes(etat, contenu)[p.groupe] ?? 0) >= 2 ? 'gain' : 'reussi';
  }
  const effets = bornes(etat, contenu, niveau === 'reussi' ? {} : p[niveau] ?? {});
  // Le radeau perd une planche à moitié ou raté, sous le plafond par épreuve ; avant Henri, qui l'annule aussi.
  if ((niveau === 'moitie' || niveau === 'rate') && etat.radeau > 0
    && (etat.epreuves.courante?.planches ?? 0) < REGLES.radeau.maxParEpreuve) effets.radeau = -1;
  // Chef Henri : tout le dégât de la première mission à moitié ou ratée de l'épreuve est annulé.
  if ((niveau === 'moitie' || niveau === 'rate') && !etat.epreuves.courante?.annule && Object.keys(effets).length
    && bonusChef(etat, contenu, 'premierDegat')) return { niveau, effets: {}, annule: true };
  return { niveau, effets };
}

const s = (n) => (Math.abs(n) > 1 ? 's' : '');
const signe = (n) => (n > 0 ? `+${n}` : `−${-n}`);

/**
 * La ligne écrite à côté d'un nom (aperçu), sans jamais nommer la victime. `mission` : précise, pour
 * une mission mortelle, ce que devient « quelqu'un ».
 */
export function enClair(effets, contenu, mission) {
  const parts = [];
  const { jours, vivres, moral, blesses, malades, medicaments, outils, armes, artefacts, vent, disparu, protege, radeau } = effets;
  if (jours) parts.push(`${signe(jours)} jour${s(jours)}`);
  if (vivres) parts.push(`${signe(vivres)} ration${s(vivres)}`);
  if (moral) parts.push(`${signe(moral)} de moral`);
  if (blesses && !mortelle(mission)) parts.push(`${blesses} blessé${s(blesses)}`);
  if (malades) parts.push(`${malades} malade${s(malades)}`);
  if (medicaments) parts.push(`${signe(medicaments)} médicament${s(medicaments)}`);
  if (outils) parts.push(`${signe(outils)} outil${s(outils)}`);
  if (armes) parts.push(`${signe(armes)} arme${s(armes)}`);
  if (artefacts) parts.push(`${signe(artefacts)} objet${s(artefacts)} ancien${s(artefacts)}`);
  if (vent) parts.push('Prochain trajet : environ 1 jour de moins');
  if (radeau) parts.push(`radeau ${signe(radeau)} planche${s(radeau)}`);
  const reste = parts.length ? `${parts.join(' et ')}.` : '';
  if (!mortelle(mission)) return reste || 'Aucun dégât.';
  const apercu = contenu.textes.perte.apercu;
  let perte;
  if (disparu) perte = apercu.personne;
  else if (protege) perte = apercu[protege];
  else perte = blesses ? apercu.moitie : apercu.reussi;
  // La suite d'une phrase commence par une majuscule (« Radeau −1 planche. »).
  return reste ? `${perte} ${reste[0].toUpperCase()}${reste.slice(1)}` : perte;
}

// --- Déroulement ---

/** Ouvre l'épreuve `entree` du programme. `avantAccoster` : on arrivait, l'île attend la fin de l'épreuve. */
export function ouvrir(ctx, entree, { avantAccoster = false } = {}) {
  const { etat, contenu } = ctx;
  const epreuve = epreuveParId(contenu, entree.id);
  entree.faite = true;
  etat.epreuves.courante = {
    id: entree.id, missions: tirerMissions(ctx.rng, contenu, epreuve, etat.pioche.concat(etat.equipage.map((m) => m.id))),
    // `jour` : aucun mini-jeu le jour d'une épreuve (moteur/frequence.js).
    index: 0, partis: [], resultats: [], annule: false, avantAccoster, jour: etat.jour,
  };
  etat.epreuves.vecues += 1;
  ctx.ligne(`${epreuve.titre} !`, 'mauvais', entree.id === TEMPETE || entree.id === 'pluie' ? { meteo: 'tempete' } : undefined);
  return { type: 'epreuve', phase: 'ouverture' };
}

/** `n` personnes encore valides sont atteintes ; leur identité seule est tirée. Rend leurs noms. */
function atteindre(ctx, n, drapeau, phrase, notion) {
  const noms = [];
  for (let i = 0; i < n; i += 1) {
    const valides = ctx.etat.equipage.filter((m) => !m[drapeau]);
    if (!valides.length) break;
    const membre = choisir(ctx.rng, valides);
    membre[drapeau] = true;
    noms.push(ctx.nom(membre));
    ctx.nouveaute(notion);
    ctx.ligne(`${ctx.nom(membre)} ${phrase}`, 'mauvais');
  }
  return noms;
}

/** Applique les effets calculés par `issue`. Rend, pour le bilan, ce qui est arrivé aux personnes (avec leurs noms). */
function appliquerIssue(ctx, effets, envoye, mission) {
  const { etat, contenu } = ctx;
  const t = contenu.textes.perte.bilan;
  etat.jour -= effets.jours ?? 0; // `jours` est négatif : des jours perdus
  etat.vivres += effets.vivres ?? 0;
  // Après une tempête ou la pluie sans fin, les rations perdues peuvent être en partie écopées.
  const c = etat.epreuves.courante;
  if ((c.id === TEMPETE || c.id === 'pluie') && effets.vivres < 0) c.perdues = (c.perdues ?? 0) - effets.vivres;
  for (const cle of ['medicaments', 'outils', 'armes', 'artefacts']) etat.inventaire[cle] += effets[cle] ?? 0;
  // Compté dans l'épreuve pour le plafond ; absent d'une partie relue en pleine épreuve : 0.
  if (effets.radeau) c.planches = (c.planches ?? 0) + abimer(ctx, -effets.radeau, 'mission');
  if (effets.vent) etat.epreuves.vent = true;
  // Le moral d'une épreuve s'applique tel quel à chacun, sans les caractères.
  if (effets.moral) for (const m of etat.equipage) changerMoralDe(m, effets.moral);
  const dits = [];
  if (effets.disparu) {
    // La victime n'existe qu'à partir d'ici : parmi tous ceux à bord, sauf Emma et la personne envoyée.
    const possibles = etat.equipage.filter((m) => m.id !== envoye && !enfant(contenu, m.id));
    if (possibles.length) {
      const victime = choisir(ctx.rng, possibles);
      const nom = ctx.nom(victime);
      const perdu = tuer(ctx, victime, effets.disparu);
      dits.push((perdu ? t[effets.disparu] : t.sauve).replace('{nom}', nom));
    }
  }
  // Protection de Noé ou des Rescapés : son usage est consommé.
  if (effets.cause) mortEvitee(etat, contenu, effets.cause);
  const blesses = atteindre(ctx, effets.blesses ?? 0, 'estBlesse', 'se blesse.', 'blessure');
  if (mortelle(mission)) dits.push(...blesses.map((nom) => t.blesse.replace('{nom}', nom)));
  atteindre(ctx, effets.malades ?? 0, 'estMalade', 'tombe malade.', 'maladie');
  return dits;
}

/**
 * La phrase de la mission pour le bilan : réussite, ou échec quand personne (ou un autre groupe raté) ne l'a tenue.
 * Rien « à moitié » (aucun texte écrit), ni quand une disparition annoncée par l'échec a été empêchée.
 */
function phraseDe(mission, niveau, effets) {
  if (niveau === 'gain' || niveau === 'reussi') return mission.reussi;
  if (niveau === 'rate' && !(mortelle(mission) && !effets.disparu)) return mission.echec;
  return '';
}

/** Envoie `id` (ou personne) sur la mission en cours, puis passe à la suivante. */
export function envoyer(ctx, id) {
  const { etat, contenu } = ctx;
  const c = etat.epreuves.courante;
  const probleme = c.missions[c.index];
  const mission = missionParId(contenu, probleme);
  const { niveau, effets, annule } = issue(etat, contenu, probleme, id);
  if (annule) c.annule = true;
  const apercu = annule ? 'Aucun dégât : Henri l\'annule.' : enClair(effets, contenu, mission);
  if (id !== null && !mission.envoisObjet?.includes(id)) c.partis.push(id);
  const dits = appliquerIssue(ctx, effets, id, mission);
  // Après coup, les noms remplacent « quelqu'un ».
  let texte = apercu;
  if (mortelle(mission) && !annule) {
    const autres = enClair({ ...effets, blesses: 0, disparu: undefined, protege: undefined }, contenu, null);
    const protege = effets.protege ? contenu.textes.perte.apercu[effets.protege] : '';
    texte = [dits.join(' ') || protege || contenu.textes.perte.apercu.reussi, autres === 'Aucun dégât.' ? '' : autres]
      .filter(Boolean).join(' ');
  }
  c.resultats.push({ probleme, id, niveau, texte, phrase: phraseDe(mission, niveau, effets) });
  c.index += 1;
  return { type: 'epreuve', phase: c.index < c.missions.length ? 'probleme' : 'bilan' };
}

/** Missions réussies (avec ou sans gain) de l'épreuve en cours. */
export const reussis = (etat) => (etat.epreuves.courante?.resultats ?? [])
  .filter((r) => r.niveau === 'gain' || r.niveau === 'reussi').length;

/** Médicaments de la récompense : Belle trousse en ajoute un. */
export const medicamentsDuButin = (etat, contenu) => REGLES.butinMedicaments
  + (atout(etat, contenu, 'belleTrousse') ? REGLES.atouts.belleTrousse : 0);

/** Vrai si l'épreuve en cours ouvre droit à une récompense. */
export const recompensee = (etat) => reussis(etat) >= REGLES.epreuves.seuilRecompense;

/** L'épreuve est finie : expérience, et mémoire du score de la tempête. */
export function cloturer(ctx) {
  const { etat } = ctx;
  if (etat.epreuves.courante.id === TEMPETE) etat.epreuves.tempete = reussis(etat);
  gagnerXp(ctx, REGLES.xp.epreuve + REGLES.xp.mission * reussis(etat));
}

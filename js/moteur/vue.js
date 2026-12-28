/**
 * Calcule tout ce que l'interface affiche : l'interface ne recalcule aucune règle.
 * Contrat : design/specs/01-comprendre.md § 0.
 */
import { REGLES, ECRANS_FERMES } from './constantes.js';
import { fiche, inaptes } from './equipage.js';
import { moralEquipe } from './moral.js';
import { ileParId, estimation, voyage, distanceDe, arretGratuit } from './traversee.js';
import { recolte, detailRecolte, direAjouts, fouilleEclair } from './exploration.js';
import { besoin, detailRepas, previsionSacrifices } from './famine.js';
import { soupePrete } from './nuit.js';
import { soinsUtiles } from './maladie.js';
import { ouverte, prochaine, noeudParId, atout } from './competences.js';
import { dilemmeParId, choixDe, indisponible, connue, selonBesoin } from './dilemmes.js';
import { negociationParId, effetDe, issueDe, JAUGE_MAX } from './negociations.js';
import { avancee, comptes, groupesDe, niveauDe, tableeDe, poidsDe, NIVEAU_MAX } from './combos.js';
import {
  issue, enClair, indisponibilite, envoiObjet, mortelle, missionParId, epreuveParId, reussis, recompensee, medicamentsDuButin, NIVEAUX,
} from './epreuves.js';
import { aObjet, nomObjet, fabricables } from './objets.js';
import { activiteParId, direActivite } from './activites.js';
import { envois, envoiSur, leclerc, marin, protection, facteurNageurs } from './sauvetage.js';
import { fichesDesJauges } from './jauges.js';
import { chefsPossibles, refusAttente, debloques } from './quai.js';
import { peutRelancer } from './recrutement.js';
import { valeurDe } from './deblocages.js';
import { bonusChef, plusDe } from './bonus.js';
import { manquantes, gainATerre, refusColmatage } from './radeau.js';
import { aideDe, occasions, chocs, note as noteMini, estFilet, cleDeFin, MOYEN } from './minijeux.js';
import { avancer } from './chanson.js';

const pluriel = (n, mot, mots = `${mot}s`) => `${n} ${Math.abs(n) > 1 ? mots : mot}`;
const signe = (n) => (n > 0 ? `+${n}` : `−${-n}`);
const effet = (icone, texte, ton = 'neutre') => ({ icone, texte, ton });
/** « Le Port » devient « au Port », « L'Observatoire » « à l'Observatoire ». */
const vers = (nom) => {
  const avec = nom.replace(/^Le /, 'au ').replace(/^Les /, 'aux ').replace(/^La /, 'à la ').replace(/^L(['’])/, 'à l$1');
  return avec === nom ? `à ${nom}` : avec;
};

const libelleMoral = (m) => {
  if (m < 30) return 'très bas';
  if (m < 45) return 'fragile';
  if (m <= 70) return 'correct';
  return 'excellent';
};

/**
 * L'interface ne parle pas en miles. Le moteur garde ses phrases (des tests les
 * lisent) : on les reformule ici, à l'affichage seulement.
 */
const sansMiles = (texte) => texte
  .replace(/(vers|atteignez) (Le |La |Les |L['’])/, (_, mot, article) => `${mot} ${article.toLowerCase()}`)
  .replace(/Le radeau parcourt \d+ miles\. Il en reste \d+\./, 'Le radeau avance.')
  .replace('Le radeau parcourt les derniers miles.', 'Le radeau avance.')
  .replace(/Vous perdez \d+ miles\./, 'Le radeau prend du retard.')
  .replace(/Vous gagnez \d+ miles\./, 'Le radeau prend de l\'avance.')
  .replace(/ : \d+ miles de gagnés\./, ' : vous avancez plus vite.')
  .replace(/ : \d+ miles de perdus\./, ' : vous perdez du temps.');
export const reformuler = (l) => ({ ...l, texte: sansMiles(l.texte) });

// --- Effets d'un choix ---

const NOMS = {
  blesses: ['blessé', 'blessés'], malades: ['malade', 'malades'], morts: ['mort', 'morts'],
  vivres: ['ration', 'rations'], medicaments: ['médicament', 'médicaments'], outils: ['outil', 'outils'],
  armes: ['arme', 'armes'], artefacts: ['objet ancien', 'objets anciens'],
};
const ICONES = {
  recrues: 'equipage', vivres: 'vivres', moral: 'moral', blesses: 'blesse', malades: 'blesse',
  morts: 'danger', risque: 'attention',
};
const NEFASTES = ['blesses', 'malades', 'morts', 'risque'];
/** À quoi sert chaque objet, rappelé à côté du gain. */
const USAGES = {
  outils: `+${REGLES.rationsParOutil} rations à chaque fouille`, medicaments: 'pour soigner',
  armes: 'si vous mourez de faim (facultatif)', artefacts: 'des points à la fin',
};

/** Un effet en chiffres ou en mots. */
export function decrire(cle, v, chiffres) {
  const [a, b] = Array.isArray(v) ? v : [v, v];
  const icone = ICONES[cle] ?? 'objet';
  const ton = (NEFASTES.includes(cle) ? a < 0 : a > 0) ? 'bon' : 'mauvais';
  if (cle === 'risque') return effet(icone, a > 0 ? 'risque de maladie en hausse' : 'risque de maladie en baisse', ton);
  if (!chiffres) {
    if (cle === 'moral') return effet(icone, a > 0 ? 'moral en hausse' : 'moral en baisse', ton);
    if (cle === 'recrues') return effet(icone, 'des personnes en plus', ton);
    // Le type seulement : ni quantité ni probabilité tant que l'option n'a pas été essayée.
    if (NEFASTES.includes(cle)) return effet(icone, NOMS[cle][1], ton);
    return effet(icone, `des ${NOMS[cle][1]} en ${a > 0 ? 'plus' : 'moins'}${USAGES[cle] ? ` (${USAGES[cle]})` : ''}`, ton);
  }
  if (cle === 'moral') return effet(icone, `moral ${signe(a)}`, ton);
  const n = a === b ? `${a}` : `${a} à ${b}`;
  const plusieurs = Math.max(Math.abs(a), Math.abs(b)) > 1;
  if (cle === 'recrues') return effet(icone, `${n} ${plusieurs ? 'personnes' : 'personne'} en plus à bord`, ton);
  const mot = NOMS[cle][plusieurs ? 1 : 0];
  if (NEFASTES.includes(cle)) return effet(icone, `${n} ${mot}`, ton);
  const usage = USAGES[cle] ? ` (${USAGES[cle]})` : '';
  return effet(icone, `${a === b ? signe(a) : `${signe(a)} à ${signe(b)}`} ${mot}${usage}`, ton);
}

/** Probabilité en « N chances sur M ». */
export function chances(p) {
  if (p === 0.25) return '1 chance sur 4';
  if (p === 0.5) return '1 chance sur 2';
  if (p === 0.15) return '3 chances sur 20';
  return `${pluriel(Math.round(p * 10), 'chance')} sur 10`;
}

/** Sépare le sûr du risqué ; `chiffres` : quantités et probabilités visibles. */
function apercu(choix, chiffres) {
  const liste = (effets) => Object.entries(effets).map(([k, v]) => decrire(k, v, chiffres));
  const sur = liste(choix.effets);
  if (choix.inhumain) sur.push(effet('danger', 'acte inhumain : le moral chute', 'mauvais'));
  return {
    inconnu: false,
    sur: sur.length ? sur : [effet('ok', 'rien')],
    risques: choix.risques.map((r) => {
      const effets = liste(r.effets);
      const heureux = effets.every((e) => e.ton === 'bon');
      return { chance: chiffres ? chances(r.p) : heureux ? 'chance' : 'risque', effets };
    }),
  };
}

const action = (a, libelle, extra = {}) => ({
  action: a, libelle, court: libelle, duree: '', sur: [], risques: [], note: '', inconnu: false, prevu: {}, ...extra,
});

/** Réplique de la Mouette, en rotation sur un compteur : aucun tirage du moteur. */
const mouette = (contenu, genre, n) => {
  const liste = contenu.textes.mouette?.[genre];
  return liste?.length ? liste[Math.max(0, n) % liste.length] : '';
};

/** Décalage propre à la partie, pour que deux parties ne débutent pas pareil. */
const decalage = (etat) => Math.abs(etat.graine | 0) % 997;

/** Une tombe par disparu : nom, cause et épitaphe (toujours sobre pour un enfant). */
function tombes(etat, contenu) {
  const CAUSES = {
    famine: 'De faim', maladie: 'De maladie', noyade: 'Noyade en mer', enlevement: 'Enlèvement en mer',
    accident: 'Accident', cannibalisme: 'Sacrifice, sur votre ordre',
  };
  return Object.entries(etat.causes ?? {}).map(([id, cause], rang) => {
    const f = fiche(contenu, id);
    const enfant = f?.age === 'enfant';
    const liste = contenu.textes.epitaphes?.[enfant ? 'enfant' : cause] ?? [];
    return {
      id, nom: f?.nom ?? id, enfant,
      // Tournures sans accord de genre pour un enfant.
      cause: enfant ? '' : CAUSES[cause] ?? '',
      epitaphe: liste.length ? liste[(decalage(etat) + rang) % liste.length] : '',
    };
  });
}

/**
 * Variations certaines annoncées par le HUD pendant le glisser. Seulement quand
 * les effets sont chiffrés, et jamais pour un intervalle ni un risque.
 */
function variations(choix, chiffres) {
  if (!chiffres) return {};
  const exact = (v) => (Number.isFinite(v) ? v : 0);
  return { vivres: exact(choix.effets.vivres), moral: exact(choix.effets.moral), equipage: exact(choix.effets.recrues) };
}

// --- Indicateurs ---

const distanceMoyenne = (contenu) => contenu.iles.reduce((s, i) => s + distanceDe(i), 0) / contenu.iles.length;

/** Jours estimés de la prochaine traversée. Rien ici ne dépend des évènements à venir : ils ne sont jamais annoncés. */
const traversee = (etat, contenu) => estimation(etat, contenu, etat.destination ? etat.milesRestants : distanceMoyenne(contenu));

const soirsDeVivres = (etat, contenu) => Math.floor(etat.vivres / besoin(etat, contenu));

/**
 * Au quai, l'équipage n'est pas encore formé : une durée de voyage calculée avec lui
 * (des dizaines de jours quand le chef est seul) effraierait à tort, puisque les recrues
 * gagnées en route ne sont pas comptées. On ne l'affiche donc nulle part.
 */
const auQuai = (etat) => ['prologue', 'chef', 'quai'].includes(etat.ecran.type)
  || (etat.ecran.type === 'recrutement' && etat.enAttente[0]?.genre === 'quai');

/** Avec moins de monde, une durée ne veut rien dire : on n'en affiche aucune. */
const EQUIPAGE_ESTIMABLE = 3;
const estimable = (etat) => !etat.fin && etat.equipage.length >= EQUIPAGE_ESTIMABLE
  && !['prologue', 'chef'].includes(etat.ecran.type);

/** Jours de voyage à montrer : 0 (rien à afficher) à 1 ou 2 à bord et en fin de partie. */
const voyageAffiche = (etat, contenu) => (estimable(etat) ? voyage(etat, contenu) : 0);

/**
 * La distance à parcourir en mots : le nombre de jours ne s'affiche pas sans le demander (panneau « Direction »).
 * Seuils en miles : les destinations vont de 70 à 230.
 */
const eloignement = (miles) => (miles <= 110 * REGLES.distances ? 'tout près' : miles <= 180 * REGLES.distances ? 'loin' : 'très loin');

/** Grande carte : les jours jusqu'au refuge ; sans elle, 0 (rien à montrer). */
const voyageConnu = (etat, contenu) => (atout(etat, contenu, 'grandeCarte') ? voyageAffiche(etat, contenu) : 0);

/** Couleur des jours : les jours restants seuls, sans la route. */
const JOURS_JUSTE = 6;
const JOURS_DANGER = 3;

function etats(etat, contenu) {
  const restants = Math.max(0, etat.joursTotal - etat.jour + 1);
  const soirs = soirsDeVivres(etat, contenu);
  const moral = moralEquipe(etat);
  const niveau = (ok, juste) => (ok ? 'ok' : juste ? 'juste' : 'danger');
  let vivres;
  // Au quai, aucune traversée n'est encore décidée : seuls comptent les repas d'avance.
  if (etat.lieu === 'mer' || auQuai(etat)) vivres = niveau(soirs >= 3, soirs >= 1);
  else {
    const reste = soirs - traversee(etat, contenu);
    vivres = niveau(reste >= 1, reste === 0);
  }
  const jours = restants <= JOURS_DANGER ? 'danger' : restants <= JOURS_JUSTE ? 'juste' : 'ok';
  return { jours, vivres, moral: niveau(moral >= 45, moral >= 30) };
}

function phraseJours(etat, niveau) {
  const restants = Math.max(0, etat.joursTotal - etat.jour + 1);
  // Partie finie : plus de conseil sur le temps restant.
  if (etat.fin) return etat.fin.victoire ? 'Refuge atteint' : 'La traversée est terminée';
  const suite = niveau === 'ok' ? '' : ' : ne traînez pas';
  return `La mer recouvre tout dans ${pluriel(restants, 'jour')}${suite}`;
}

/** Moins de soirs de repas que de jours estimés jusqu'à la prochaine île : dit sans donner la durée. */
function alerteVivres(etat, contenu) {
  if (etat.fin || !etat.equipage.length || !['rapport', 'arrivee', 'bilanNuit', 'butin'].includes(etat.ecran.type)) return '';
  const soirs = soirsDeVivres(etat, contenu);
  const jours = traversee(etat, contenu);
  return soirs < jours ? phraseDisette(soirs) : '';
}

const phraseDisette = (soirs) => (soirs ? `⚠ À manger pour ${pluriel(soirs, 'soir')}.` : '⚠ Rien à manger pour ce soir.');

// --- Écrans ---

/** L'œil : un objet se cache-t-il ici ? Le flair : et sur la prochaine île (les refuges n'en cachent pas) ? */
function indices(etat, contenu) {
  const dire = (ile, oui, non) => ({ icone: 'objet', texte: etat.caches?.[ile] ? oui : non, ton: etat.caches?.[ile] ? 'bon' : 'neutre' });
  return [
    ...(atout(etat, contenu, 'oeil') ? [dire(etat.ileActuelle, 'Objet caché ici', 'Aucun objet ici')] : []),
    ...(atout(etat, contenu, 'flair') && etat.destination ? [dire(etat.destination, 'Objet à l\'île suivante', 'Rien à l\'île suivante')] : []),
  ];
}

/** Le troisième choix d'une île, seulement s'il manque une planche : à part des deux bords. */
function reparation(etat, contenu) {
  const gain = gainATerre(etat, contenu);
  if (!gain) return null;
  const texte = contenu.textes.radeau.reparer;
  const n = besoin(etat, contenu);
  return action({ type: 'REPARER' }, texte.bouton, {
    sur: [effet('objet', `+${planches(gain)}`, 'bon')], note: `−1 jour · −${pluriel(n, 'ration')} · pas de fouille`,
    gain,
  });
}

function planification(etat, contenu) {
  const ile = ileParId(contenu, etat.ileActuelle);
  const cible = ileParId(contenu, etat.destination);
  const jours = traversee(etat, contenu);
  const soirs = soirsDeVivres(etat, contenu);
  const [min, max] = [ile.recolteMin, ile.recolteMax].map((t) => recolte(etat, contenu, t));
  const ajouts = direAjouts(detailRecolte(etat, contenu, ile.recolteMin));
  const n = besoin(etat, contenu);
  const e = etats(etat, contenu);
  // Les deux bandeaux sont rédigés ensemble : ils ne doivent jamais se contredire.
  const fouilleUtile = (min + max) / 2 > n;
  const peutFouiller = fouilleUtile && e.jours !== 'danger';

  let nourriture = 'Assez pour partir.';
  if (e.vivres === 'ok' && soirs >= 2 * jours) nourriture = 'Largement assez. Vous pouvez prendre la mer.';
  if (e.vivres === 'juste') {
    nourriture = 'Tout juste assez pour partir.';
    if (fouilleUtile && e.jours === 'ok') nourriture += ' Une fouille serait plus sûre.';
  }
  if (e.vivres === 'danger') {
    // La fouille n'est conseillée que si elle rapporte plus que le repas et s'il reste du temps.
    let conseil = 'Fouillez avant de partir.';
    if (!peutFouiller) conseil = fouilleUtile ? 'Partez quand même.' : 'Fouiller ne suffira pas : partez.';
    nourriture = `${phraseDisette(soirs)} ${conseil}`;
  }
  let temps = 'Vous avez de la marge.';
  if (e.jours === 'juste') temps = e.vivres === 'danger' && peutFouiller
    ? 'C\'est juste : une seule fouille, puis partez.' : 'C\'est juste : ne traînez pas.';
  if (e.jours === 'danger') temps = 'Il reste très peu de jours : partez vite.';

  const libelleRecolte = ile.recolteMax >= 22 ? 'Récolte riche'
    : ile.recolteMax <= 12 ? 'Récolte pauvre' : 'Récolte moyenne';
  const libelleDanger = ile.danger === 0 ? 'Île paisible' : ile.danger <= 0.3 ? 'Un peu dangereuse' : 'Dangereuse';
  const eclair = fouilleEclair(etat, contenu);
  return {
    reparer: reparation(etat, contenu),
    surtitre: `Jour ${etat.jour} · vous êtes sur une île`,
    titre: ile.nom,
    situation: [
      { cle: 'vivres', niveau: e.vivres, titre: 'Nourriture', detail: nourriture },
      { cle: 'jours', niveau: e.jours, titre: 'Temps', detail: temps },
    ],
    etiquettes: [
      { icone: 'vivres', texte: libelleRecolte, ton: 'neutre' },
      { icone: ile.danger ? 'attention' : 'ok', texte: libelleDanger, ton: ile.danger ? 'mauvais' : 'bon' },
      ...indices(etat, contenu),
    ],
    textes: [ile.description],
    replique: mouette(contenu, 'planification', decalage(etat) + etat.compteurs.explorations + etat.ilesAtteintes),
    actions: [
      action({ type: 'EXPLORER' }, 'Fouiller l\'île', {
        // Fouille éclair : le prix écrit est le vrai.
        court: 'Fouiller', duree: eclair ? '0 jour' : '1 jour', prevu: eclair ? {} : { jours: -1 },
        sur: [effet('vivres', min === max ? `+${min} rations` : `+${min} à ${max} rations`, 'bon'),
          ...(ajouts ? [effet('objet', ajouts)] : [])],
        risques: ile.danger > 0 ? [{ chance: chances(ile.danger), effets: [effet('blesse', 'accident', 'mauvais')] }] : [],
      }),
      // Ni jours ni rations de la traversée, pas même pendant le glisser : la distance en mots seulement.
      action({ type: 'TRAVERSER' }, 'Prendre la mer', {
        duree: eloignement(etat.destination ? etat.milesRestants : distanceDe(cible)),
        sur: [effet('refuge', `1 étape, jusqu'${vers(cible.nom)}`, 'bon')],
        risques: [{ chance: '', effets: [effet('', 'météo et rencontres')] }],
      }),
    ],
  };
}

const nomsDe = (etat, contenu, filtre) => etat.equipage.filter(filtre).map((m) => fiche(contenu, m.id).nom);
/** Des noms plutôt que des adjectifs : aucun accord à deviner. */
const etatDe = (m) => (m.estMalade && m.estBlesse ? 'Maladie et blessure' : m.estMalade ? 'Maladie' : m.estBlesse ? 'Blessure' : 'En forme');

/** Le calcul du repas, écrit : « 7 à bord, Cuisine −2 : 5 rations ce soir. » */
function calculRepas(etat, contenu) {
  const d = detailRepas(etat, contenu);
  const termes = [`${d.aBord} à bord`,
    d.cuisine ? `Cuisine −${d.cuisine}` : ''].filter(Boolean).join(', ');
  return `${termes} : ${pluriel(d.total, 'ration')} ce soir${d.plancher ? ' (au moins 1)' : ''}.`;
}

/** Annonce du repas avant la nuit : le calcul, ou le repas offert ; la disette est dite comme telle. */
function annonceRepas(etat, contenu) {
  if (etat.repasOffert) return 'Repas du soir : offert par le chef.';
  if (soupePrete(etat, contenu)) return 'Repas du soir : soupe de rien, sans rations.';
  const manque = etat.vivres < besoin(etat, contenu) ? ` Vous en avez ${etat.vivres}.` : '';
  return `${calculRepas(etat, contenu)}${manque}`;
}

/** Ceux à soigner, et le chemin pour le faire (ou quoi attendre sans médicament). */
function aSoigner(etat) {
  const n = inaptes(etat);
  if (!n || !['planification', 'rapport', 'arrivee', 'bilanNuit'].includes(etat.ecran.type)) return null;
  const qui = `${pluriel(n, 'personne')} à soigner`;
  const meds = etat.inventaire.medicaments;
  return meds > 0
    ? { texte: `${qui}. Médicaments : ${meds}.`, bouton: true }
    : { texte: `${qui}, aucun médicament. On peut guérir seul ; des médicaments se trouvent en mer et sur les îles.`, bouton: false };
}

/** Soins du soir : une ligne par blessé ou malade, puis la nuit. */
function soins(etat, contenu) {
  const meds = etat.inventaire.medicaments;
  const soigne = (etat.ecran.lignes ?? []).some((l) => /va mieux|assainissez|nettoyez/.test(l.texte));
  const libelle = !soinsUtiles(etat) || soigne ? 'Passer la nuit' : 'Passer la nuit sans soigner';
  const enAttente = !soigne && meds > 0 && etat.equipage.some((m) => m.estBlesse || m.estMalade);
  return {
    surtitre: `Jour ${etat.jour} · avant la nuit`,
    titre: 'Soigner avant la nuit',
    textes: [`Médicaments : ${meds}. Un médicament guérit une personne.`],
    soins: {
      repas: annonceRepas(etat, contenu),
      personnes: etat.equipage.filter((m) => m.estBlesse || m.estMalade).map((m) => ({
        id: m.id, nom: fiche(contenu, m.id).nom, etat: etatDe(m), possible: meds > 0,
      })),
      assainir: meds > 0 && etat.risque > REGLES.risqueSoins,
      // Tant qu'aucun soin n'est fait, soigner est le geste mis en avant.
      principal: enAttente,
    },
    actions: [action({ type: 'PASSER' }, libelle, { note: annonceRepas(etat, contenu), secondaire: enAttente })],
  };
}

/** Le soir : les activités proposées, leur effet écrit avant de choisir, et « Dormir ». */
function soiree(etat, contenu) {
  const t = contenu.textes.soir;
  return {
    surtitre: `Jour ${etat.jour} · soir`,
    titre: t.titre,
    textes: [t.question],
    soiree: etat.ecran.choix.map((id) => {
      const a = activiteParId(contenu, id);
      return { id, titre: a.titre, texte: direActivite(etat, contenu, a, a.texte), image: `cartes/soir/${a.groupes[0]}` };
    }),
    actions: [action({ type: 'SOIR', id: null }, t.dormir, { note: annonceRepas(etat, contenu) })],
  };
}

/** La carte d'alerte : le radeau prend l'eau en mer. Les choix impossibles restent écrits avec leur raison. */
function fuite(etat, contenu) {
  const t = contenu.textes.fuite;
  const soirs = Math.max(1, etat.fuite ?? 1);
  const choix = ['outil', 'bricoleur'].map((id) => ({
    id, nom: t[id].bouton, effet: t[id].precision, raison: refusColmatage(etat, contenu, id),
  }));
  const possibles = choix.filter((c) => !c.raison);
  const rien = possibles.length ? t.rien : t.continuer;
  return {
    surtitre: `La nuit · ${t.surtitre[soirs]}`,
    titre: t.titre,
    textes: [t.soirs[soirs], possibles.length ? '' : t.impossible].filter(Boolean),
    art: 'tempete:radeau',
    // `dernier` : ne rien faire alors qu'on peut réparer est le seul geste irréversible, il se confirme.
    fuite: { soirs, choix, dernier: soirs === 1 && possibles.length > 0, garder: t.rester },
    actions: [...possibles.map((c) => action({ type: 'COLMATER', id: c.id }, c.nom)), action({ type: 'COLMATER', id: null }, rien)],
  };
}

/** Deux choix de même poids, sans conseil ni mise en scène. */
function corps(etat, contenu) {
  const n = etat.nuit?.corps ?? 0;
  const manque = besoin(etat, contenu) - etat.vivres;
  return {
    grave: true,
    titre: 'La faim',
    textes: [`Il manque ${pluriel(manque, 'ration')} pour ce soir. ${n > 1 ? `${n} personnes sont mortes` : 'Une personne est morte'} de maladie cette nuit.`],
    actions: [
      action({ type: 'CORPS', accepter: false }, n > 1 ? 'Confier leurs corps à la mer' : 'Confier son corps à la mer',
        { court: 'Rendre à la mer', sur: [effet('moral', 'moral en hausse', 'bon')] }),
      action({ type: 'CORPS', accepter: true }, n > 1 ? 'Manger les corps' : 'Manger le corps', {
        sur: [effet('vivres', `+${pluriel(REGLES.vivresParCorps * n, 'ration')}`, 'bon'),
          effet('moral', 'le moral chute', 'mauvais'), effet('attention', 'risque de maladie en hausse', 'mauvais')],
      }),
    ],
  };
}

/** Sélecteur de sacrifices : chaque nombre annonce exactement ses conséquences. */
function sacrifices(etat, contenu) {
  const manque = besoin(etat, contenu) - etat.vivres;
  return {
    grave: true,
    // Victimes déjà tirées par le moteur, dans l'ordre où elles seraient sacrifiées.
    victimes: (etat.nuit?.victimes ?? []).map((id) => ({
      id, nom: fiche(contenu, id).nom, enfant: fiche(contenu, id).age === 'enfant',
    })),
    titre: 'La faim',
    textes: [`Il manque ${pluriel(manque, 'ration')}. Des armes sont à bord et plus personne n'a d'espoir.`,
      'Vous pouvez tuer des membres de l\'équipage pour nourrir les autres. C\'est irréversible.'],
    sacrifices: previsionSacrifices(etat, contenu),
    actions: [],
  };
}

/**
 * Ce qui distingue une personne (equipage.js) : santé, risques et caractère.
 * Son talent, lui, est celui de son groupe.
 */
function particularites(f, t) {
  return [
    f.maladie >= 0.15 ? 'souvent malade' : f.maladie <= 0.05 ? 'rarement malade' : '',
    f.accident >= 0.1 ? 'sujet aux accidents' : f.accident <= 0.03 ? 'rarement accidenté' : '',
    f.age === 'vieux' || f.age === 'enfant' ? `${f.age === 'vieux' ? 'âge avancé' : 'enfant'} : plus exposé au danger` : '',
    ['A', 'S', 'SS'].includes(f.rang) ? 'expérimenté : moins exposé au danger' : '',
    t.optimisme > 0.7 ? 'le moral remonte vite' : t.optimisme < 0.3 ? 'le moral remonte lentement' : '',
    t.sociabilite > 0.7 || t.loyaute > 0.8 ? 'sa mort pèserait plus lourd' : '',
  ].filter(Boolean).join(' · ');
}

/** Ce que vaut le groupe de `id` avec l'équipage à bord : « Cuisine : 2 rations… ». */
function talentDe(etat, contenu, id) {
  const t = tableeDe(contenu, id);
  const n = niveauDe(comptes(etat, contenu)[t?.id] ?? 0);
  return t && n ? `${t.nom} : ${t.effets[n - 1]}` : '';
}

/** Une ligne par personne, dans l'ordre d'embarquement : la liste ne bouge pas après un soin. */
function equipe(etat, contenu) {
  const traits = (t) => [
    t.optimisme > 0.7 ? 'optimiste' : t.optimisme < 0.3 ? 'pessimiste' : '',
    t.courage > 0.7 ? 'brave' : '', t.loyaute > 0.8 ? 'fidèle' : '',
    t.sociabilite > 0.7 ? 'sociable' : t.sociabilite < 0.3 ? 'solitaire' : '',
  ].filter(Boolean).join(', ') || 'calme';
  // Sur un écran fermé, aucun geste n'est offert : le moteur le refuserait.
  const ferme = ECRANS_FERMES.includes(etat.ecran.type) ? (etat.fin ? 'La partie est finie' : 'Pas pendant ce choix') : '';
  return etat.equipage.map((m) => {
    const f = fiche(contenu, m.id);
    const malade = m.estBlesse || m.estMalade;
    let raisonMoral = '';
    if (ferme) raisonMoral = ferme;
    else if (etat.encouragementUtilise) raisonMoral = 'Déjà encouragé quelqu\'un aujourd\'hui';
    else if (m.moral >= REGLES.seuilEncouragement) raisonMoral = 'Moral déjà bon';
    return {
      id: m.id,
      nom: f.nom,
      enfant: f.age === 'enfant',
      rang: f.rang,
      motRecrue: contenu.textes.motsRecrues?.[m.id] ?? '',
      talent: tableeDe(contenu, m.id)?.nom ?? '',
      groupes: groupesDe(etat, contenu, m.id),
      talentEffet: talentDe(etat, contenu, m.id),
      plus: plusDe(contenu, m.id)?.texte ?? '',
      tablee: tableeDe(contenu, m.id)?.nom ?? '',
      particularites: particularites(f, m.traits),
      etat: etatDe(m),
      inapte: malade,
      moral: m.moral,
      traits: traits(m.traits),
      souvenirs: m.souvenirs.slice(-3).reverse(),
      encourager: { possible: !raisonMoral, raison: raisonMoral },
      soigner: malade ? {
        possible: !ferme && etat.inventaire.medicaments > 0,
        raison: ferme || (etat.inventaire.medicaments > 0 ? '' : 'Aucun médicament'),
      } : null,
    };
  });
}

// --- Les épreuves : tout ce qui est écrit vient de `issue()`, donc égale ce qui arrivera ---

const nomDuGroupe = (contenu, id) => contenu.tablees.find((t) => t.id === id)?.nom ?? '';
const courante = (etat, contenu) => epreuveParId(contenu, etat.epreuves.courante.id);
/** La tempête garde une image par mission ; les autres épreuves, une image pour les quatre. */
const artEpreuve = (id, mission) => {
  if (id !== 'tempete') return `epreuve:${id}`;
  return mission ? `tempete:${mission}` : 'tempete';
};

/** La ligne d'objet d'une mission ({ id, a, texte }), ou null. */
function ligneObjet(etat, contenu, m) {
  const t = contenu.textes.epreuves;
  if (m.objet) return { id: m.objet, a: aObjet(etat, m.objet), texte: (aObjet(etat, m.objet) ? t.aBord : t.sansObjet)[m.objet] };
  if (!m.envoisObjet) return null;
  const a = m.envoisObjet.find((o) => aObjet(etat, o));
  return { id: a ?? m.envoisObjet[0], a: Boolean(a), texte: t.cordeBouee };
}

/** Ce que risque une mission mortelle si l'on n'envoie personne (protections comprises), sinon ''. */
function ligneDanger(etat, contenu, m) {
  if (!mortelle(m)) return '';
  // Sans l'annulation de Henri : elle peut être dépensée sur une mission d'avant, le danger doit rester écrit.
  const { courante: c } = etat.epreuves;
  const { effets } = issue({ ...etat, epreuves: { ...etat.epreuves, courante: { ...c, annule: true } } }, contenu, m.id, null);
  return effets.disparu ? contenu.textes.epreuves.danger : enClair(effets, contenu, m);
}

function missionLisible(etat, contenu, id) {
  const m = missionParId(contenu, id);
  return {
    id, titre: m.titre, description: m.description, groupe: nomDuGroupe(contenu, m.groupe), groupeId: m.groupe,
    objet: ligneObjet(etat, contenu, m), danger: ligneDanger(etat, contenu, m),
  };
}

/** La liste des 4 missions, à l'ouverture. */
function ouverture(etat, contenu) {
  const e = courante(etat, contenu);
  return {
    titre: e.titre,
    textes: [e.texte, contenu.textes.epreuves.consigne],
    art: artEpreuve(e.id),
    epreuve: { id: e.id, phase: 'ouverture', missions: etat.epreuves.courante.missions.map((id) => missionLisible(etat, contenu, id)) },
    actions: [action({ type: 'CONTINUER' }, 'Continuer')],
  };
}

/** Une mission : chaque envoi possible et son résultat écrit, puis ceux qui restent à bord. */
function unProbleme(etat, contenu) {
  const { index, missions, id: epreuve } = etat.epreuves.courante;
  const p = missionLisible(etat, contenu, missions[index]);
  const mission = missionParId(contenu, p.id);
  const t = contenu.textes.epreuves;
  const apercuDe = (id) => {
    const r = issue(etat, contenu, p.id, id);
    return { niveau: NIVEAUX[r.niveau], cle: r.niveau, effet: r.annule ? 'Aucun dégât : Henri l\'annule.' : enClair(r.effets, contenu, mission) };
  };
  const objets = (mission.envoisObjet ?? []).filter((o) => envoiObjet(etat, mission, o))
    .map((o) => ({ id: o, nom: nomObjet(contenu, o), groupe: '', raison: '', objet: true, ...apercuDe(o) }));
  const personnes = etat.equipage.map((m) => {
    const raison = indisponibilite(etat, contenu, m.id);
    return {
      id: m.id, nom: fiche(contenu, m.id).nom, raison,
      groupe: `${tableeDe(contenu, m.id)?.nom ?? ''}${m.estBlesse && !raison ? ' · blessé' : ''}`,
      ...(raison ? {} : apercuDe(m.id)),
    };
  // La meilleure issue d'abord, les personnes restées à bord à la fin.
  }).sort((a, b) => ordre(a) - ordre(b));
  const envois = [...objets, ...personnes];
  return {
    surtitre: t.surtitre.replace('{n}', index + 1),
    titre: p.titre,
    textes: [p.description],
    art: artEpreuve(epreuve, p.id),
    epreuve: {
      id: epreuve, phase: 'probleme', personnes: envois, aucun: apercuDe(null), objet: p.objet,
      consigne: t.question.replace('{groupe}', p.groupe),
      gain: (comptes(etat, contenu)[p.groupeId] ?? 0) < 2 ? t.gain.replace('{groupe}', p.groupe) : '',
    },
    actions: [...envois.filter((x) => !x.raison).map((x) => action({ type: 'ENVOYER', id: x.id }, x.nom)),
      action({ type: 'ENVOYER', id: null }, t.personne)],
  };
}

const ORDRE = ['gain', 'reussi', 'moitie'];
const ordre = (x) => (x.raison ? ORDRE.length : ORDRE.indexOf(x.cle));

/** Les quatre résultats, une fois l'épreuve passée. */
function bilanEpreuve(etat, contenu) {
  const t = contenu.textes.epreuves;
  const resultats = etat.epreuves.courante.resultats.map((r) => {
    const m = missionParId(contenu, r.probleme);
    let qui = 'Personne';
    if (r.id) qui = m.envoisObjet?.includes(r.id) ? nomObjet(contenu, r.id) : fiche(contenu, r.id).nom;
    // La phrase d'abord ; « Aucun dégât. » n'ajoute rien derrière elle. Partie sauvegardée avant : pas de phrase.
    const effet = r.phrase ? [r.phrase, r.texte === 'Aucun dégât.' ? '' : r.texte].filter(Boolean).join(' ') : r.texte;
    return { titre: m.titre, qui, niveau: NIVEAUX[r.niveau], cle: r.niveau, effet };
  });
  return {
    titre: t.bilanTitre,
    textes: [t.bilan.replace('{r}', reussis(etat)), recompensee(etat) ? '' : t.recompenseNon].filter(Boolean),
    art: artEpreuve(etat.epreuves.courante.id),
    epreuve: { id: etat.epreuves.courante.id, phase: 'bilan', resultats },
    actions: [action({ type: 'CONTINUER' }, 'Continuer')],
  };
}

const ECRANS_EPREUVE = { ouverture, probleme: unProbleme, bilan: bilanEpreuve };

function butin(etat, contenu) {
  const meds = medicamentsDuButin(etat, contenu);
  return {
    surtitre: contenu.textes.epreuves.bilanTitre,
    titre: contenu.textes.epreuves.recompenseOui,
    textes: [],
    actions: [
      action({ type: 'BUTIN', genre: 'medicaments' }, `${meds} médicaments`),
      action({ type: 'BUTIN', genre: 'recrue' }, atout(etat, contenu, 'mainTendue') ? '1 personne et 1 médicament' : '1 personne de plus', {
        indisponible: etat.equipage.length < REGLES.equipageMax && etat.pioche.length ? '' : 'Plus de place',
      }),
    ],
  };
}

/** Les objets à bord ; leur texte ne nomme une épreuve qu'après en avoir vécu une. */
const vueObjets = (etat, contenu) => {
  const vecu = Boolean(etat.profil.mesures?.epreuvesVecues);
  return etat.objets.map((id) => {
    const o = contenu.objets.find((x) => x.id === id);
    return { id, nom: o.nom, texte: vecu ? o.texte : o.texteAvant };
  });
};

/** Quelqu'un à l'eau : le nom est donné, chaque envoi dit ce qu'il donnera. */
function aLEau(etat, contenu) {
  const t = contenu.textes.aLEau;
  const nom = fiche(contenu, etat.aLEau.victime).nom;
  const dire = (texte, sauveteur = '') => texte.replace('{nom}', nom).replace('{sauveteur}', sauveteur);
  const sur = leclerc(etat, contenu);
  const liste = envois(etat, contenu);
  const choix = liste.map((id) => {
    if (id === null) return { id, nom: t.rien.replace(' {nom} disparaît.', ''), effet: sur ? dire(t.leclerc) : dire('{nom} disparaît.') };
    if (id === 'corde' || id === 'bouee') return { id, nom: nomObjet(contenu, id), effet: dire(t[id]) };
    const qui = fiche(contenu, id).nom;
    const autre = facteurNageurs(etat, contenu) < 1 ? t.nageur : t.autre;
    return { id, nom: `${qui} · ${tableeDe(contenu, id)?.nom ?? ''}`, effet: sur ? dire(t.leclerc) : dire(marin(etat, contenu, id) ? t.marin : accorder(autre, contenu, etat.aLEau.victime), qui) };
  // `effetJeu` : ce qu'il faut lire quand le sauvetage se joue.
  }).map((c) => (c.id === null ? c : { ...c, effetJeu: risqueDe(etat, contenu, c.id) }));
  const protege = protection(etat, contenu);
  return {
    titre: dire(t.titre),
    textes: [t.question],
    art: 'aLEau',
    aLEau: { choix, note: [sur ? dire(t.leclerc) : '', protege ? t.protege[protege] : '',
      liste.every((id) => id === null) ? t.aucun : ''].filter(Boolean).join(' ') },
    actions: choix.map((c) => action({ type: 'SAUVER', id: c.id }, c.nom)),
  };
}

/**
 * Les mots communs aux mini-jeux que l'interface lit tels quels. Les gabarits (`passer`, `aide`, `recharge`) sont
 * remplis ici par le moteur : la vue ne porte jamais de variable non remplacée.
 */
const motsCommuns = ({ passer, aide, recharge, ...reste }) => reste;

/** « +3 rations » : ce que vaut une issue du jeu `id`. */
const gainDe = (id, issue) => `+${pluriel(REGLES.miniJeux[id === 'filetNuit' ? 'filetNuit' : 'peche'][issue], 'ration')}`;

const gainEcope = (n) => `${n} ration${n > 1 ? 's' : ''}`;

/**
 * Le mini-jeu en cours : tout ce qu'il faut pour le dessiner et l'écrire. L'interface ne calcule aucun gain.
 * `jouees` : nombre de fois que ce genre de jeu a été proposé (au 3e, on offre de toujours passer).
 */
function miniJeu(etat, contenu) {
  const m = etat.miniJeu;
  const t = contenu.minijeux;
  const jeu = t[m.id];
  const niveau = aideDe(etat, contenu, m.id);
  const groupe = contenu.tablees.find((x) => x.id === jeu.groupe)?.nom ?? '';
  const n = comptes(etat, contenu)[jeu.groupe] ?? 0;
  if (m.id === 'repecher' || m.id === 'ecoper') return miniJeuDuBord(etat, contenu);
  if (['voile', 'chanson', 'gaffe'].includes(m.id)) return miniJeuDuSoir(etat, contenu);
  if (m.id === 'mouette' || m.id === 'decombres') return miniJeuAccessoire(etat, contenu);
  if (m.id === 'toits') return miniJeuDesToits(etat, contenu);
  return {
    titre: jeu.titre,
    textes: [jeu.consigne],
    art: null,
    miniJeu: {
      id: m.id,
      // Un jeu du soir se joue de nuit.
      nuit: m.suite.type === 'veillee',
      consigne: jeu.consigne,
      consigneReduite: jeu.consigneReduite ?? jeu.consigne,
      enjeu: jeu.enjeu,
      indice: jeu.indice ?? '',
      aide: t.commun.aide.replace('{groupe}', groupe).replace('{n}', n).replace('{effet}', jeu.aide[niveau]),
      passer: m.touches.length ? '' : t.commun.passer.replace('{gain}', gainDe(m.id, MOYEN)),
      commun: motsCommuns(t.commun),
      mots: jeu,
      disposition: structuredClone(m.disposition),
      touches: [...m.touches],
      reussites: m.reussites,
      essais: occasions(m),
      // Résultat de chaque essai fait, pour les marques et le mot qui suit un jet.
      marques: m.touches.map((x, i) => (estFilet(m.id) ? x === m.disposition.jets[i].banc : x === 1)),
      fini: m.issue !== null,
      resultat: m.issue === null ? '' : jeu[['rate', 'moyen', 'reussi'][noteMini(m)]],
      jouees: (etat.miniJeuxJoues ?? []).length,
    },
    actions: [],
  };
}

/**
 * Les jeux du soir et la gaffe : même forme que les autres ; le résultat affiché à la fin est celui qui sera donné.
 */
function miniJeuDuSoir(etat, contenu) {
  const m = etat.miniJeu;
  const t = contenu.minijeux;
  const jeu = t[m.id];
  const niveau = aideDe(etat, contenu, m.id);
  const effet = jeu.aide[niveau];
  return {
    titre: jeu.titre,
    textes: [jeu.consigne],
    art: null,
    miniJeu: {
      id: m.id,
      nuit: m.suite.type === 'veillee',
      consigne: jeu.consigne,
      consigneReduite: jeu.consigneReduite ?? jeu.consigne,
      enjeu: m.disposition.bois ? jeu.enjeuBois : jeu.enjeu,
      indice: '',
      // La phrase de l'aide nomme déjà le groupe ; vide quand personne n'aide.
      aide: effet,
      passer: m.touches.length || m.issue !== null ? '' : (m.disposition.bois ? jeu.passerBois : jeu.passer),
      commun: motsCommuns(t.commun),
      // Le courant de la gaffe est écrit ici.
      mots: m.id === 'gaffe' ? { ...jeu, courant: jeu.courant.replace('{sens}', m.disposition.courant) } : jeu,
      disposition: structuredClone(m.disposition),
      touches: [...m.touches],
      reussites: m.reussites,
      // La gaffe compte ses lancers ; la voile et la chanson n'ont pas de marques.
      essais: m.id === 'gaffe' ? occasions(m) : 0,
      marques: m.id === 'gaffe' ? m.touches.map((x) => x === 1) : [],
      // Chanson : le couplet en cours et la place dans la suite.
      ...(m.id === 'chanson' ? { avance: avancer(m) } : {}),
      fini: m.issue !== null,
      resultat: m.issue === null ? '' : jeu[cleDeFin(m, m.issue)],
      jouees: (etat.miniJeuxJoues ?? []).length,
    },
    actions: [],
  };
}

/**
 * La mouette et les décombres : un essai par oiseau ou par cachette. L'aide « plus lents » ne se dit pas quand
 * les oiseaux sont posés.
 */
function miniJeuAccessoire(etat, contenu) {
  const m = etat.miniJeu;
  const t = contenu.minijeux;
  const jeu = t[m.id];
  const d = m.disposition;
  const niveau = aideDe(etat, contenu, m.id);
  const oiseaux = m.id === 'mouette';
  const consigne = !oiseaux && d.essais > REGLES.miniJeux.decombres.essais ? jeu.consigne4 : jeu.consigne;
  return {
    titre: jeu.titre,
    textes: [consigne],
    art: null,
    miniJeu: {
      id: m.id,
      nuit: false,
      consigne,
      consigneReduite: jeu.consigneReduite ?? consigne,
      enjeu: jeu.enjeu,
      indice: jeu.indice ?? '',
      aide: d.calme && niveau < 3 ? '' : jeu.aide[niveau],
      passer: m.touches.length || m.issue !== null ? '' : jeu.passer,
      commun: motsCommuns(t.commun),
      mots: jeu,
      disposition: structuredClone(d),
      touches: [...m.touches],
      reussites: m.reussites,
      essais: occasions(m),
      marques: m.touches.map((x) => {
        if (!oiseaux) return d.cachettes[x].bonne;
        return d.calme ? d.voleuses[x] : x % 2 === 1;
      }),
      fini: m.issue !== null,
      resultat: m.issue === null ? '' : jeu[['rate', 'moyen', 'reussi'][m.issue]],
      jouees: (etat.miniJeuxJoues ?? []).length,
    },
    actions: [],
  };
}

/** Entre les toits : un essai par obstacle (par carrefour sans mouvement). L'aide ne vaut que pour le radeau qui bouge. */
function miniJeuDesToits(etat, contenu) {
  const m = etat.miniJeu;
  const t = contenu.minijeux;
  const jeu = t.toits;
  const d = m.disposition;
  return {
    titre: jeu.titre,
    textes: [jeu.consigne],
    art: null,
    miniJeu: {
      id: m.id,
      nuit: false,
      consigne: jeu.consigne,
      consigneReduite: jeu.consigneReduite,
      enjeu: jeu.enjeu,
      indice: '',
      aide: d.calme ? '' : jeu.aide[d.niveau],
      passer: m.touches.length || m.issue !== null ? ''
        : t.commun.passer.replace('{gain}', `+${pluriel(REGLES.miniJeux.toits.rations, 'ration')}`),
      commun: motsCommuns(t.commun),
      mots: jeu,
      disposition: structuredClone(d),
      touches: [...m.touches],
      reussites: m.reussites,
      chocs: chocs(m),
      essais: occasions(m),
      marques: m.touches.map((x, i) => (d.calme ? x === d.carrefours[i] : x === 1)),
      fini: m.issue !== null,
      resultat: m.issue === null ? '' : jeu[['rate', 'moyen', 'reussi'][m.issue]],
      jouees: (etat.miniJeuxJoues ?? []).length,
    },
    actions: [],
  };
}

/** Le risque de l'envoi `id`, écrit avant de jouer, repris mot pour mot sur les deux écrans. */
const risqueDe = (etat, contenu, id) => {
  const t = contenu.minijeux.repecher.risque;
  if (leclerc(etat, contenu)) return t.protege;
  if (envoiSur(etat, contenu, id)) return t.sur;
  return facteurNageurs(etat, contenu) < 1 ? t.nageur : t.autre;
};

/**
 * Accorde `{il}`, `{lui}` et `{e}` avec la personne `id` (féminin si elle est dans `contenu.femmes`).
 */
const accorder = (texte, contenu, id) => {
  const f = contenu.femmes.includes(id);
  return texte.replaceAll('{il}', f ? 'elle' : 'il').replaceAll('{lui}', f ? 'elle' : 'lui').replaceAll('{e}', f ? 'e' : '');
};

/** Repêcher et écoper : même forme que les jeux de pêche, avec leurs propres consignes et enjeux. */
function miniJeuDuBord(etat, contenu) {
  const m = etat.miniJeu;
  const t = contenu.minijeux;
  const jeu = t[m.id];
  const d = m.disposition;
  const eau = m.id === 'repecher';
  const victime = eau ? fiche(contenu, m.victime) : null;
  const nom = victime?.nom ?? '';
  const titre = jeu.titre.replace('{nom}', nom);
  const n = eau ? d.marins : comptes(etat, contenu)[jeu.groupe] ?? 0;
  const groupe = contenu.tablees.find((x) => x.id === jeu.groupe)?.nom ?? '';
  const consigne = accorder(jeu.consigne, contenu, m.victime);
  // Bons nageurs : le risque annoncé à qui passe le jeu baisse.
  const nonSur = facteurNageurs(etat, contenu) < 1 ? jeu.passerNageur : jeu.passer?.[1];
  const passer = eau ? accorder(m.sur ? jeu.passer[0] : nonSur, contenu, m.victime) : gainEcope(Math.min(d.perdues, REGLES.miniJeux.ecoper[MOYEN]));
  const consigneReduite = eau ? jeu.courant.replace('{sens}', d.courant) : jeu.consigneReduite.replace('{n}', d.reussi);
  return {
    titre,
    textes: [consigne],
    art: null,
    miniJeu: {
      id: m.id,
      consigne,
      consigneReduite,
      enjeu: eau ? risqueDe(etat, contenu, m.envoi) : jeu.enjeu,
      indice: '',
      aide: eau ? (n ? jeu.aide.replace('{n}', n) : '')
        : `${t.commun.aide.replace('{groupe}', groupe).replace('{n}', n).replace('{effet}', jeu.aide[d.niveau])}${d.pompe ? ` ${jeu.pompe}` : ''}`,
      passer: m.touches.length || m.issue !== null ? '' : t.commun.passer.replace('{gain}', passer),
      commun: motsCommuns(t.commun),
      mots: { ...jeu, titre, ...(eau ? { consigne, zones: jeu.zones.map((z) => accorder(z, contenu, m.victime)) } : {}) },
      disposition: structuredClone(d),
      envoi: m.envoi ?? null,
      touches: [...m.touches],
      reussites: m.reussites,
      // Écoper se compte en gestes, pas en essais marqués.
      essais: eau ? occasions(m) : 0,
      marques: eau ? m.touches.map((x) => x === 1) : [],
      fini: m.issue !== null,
      resultat: m.issue === null ? '' : jeu[['rate', 'moyen', 'reussi'][m.issue]]
        .replace('{n}', gainEcope(Math.min(d.perdues ?? 0, REGLES.miniJeux.ecoper[m.issue]))),
      jouees: (etat.miniJeuxJoues ?? []).length,
    },
    actions: [],
  };
}

/**
 * Une négociation : la carte d'entrée, puis le dialogue. Les trois résultats, les risques et la jauge viennent
 * d'ici ; l'interface ne calcule rien.
 */
function negociation(etat, contenu) {
  const g = etat.negociation;
  const n = negociationParId(contenu, g.id);
  const t = contenu.negociationsCommun;
  const groupe = contenu.tablees.find((x) => x.id === n.groupe)?.nom ?? '';
  const nom = g.orateur ? fiche(contenu, g.orateur).nom : '';
  const avance = g.orateur ? groupesDe(etat, contenu, g.orateur).includes(n.groupe) : false;
  const jauge = g.phase === 'entree' ? Number(avance) : g.jauge;
  const bonus = (comptes(etat, contenu)[n.groupe] ?? 0) >= 2 ? n.bonus.effet : '';
  const resultats = ['accord', 'moitie', 'rate'].map((cle, i) => ({
    cle, cases: ['5', '3-4', '0-2'][i], nom: t.noms[cle],
    effet: cle === 'accord' && bonus ? `${n.accord.effet}, ${bonus}` : n[cle].effet,
    courant: issueDe(jauge) === cle,
  }));
  const qui = !g.orateur ? t.muet : avance ? t.avance.replace('{nom}', nom).replace('{groupe}', groupe) : t.orateur.replace('{nom}', nom);
  const tour = n.tours[Math.min(g.tour, 2)];
  const d = g.derniere;
  return {
    surtitre: n.lieu === 'mer' ? 'En mer · à négocier' : 'Sur l\'île · à négocier',
    titre: n.titre,
    textes: [n.situation, qui],
    art: g.id === 'guichet' ? n.art : n.lieu === 'ile' ? `ile:${ileParId(contenu, etat.ileActuelle)?.decor}:${etat.ileActuelle}` : null,
    negociation: {
      id: g.id, phase: g.phase, titre: n.titre, situation: n.situation, orateur: qui, groupe, impose: n.impose,
      muet: !g.orateur, jauge, max: JAUGE_MAX, regle: t.regle, resultats,
      tour: t.tour.replace('{n}', Math.min(g.tour + 1, 3)),
      autre: tour.autre,
      // La réaction au dernier toucher, avec les cases gagnées ou perdues.
      reaction: d ? {
        reussi: d.reussi,
        texte: `${d.reussi ? t.prend : t.rate} : ${d.delta > 0 ? `+${d.delta}` : d.delta < 0 ? `−${-d.delta}` : '0'}. ${n.tours[d.tour][d.reussi ? 'prend' : 'rate']}`,
      } : null,
      repliques: g.phase === 'entree' ? [] : t.repliques.map((r, i) => ({
        ...r, texte: tour.repliques[i], versAccord: jauge + effetDe(i).gain >= JAUGE_MAX ? t.versAccord : '',
      })),
      parler: t.parler, passer: n.impose ? '' : t.passer,
    },
    actions: g.phase === 'entree' ? [action({ type: 'PARLER' }, t.parler),
      ...(n.impose ? [] : [action({ type: 'PASSER_CHEMIN' }, t.passer)])] : [],
  };
}

/** « Il manque 1 Cuisine, 2 Marins. » : les zéros sont omis ; '' quand le combo est allumé. */
function phraseManque(contenu, x) {
  const t = contenu.textes.combos;
  // Les groupes ont un nom au pluriel : « 1 Bricoleur », « 1 Rescapé » ; « Cuisine » ne change pas.
  const nom = (i, n) => {
    const pluriels = contenu.tablees.find((g) => g.id === x.combo.groupes[i])?.nom ?? '';
    return n === 1 ? pluriels.replace(/s$/, '') : pluriels;
  };
  const parts = [x.manque.a ? `${x.manque.a} ${nom(0, x.manque.a)}` : '', x.manque.b ? `${x.manque.b} ${nom(1, x.manque.b)}` : '']
    .filter(Boolean);
  if (x.manque.reste) parts.push(parts.length ? `et ${x.manque.reste} ${t.ouAutre}` : `${x.manque.reste} ${t.ouAutre}`);
  return parts.length ? t.manque.replace('{liste}', parts.join(', ').replace(', et ', ' et ')) : '';
}

/** Les combos tels qu'on les montre : les allumés, puis les plus proches, puis l'ordre de la table. */
function vueCombos(etat, contenu) {
  const t = contenu.textes.combos;
  const groupe = (id) => contenu.tablees.find((g) => g.id === id)?.nom ?? '';
  return avancee(etat, contenu)
    .sort((a, b) => Number(b.actif) - Number(a.actif) || b.compte - a.compte)
    .map((x) => ({
      id: x.combo.id, nom: x.combo.nom, raison: x.combo.raison, texte: x.combo.texte, groupes: [...x.combo.groupes],
      actif: x.actif, compte: x.compte, etat: x.actif ? t.etat : '',
      avec: x.combo.groupes.map((g, i) => `${groupe(g)} ${x.comptes[i]}`).join(x.actif ? ' + ' : ' · '),
      manque: phraseManque(contenu, x),
      avancee: t.avancee.replace('{nom}', x.combo.nom).replace('{n}', x.compte),
      allume: t.allume.replace('{nom}', x.combo.nom),
    }));
}

/** Les quatre fanions : combien à bord, et la force du bonus. */
const vueTablees = (etat, contenu) => {
  const n = comptes(etat, contenu);
  const connus = new Set([...debloques(etat.profil, contenu), ...etat.equipage.map((m) => m.id)]);
  return contenu.tablees.map((t) => ({
    id: t.id, nom: t.nom, court: t.court, n: n[t.id], niveau: niveauDe(n[t.id]), effets: [...t.effets],
    // Un personnage pas encore débloqué n'est nommé nulle part.
    membres: t.membres.filter((id) => connus.has(id)).map((id) => ({ nom: fiche(contenu, id).nom, abord: etat.equipage.some((m) => m.id === id) })),
  }));
};

/** Ce que le groupe d'un candidat devient s'il monte : avant → après, effet en clair. */
function tableeAvecLui(etat, contenu, id) {
  const t = tableeDe(contenu, id);
  const n = comptes(etat, contenu)[t.id];
  const poids = poidsDe(contenu, id);
  const allume = niveauDe(n + poids) > niveauDe(n);
  return {
    id: t.id, nom: t.nom, avant: n, apres: n + poids, allume, nouveau: n === 0, plus: plusDe(contenu, id)?.texte ?? '',
    effet: n >= NIVEAU_MAX ? 'Bonus au maximum.' : t.effets[niveauDe(n + poids) - 1],
  };
}

/** « Qui monte ? » : un candidat par côté. L'écran ne montre que son portrait, son nom et son groupe. */
function recrutement(etat, contenu) {
  const candidats = etat.ecran.candidats.map((id) => ({
    id, nom: fiche(contenu, id).nom, tablee: tableeAvecLui(etat, contenu, id),
  }));
  const auQuai = etat.enAttente[0]?.genre === 'quai';
  const reste = etat.enAttente.filter((x) => x.genre === 'quai').length;
  return {
    titre: 'Qui monte ?',
    surtitre: auQuai ? `Arrivée ${etat.quai.total - reste + 1} sur ${etat.quai.total}` : 'Une recrue',
    textes: auQuai ? [] : [`Une seule place. La personne choisie apporte ${REGLES.vivresParRecrue} rations.`],
    candidats,
    relance: peutRelancer(etat, contenu) ? 'Changer les 2 personnes' : '',
    actions: candidats.map((c) => action({ type: 'RECRUTER', id: c.id }, c.nom)),
  };
}

/** Les 19 cases du choix du chef. Un personnage bloqué ne dit jamais son nom. */
function choixDuChef(etat, contenu) {
  const possibles = new Set(chefsPossibles(etat, contenu));
  const rares = new Set(contenu.deblocages.map((d) => d.id));
  const cases = contenu.chefs.map((c) => c.id).concat(contenu.equipiers.filter((e) => e.age === 'enfant').map((e) => e.id))
    .map((id) => {
      // Bloqué : ni nom ni groupe, seulement la condition et l'avancée.
      if (rares.has(id) && !possibles.has(id)) {
        const d = contenu.deblocages.find((x) => x.id === id);
        // Une condition qui nomme la tempête reste secrète tant qu'aucune n'a été vécue : rien ne l'annonce.
        if (/tempete/i.test(d.mesure) && !etat.profil.mesures?.tempetesAtteintes && !etat.profil.mesures?.epreuvesVecues) {
          return { id, secret: true, nom: '???', bloque: 'Condition secrète.' };
        }
        const fait = Math.min(d.valeur, valeurDe(etat.profil, d.mesure));
        return { id, secret: true, nom: '???', bloque: d.avancee ? `${d.texte} ${fait} sur ${d.valeur}.` : d.texte };
      }
      const f = fiche(contenu, id);
      return {
        id, nom: f.nom, groupe: tableeDe(contenu, id)?.nom ?? '', texte: contenu.chefs.find((c) => c.id === id)?.texte ?? '',
        bloque: possibles.has(id) ? '' : 'Trop jeune.', plus: plusDe(contenu, id)?.texte ?? '',
      };
    });
  return {
    titre: 'Choisissez votre chef',
    textes: [atout(etat, contenu, 'releve') ? 'Son bonus reste, même après sa mort : La relève.'
      : 'Son bonus vaut tant qu\'il est à bord. S\'il meurt, il est perdu.'],
    cases,
    actions: cases.filter((c) => !c.bloque).map((c) => action({ type: 'CHEF', id: c.id }, `Choisir ${c.nom}`)),
  };
}

/** Au quai : ce qu'on a, ce que coûte une attente, ce que donne un départ. */
function quai(etat, contenu) {
  const n = etat.equipage.length;
  const restants = Math.max(0, etat.joursTotal - etat.jour + 1);
  const soirs = soirsDeVivres(etat, contenu);
  const arrivees = REGLES.quai.arrivees + (etat.quai.jours === 0 ? bonusChef(etat, contenu, 'arriveeEnPlus') : 0);
  const refus = refusAttente(etat, contenu);
  return {
    titre: 'Au quai',
    textes: [
      etat.quai.jours && etat.quai.repas ? `1 jour passe. Repas du soir : −${pluriel(etat.quai.repas, 'ration')}.` : '',
    ].filter(Boolean),
    quai: {
      etat: `À bord ${n} · Rations ${etat.vivres} · Jours ${restants}`,
      reserve: `Rations pour ${pluriel(soirs, 'soir')}.`,
      attente: n === 1 ? 'Seul, le radeau avance à peine. Vous risquez fort d\'arriver trop tard.'
        : 'Plus de monde : radeau plus rapide, mais plus de rations mangées chaque soir.',
      seul: n === 1,
    },
    art: `quai:${Math.min(3, etat.quai.jours)}`,
    actions: [
      action({ type: 'ATTENDRE' }, 'Attendre', {
        indisponible: refus,
        note: `+${arrivees} personnes. Coûte 1 jour et le repas du soir (environ ${pluriel(besoin(etat, contenu) + arrivees, 'ration')}).`,
      }),
      action({ type: 'PARTIR' }, 'Partir', { note: `Vous partez avec ${n}. Aucun jour perdu.` }),
    ],
  };
}

/** Tant qu'aucune épreuve n'a été vécue, les compétences qui parlent de missions restent secrètes. */
const cachee = (profil, n) => n.secret && !profil.mesures?.epreuvesVecues && !profil.mesures?.tempetesAtteintes;
const nomVu = (profil, n) => (cachee(profil, n) ? '???' : n.nom);

/** Une compétence telle qu'on la montre : son état, son prix, ce qu'il manque et ce qu'elle demande. */
function noeudVu(profil, contenu, n) {
  const acquis = profil.arbre.includes(n.id);
  const manque = Math.max(0, n.prix - profil.xpDisponible);
  let etat = 'payable';
  if (acquis) etat = 'acquis';
  else if (n.bientot) etat = 'bientot';
  else if (!ouverte(profil, n)) etat = 'ferme';
  else if (manque) etat = 'manque';
  return {
    id: n.id, rang: n.rang, nom: nomVu(profil, n), effet: cachee(profil, n) ? '???' : n.effet,
    image: `competences/${n.logo}`, imageFerme: `competences/${n.logo}_ferme`,
    prix: n.prix, etat, manque: etat === 'manque' ? manque : 0,
    demande: etat === 'ferme' ? n.apres.map((id) => nomVu(profil, noeudParId(contenu, id))).join(' ou ') : '',
  };
}

/** La compétence la plus proche, ou null quand tout est acquis. */
function procheVue(profil, contenu) {
  const p = prochaine(profil, contenu);
  if (!p) return null;
  const { noeud: n, arbre } = p;
  return {
    id: n.id, arbre: arbre.id, arbreNom: arbre.nom, nom: nomVu(profil, n), image: `competences/${n.logo}`,
    prix: n.prix, payable: profil.xpDisponible >= n.prix, manque: Math.max(0, n.prix - profil.xpDisponible),
  };
}

/** Les cinq arbres d'un profil (menu et partie). L'interface ne calcule ni prix ni état. */
export function vueArbres(profil, contenu) {
  return {
    xpDisponible: profil.xpDisponible,
    xpTotal: profil.xpTotal,
    prochaine: procheVue(profil, contenu),
    arbres: contenu.arbres.map((a) => ({
      id: a.id, nom: a.nom, image: `arbres/${a.id}`,
      acquises: a.noeuds.filter((n) => profil.arbre.includes(n.id)).length, total: a.noeuds.length,
      noeuds: a.noeuds.map((n) => noeudVu(profil, contenu, n)),
    })),
  };
}

/** Un conseil qui répond à la cause réelle de la défaite. */
function conseilDefaite(etat, contenu) {
  const c = etat.compteurs;
  // Un naufrage a sa propre réponse, avant tout conseil sur la tempête.
  if (etat.fin.motif === 'naufrage') return contenu.textes.naufrage.conseil;
  if (etat.epreuves.tempete !== null && etat.epreuves.tempete < 2) return 'Prenez au moins 3 groupes différents.';
  if (etat.fin.motif === 'submersion') {
    return c.explorations >= 2 * Math.max(1, etat.ilesAtteintes)
      ? 'Fouillez moins. Avec assez de rations, partez.' : 'Au quai, attendez moins ou prenez des Marins.';
  }
  // Plus personne à bord : la cause qui a tué le plus.
  if (c.maladie > Math.max(c.famine, c.accident)) return 'Gardez des médicaments. Les Rescapés aident à guérir.';
  if (c.famine >= c.accident) return 'Prenez la Cuisine pour manger moins, ou des Bricoleurs pour trouver plus.';
  return 'Des Rescapés à bord évitent des accidents.';
}

/** Une raison principale et un seul conseil. */
function fin(etat, contenu) {
  const c = etat.compteurs;
  const arbresVus = procheVue(etat.profil, contenu);
  const { victoire, motif } = etat.fin;
  const reste = etat.ilesTotal - etat.ilesAtteintes;
  const survivants = etat.equipage.length;
  let titre = 'L\'eau a tout recouvert';
  let cause = `Plus de jours. Il restait ${pluriel(reste, 'étape')} avant le refuge.`;
  if (victoire) {
    // Même compte que la jauge « jours restants » au moment d'accoster.
    const restants = etat.joursTotal - etat.jour + 1;
    titre = 'Le refuge !';
    cause = `Vous sauvez ${pluriel(survivants, 'personne')}, ${restants > 1 ? `avec ${pluriel(restants, 'jour')} d'avance` : 'le tout dernier jour'}.`;
  } else if (motif === 'naufrage') {
    ({ titre, cause } = contenu.textes.naufrage);
  } else if (motif === 'population') {
    titre = 'Plus personne à bord';
    const morts = [['La faim a', c.famine], ['La maladie a', c.maladie], ['Les accidents et les noyades ont', c.accident]]
      .sort((a, b) => b[1] - a[1])[0];
    cause = `${morts[0]} emporté ${pluriel(morts[1], 'personne')}.`;
  }
  const conseil = victoire ? '' : conseilDefaite(etat, contenu);

  const chiffre = (nom, valeur) => ({ nom, valeur: String(valeur) });
  return {
    titre,
    fin: {
      victoire, motif, cause, conseil, xp: etat.xpGagnee, points: etat.profil.xpDisponible, prochaine: arbresVus,
      debloques: etat.debloquesPartie.map((id) => `Débloqué : ${fiche(contenu, id).nom} !`),
      presentation: etat.debloquesPartie.length ? 'À votre prochaine attente au quai, cette personne se présente.' : '',
      // Emma à bord : la défaite se dit sobrement, sans réplique.
      sobre: !victoire && etat.equipage.some((m) => m.id === 'emma'),
      chiffres: [
        chiffre('Survivants', survivants),
        chiffre('Étapes', `${etat.ilesAtteintes} sur ${etat.ilesTotal}`),
        chiffre('Jours joués', Math.min(etat.jour, etat.joursTotal)),
      ],
      detail: [
        chiffre('Rations restantes', etat.vivres), chiffre('Morts de faim', c.famine),
        chiffre('Morts de maladie', c.maladie), chiffre('Morts par noyade ou accident', c.accident), chiffre('Enlèvements', c.enlevement),
        chiffre('Sacrifiés', c.sacrifies), chiffre('Recrues', c.recrues),
        chiffre('Décisions en mer', c.dilemmes), chiffre('Points gagnés', `+${etat.xpGagnee}`),
      ],
    },
    actions: [],
  };
}

/** Avant → après la dernière action, et les noms de ceux qui partent ou arrivent. */
function resultats(etat, contenu) {
  const b = etat.ecran.bilan;
  if (!b) return {};
  const cas = (cle, apres, toujours = true) => (toujours || b[cle] ? [{ cle, avant: apres - b[cle], apres }] : []);
  const noms = (ids) => (ids ?? []).map((id) => fiche(contenu, id).nom);
  const causes = [
    ['famine', 'Morts de faim'], ['maladie', 'Morts de maladie'], ['noyade', 'Disparus en mer'],
    ['accident', 'Morts par accident'], ['cannibalisme', 'Sacrifiés'], ['enlevement', 'Enlevés'],
  ];
  // Vivres perdus en route : le total seul peut monter et masquer la perte.
  const pertes = (etat.ecran.lignes ?? []).reduce((s, l) => s + Number(/(?:Vivres|Rations) (?:perdus|perdues|en moins) : (\d+)/.exec(l.texte)?.[1] ?? 0), 0);
  return {
    pertes,
    deuils: causes.map(([cle, titre]) => ({ titre, noms: noms((b.morts ?? []).filter((id) => etat.causes?.[id] === cle)) }))
      .filter((d) => d.noms.length),
    changements: [
      ...cas('vivres', etat.vivres), ...cas('equipage', etat.equipage.length),
      ...(etat.equipage.length ? cas('moral', moralEquipe(etat)) : []),
      ...cas('inaptes', inaptes(etat), false), ...cas('outils', etat.inventaire.outils, false),
      ...cas('radeau', etat.radeau, false),
    ],
    morts: noms(b.morts),
    arrivants: noms(b.arrivants),
  };
}

function contenuEcran(etat, contenu) {
  const { ecran } = etat;
  const n = besoin(etat, contenu);
  const repas = annonceRepas(etat, contenu);
  switch (ecran.type) {
    case 'prologue':
      return {
        titre: 'Votre mission',
        textes: [contenu.textes.prologue],
        regles: contenu.textes.regles.map((r) => ({ icone: r.cle, titre: r.titre, detail: r.texte.replace('{jours}', etat.joursTotal) })),
        replique: mouette(contenu, 'prologue', 0),
        actions: [action({ type: 'CONTINUER' }, 'Partir')],
      };
    case 'chef':
      return choixDuChef(etat, contenu);
    case 'quai':
      return quai(etat, contenu);
    case 'planification':
      return planification(etat, contenu);
    case 'soins':
      return soins(etat, contenu);
    case 'soiree':
      return soiree(etat, contenu);
    case 'fuite':
      return fuite(etat, contenu);
    case 'recrutement':
      return recrutement(etat, contenu);
    case 'miniJeu':
      return miniJeu(etat, contenu);
    case 'negociation':
      return negociation(etat, contenu);
    case 'epreuve':
      return ECRANS_EPREUVE[ecran.phase](etat, contenu);
    case 'aLEau':
      return aLEau(etat, contenu);
    case 'butin':
      return butin(etat, contenu);
    case 'corps':
      return corps(etat, contenu);
    case 'sacrifices':
      return sacrifices(etat, contenu);
    case 'apparition': {
      const { apparitions } = contenu.textes;
      const rang = (decalage(etat) + Math.max(0, etat.compteurs.apparitions - 1)) % apparitions.length;
      const [titre, phrase] = apparitions[rang];
      return {
        art: `loin:${rang % 6}`,
        surtitre: `Jour ${etat.jour} · en mer`,
        titre,
        textes: [phrase],
        replique: mouette(contenu, 'apparition', decalage(etat) + etat.compteurs.apparitions),
        actions: [
          action({ type: 'APPROCHER' }, 'Aller voir', { note: `${arretGratuit(etat, contenu) ? 'Virage court : aucun temps perdu cette fois.' : 'Coûte une demi-journée.'} Des rations ou des compagnons à gagner, davantage si vous en manquez. Parfois un risque. Vous verrez avant de choisir.` }),
          action({ type: 'IGNORER' }, 'Garder le cap', { note: 'La route continue.' }),
        ],
      };
    }
    case 'dilemme': {
      const d = dilemmeParId(contenu, ecran.id);
      const poses = choixDe(contenu, ecran);
      // « Parler » n'a pas de chiffres à découvrir : les résultats sont écrits avant de commencer.
      // Le choix qui se joue à la gaffe (noté à l'approche) n'a pas non plus de chiffres à découvrir.
      const joue = (i) => Boolean(ecran.gaffe) && i === d.gaffe?.choix;
      const su = poses.map((c, i) => Boolean(c.parler) || joue(i) || connue(etat.profil, d.id, i));
      const choix = poses.map((c) => selonBesoin(etat, contenu, c));
      // Dit pourquoi les gains sont plus gros, seulement s'ils le sont ; dans le surtitre pour rester court.
      const grossi = JSON.stringify(choix) !== JSON.stringify(poses);
      return {
        surtitre: ecran.impose ? 'En mer · une rencontre' : grossi ? 'En mer · vous manquez : gains plus gros' : 'En mer · une décision',
        titre: d.titre,
        textes: [d.description],
        replique: d.replique ?? '',
        art: d.id,
        actions: choix.map((c, i) => action({ type: 'CHOISIR', choix: i }, c.libelle, {
          ...(c.parler ? { sur: [effet('ok', ecran.impose || arretGratuit(etat, contenu) ? 'à négocier' : 'à négocier · demi-journée')] }
            : joue(i) ? { sur: [effet('ok', 'à la gaffe : rations et outil')] } : apercu(c, su[i])),
          court: c.parler ? c.libelle : d.courts?.[i] ?? c.libelle, prevu: c.parler || joue(i) ? {} : variations(c, su[i]),
          // « Parler » ne se « découvre » pas : ni marque « déjà essayé », ni compte dans le carnet.
          indisponible: indisponible(etat, c), connu: c.parler || joue(i) ? false : su[i], parler: Boolean(c.parler),
        })),
      };
    }
    case 'rapport': {
      const enMer = etat.lieu === 'mer';
      if (ecran.eclair) {
        return {
          surtitre: `Jour ${etat.jour} · fouille éclair`,
          titre: 'La fouille est finie',
          textes: [],
          ...resultats(etat, contenu),
          actions: [action({ type: 'CONTINUER' }, 'Continuer')],
        };
      }
      return {
        surtitre: `Jour ${etat.jour} · soir`,
        titre: ecran.reparation ? 'Radeau réparé' : enMer ? 'Le soir en mer' : 'La fouille est finie',
        textes: [],
        ...resultats(etat, contenu),
        actions: [action({ type: 'CONTINUER' }, 'Passer la nuit', { note: repas })],
      };
    }
    case 'arrivee': {
      const ile = ileParId(contenu, ecran.ileId);
      return {
        surtitre: `Jour ${etat.jour} · soir`,
        titre: 'Terre !',
        // La durée du trajet d'abord : c'est elle qui explique où sont passés les jours.
        textes: [(ecran.lignes ?? []).find((l) => l.texte.startsWith('Traversée : '))?.texte, `${ile.nom}. ${ile.texteArrivee}`]
          .filter(Boolean),
        ...resultats(etat, contenu),
        actions: [action({ type: 'CONTINUER' }, 'Monter le camp', { note: repas })],
      };
    }
    case 'bilanNuit':
      return {
        surtitre: 'La nuit est passée',
        titre: `Matin du jour ${etat.jour}`,
        ...resultats(etat, contenu),
        actions: [action({ type: 'CONTINUER' }, etat.lieu === 'mer' ? 'Reprendre la traversée' : 'Commencer la journée')],
      };
    default:
      return fin(etat, contenu);
  }
}

const planches = (n) => `${n} planche${n > 1 ? 's' : ''}`;

/** Le radeau : planches restantes, ce que dit son panneau et ce que lit un lecteur d'écran. */
function vueRadeau(etat, contenu) {
  const t = contenu.textes.radeau;
  const dire = (texte) => texte.replace('{planches}', planches(etat.radeau)).replace('{max}', REGLES.radeau.planches);
  return {
    planches: etat.radeau, max: REGLES.radeau.planches, manquantes: manquantes(etat),
    titre: dire(t.panneau.titre), phrases: [...t.panneau.phrases], repere: dire(t.repere),
  };
}

/** Vue complète de la partie. */
/**
 * Jour où l'on a accosté l'île actuelle : la scène l'y ancre tant qu'on y reste.
 * Lu dans le journal ; sans ligne d'arrivée (île de départ), une fouille = un jour.
 */
function jourArrivee(etat) {
  const arrivee = [...etat.journal].reverse().find((l) => l.texte.startsWith('Terre ! '));
  return arrivee?.jour ?? Math.max(1, etat.jour - ((etat.recurrence ?? 1) - 1));
}

export function construireVue(etat, contenu) {
  const moral = moralEquipe(etat);
  // Après une fouille éclair, il fait toujours jour.
  const moment = ['rapport', 'arrivee', 'fuite', 'soiree', 'soins', 'corps', 'sacrifices'].includes(etat.ecran.type) && !etat.ecran.eclair
    ? 'nuit' : 'jour';
  const niveauEau = Math.min(1, (etat.jour - 1) / etat.joursTotal);
  const destination = etat.destination ? ileParId(contenu, etat.destination) : null;
  const e = etats(etat, contenu);
  // À la fin, les alertes n'appellent plus aucune décision (sauf pour expliquer une défaite).
  if (etat.fin) e.jours = 'ok';
  if (etat.fin?.victoire) Object.assign(e, { vivres: 'ok', moral: 'ok' });
  const lignes = (etat.ecran.type === 'fin' ? [] : etat.ecran.lignes ?? []).map(reformuler)
    // À l'arrivée, le titre dit déjà « Terre ! » ; le journal garde ces deux lignes.
    .filter((l) => etat.ecran.type !== 'arrivee' || !/^(Terre ! |Le radeau avance\.$)/.test(l.texte));
  return {
    bandeau: {
      jour: etat.jour,
      joursTotal: etat.joursTotal,
      joursRestants: Math.max(0, etat.joursTotal - etat.jour + 1),
      phraseJours: phraseJours(etat, e.jours),
      iles: etat.ilesAtteintes,
      ilesTotal: etat.ilesTotal,
      progresEtape: etat.lieu === 'mer' && destination
        ? Math.min(1, Math.max(0, 1 - etat.milesRestants / distanceDe(destination))) : 0,
      vivres: etat.vivres,
      soirs: soirsDeVivres(etat, contenu),
      besoin: besoin(etat, contenu),
      equipage: etat.equipage.length,
      inaptes: inaptes(etat),
      noms: etat.equipage.map((m) => fiche(contenu, m.id).nom),
      outils: etat.inventaire.outils,
      medicaments: etat.inventaire.medicaments,
      moral,
      moralLibelle: libelleMoral(moral),
      etats: e,
      radeau: etat.radeau,
      planchesMax: REGLES.radeau.planches,
      // En mer, le compte des soirs s'écrit à côté des planches ; à terre il est arrêté.
      fuite: etat.lieu === 'mer' && !etat.fin ? etat.fuite : null,
    },
    route: {
      destination: destination?.nom ?? '',
      // Les durées s'achètent : Carte marine pour la traversée, Grande carte pour le refuge.
      traversee: destination && !etat.fin && atout(etat, contenu, 'carteMarine') ? estimation(etat, contenu, etat.milesRestants) : 0,
      faites: etat.ilesAtteintes, restantes: etat.ilesTotal - etat.ilesAtteintes, total: etat.ilesTotal,
      voyage: voyageConnu(etat, contenu),
      jours: Math.max(0, etat.joursTotal - etat.jour + 1),
      radeau: vueRadeau(etat, contenu),
    },
    jauges: fichesDesJauges(etat, contenu, { voyage: voyageConnu(etat, contenu), libelleMoral: libelleMoral(moral) }),
    tablees: vueTablees(etat, contenu),
    combos: vueCombos(etat, contenu),
    regleCombos: contenu.textes.combos.regle,
    lieu: etat.lieu,
    moment,
    niveauEau,
    scene: {
      lieu: etat.lieu,
      moment,
      decor: etat.lieu === 'ile' ? ileParId(contenu, etat.ileActuelle)?.decor ?? 'rocher' : null,
      equipage: etat.equipage.length,
      niveau: niveauEau,
      image: etat.ecran.type === 'dilemme' ? dilemmeParId(contenu, etat.ecran.id)?.image ?? null : null,
      ileId: etat.lieu === 'ile' ? etat.ileActuelle : null,
      jourArrivee: etat.lieu === 'ile' ? jourArrivee(etat) : null,
      ileNom: etat.lieu === 'ile' ? ileParId(contenu, etat.ileActuelle)?.nom ?? '' : '',
      destination: destination ? { id: destination.id, nom: destination.nom, decor: destination.decor ?? 'rocher' } : null,
      passagers: etat.equipage.map((m) => m.id),
      // Le radeau à l'image : ajouts selon les personnes de chaque groupe, dégâts selon les planches.
      comptes: comptes(etat, contenu),
      planches: etat.radeau,
      // Le rapport d'une fouille éclair se lit de jour, devant l'île.
      eclair: Boolean(etat.ecran.eclair),
      // Le rapport revenu après les décombres : la nuit n'est pas encore tombée.
      apresJeu: Boolean(etat.ecran.apresJeu),
      // La carte qui annonce une tempête montre son ciel ; la marque part avec ses lignes.
      meteo: (etat.ecran.type === 'epreuve' && etat.epreuves.courante.id === 'tempete')
        || (etat.ecran.lignes ?? []).some((l) => l.meteo === 'tempete') ? 'tempete' : null,
    },
    ecran: {
      type: etat.ecran.type,
      surtitre: '', titre: '', textes: [], regles: [], etiquettes: [], situation: [], actions: [],
      changements: [], morts: [], arrivants: [], fin: null,
      lignes,
      deuils: [], soins: null, sacrifices: null, aSoigner: aSoigner(etat),
      // L'atelier : les objets proposés un soir ; liste vide le reste du temps.
      fabriquer: fabricables(etat, contenu).map((o) => ({ id: o.id, nom: o.nom })),
      grave: false, replique: '', art: null, victimes: [], pertes: 0, alerte: alerteVivres(etat, contenu),
      aides: (etat.ecran.nouveautes ?? []).map((cle) => contenu.textes.aides[cle]).filter(Boolean),
      ...contenuEcran(etat, contenu),
    },
    equipe: equipe(etat, contenu),
    objets: vueObjets(etat, contenu),
    tombes: tombes(etat, contenu),
    savoirs: vueArbres(etat.profil, contenu),
    journal: etat.journal.map(reformuler),
    phrases: contenu.textes.joursQuiPassent ?? [],
  };
}

/**
 * Calcule tout ce que l'interface affiche : l'interface ne recalcule aucune règle.
 * Contrat : design/specs/01-comprendre.md § 0.
 */
import { REGLES, ECRANS_FERMES } from './constantes.js';
import { fiche, inaptes } from './equipage.js';
import { moralEquipe } from './moral.js';
import { ileParId, estimation } from './traversee.js';
import { recolte } from './exploration.js';
import { besoin, previsionSacrifices } from './famine.js';
import { soinsUtiles } from './maladie.js';
import { refusApprentissage } from './competences.js';
import { dilemmeParId, indisponible, connue } from './dilemmes.js';
import { comptes, niveauDe, tableeDe, poidsDe, NIVEAU_MAX } from './combos.js';
import {
  auBord, aVenir, issue, enClair, indisponibilite, problemeParId, reussis, NIVEAUX,
} from './tempete.js';
import { fichesDesJauges } from './jauges.js';
import { chefsPossibles, refusAttente, debloques } from './quai.js';
import { peutRelancer } from './recrutement.js';
import { valeurDe } from './deblocages.js';
import { bonusChef, plusDe } from './bonus.js';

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
  outils: 'pour des fouilles plus riches', medicaments: 'pour soigner',
  armes: 'si vous mourez de faim (facultatif)', artefacts: 'pour gagner de l\'expérience à la fin',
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
    famine: 'De faim', maladie: 'De maladie', noyade: 'Noyade en mer',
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

const distanceMoyenne = (contenu) => contenu.iles.reduce((s, i) => s + i.distance, 0) / contenu.iles.length;

/** Jours nécessaires pour finir le voyage, traversée en cours comprise. */
function voyage(etat, contenu) {
  let restantes = etat.ilesTotal - etat.ilesAtteintes;
  if (restantes <= 0) return 0;
  // La tempête ne prend qu'un jour et mène à une île : elle remplace une traversée.
  let jourDeTempete = 0;
  if (aVenir(etat) && etat.ilesAtteintes < REGLES.etapeTempete) {
    if (restantes === 1) return 1;
    restantes -= 1;
    jourDeTempete = 1;
  }
  const prochaine = etat.destination ? etat.milesRestants : distanceMoyenne(contenu);
  return jourDeTempete + estimation(etat, contenu, prochaine + distanceMoyenne(contenu) * (restantes - 1));
}

/** Jours de la prochaine traversée : la tempête n'en prend qu'un. */
const traversee = (etat, contenu) => (auBord(etat) && etat.lieu === 'ile' ? 1
  : estimation(etat, contenu, etat.destination ? etat.milesRestants : distanceMoyenne(contenu)));

const soirsDeVivres = (etat, contenu) => Math.floor(etat.vivres / besoin(etat, contenu));

/**
 * Au quai, l'équipage n'est pas encore formé : une durée de voyage calculée avec lui
 * (des dizaines de jours quand le chef est seul) effraierait à tort, puisque les recrues
 * gagnées en route ne sont pas comptées. On ne l'affiche donc nulle part.
 */
const auQuai = (etat) => ['prologue', 'chef', 'quai'].includes(etat.ecran.type)
  || (etat.ecran.type === 'recrutement' && etat.enAttente[0]?.genre === 'quai');

/** Jours de voyage à montrer : 0 (rien à afficher) au quai et en fin de partie. */
const voyageAffiche = (etat, contenu) => (etat.fin || auQuai(etat) ? 0 : voyage(etat, contenu));

function etats(etat, contenu) {
  const marge = Math.max(0, etat.joursTotal - etat.jour + 1) - voyage(etat, contenu);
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
  // « Marge » seulement avec une vraie réserve : une fouille par île restante,
  // plus deux jours pour la météo et les rencontres (4 jours au minimum).
  const reserve = Math.max(4, etat.ilesTotal - etat.ilesAtteintes + 2);
  return { jours: auQuai(etat) ? 'ok' : niveau(marge >= reserve, marge >= 0), vivres, moral: niveau(moral >= 45, moral >= 30) };
}

function phraseJours(etat, contenu, niveau) {
  const restants = Math.max(0, etat.joursTotal - etat.jour + 1);
  // Partie finie : plus de conseil sur le temps restant.
  if (etat.fin) return etat.fin.victoire ? 'Refuge atteint' : 'La traversée est terminée';
  if (niveau === 'danger') return `${pluriel(restants, 'jour')} : il en faut environ ${voyage(etat, contenu)}`;
  const suite = niveau === 'juste' ? ' : ne traînez pas' : '';
  return `La mer recouvre tout dans ${pluriel(restants, 'jour')}${suite}`;
}

/** « Vous n'arriverez pas » : moins de soirs de repas que de jours jusqu'à la prochaine île. */
function alerteVivres(etat, contenu) {
  if (etat.fin || !etat.equipage.length || !['rapport', 'arrivee', 'bilanNuit', 'butin'].includes(etat.ecran.type)) return '';
  // Sur la dernière île avant la tempête, aucun repas n'est pris en route.
  if (etat.lieu === 'ile' && auBord(etat)) return '';
  const soirs = soirsDeVivres(etat, contenu);
  const jours = traversee(etat, contenu);
  return soirs < jours ? phraseDisette(soirs, jours) : '';
}

const phraseDisette = (soirs, jours) => `⚠ Avec ces rations, vous n'arriverez pas : ${pluriel(soirs, 'soir')} de repas pour environ ${pluriel(jours, 'jour')} de mer.`;

// --- Écrans ---

function planification(etat, contenu) {
  const ile = ileParId(contenu, etat.ileActuelle);
  const cible = ileParId(contenu, etat.destination);
  const orage = auBord(etat);
  const jours = traversee(etat, contenu);
  const soirs = soirsDeVivres(etat, contenu);
  const [min, max] = [ile.recolteMin, ile.recolteMax].map((t) => recolte(etat, contenu, t));
  const n = besoin(etat, contenu);
  const e = etats(etat, contenu);
  // Les deux bandeaux sont rédigés ensemble : ils ne doivent jamais se contredire.
  const total = voyage(etat, contenu);
  const marge = Math.max(0, etat.joursTotal - etat.jour + 1) - total;
  const fouilleUtile = (min + max) / 2 > n;
  const peutFouiller = fouilleUtile && marge >= 1;
  const traversee1 = `traversée : environ ${pluriel(jours, 'jour')}`;

  let nourriture = `Assez pour partir (${traversee1}).`;
  if (e.vivres === 'ok' && soirs >= 2 * jours) nourriture = 'Largement assez. Vous pouvez prendre la mer.';
  if (e.vivres === 'juste') {
    nourriture = 'Tout juste assez pour partir.';
    if (fouilleUtile && marge >= 4) nourriture += ' Une fouille serait plus sûre.';
  }
  if (e.vivres === 'danger') {
    // La fouille n'est conseillée que si elle rapporte plus que le repas et s'il reste du temps.
    let conseil = 'Fouillez avant de partir.';
    if (!peutFouiller) conseil = fouilleUtile ? 'Partez quand même.' : 'Fouiller ne suffira pas : partez.';
    nourriture = `${phraseDisette(soirs, jours)} ${conseil}`;
  }
  let temps = 'Vous avez de la marge.';
  if (e.jours === 'juste') {
    // Le verdict chiffre le voyage face au temps restant, sans compter les aléas.
    temps = `C'est juste : environ ${pluriel(total, 'jour')} de voyage, ${pluriel(total + marge, 'jour')} avant que l'eau recouvre tout.`;
    if (e.vivres === 'danger' && peutFouiller) temps += ' Une seule fouille, puis partez.';
  }
  if (e.jours === 'danger') temps = 'Vous êtes en retard : partez vite.';

  const libelleRecolte = ile.recolteMax >= 22 ? 'Récolte riche'
    : ile.recolteMax <= 12 ? 'Récolte pauvre' : 'Récolte moyenne';
  const libelleDanger = ile.danger === 0 ? 'Île paisible' : ile.danger <= 0.3 ? 'Un peu dangereuse' : 'Dangereuse';
  return {
    surtitre: `Jour ${etat.jour} · vous êtes sur une île`,
    titre: ile.nom,
    situation: [
      { cle: 'vivres', niveau: e.vivres, titre: 'Nourriture', detail: nourriture },
      { cle: 'jours', niveau: e.jours, titre: 'Temps', detail: temps },
    ],
    etiquettes: [
      { icone: 'vivres', texte: libelleRecolte, ton: 'neutre' },
      { icone: ile.danger ? 'attention' : 'ok', texte: libelleDanger, ton: ile.danger ? 'mauvais' : 'bon' },
    ],
    textes: [ile.description],
    replique: mouette(contenu, 'planification', decalage(etat) + etat.compteurs.explorations + etat.ilesAtteintes),
    actions: [
      action({ type: 'EXPLORER' }, 'Fouiller l\'île', {
        court: 'Fouiller', duree: '1 jour', prevu: { jours: -1 },
        sur: [effet('vivres', min === max ? `+${min} rations` : `+${min} à ${max} rations`, 'bon')],
        risques: ile.danger > 0 ? [{ chance: chances(ile.danger), effets: [effet('blesse', 'accident', 'mauvais')] }] : [],
      }),
      action({ type: 'TRAVERSER' }, 'Prendre la mer', orage ? {
        prevu: { jours: -1 }, duree: '1 jour', sur: [effet('attention', 'la grande tempête', 'mauvais')],
      } : {
        prevu: { jours: -jours, vivres: -Math.min(etat.vivres, n * jours) },
        duree: `environ ${pluriel(jours, 'jour')}`,
        sur: [
          effet('vivres', `environ −${pluriel(n * jours, 'ration')} en tout, soit ${n} par soir`, 'mauvais'),
          effet('refuge', `1 étape, jusqu'${vers(cible.nom)}`, 'bon'),
        ],
        risques: [{ chance: '', effets: [effet('', risqueDeMer(etat) ? 'noyade si tempête' : 'météo et rencontres')] }],
      }),
    ],
    rappel: orage ? rappelTempete(etat, contenu) : [],
  };
}

/** Sur la dernière île avant la tempête : les groupes à bord, et ceux qui manquent. */
function rappelTempete(etat, contenu) {
  const n = comptes(etat, contenu);
  const noms = (present) => contenu.tablees.filter((t) => (n[t.id] > 0) === present).map((t) => t.nom).join(', ');
  return [`La tempête arrive après cette île. À bord : ${noms(true) || 'personne'}.`,
    noms(false) ? `Personne en ${noms(false)}.` : ''].filter(Boolean);
}

const nomsDe = (etat, contenu, filtre) => etat.equipage.filter(filtre).map((m) => fiche(contenu, m.id).nom);
/** Des noms plutôt que des adjectifs : aucun accord à deviner. */
const etatDe = (m) => (m.estMalade && m.estBlesse ? 'Maladie et blessure' : m.estMalade ? 'Maladie' : m.estBlesse ? 'Blessure' : 'En forme');

/** Annonce du repas : le prélèvement exact, ou la disette dite comme telle. */
function annonceRepas(etat, contenu) {
  const n = besoin(etat, contenu);
  if (etat.repasOffert) return 'Repas du soir : offert par le chef';
  return etat.vivres >= n ? `Repas du soir : −${pluriel(n, 'ration')}`
    : `Repas du soir : il faut ${pluriel(n, 'ration')}, vous en avez ${etat.vivres}`;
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

/** Ce que la suite de la journée peut coûter, quel que soit le choix (météo : traversee.js). */
const risqueDeMer = (etat) => (etat.equipage.length > 1
  ? '⚠ Ensuite la route reprend : une tempête peut noyer 1 ou 2 personnes.' : '');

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
    f.noyade >= 0.12 ? 'se noie plus facilement' : f.noyade <= 0.05 ? 'bon nageur' : '',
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
      talentEffet: talentDe(etat, contenu, m.id),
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

// --- La grande tempête : tout ce qui est écrit vient de `issue()`, donc égale ce qui arrivera ---

const nomDuGroupe = (contenu, id) => contenu.tablees.find((t) => t.id === id)?.nom ?? '';

/** Un problème avec le nom de la personne à l'eau. */
function problemeLisible(etat, contenu, id) {
  const p = problemeParId(contenu, id);
  const victime = etat.tempete.victime ? fiche(contenu, etat.tempete.victime).nom : 'Quelqu\'un';
  const nommer = (t) => t.replaceAll('{victime}', victime);
  return {
    id, titre: nommer(p.titre), description: nommer(p.description), groupe: nomDuGroupe(contenu, p.groupe),
    groupeId: p.groupe, victime,
  };
}

/** La liste des 4 problèmes, à l'ouverture. */
function ouverture(etat, contenu) {
  return {
    titre: 'La grande tempête !',
    textes: ['4 problèmes. 1 personne pour chacun. Chacun n\'aide qu\'une fois.'],
    tempete: { phase: 'ouverture', problemes: etat.tempete.problemes.map((id) => problemeLisible(etat, contenu, id)) },
    actions: [action({ type: 'CONTINUER' }, 'Continuer')],
  };
}

/** Un problème : chaque personne, son résultat écrit, ou la raison pour laquelle elle reste à bord. */
function unProbleme(etat, contenu) {
  const { index, problemes } = etat.tempete;
  const p = problemeLisible(etat, contenu, problemes[index]);
  const apercuDe = (id) => {
    const r = issue(etat, contenu, p.id, id);
    return { niveau: NIVEAUX[r.niveau], cle: r.niveau, effet: enClair(r.effets, p.victime) };
  };
  const personnes = etat.equipage.map((m) => {
    const raison = indisponibilite(etat, contenu, m.id, p.id);
    return {
      id: m.id, nom: fiche(contenu, m.id).nom, groupe: tableeDe(contenu, m.id)?.nom ?? '', raison,
      ...(raison ? {} : apercuDe(m.id)),
    };
  // Le bon groupe d'abord, les personnes restées à bord à la fin.
  }).sort((a, b) => ordre(a) - ordre(b));
  return {
    surtitre: `Problème ${index + 1} sur ${problemes.length}`,
    titre: p.titre,
    textes: [p.description],
    art: `tempete:${p.id}`,
    tempete: {
      phase: 'probleme', personnes, aucun: apercuDe(null),
      consigne: `Qui envoyer ? Bon groupe : ${p.groupe}.`,
      gain: (comptes(etat, contenu)[p.groupeId] ?? 0) < 2 ? `Avec 2 ${p.groupe} à bord, vous gagnez un bonus.` : '',
    },
    actions: [...personnes.filter((x) => !x.raison).map((x) => action({ type: 'ENVOYER', id: x.id }, x.nom)),
      action({ type: 'ENVOYER', id: null }, 'N\'envoyer personne')],
  };
}

const ORDRE = ['gain', 'reussi', 'moitie'];
const ordre = (x) => (x.raison ? ORDRE.length : ORDRE.indexOf(x.cle));

/** Les quatre résultats, une fois la tempête passée. */
function bilanTempete(etat, contenu) {
  const resultats = etat.tempete.resultats.map((r) => ({
    titre: problemeLisible(etat, contenu, r.probleme).titre,
    qui: r.id ? fiche(contenu, r.id).nom : 'Personne', niveau: NIVEAUX[r.niveau], cle: r.niveau, effet: r.texte,
  }));
  return {
    titre: 'La tempête est passée',
    textes: [`${reussis(etat)} réussis sur ${resultats.length}. 1 jour de traversée.`],
    tempete: { phase: 'bilan', resultats },
    actions: [action({ type: 'CONTINUER' }, 'Continuer')],
  };
}

const ECRANS_TEMPETE = { ouverture, probleme: unProbleme, bilan: bilanTempete };

function butin(etat, contenu) {
  return {
    surtitre: 'La tempête est passée',
    titre: 'Choisissez une récompense',
    textes: [],
    actions: [
      action({ type: 'BUTIN', genre: 'medicaments' }, `${REGLES.butinMedicaments} médicaments`),
      action({ type: 'BUTIN', genre: 'recrue' }, '1 personne de plus', {
        indisponible: etat.equipage.length < REGLES.equipageMax && etat.pioche.length ? '' : 'Plus de place',
      }),
    ],
  };
}

/** Ce que le haut de l'écran dit de la tempête ; null une fois passée (ou partie finie). */
function vueOrage(etat, contenu) {
  if (!aVenir(etat) || etat.fin || etat.ecran.type === 'tempete') return null;
  const iles = Math.max(0, REGLES.etapeTempete - 1 - etat.ilesAtteintes);
  return {
    quand: iles ? `dans ${pluriel(iles, 'île')}` : 'après cette île',
    groupes: contenu.tablees.map((t) => ({
      nom: t.nom, phrase: t.tempete,
      aBord: etat.equipage.filter((m) => t.membres.includes(m.id)).map((m) => fiche(contenu, m.id).nom),
    })),
  };
}

/** Les quatre fanions : combien à bord, et la force du bonus. */
const vueTablees = (etat, contenu) => {
  const n = comptes(etat, contenu);
  const connus = new Set([...debloques(etat.profil, contenu), ...etat.equipage.map((m) => m.id)]);
  return contenu.tablees.map((t) => ({
    id: t.id, nom: t.nom, court: t.court, n: n[t.id], niveau: niveauDe(n[t.id]), effets: [...t.effets],
    tempete: t.tempete,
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
    effetAvant: n > 0 && n < NIVEAU_MAX ? t.effets[niveauDe(n) - 1] : '',
    tempete: t.tempete,
  };
}

/** « Qui monte ? » : un candidat par côté, avec ce que son groupe apporte. */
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
    textes: ['Son bonus dure toute la partie, même s\'il meurt.'],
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
      'Grande tempête à mi-chemin : 4 problèmes, pour au moins 3 groupes différents.',
    ].filter(Boolean),
    quai: {
      etat: `À bord ${n} · Rations ${etat.vivres} · Jours ${restants}`,
      reserve: `Rations pour ${pluriel(soirs, 'soir')}.`,
      // Pas d'estimation de trajet : on dit ce que change une personne de plus, dans les deux sens.
      attente: n === 1 ? 'Seul, le radeau avance à peine. Du monde en plus le fait aller plus vite.'
        : 'Plus de monde : radeau plus rapide, mais plus de repas à servir.',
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

/** Savoirs d'un profil, groupés par rang (menu et partie). */
export function vueSavoirs(profil, contenu) {
  const rangs = [...new Set(contenu.competences.map((c) => c.rang))];
  return {
    ouvert: profil.arbreOuvert,
    xpTotal: profil.xpTotal,
    xpDisponible: profil.xpDisponible,
    seuil: REGLES.xpOuverture,
    rangs: rangs.map((rang) => ({
      rang,
      savoirs: contenu.competences.filter((c) => c.rang === rang).map((c) => {
        const acquis = profil.competences[c.id];
        const niveau = acquis?.niveau ?? 0;
        const refus = refusApprentissage(profil, c);
        return {
          id: c.id, nom: c.nom, connu: Boolean(acquis?.decouverte), niveau, max: c.niveauMax,
          description: c.description, cout: niveau < c.niveauMax ? c.seuils[niveau] : null, refus,
        };
      }),
    })),
  };
}

/** Un conseil qui répond à la cause réelle de la défaite. */
function conseilDefaite(etat) {
  const c = etat.compteurs;
  if (etat.tempete.faite && reussis(etat) < 2) return 'Prenez au moins 3 groupes différents.';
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
  } else if (motif === 'population') {
    titre = 'Plus personne à bord';
    const morts = [['La faim a', c.famine], ['La maladie a', c.maladie], ['Les accidents et les noyades ont', c.accident]]
      .sort((a, b) => b[1] - a[1])[0];
    cause = `${morts[0]} emporté ${pluriel(morts[1], 'personne')}.`;
  }
  const conseil = victoire ? '' : conseilDefaite(etat);

  const chiffre = (nom, valeur) => ({ nom, valeur: String(valeur) });
  return {
    titre,
    fin: {
      victoire, cause, conseil, xp: etat.xpGagnee,
      debloques: etat.debloquesPartie.map((id) => `Débloqué : ${fiche(contenu, id).nom} !`),
      presentation: etat.debloquesPartie.length ? 'À votre prochaine attente au quai, cette personne se présente.' : '',
      // Emma à bord : la défaite se dit sobrement, sans réplique.
      sobre: !victoire && etat.equipage.some((m) => m.id === 'emma'), apprendre: etat.profil.arbreOuvert,
      chiffres: [
        chiffre('Survivants', survivants),
        chiffre('Étapes', `${etat.ilesAtteintes} sur ${etat.ilesTotal}`),
        chiffre('Jours joués', Math.min(etat.jour, etat.joursTotal)),
      ],
      detail: [
        chiffre('Rations restantes', etat.vivres), chiffre('Morts de faim', c.famine),
        chiffre('Morts de maladie', c.maladie), chiffre('Morts par noyade ou accident', c.accident),
        chiffre('Sacrifiés', c.sacrifies), chiffre('Recrues', c.recrues),
        chiffre('Décisions en mer', c.dilemmes), chiffre('Expérience gagnée', `+${etat.xpGagnee}`),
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
    ['accident', 'Morts par accident'], ['cannibalisme', 'Sacrifiés'],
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
    case 'recrutement':
      return recrutement(etat, contenu);
    case 'tempete':
      return ECRANS_TEMPETE[ecran.phase](etat, contenu);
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
        mer: risqueDeMer(etat),
        textes: [phrase],
        replique: mouette(contenu, 'apparition', decalage(etat) + etat.compteurs.apparitions),
        actions: [
          action({ type: 'APPROCHER' }, 'Aller voir', { note: 'Souvent des rations ou des compagnons à gagner. Parfois un risque. Vous verrez avant de choisir.' }),
          action({ type: 'IGNORER' }, 'Garder le cap', { note: 'Rien ne change.' }),
        ],
      };
    }
    case 'dilemme': {
      const d = dilemmeParId(contenu, ecran.id);
      const su = d.choix.map((_, i) => connue(etat.profil, d.id, i));
      return {
        surtitre: 'En mer · une décision',
        titre: d.titre,
        mer: risqueDeMer(etat),
        textes: [d.description],
        replique: d.replique ?? '',
        art: d.id,
        actions: d.choix.map((c, i) => action({ type: 'CHOISIR', choix: i }, c.libelle, {
          ...apercu(c, su[i]), court: d.courts?.[i] ?? c.libelle, prevu: variations(c, su[i]),
          indisponible: indisponible(etat, c), connu: su[i],
        })),
      };
    }
    case 'rapport': {
      const enMer = etat.lieu === 'mer';
      const cible = enMer && etat.destination ? ileParId(contenu, etat.destination) : null;
      return {
        surtitre: `Jour ${etat.jour} · soir`,
        titre: enMer ? 'Le soir en mer' : 'La fouille est finie',
        textes: cible ? [`Encore environ ${pluriel(estimation(etat, contenu, etat.milesRestants), 'jour')} jusqu'${vers(cible.nom)}.`] : [],
        ...resultats(etat, contenu),
        actions: [action({ type: 'CONTINUER' }, 'Passer la nuit', { note: repas })],
      };
    }
    case 'arrivee': {
      const ile = ileParId(contenu, ecran.ileId);
      return {
        surtitre: `Jour ${etat.jour} · soir`,
        titre: 'Terre !',
        textes: [`${ile.nom}. ${ile.texteArrivee}`],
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
  const moment = ['rapport', 'arrivee', 'soins', 'corps', 'sacrifices'].includes(etat.ecran.type) ? 'nuit' : 'jour';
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
      phraseJours: phraseJours(etat, contenu, e.jours),
      etapeTempete: aVenir(etat) ? REGLES.etapeTempete : -1,
      iles: etat.ilesAtteintes,
      ilesTotal: etat.ilesTotal,
      progresEtape: etat.lieu === 'mer' && destination
        ? Math.min(1, Math.max(0, 1 - etat.milesRestants / destination.distance)) : 0,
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
    },
    route: {
      destination: destination?.nom ?? '',
      traversee: destination && !etat.fin ? estimation(etat, contenu, etat.milesRestants) : 0,
      faites: etat.ilesAtteintes, restantes: etat.ilesTotal - etat.ilesAtteintes, total: etat.ilesTotal,
      voyage: voyageAffiche(etat, contenu),
      jours: Math.max(0, etat.joursTotal - etat.jour + 1),
    },
    orage: vueOrage(etat, contenu),
    jauges: fichesDesJauges(etat, contenu, { voyage: voyageAffiche(etat, contenu), libelleMoral: libelleMoral(moral) }),
    tablees: vueTablees(etat, contenu),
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
      // La carte qui annonce une tempête montre son ciel ; la marque part avec ses lignes.
      meteo: etat.ecran.type === 'tempete' || (etat.ecran.lignes ?? []).some((l) => l.meteo === 'tempete') ? 'tempete' : null,
    },
    ecran: {
      type: etat.ecran.type,
      surtitre: '', titre: '', textes: [], regles: [], etiquettes: [], situation: [], actions: [],
      changements: [], morts: [], arrivants: [], fin: null,
      lignes,
      deuils: [], soins: null, sacrifices: null, aSoigner: aSoigner(etat),
      grave: false, replique: '', art: null, victimes: [], pertes: 0, alerte: alerteVivres(etat, contenu),
      aides: (etat.ecran.nouveautes ?? []).map((cle) => contenu.textes.aides[cle]).filter(Boolean),
      ...contenuEcran(etat, contenu),
    },
    equipe: equipe(etat, contenu),
    tombes: tombes(etat, contenu),
    savoirs: vueSavoirs(etat.profil, contenu),
    journal: etat.journal.map(reformuler),
    phrases: contenu.textes.joursQuiPassent ?? [],
  };
}

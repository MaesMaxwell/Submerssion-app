/**
 * Calcule tout ce que l'interface affiche : l'interface ne recalcule aucune règle.
 * Contrat : design/specs/01-comprendre.md § 0.
 */
import { DIFFICULTES, REGLES } from './constantes.js';
import { fiche, inaptes, aUnTalent } from './equipage.js';
import { moralEquipe } from './moral.js';
import { ileParId, estimation } from './traversee.js';
import { recolte } from './exploration.js';
import { besoin, previsionSacrifices } from './famine.js';
import { soinsUtiles } from './maladie.js';
import { refusApprentissage } from './competences.js';
import { dilemmeParId, indisponible } from './dilemmes.js';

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
  vivres: ['vivre', 'vivres'], medicaments: ['médicament', 'médicaments'], outils: ['outil', 'outils'],
  armes: ['arme', 'armes'], artefacts: ['artefact', 'artefacts'],
};
const ICONES = {
  recrues: 'equipage', vivres: 'vivres', moral: 'moral', blesses: 'blesse', malades: 'blesse',
  morts: 'danger', risque: 'attention',
};
const NEFASTES = ['blesses', 'malades', 'morts', 'risque'];
/** À quoi sert chaque objet, rappelé à côté du gain. */
const USAGES = {
  outils: 'pour des fouilles plus riches', medicaments: 'pour soigner',
  armes: 'dernier recours facultatif en famine désespérée', artefacts: 'pour gagner de l\'expérience à la fin',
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
    if (NEFASTES.includes(cle)) return effet(icone, `${NOMS[cle][1]} possibles`, ton);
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

/** Sépare le sûr du risqué, selon la difficulté [ORIG]. */
function apercu(choix, affichage) {
  if (affichage === 'aucun') return { inconnu: true, sur: [], risques: [] };
  const chiffres = affichage === 'chiffres';
  const liste = (effets) => Object.entries(effets).map(([k, v]) => decrire(k, v, chiffres));
  const sur = liste(choix.effets);
  if (choix.inhumain) sur.push(effet('danger', 'acte inhumain : le moral chute', 'mauvais'));
  return {
    inconnu: false,
    sur: sur.length ? sur : [effet('ok', 'rien')],
    risques: choix.risques.map((r) => ({ chance: chiffres ? chances(r.p) : 'peut-être', effets: liste(r.effets) })),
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
function variations(choix, affichage) {
  if (affichage !== 'chiffres') return {};
  const exact = (v) => (Number.isFinite(v) ? v : 0);
  return { vivres: exact(choix.effets.vivres), moral: exact(choix.effets.moral), equipage: exact(choix.effets.recrues) };
}

// --- Indicateurs ---

const distanceMoyenne = (contenu) => contenu.iles.reduce((s, i) => s + i.distance, 0) / contenu.iles.length;

/** Jours nécessaires pour finir le voyage, traversée en cours comprise. */
function voyage(etat, contenu) {
  const restantes = etat.ilesTotal - etat.ilesAtteintes;
  if (restantes <= 0) return 0;
  const prochaine = etat.destination ? etat.milesRestants : distanceMoyenne(contenu);
  return estimation(etat, contenu, prochaine + distanceMoyenne(contenu) * (restantes - 1));
}

/** Jours de la prochaine traversée. */
const traversee = (etat, contenu) => estimation(etat, contenu, etat.destination ? etat.milesRestants : distanceMoyenne(contenu));

const soirsDeVivres = (etat, contenu) => Math.floor(etat.vivres / besoin(etat, contenu));

function etats(etat, contenu) {
  const marge = Math.max(0, etat.joursTotal - etat.jour + 1) - voyage(etat, contenu);
  const soirs = soirsDeVivres(etat, contenu);
  const moral = moralEquipe(etat);
  const niveau = (ok, juste) => (ok ? 'ok' : juste ? 'juste' : 'danger');
  let vivres;
  if (etat.lieu === 'mer') vivres = niveau(soirs >= 3, soirs >= 1);
  else {
    const reste = soirs - traversee(etat, contenu);
    vivres = niveau(reste >= 1, reste === 0);
  }
  // « Marge » seulement avec une vraie réserve : une fouille par île restante,
  // plus deux jours pour la météo et les rencontres (4 jours au minimum).
  const reserve = Math.max(4, etat.ilesTotal - etat.ilesAtteintes + 2);
  return { jours: niveau(marge >= reserve, marge >= 0), vivres, moral: niveau(moral >= 45, moral >= 30) };
}

function phraseJours(etat, contenu, niveau) {
  const restants = Math.max(0, etat.joursTotal - etat.jour + 1);
  // Partie finie : plus de conseil sur le temps restant.
  if (etat.fin) return etat.fin.victoire ? 'Refuge atteint' : 'La traversée est terminée';
  if (niveau === 'danger') return `${pluriel(restants, 'jour')} : il en faut environ ${voyage(etat, contenu)}`;
  const suite = niveau === 'juste' ? ' : ne traînez pas' : '';
  return `La mer recouvre tout dans ${pluriel(restants, 'jour')}${suite}`;
}

// --- Écrans ---

function planification(etat, contenu) {
  const ile = ileParId(contenu, etat.ileActuelle);
  const cible = ileParId(contenu, etat.destination);
  const jours = estimation(etat, contenu, etat.milesRestants);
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
    nourriture = `Il manque de quoi manger pendant ${pluriel(jours - soirs, 'jour')}. ${conseil}`;
  }
  let temps = 'Vous avez de la marge.';
  if (e.jours === 'juste') {
    // Le verdict chiffre le voyage face au temps restant, sans compter les aléas.
    temps = `C'est juste : environ ${pluriel(total, 'jour')} de voyage, ${pluriel(total + marge, 'jour')} avant la submersion.`;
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
        sur: [effet('vivres', min === max ? `+${min} vivres` : `+${min} à ${max} vivres`, 'bon')],
        risques: ile.danger > 0 ? [{ chance: chances(ile.danger), effets: [effet('blesse', 'accident', 'mauvais')] }] : [],
      }),
      action({ type: 'TRAVERSER' }, 'Prendre la mer', {
        prevu: { jours: -jours, vivres: -Math.min(etat.vivres, n * jours) },
        duree: `environ ${pluriel(jours, 'jour')}`,
        sur: [
          effet('vivres', `−${pluriel(n * jours, 'vivre')} environ`, 'mauvais'),
          effet('refuge', `1 étape, jusqu'${vers(cible.nom)}`, 'bon'),
        ],
        risques: [{ chance: '', effets: [effet('', 'météo et rencontres')] }],
      }),
    ],
  };
}

const nomsDe = (etat, contenu, filtre) => etat.equipage.filter(filtre).map((m) => fiche(contenu, m.id).nom);
/** Des noms plutôt que des adjectifs : aucun accord à deviner. */
const etatDe = (m) => (m.estMalade && m.estBlesse ? 'Maladie et blessure' : m.estMalade ? 'Maladie' : m.estBlesse ? 'Blessure' : 'En forme');

/** Annonce du repas : le prélèvement exact, ou la disette dite comme telle. */
function annonceRepas(etat, contenu) {
  const n = besoin(etat, contenu);
  return etat.vivres >= n ? `Repas du soir : −${pluriel(n, 'vivre')}`
    : `Repas du soir : il faut ${pluriel(n, 'vivre')}, vous en avez ${etat.vivres}`;
}

/** Ceux à soigner, et le chemin pour le faire (ou quoi attendre sans médicament). */
function aSoigner(etat) {
  const n = inaptes(etat);
  if (!n || !['planification', 'rapport', 'arrivee', 'bilanNuit'].includes(etat.ecran.type)) return null;
  const qui = `${pluriel(n, 'personne')} à soigner`;
  const meds = etat.inventaire.medicaments;
  return meds > 0
    ? { texte: `${qui}. Médicaments : ${meds}.`, bouton: true }
    : { texte: `${qui}, aucun médicament. On peut guérir seul ; remèdes en mer et sur les îles.`, bouton: false };
}

/** Soins du soir : une ligne par blessé ou malade, puis la nuit. */
function soins(etat, contenu) {
  const meds = etat.inventaire.medicaments;
  const soigne = (etat.ecran.lignes ?? []).some((l) => /va mieux|assainissez/.test(l.texte));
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

/** Deux choix de même poids, sans conseil ni mise en scène. */
function corps(etat, contenu) {
  const n = etat.nuit?.corps ?? 0;
  const manque = besoin(etat, contenu) - etat.vivres;
  return {
    grave: true,
    titre: 'La faim',
    textes: [`Il manque ${pluriel(manque, 'vivre')} pour ce soir. ${n > 1 ? `${n} personnes sont mortes` : 'Une personne est morte'} de maladie cette nuit.`],
    actions: [
      action({ type: 'CORPS', accepter: false }, n > 1 ? 'Leur donner une sépulture en mer' : 'Lui donner une sépulture en mer',
        { court: 'Sépulture en mer', sur: [effet('moral', 'moral en hausse', 'bon')] }),
      action({ type: 'CORPS', accepter: true }, n > 1 ? 'Manger les corps' : 'Manger le corps', {
        sur: [effet('vivres', `+${pluriel(REGLES.vivresParCorps * n, 'vivre')}`, 'bon'),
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
    textes: [`Il manque ${pluriel(manque, 'vivre')}. Des armes sont à bord et plus personne n'a d'espoir.`,
      'Vous pouvez tuer des membres de l\'équipage pour nourrir les autres. C\'est irréversible.'],
    sacrifices: previsionSacrifices(etat, contenu),
    actions: [],
  };
}

/**
 * Tout ce qui, chez une personne, change quelque chose au jeu (equipage.js) :
 * appétit, travail, santé, risques et caractère.
 */
function particularites(f, t) {
  const part = Math.round(f.consommation * (f.age === 'enfant' ? 0.7 : 1) * 100) / 100;
  const travail = f.efficacite * ({ enfant: 0.6, jeune: 1.1, adulte: 1.2, vieux: 0.9 }[f.age] ?? 1);
  return [
    part !== 1 ? `mange ${part > 1 ? 'plus' : 'moins'} (${String(part).replace('.', ',')} part)` : '',
    travail < 0.85 ? 'travaille peu' : travail > 1.3 ? 'gros travailleur' : '',
    f.maladie >= 0.15 ? 'souvent malade' : f.maladie <= 0.05 ? 'rarement malade' : '',
    f.noyade >= 0.12 ? 'se noie plus facilement' : f.noyade <= 0.05 ? 'bon nageur' : '',
    f.accident >= 0.1 ? 'sujet aux accidents' : f.accident <= 0.03 ? 'rarement accidenté' : '',
    f.age === 'vieux' || f.age === 'enfant' ? `${f.age === 'vieux' ? 'âge avancé' : 'enfant'} : plus exposé au danger` : '',
    ['A', 'S', 'SS'].includes(f.rang) ? 'aguerri : moins exposé au danger' : '',
    t.optimisme > 0.7 ? 'le moral remonte vite' : t.optimisme < 0.3 ? 'le moral remonte lentement' : '',
    t.sociabilite > 0.7 || t.loyaute > 0.8 ? 'sa mort pèserait plus lourd' : '',
  ].filter(Boolean).join(' · ');
}

/** Une ligne par personne, dans l'ordre d'embarquement : la liste ne bouge pas après un soin. */
function equipe(etat, contenu) {
  const effets = {
    Navigateur: 'le radeau va 10 % plus vite', Marin: 'une noyade de moins pendant les tempêtes',
    Medecin: 'deux fois moins de morts de maladie et d\'infection', Explorateur: 'fouilles plus riches et plus sûres',
    Cuisinier: 'on mange 15 % de moins', Pecheur: '2 vivres de plus par jour en mer',
    Ingenieur: 'les outils comptent double, la météo freine moins', Survivant: 'en famine, un mort de moins',
    Diplomate: 'le moral baisse moins',
  };
  const noms = { Medecin: 'Médecin', Pecheur: 'Pêcheur', Ingenieur: 'Ingénieur' };
  const traits = (t) => [
    t.optimisme > 0.7 ? 'optimiste' : t.optimisme < 0.3 ? 'pessimiste' : '',
    t.courage > 0.7 ? 'brave' : '', t.loyaute > 0.8 ? 'fidèle' : '',
    t.sociabilite > 0.7 ? 'sociable' : t.sociabilite < 0.3 ? 'solitaire' : '',
  ].filter(Boolean).join(', ') || 'calme';
  const finie = Boolean(etat.fin);
  return etat.equipage.map((m) => {
    const f = fiche(contenu, m.id);
    const malade = m.estBlesse || m.estMalade;
    let raisonMoral = '';
    if (etat.encouragementUtilise) raisonMoral = 'Déjà encouragé quelqu\'un aujourd\'hui';
    else if (m.moral >= REGLES.seuilEncouragement) raisonMoral = 'Moral déjà bon';
    return {
      id: m.id,
      nom: f.nom,
      enfant: f.age === 'enfant',
      rang: f.rang,
      motRecrue: contenu.textes.motsRecrues?.[m.id] ?? '',
      talent: aUnTalent(f) ? noms[f.talent] ?? f.talent : '',
      talentEffet: aUnTalent(f) ? `${noms[f.talent] ?? f.talent} : ${effets[f.talent]}.` : 'Pas de talent particulier.',
      particularites: particularites(f, m.traits),
      etat: etatDe(m),
      inapte: malade,
      moral: m.moral,
      traits: traits(m.traits),
      souvenirs: m.souvenirs.slice(-3).reverse(),
      encourager: { possible: !finie && !raisonMoral, raison: raisonMoral },
      soigner: malade ? {
        possible: !finie && etat.inventaire.medicaments > 0,
        raison: etat.inventaire.medicaments > 0 ? '' : 'Aucun médicament',
      } : null,
    };
  });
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
  if (etat.fin.motif === 'submersion') {
    if (c.explorations >= 2 * Math.max(1, etat.ilesAtteintes)) {
      return `Vous avez fouillé ${c.explorations} fois et le temps a manqué. Dès que la ligne Nourriture est verte, prenez la mer.`;
    }
    return inaptes(etat)
      ? 'Le temps a manqué. Soignez les blessés et les malades : ils ralentissent le radeau.'
      : 'Le temps a manqué. Prenez la mer dès que vos vivres couvrent la traversée.';
  }
  // Plus personne à bord : la cause qui a tué le plus.
  if (c.maladie > Math.max(c.famine, c.accident)) {
    return 'Soignez les malades le soir même, et gardez des médicaments d\'avance.';
  }
  if (c.famine >= c.accident) return 'Fouillez quand vos vivres durent moins longtemps que la traversée.';
  const noyes = Object.values(etat.causes).filter((x) => x === 'noyade').length;
  return 2 * noyes > c.accident
    ? 'Les tempêtes noient les petits équipages. Recueillez des naufragés quand vous le pouvez.'
    : 'Les îles dangereuses coûtent des vies. Parfois, mieux vaut partir.';
}

/** Une raison principale et un seul conseil. */
function fin(etat) {
  const c = etat.compteurs;
  const { victoire, motif } = etat.fin;
  const reste = etat.ilesTotal - etat.ilesAtteintes;
  const survivants = etat.equipage.length;
  let titre = 'La mer a tout recouvert';
  let cause = `Vos ${etat.joursTotal} jours sont écoulés à ${pluriel(reste, 'étape')} du refuge.`;
  if (victoire) {
    // Même compte que la jauge « jours restants » au moment d'accoster.
    const restants = etat.joursTotal - etat.jour + 1;
    titre = 'Le refuge !';
    cause = `Vous sauvez ${pluriel(survivants, 'personne')}, ${restants > 1 ? `avec encore ${pluriel(restants, 'jour')} devant vous` : 'le tout dernier jour'}.`;
  } else if (motif === 'population') {
    titre = 'Plus personne à bord';
    const morts = [['La faim a', c.famine], ['La maladie a', c.maladie], ['Les accidents et les noyades ont', c.accident]]
      .sort((a, b) => b[1] - a[1])[0];
    cause = `${morts[0]} emporté ${pluriel(morts[1], 'personne')}.`;
  }

  let conseil;
  if (victoire) conseil = etat.difficulte === 'difficile' ? '' : 'Essayez la difficulté suivante.';
  else conseil = conseilDefaite(etat);

  const chiffre = (nom, valeur) => ({ nom, valeur: String(valeur) });
  return {
    titre,
    fin: {
      victoire, cause, conseil, xp: etat.xpGagnee, apprendre: etat.profil.arbreOuvert,
      chiffres: [
        chiffre('Survivants', survivants),
        chiffre('Étapes', `${etat.ilesAtteintes} sur ${etat.ilesTotal}`),
        chiffre('Jours joués', Math.min(etat.jour, etat.joursTotal)),
      ],
      detail: [
        chiffre('Vivres restants', etat.vivres), chiffre('Morts de faim', c.famine),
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
  const pertes = (etat.ecran.lignes ?? []).reduce((s, l) => s + Number(/Vivres (?:perdus|en moins) : (\d+)/.exec(l.texte)?.[1] ?? 0), 0);
  return {
    pertes,
    deuils: causes.map(([cle, titre]) => ({ titre, noms: noms((b.morts ?? []).filter((id) => etat.causes?.[id] === cle)) }))
      .filter((d) => d.noms.length),
    changements: [
      ...cas('vivres', etat.vivres), ...cas('equipage', etat.equipage.length), ...cas('moral', moralEquipe(etat)),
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
        textes: [`${contenu.textes.prologue} Votre radeau part avec ${pluriel(etat.equipage.length, 'personne')}.`],
        regles: [
          { icone: 'refuge', titre: 'Atteignez le refuge.', detail: `${etat.ilesTotal} étapes en mer, avant la fin des ${etat.joursTotal} jours.` },
          { icone: 'vivres', titre: 'Chaque soir, on mange.', detail: `Environ ${pluriel(n, 'vivre')} par soir. Sans vivres, des gens meurent.` },
          { icone: 'jours', titre: 'Sur une île, choisissez.', detail: 'Fouiller rapporte des vivres mais coûte un jour. Prendre la mer vous rapproche du refuge.' },
        ],
        replique: mouette(contenu, 'prologue', 0),
        actions: [action({ type: 'CONTINUER' }, 'Larguer les amarres')],
      };
    case 'planification':
      return planification(etat, contenu);
    case 'soins':
      return soins(etat, contenu);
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
          action({ type: 'APPROCHER' }, 'Aller voir', { note: 'Souvent des vivres ou des compagnons à gagner. Parfois un risque. Vous verrez avant de choisir.' }),
          action({ type: 'IGNORER' }, 'Garder le cap', { note: 'Rien ne change.' }),
        ],
      };
    }
    case 'dilemme': {
      const d = dilemmeParId(contenu, ecran.id);
      const { affichage } = DIFFICULTES[etat.difficulte];
      return {
        surtitre: 'En mer · une décision',
        titre: d.titre,
        textes: [d.description],
        replique: d.replique ?? '',
        art: d.id,
        actions: d.choix.map((c, i) => action({ type: 'CHOISIR', choix: i }, c.libelle,
          {
          ...apercu(c, affichage), court: d.courts?.[i] ?? c.libelle, prevu: variations(c, affichage),
          indisponible: indisponible(etat, c),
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
      return fin(etat);
  }
}

/** Vue complète de la partie. */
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
      voyage: etat.fin ? 0 : voyage(etat, contenu),
      jours: Math.max(0, etat.joursTotal - etat.jour + 1),
    },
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
      ileNom: etat.lieu === 'ile' ? ileParId(contenu, etat.ileActuelle)?.nom ?? '' : '',
      destination: destination ? { id: destination.id, nom: destination.nom, decor: destination.decor ?? 'rocher' } : null,
      passagers: etat.equipage.map((m) => m.id),
    },
    ecran: {
      type: etat.ecran.type,
      surtitre: '', titre: '', textes: [], regles: [], etiquettes: [], situation: [], actions: [],
      changements: [], morts: [], arrivants: [], fin: null,
      lignes,
      deuils: [], soins: null, sacrifices: null, aSoigner: aSoigner(etat),
      grave: false, replique: '', art: null, victimes: [], pertes: 0,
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

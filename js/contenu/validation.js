/**
 * Validation du contenu au démarrage (fail fast). Chaque erreur nomme le
 * fichier et l'élément fautif.
 */
import { ok, echec } from '../commun/resultat.js';
import { logErreur } from '../commun/journal.js';
import { DEPART, REGLES } from '../moteur/constantes.js';

export const CLES_EFFETS = ['recrues', 'morts', 'blesses', 'malades', 'vivres', 'moral', 'risque',
  'medicaments', 'outils', 'armes', 'artefacts'];
const MINIMUMS = {
  equipiers: 19, iles: 14, refuges: 2, dilemmes: 24, evenementsEquipe: 16, arbres: 5,
};
const MAX_DESCRIPTION = 220;
const MAX_BOUTON = 45;
const MAX_COURT = 18;
const EPITAPHES = ['noyade', 'enlevement', 'accident', 'maladie', 'famine', 'cannibalisme', 'enfant'];
const AGES = ['enfant', 'jeune', 'adulte', 'vieux'];
const RANGS = ['D', 'C', 'B', 'A', 'S', 'SS'];
const TALENTS = ['Marin', 'Navigateur', 'Medecin', 'Explorateur', 'Cuisinier', 'Pecheur', 'Ingenieur',
  'Survivant', 'Diplomate'];
// Les types sans pas de calcul sont traités à part par le moteur.
const TONS = ['bon', 'mauvais', 'neutre'];
export const DECORS = ['douane', 'banc', 'clocher', 'vergers', 'port', 'rocher', 'serres', 'refuge', 'phare', 'moulin', 'viaduc',
  'eoliennes', 'carriere', 'chateau', 'stade', 'observatoire', 'cretes'];
export const IMAGES = ['personne', 'epave', 'barque', 'canot', 'troc', 'poissons', 'radeau', 'fumee', 'tonneau', 'bord', 'oiseaux',
  'voile', 'maison', 'animal', 'statue'];
// Clés que le moteur lit : une clé absente afficherait « undefined » en pleine partie.
const TEXTES_REQUIS = { meteo: ['tempete', 'vents', 'brouillard', 'calme'], fins: ['victoire', 'population', 'submersion', 'naufrage'],
  soir: ['titre', 'question', 'dormir'],
  combos: ['allume', 'eteint', 'titre', 'regle', 'avancee', 'manque', 'ouAutre', 'etat'] };
// Textes du radeau, de l'alerte en mer et du naufrage (chemins dans `textes`) : le moteur les lit en pleine partie.
const CHEMINS_REQUIS = [
  ...['mission', 'tempete', 'usure'].map((c) => `radeau.perte.${c}`),
  'radeau.repere', 'radeau.atelier.choix', 'radeau.atelier.fait', 'radeau.reparer.bouton', 'radeau.reparer.fait',
  'radeau.panneau.titre',
  ...['1', '2'].flatMap((n) => [`fuite.surtitre.${n}`, `fuite.soirs.${n}`]),
  'fuite.titre', 'fuite.outil.bouton', 'fuite.outil.precision', 'fuite.outil.fait', 'fuite.bricoleur.bouton',
  'fuite.bricoleur.precision', 'fuite.bricoleur.fait', 'fuite.bricoleur.rate', 'fuite.rien', 'fuite.continuer',
  'fuite.impossible', 'fuite.rester',
  'naufrage.titre', 'naufrage.cause', 'naufrage.conseil',
  'majArbres',
];
const LISTES_REQUISES = {
  morts: ['famine', 'maladie', 'noyade', 'enlevement', 'accident', 'cannibalisme'],
  repliques: ['recrue', 'ileDure', 'ileDouce', 'penurie'],
};
const OBJETS = ['medicaments', 'outils', 'armes', 'artefacts'];

const estTexte = (v) => typeof v === 'string' && v.trim() !== '';
const estNombre = (v) => typeof v === 'number' && Number.isFinite(v);
const estProba = (v) => estNombre(v) && v >= 0 && v <= 1;
const estObjet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Contrôle un dictionnaire d'effets : clés connues, entier ou [min, max] ordonné. */
function effets(valeur, signaler) {
  if (!estObjet(valeur)) return signaler('effets absents');
  for (const [cle, v] of Object.entries(valeur)) {
    if (!CLES_EFFETS.includes(cle)) signaler(`clé d'effet inconnue « ${cle} »`);
    else if (Array.isArray(v)) {
      if (v.length !== 2 || !v.every(estNombre) || v[0] > v[1]) signaler(`intervalle invalide pour « ${cle} » (min ≤ max)`);
    } else if (!estNombre(v)) signaler(`valeur invalide pour « ${cle} »`);
  }
  return undefined;
}

function textesRequis(element, champs, signaler) {
  for (const champ of champs) if (!estTexte(element[champ])) signaler(`champ « ${champ} » manquant`);
}

function longueur(texte, max, nom, signaler) {
  if (typeof texte === 'string' && texte.length > max) signaler(`${nom} trop long (${texte.length} > ${max})`);
}

function verifierEquipier(e, signaler) {
  textesRequis(e, ['nom', 'talent'], signaler);
  if (estTexte(e.talent) && !TALENTS.includes(e.talent)) signaler('talent inconnu');
  if (!AGES.includes(e.age)) signaler('âge inconnu');
  if (!RANGS.includes(e.rang)) signaler('rang inconnu');
  if (!estNombre(e.efficacite) || !estNombre(e.consommation)) signaler('efficacité ou consommation manquante');
  for (const champ of ['apparition', 'maladie', 'noyade', 'accident']) {
    if (!estProba(e[champ])) signaler(`probabilité « ${champ} » hors de [0;1]`);
  }
}

function verifierIle(ile, signaler, idsEvenements) {
  textesRequis(ile, ['nom', 'description', 'texteArrivee', 'texteMeteo'], signaler);
  longueur(ile.description, MAX_DESCRIPTION, 'description', signaler);
  if (ile.decor !== undefined && !DECORS.includes(ile.decor)) signaler('décor inconnu');
  if (!estNombre(ile.distance) || ile.distance <= 0) signaler('distance invalide');
  if (!estNombre(ile.recolteMin) || !estNombre(ile.recolteMax) || ile.recolteMin > ile.recolteMax) {
    signaler('récolte invalide (min ≤ max)');
  }
  if (!estProba(ile.danger)) signaler('danger hors de [0;1]');
  if (!estNombre(ile.effetMeteo) || ile.effetMeteo < -0.2 || ile.effetMeteo > 0.3) signaler('effetMeteo hors de [-0.2;0.3]');
  if (!Array.isArray(ile.evenements)) return signaler('liste « evenements » manquante');
  for (const ev of ile.evenements) {
    const s = (m) => signaler(`événement « ${ev?.id} » : ${m}`);
    if (!estObjet(ev)) { s('invalide'); continue; }
    textesRequis(ev, ['id', 'titre', 'description'], s);
    longueur(ev.description, MAX_DESCRIPTION, 'description', s);
    if (idsEvenements.has(ev.id)) s('identifiant en double');
    idsEvenements.add(ev.id);
    if (!TONS.includes(ev.ton)) s('ton inconnu');
    if (!estNombre(ev.poids) || ev.poids <= 0) s('poids invalide');
    effets(ev.effets, s);
  }
  return undefined;
}

function verifierDilemme(d, signaler) {
  textesRequis(d, ['titre', 'description'], signaler);
  longueur(d.description, MAX_DESCRIPTION, 'description', signaler);
  if (d.image !== undefined && !IMAGES.includes(d.image)) signaler('image inconnue');
  if (!Array.isArray(d.courts) || d.courts.length !== 2 || !d.courts.every(estTexte)) signaler('« courts » : deux verbes attendus');
  else d.courts.forEach((v) => longueur(v, MAX_COURT, 'verbe court', signaler));
  if (!Array.isArray(d.choix) || d.choix.length !== 2) return signaler('il faut exactement deux choix');
  d.choix.forEach((c, i) => {
    const s = (m) => signaler(`choix ${i + 1} : ${m}`);
    if (!estObjet(c)) return s('invalide');
    textesRequis(c, ['libelle'], s);
    longueur(c.libelle, MAX_BOUTON, 'bouton', s);
    effets(c.effets, s);
    if (!Array.isArray(c.risques)) return s('liste « risques » manquante');
    for (const r of c.risques) {
      if (!estObjet(r)) { s('risque invalide'); continue; }
      if (!estProba(r.p)) s('probabilité de risque hors de [0;1]');
      if (!estTexte(r.texte)) s('texte de risque manquant');
      effets(r.effets, s);
    }
    return undefined;
  });
  return undefined;
}

function verifierEvenementEquipe(ev, signaler) {
  textesRequis(ev, ['titre', 'description'], signaler);
  longueur(ev.description, MAX_DESCRIPTION, 'description', signaler);
  if (!TONS.includes(ev.ton)) signaler('ton inconnu');
  if (!estNombre(ev.poids) || ev.poids <= 0) signaler('poids invalide');
  const si = ev.si ?? {};
  if (si.objet !== undefined && !OBJETS.includes(si.objet)) signaler('objet de condition inconnu');
  if (si.lieu !== undefined && !['ile', 'mer'].includes(si.lieu)) signaler('lieu de condition inconnu');
  effets(ev.effets, signaler);
}

/** Un arbre : 8 nœuds, chacun avec son effet, son prix et des prérequis pris dans le même arbre. */
function verifierArbre(a, signaler) {
  textesRequis(a, ['nom'], signaler);
  if (!Array.isArray(a.noeuds) || a.noeuds.length !== 8) return signaler('il faut 8 compétences');
  const ids = new Set(a.noeuds.map((n) => n?.id));
  if (ids.size !== a.noeuds.length) signaler('compétence en double');
  for (const n of a.noeuds) {
    if (!estObjet(n)) { signaler('compétence invalide'); continue; }
    textesRequis(n, ['id', 'nom', 'effet', 'cle', 'logo'], (m) => signaler(`${n.id} : ${m}`));
    if (!estNombre(n.prix) || n.prix <= 0) signaler(`${n.id} : prix invalide`);
    if (!Array.isArray(n.apres) || !n.apres.every((x) => ids.has(x) && x !== n.id)) signaler(`${n.id} : prérequis inconnu`);
  }
  return undefined;
}

/** Contrôle les réglages du jeu ; renvoie la liste des fautes. */
export function erreursReglages(depart = DEPART, regles = REGLES) {
  const erreurs = [];
  const signaler = (m) => erreurs.push(`constantes.js : ${m}`);
  const numerique = (v) => (estObjet(v) || Array.isArray(v) ? Object.values(v).every(numerique) : estNombre(v));
  for (const [cle, v] of Object.entries(regles ?? {})) if (!numerique(v)) signaler(`REGLES.${cle} invalide`);
  if (!estObjet(depart)) return [...erreurs, 'constantes.js : DEPART absent'];
  for (const cle of ['vivres', 'medicaments', 'outils']) {
    if (!estNombre(depart[cle]) || depart[cle] < 0) signaler(`DEPART.${cle} invalide`);
  }
  if (!Number.isInteger(depart.jours) || depart.jours < 1) signaler('DEPART.jours invalide');
  if (!estProba(depart.risque)) signaler('DEPART.risque invalide');
  return erreurs;
}

/** Quatre tablées, et chaque équipier dans une seule. */
function verifierTablees(tablees, equipiers, erreurs) {
  const signaler = (m) => erreurs.push(`tablees.js : ${m}`);
  if (!Array.isArray(tablees) || tablees.length !== 4) return signaler('quatre tablées attendues');
  const places = [];
  for (const t of tablees) {
    const s = (m) => signaler(`« ${t?.id} » : ${m}`);
    if (!estObjet(t)) { s('invalide'); continue; }
    textesRequis(t, ['id', 'nom', 'court', 'de'], s);
    if (!Array.isArray(t.effets) || t.effets.length !== 3 || !t.effets.every(estTexte)) s('trois effets attendus');
    if (!Array.isArray(t.membres) || t.membres.length < 4) s('au moins quatre membres');
    else places.push(...t.membres);
  }
  for (const e of Array.isArray(equipiers) ? equipiers : []) {
    if (places.filter((id) => id === e?.id).length !== 1) signaler(`« ${e?.id} » doit être dans une et une seule tablée`);
  }
  const ids = new Set((Array.isArray(equipiers) ? equipiers : []).map((e) => e?.id));
  for (const id of places) if (!ids.has(id)) signaler(`membre inconnu « ${id} »`);
  return undefined;
}

/** Les combos : deux groupes différents et connus, textes, effet d'une liste fermée. */
function verifierCombos(combos, tablees, erreurs) {
  const signaler = (m) => erreurs.push(`combos.js : ${m}`);
  if (!Array.isArray(combos) || !combos.length) return signaler('aucun combo');
  const groupes = new Set((Array.isArray(tablees) ? tablees : []).map((t) => t?.id));
  for (const c of combos) {
    const s = (m) => signaler(`« ${c?.id} » : ${m}`);
    if (!estObjet(c)) { s('invalide'); continue; }
    textesRequis(c, ['id', 'nom', 'raison', 'texte'], s);
    if (!Array.isArray(c.groupes) || c.groupes.length !== 2 || c.groupes[0] === c.groupes[1]
      || !c.groupes.every((g) => groupes.has(g))) s('deux groupes connus et différents attendus');
    if (!['peche', 'vitesse', 'fouille', 'eclair', 'recrue', 'soins'].includes(c.cle)) s('effet inconnu');
    if (!(Number.isFinite(c.valeur) && c.valeur > 0)) s('valeur invalide');
  }
  return undefined;
}

/** Les activités du soir : groupes connus, textes, chance entre 0 et 1, un texte d'échec si elle peut rater. */
function verifierActivites(activites, tablees, objets, erreurs) {
  const signaler = (m) => erreurs.push(`activites.js : ${m}`);
  if (!Array.isArray(activites) || !activites.length) return signaler('aucune activité');
  const groupes = new Set((Array.isArray(tablees) ? tablees : []).map((t) => t?.id));
  const connus = new Set((Array.isArray(objets) ? objets : []).map((o) => o?.id));
  for (const a of activites) {
    const s = (m) => signaler(`« ${a?.id} » : ${m}`);
    if (!estObjet(a)) { s('invalide'); continue; }
    textesRequis(a, ['id', 'titre', 'texte', 'reussi'], s);
    if (!Array.isArray(a.groupes) || !a.groupes.length || !a.groupes.every((g) => groupes.has(g))) s('groupes inconnus');
    if (!(estProba(a.p) && a.p > 0)) s('chance invalide');
    else if (a.p < 1 && !estTexte(a.echec)) s('texte d\'échec manquant');
    if (!estObjet(a.gain)) s('gain absent');
    if (a.blessure !== undefined && !(estProba(a.blessure) && estTexte(a.blesse))) s('blessure invalide');
    for (const o of [a.sansObjet, a.gain?.objet]) if (o !== undefined && !connus.has(o)) s('objet inconnu');
  }
  return undefined;
}

const EFFETS_EPREUVE = ['jours', 'vivres', 'moral', 'blesses', 'malades', 'medicaments', 'outils', 'armes', 'artefacts', 'vent', 'disparu'];
const DISPARU = ['noyade', 'enlevement'];
export const MESURES = ['parties', 'tempetesAtteintes', 'tempetesPassees', 'fouilles', 'meilleureTempete', 'victoires', 'chefsGagnants'];

/** Les épreuves : la tempête (8 missions au moins) et les autres (4) ; groupes, objets et effets connus. */
function verifierEpreuves(liste, tablees, objets, erreurs) {
  if (!Array.isArray(objets) || !objets.length) return erreurs.push('objets.js : liste attendue');
  const connus = new Set(objets.map((o) => o?.id));
  for (const o of objets) {
    for (const champ of ['id', 'nom', 'texte', 'texteAvant']) if (!estTexte(o?.[champ])) erreurs.push(`objets.js : « ${o?.id} » : champ « ${champ} » manquant`);
  }
  if (!Array.isArray(liste) || !liste.some((e) => e?.id === 'tempete')) return erreurs.push('epreuves.js : la tempête est attendue');
  const groupes = new Set((Array.isArray(tablees) ? tablees : []).map((t) => t?.id));
  const ids = new Set();
  for (const e of liste) {
    const se = (m) => erreurs.push(`epreuves.js : « ${e?.id} » : ${m}`);
    if (!estObjet(e)) { se('invalide'); continue; }
    textesRequis(e, ['id', 'titre', 'texte'], se);
    const minimum = e.id === 'tempete' ? 8 : 4;
    if (!Array.isArray(e.missions) || e.missions.length < minimum) { se(`${minimum} missions attendues`); continue; }
    for (const p of e.missions) {
      const s = (m) => se(`mission « ${p?.id} » : ${m}`);
      if (!estObjet(p)) { s('invalide'); continue; }
      textesRequis(p, ['id', 'groupe', 'titre', 'description', 'reussi', 'echec'], s);
      if (ids.has(p.id)) s('identifiant en double');
      ids.add(p.id);
      if (!groupes.has(p.groupe)) s('groupe inconnu');
      for (const o of [p.objet, ...(p.envoisObjet ?? [])]) if (o !== undefined && !connus.has(o)) s(`objet inconnu « ${o} »`);
      for (const niveau of ['rate', 'moitie', 'gain']) {
        const effets = p[niveau];
        if (!estObjet(effets) || !Object.keys(effets).length) { s(`« ${niveau} » absent`); continue; }
        for (const [cle, v] of Object.entries(effets)) {
          if (!EFFETS_EPREUVE.includes(cle)) s(`« ${niveau} » : effet inconnu « ${cle} »`);
          else if (cle === 'disparu' ? !DISPARU.includes(v) : !Number.isInteger(v)) s(`« ${niveau} » : valeur invalide pour « ${cle} »`);
        }
      }
    }
  }
  return undefined;
}

/** Les personnages à débloquer : connus, avec une mesure connue et un seuil. */
function verifierDeblocages(liste, equipiers, erreurs) {
  if (!Array.isArray(liste)) return erreurs.push('deblocages.js : liste attendue');
  const connus = new Set((Array.isArray(equipiers) ? equipiers : []).map((e) => e?.id));
  for (const d of liste) {
    const s = (m) => erreurs.push(`deblocages.js : « ${d?.id} » : ${m}`);
    if (!estObjet(d)) { s('invalide'); continue; }
    if (!connus.has(d.id)) s('personnage inconnu');
    if (!MESURES.includes(d.mesure)) s('mesure inconnue');
    if (!Number.isInteger(d.valeur) || d.valeur < 1) s('valeur invalide');
    if (!estTexte(d.texte)) s('champ « texte » manquant');
  }
  return undefined;
}

const CLES_CHEF = ['pecheJour', 'marinEnPlus', 'sansNoyade', 'rationsDepart', 'arriveeEnPlus', 'moralSoir',
  'medicamentsDepart', 'joursEnPlus', 'fouille', 'premierDegat', 'soinDouble', 'pecheParMarin', 'repasGratuit',
  'secondeFouille', 'fouilleParBricoleur', 'sansMauvaisTemps', 'premiereMort', 'relance'];
const CLES_PLUS = ['soinNuit', 'pecheJour', 'double', 'fouille', 'deuxSorties', 'joker'];

/** Bonus de chef (tous les adultes) et petits plus : personne connue, règle connue. */
function verifierChefs(donnees, erreurs) {
  const equipiers = Array.isArray(donnees.equipiers) ? donnees.equipiers : [];
  const connus = new Set(equipiers.map((e) => e?.id));
  for (const [liste, cles] of [['chefs', CLES_CHEF], ['plus', CLES_PLUS]]) {
    if (!Array.isArray(donnees[liste])) { erreurs.push(`chefs.js : « ${liste} » doit être une liste`); continue; }
    for (const c of donnees[liste]) {
      const s = (m) => erreurs.push(`chefs.js : « ${c?.id} » : ${m}`);
      if (!estObjet(c)) { s('invalide'); continue; }
      if (!connus.has(c.id)) s('personnage inconnu');
      if (!cles.includes(c.cle)) s('règle inconnue');
      if (!Number.isInteger(c.valeur) || c.valeur < 1) s('valeur invalide');
      if (!estTexte(c.texte)) s('champ « texte » manquant');
    }
  }
  const chefs = new Set((Array.isArray(donnees.chefs) ? donnees.chefs : []).map((c) => c?.id));
  for (const e of equipiers) if (e?.age !== 'enfant' && !chefs.has(e?.id)) erreurs.push(`chefs.js : « ${e?.id} » n'a pas de bonus de chef`);
}

/** Clés de texte lues par le moteur et l'écran de chaque mini-jeu. */
const TEXTES_MINIJEUX = {
  commun: ['commencer', 'passer', 'reprendre', 'pause', 'aide', 'recharge', 'toujoursPasser', 'panne', 'reessayer', 'menu'],
  poisson: ['titre', 'consigne', 'enjeu', 'groupe', 'pris', 'tot', 'tard', 'rate', 'moyen', 'reussi'],
  filet: ['titre', 'consigne', 'consigneReduite', 'enjeu', 'indice', 'groupe', 'barree', 'plein', 'vide', 'rate', 'moyen', 'reussi'],
  filetNuit: ['titre', 'consigne', 'consigneReduite', 'enjeu', 'indice', 'groupe', 'barree', 'plein', 'vide', 'rate', 'moyen', 'reussi'],
  voile: ['titre', 'consigne', 'consigneReduite', 'enjeu', 'groupe', 'passer', 'rate', 'moyenOui', 'moyenNon', 'reussi'],
  chanson: ['titre', 'consigne', 'groupe', 'regarder', 'pret', 'revoir', 'pardonne', 'enjeu', 'passer', 'rate', 'moyen', 'reussi'],
  gaffe: ['titre', 'consigne', 'consigneReduite', 'courant', 'groupe', 'enjeu', 'enjeuBois', 'pris', 'manque', 'passer', 'passerBois',
    'rate', 'moyen', 'reussi', 'boisRate', 'boisMoyenOui', 'boisMoyenNon', 'boisReussi'],
  mouette: ['titre', 'consigne', 'consigneReduite', 'enjeu', 'groupe', 'pris', 'manque', 'voleuse', 'ailleurs', 'passer',
    'rate', 'moyen', 'reussi'],
  decombres: ['titre', 'consigne', 'consigne4', 'enjeu', 'indice', 'groupe', 'reflet', 'goutte', 'trouve', 'vide', 'passer',
    'rate', 'moyen', 'reussi'],
  repecher: ['titre', 'consigne', 'groupe', 'courant', 'aide', 'retenu', 'attrape', 'tot', 'tard', 'rate', 'moyen', 'reussi'],
  toits: ['titre', 'consigne', 'consigneReduite', 'enjeu', 'groupe', 'gauche', 'droite', 'remous', 'chocs', 'choc',
    'rate', 'moyen', 'reussi'],
  ecoper: ['titre', 'consigne', 'consigneReduite', 'enjeu', 'groupe', 'pompe', 'plus', 'rate', 'moyen', 'reussi'],
};
/** Listes de texte, avec leur longueur : une par niveau d'aide, une par zone. */
const LISTES_MINIJEUX = [['poisson', 'aide', 4], ['filet', 'aide', 4], ['filet', 'zones', 3], ['ecoper', 'aide', 4],
  ['filetNuit', 'aide', 4], ['filetNuit', 'zones', 3],
  ['repecher', 'zones', 3], ['repecher', 'passer', 2], ['chanson', 'objets', 3], ['gaffe', 'zones', 3], ['decombres', 'cachettes', 6]];
/** Aides des jeux du soir : 4 niveaux, le premier pouvant être vide (rien à annoncer). */
const AIDES_DU_SOIR = ['voile', 'chanson', 'gaffe', 'mouette', 'decombres', 'toits'];

const listeDeTextes = (v, n) => Array.isArray(v) && v.length === n && v.every(estTexte);

/** Mini-jeux : chaque jeu a ses textes ; sans eux l'écran serait vide en pleine partie. */
function verifierMinijeux(minijeux, erreurs) {
  const manque = (cle) => erreurs.push(`minijeux.js : « ${cle} » manquant`);
  for (const [jeu, cles] of Object.entries(TEXTES_MINIJEUX)) {
    for (const cle of cles) if (!estTexte(minijeux?.[jeu]?.[cle])) manque(`${jeu}.${cle}`);
  }
  for (const [jeu, cle, n] of LISTES_MINIJEUX) if (!listeDeTextes(minijeux?.[jeu]?.[cle], n)) manque(`${jeu}.${cle}`);
  for (const jeu of AIDES_DU_SOIR) {
    const aide = minijeux?.[jeu]?.aide;
    if (!Array.isArray(aide) || aide.length !== 4 || !aide.every((x) => typeof x === 'string')) manque(`${jeu}.aide`);
  }
  for (const cle of ['sur', 'autre', 'protege']) if (!estTexte(minijeux?.repecher?.risque?.[cle])) manque(`repecher.risque.${cle}`);
}

/** Textes communs de l'écran de négociation et de sa carte d'entrée. */
function verifierNegociationsCommun(commun, erreurs) {
  const manque = (cle) => erreurs.push(`negociations.js : « negociationsCommun${cle} » manquant`);
  if (!estObjet(commun)) { manque(''); return; }
  for (const cle of ['parler', 'passer', 'muet', 'orateur', 'avance', 'tour', 'regle', 'prend', 'rate', 'versAccord']) {
    if (!estTexte(commun[cle])) manque(`.${cle}`);
  }
  for (const cle of ['accord', 'moitie', 'rate']) if (!estTexte(commun.noms?.[cle])) manque(`.noms.${cle}`);
  if (!Array.isArray(commun.repliques) || commun.repliques.length !== 3
    || !commun.repliques.every((r) => estTexte(r?.nom) && estTexte(r.gain) && Number.isInteger(r.carres) && r.carres > 0)) manque('.repliques');
}

/** Négociations : trois tours de trois répliques et les trois résultats écrits, pour un groupe connu. */
function verifierNegociations(negociations, tablees, dilemmes, erreurs) {
  if (!Array.isArray(negociations) || !negociations.length) { erreurs.push('negociations.js : liste manquante'); return; }
  const groupes = new Set((Array.isArray(tablees) ? tablees : []).map((t) => t?.id));
  const ids = new Set();
  for (const n of negociations) {
    const s = (m) => erreurs.push(`negociations.js : « ${n?.id} » : ${m}`);
    if (!estObjet(n) || !estTexte(n.id) || ids.has(n.id)) { s('identifiant invalide'); continue; }
    ids.add(n.id);
    if (!groupes.has(n.groupe)) s('groupe inconnu');
    if (!estTexte(n.titre) || !estTexte(n.situation)) s('textes manquants');
    for (const r of ['accord', 'moitie', 'rate']) if (!estTexte(n[r]?.texte) || !estTexte(n[r]?.effet) || !estObjet(n[r]?.effets)) s(`résultat « ${r} » incomplet`);
    if (!Array.isArray(n.tours) || n.tours.length !== 3 || !n.tours.every((t) => estTexte(t?.autre) && estTexte(t.prend) && estTexte(t.rate)
      && Array.isArray(t.repliques) && t.repliques.length === 3 && t.repliques.every(estTexte))) s('3 tours de 3 répliques attendus');
    if (!estTexte(n.bonus?.effet) || !estObjet(n.bonus?.effets)) s('bonus incomplet');
  }
  for (const d of Array.isArray(dilemmes) ? dilemmes : []) {
    if (d?.negociation && !(ids.has(d.negociation.id) && [0, 1].includes(d.negociation.choix))) erreurs.push(`dilemmes.js : « ${d.id} » : négociation inconnue`);
  }
}

/** Valide tout le contenu. ok(contenu) ou echec(toutes les erreurs, une par ligne). */
export function validerContenu(donnees) {
  try {
    if (!estObjet(donnees)) return echec('contenu absent');
    const erreurs = erreursReglages();
    const idsEvenements = new Set();
    const idsIles = new Set();
    const familles = [
      ['equipiers', 'equipiers.js', verifierEquipier, new Set()],
      ['iles', 'iles.js', verifierIle, idsIles],
      ['refuges', 'iles.js', verifierIle, idsIles],
      ['dilemmes', 'dilemmes.js', verifierDilemme, new Set()],
      ['evenementsEquipe', 'evenements-equipe.js', verifierEvenementEquipe, idsEvenements],
      ['arbres', 'arbres.js', verifierArbre, new Set()],
    ];
    for (const [nom, fichier, verifier, ids] of familles) {
      const liste = donnees[nom];
      if (!Array.isArray(liste) || liste.length < MINIMUMS[nom]) {
        erreurs.push(`${fichier} : « ${nom} » doit contenir au moins ${MINIMUMS[nom]} éléments`);
        if (!Array.isArray(liste)) continue;
      }
      liste.forEach((element, i) => {
        const signaler = (m) => erreurs.push(`${fichier} : « ${element?.id ?? `n° ${i + 1}`} » : ${m}`);
        if (!estObjet(element)) return signaler('élément invalide');
        if (!estTexte(element.id)) signaler('identifiant manquant');
        else if (ids.has(element.id)) signaler('identifiant en double');
        else ids.add(element.id);
        return verifier(element, signaler, idsEvenements);
      });
    }
    const t = donnees.textes;
    if (!estObjet(t) || !estTexte(t.prologue) || !estTexte(t.remiseAZero) || !estTexte(t.partieArretee) || !Array.isArray(t.avertissement) || !Array.isArray(t.regles)
      || !estObjet(t.meteo) || !estObjet(t.fins)
      || !estObjet(t.perte) || !estObjet(t.epreuves) || !estObjet(t.objets) || !estObjet(t.aLEau)) {
      erreurs.push('textes.js : textes communs incomplets');
    } else {
      for (const [famille, cles] of Object.entries(LISTES_REQUISES)) {
        for (const cle of cles) {
          if (!t[famille]?.[cle]?.length) erreurs.push(`textes.js : « ${famille}.${cle} » manquant`);
        }
      }
      for (const cle of ['apparitions', 'moments']) {
        if (!t[cle]?.length) erreurs.push(`textes.js : « ${cle} » manquant`);
      }
      (Array.isArray(t.moments) ? t.moments : []).forEach((m, i) => {
        if (!estTexte(m?.phrase) || !estTexte(m?.souvenir)) erreurs.push(`textes.js : « moments » n° ${i + 1} incomplet`);
      });
      (Array.isArray(t.apparitions) ? t.apparitions : []).forEach((a, i) => {
        if (!Array.isArray(a) || a.length !== 2 || !a.every(estTexte)) {
          erreurs.push(`textes.js : « apparitions » n° ${i + 1} : titre et phrase attendus`);
        }
      });
      if (!estObjet(t.aides)) erreurs.push('textes.js : « aides » manquant');
      const phrases = (v) => Array.isArray(v) && v.length > 0 && v.every(estTexte);
      if (!phrases(t.joursQuiPassent)) erreurs.push('textes.js : « joursQuiPassent » doit être une liste de phrases');
      for (const genre of ['planification', 'apparition']) {
        if (!phrases(t.mouette?.[genre])) erreurs.push(`textes.js : « mouette.${genre} » manquant`);
      }
      for (const cause of EPITAPHES) {
        if (!phrases(t.epitaphes?.[cause])) erreurs.push(`textes.js : « epitaphes.${cause} » manquant`);
      }
      // Un nom et un mot d'arrivée pour chaque équipier.
      for (const cle of ['bon', 'mauvais', 'mitige', 'neutre', 'rien', 'deuil', 'recrue', 'victoire', 'defaite']) {
        if (!estTexte(t.consequences?.[cle])) erreurs.push(`textes.js : « consequences.${cle} » manquant`);
      }
      for (const famille of ['noms', 'motsRecrues']) {
        for (const e of Array.isArray(donnees.equipiers) ? donnees.equipiers : []) {
          if (!estTexte(t[famille]?.[e?.id])) erreurs.push(`textes.js : « ${famille}.${e?.id} » manquant`);
        }
      }
      for (const chemin of CHEMINS_REQUIS) {
        if (!estTexte(chemin.split('.').reduce((v, cle) => v?.[cle], t))) erreurs.push(`textes.js : « ${chemin} » manquant`);
      }
      const phrasesRadeau = t.radeau?.panneau?.phrases;
      if (!Array.isArray(phrasesRadeau) || !phrasesRadeau.length || !phrasesRadeau.every(estTexte)) {
        erreurs.push('textes.js : « radeau.panneau.phrases » doit être une liste de phrases');
      }
      for (const [famille, cles] of Object.entries(TEXTES_REQUIS)) {
        for (const cle of cles) {
          if (!estTexte(t[famille]?.[cle])) erreurs.push(`textes.js : « ${famille}.${cle} » manquant`);
        }
      }
    }
    const connus = new Set((Array.isArray(donnees.equipiers) ? donnees.equipiers : []).map((e) => e?.id));
    if (!Array.isArray(donnees.femmes) || !donnees.femmes.every((id) => connus.has(id))) {
      erreurs.push('equipiers.js : « femmes » doit lister des équipiers connus');
    }
    verifierTablees(donnees.tablees, donnees.equipiers, erreurs);
    verifierCombos(donnees.combos, donnees.tablees, erreurs);
    verifierActivites(donnees.activites, donnees.tablees, donnees.objets, erreurs);
    verifierEpreuves(donnees.epreuves, donnees.tablees, donnees.objets, erreurs);
    verifierDeblocages(donnees.deblocages, donnees.equipiers, erreurs);
    verifierChefs(donnees, erreurs);
    verifierMinijeux(donnees.minijeux, erreurs);
    // Une activité ou une rencontre qui se joue doit nommer un jeu connu, sinon le soir planterait.
    for (const a of Array.isArray(donnees.activites) ? donnees.activites : []) {
      if (a?.jeu !== undefined && !estObjet(donnees.minijeux?.[a.jeu])) erreurs.push(`activites.js : « ${a.id} » : jeu inconnu`);
    }
    for (const d of Array.isArray(donnees.dilemmes) ? donnees.dilemmes : []) {
      if (d?.gaffe !== undefined && !(Number.isInteger(d.gaffe?.choix) && d.choix?.[d.gaffe.choix])) erreurs.push(`dilemmes.js : « ${d.id} » : choix de gaffe inconnu`);
    }
    verifierNegociationsCommun(donnees.negociationsCommun, erreurs);
    verifierNegociations(donnees.negociations, donnees.tablees, donnees.dilemmes, erreurs);
    const images = donnees.images ?? {};
    const imageLisible = (i) => estObjet(i) && estTexte(i.src) && [i.l, i.h, i.n].every((v) => Number.isInteger(v) && v > 0)
      && Number.isFinite(i.ax) && Number.isFinite(i.ay);
    if (!estObjet(images) || !Object.values(images).every(imageLisible)) erreurs.push('images.js : chaque clé doit donner un fichier, sa taille et son ancrage (relancer outils/copier-images.mjs)');
    // Sans places, l'équipage ne serait pas dessiné.
    const barge = images?.['scene/radeau/jour'];
    if (barge && !(Array.isArray(barge.places) && barge.places.length >= 12)) erreurs.push('images.js : le radeau doit donner 12 places d\'équipage');
    return erreurs.length ? echec(erreurs.join('\n')) : ok(donnees);
  } catch (erreur) {
    logErreur('contenu.valider', 'validation impossible', null, erreur);
    return echec('Le contenu est illisible.');
  }
}

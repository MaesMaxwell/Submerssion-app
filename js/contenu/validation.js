/**
 * Validation du contenu au démarrage (fail fast). Chaque erreur nomme le
 * fichier et l'élément fautif.
 */
import { ok, echec } from '../commun/resultat.js';
import { logErreur } from '../commun/journal.js';
import { DEPART, REGLES, SEUILS_FORCES } from '../moteur/constantes.js';
import { PAS } from '../moteur/competences.js';

export const CLES_EFFETS = ['recrues', 'morts', 'blesses', 'malades', 'vivres', 'moral', 'risque',
  'medicaments', 'outils', 'armes', 'artefacts'];
const MINIMUMS = {
  equipiers: 19, iles: 14, refuges: 2, dilemmes: 24, evenementsEquipe: 16, competences: 12,
};
const MAX_DESCRIPTION = 220;
const MAX_BOUTON = 45;
const MAX_COURT = 18;
const EPITAPHES = ['noyade', 'accident', 'maladie', 'famine', 'cannibalisme', 'enfant'];
const AGES = ['enfant', 'jeune', 'adulte', 'vieux'];
const RANGS = ['D', 'C', 'B', 'A', 'S', 'SS'];
const TALENTS = ['Marin', 'Navigateur', 'Medecin', 'Explorateur', 'Cuisinier', 'Pecheur', 'Ingenieur',
  'Survivant', 'Diplomate'];
// Les types sans pas de calcul sont traités à part par le moteur.
const TYPES_SAVOIR = [...Object.keys(PAS), 'Useless', 'SpecialSkill'];
const TONS = ['bon', 'mauvais', 'neutre'];
export const DECORS = ['douane', 'banc', 'clocher', 'vergers', 'port', 'rocher', 'serres', 'refuge', 'phare', 'moulin', 'viaduc',
  'eoliennes', 'carriere', 'chateau', 'stade', 'observatoire', 'cretes'];
export const IMAGES = ['personne', 'epave', 'barque', 'canot', 'troc', 'poissons', 'radeau', 'fumee', 'tonneau', 'bord', 'oiseaux',
  'voile', 'maison', 'animal', 'statue'];
// Clés que le moteur lit : une clé absente afficherait « undefined » en pleine partie.
const TEXTES_REQUIS = { meteo: ['tempete', 'vents', 'brouillard', 'calme'], fins: ['victoire', 'population', 'submersion'] };
const LISTES_REQUISES = {
  morts: ['famine', 'maladie', 'noyade', 'accident', 'cannibalisme'],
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

function verifierCompetence(c, signaler) {
  textesRequis(c, ['nom', 'description'], signaler);
  if (!RANGS.includes(c.rang)) signaler('rang inconnu');
  if (!Array.isArray(c.types) || !c.types.length) signaler('types absents');
  else if (!c.types.every((t) => TYPES_SAVOIR.includes(t))) signaler('type de savoir inconnu');
  if (!Array.isArray(c.seuils) || c.seuils.length !== c.niveauMax || !c.seuils.every(estNombre)) {
    signaler('seuils incohérents avec le niveau maximum');
  }
}

/** Contrôle les réglages du jeu ; renvoie la liste des fautes. */
export function erreursReglages(depart = DEPART, regles = REGLES) {
  const erreurs = [];
  const signaler = (m) => erreurs.push(`constantes.js : ${m}`);
  const numerique = (v) => (estObjet(v) || Array.isArray(v) ? Object.values(v).every(numerique) : estNombre(v));
  for (const [cle, v] of Object.entries(regles ?? {})) if (!numerique(v)) signaler(`REGLES.${cle} invalide`);
  for (const [force, s] of Object.entries(SEUILS_FORCES)) {
    if (s.length !== 4 || !s.every((v, i) => estNombre(v) && (!i || v > s[i - 1]))) signaler(`SEUILS_FORCES.${force} invalide`);
  }
  if (!estObjet(depart)) return [...erreurs, 'constantes.js : DEPART absent'];
  for (const cle of ['vivres', 'medicaments', 'outils']) {
    if (!estNombre(depart[cle]) || depart[cle] < 0) signaler(`DEPART.${cle} invalide`);
  }
  if (depart.equipage !== 6 || depart.equipage > regles.equipageMax) {
    signaler('DEPART.equipage invalide');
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
    textesRequis(t, ['id', 'nom', 'court', 'de', 'force'], s);
    if (!Array.isArray(t.effets) || t.effets.length !== 2 || !t.effets.every(estTexte)) s('deux effets attendus');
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

const REGLES_BOSS = ['taxe'];
const FORCES_BOSS = ['voile', 'bras', 'vivres', 'coeur'];

/** Un boss complet : textes, règle connue, île jouable et deux paires de forces distinctes. */
function verifierBoss(liste, erreurs) {
  if (!Array.isArray(liste) || !liste.length) return erreurs.push('boss.js : au moins un boss attendu');
  for (const b of liste) {
    const s = (m) => erreurs.push(`boss.js : « ${b?.id} » : ${m}`);
    if (!estObjet(b)) { s('invalide'); continue; }
    textesRequis(b, ['id', 'nom', 'court', 'traversee', 'histoire', 'nomRegle', 'texteRegle', 'victoire', 'defaite', 'defaiteSobre'], s);
    if (!Number.isInteger(b.seuil) || b.seuil < 1) s('seuil invalide');
    if (!REGLES_BOSS.includes(b.regle)) s('règle inconnue');
    // Facultatif, mais l'annonce le déplie ligne à ligne : autre chose qu'une liste de phrases planterait à l'affichage.
    if (b.exemple !== undefined && !(Array.isArray(b.exemple) && b.exemple.every(estTexte))) s('« exemple » doit être une liste de phrases');
    const paires = Array.isArray(b.manches) ? b.manches.slice(0, 2).flatMap((m) => m?.forces ?? []) : [];
    if (b.manches?.length !== 3 || b.manches[2]?.forces !== null || [...paires].sort().join() !== [...FORCES_BOSS].sort().join()) {
      s('manches : deux paires de forces différentes puis la dernière');
    }
    if (!FORCES_BOSS.every((f) => estTexte(b.verbesFin?.[f]) && estTexte(b.verbes?.[f]))) s('un verbe par force attendu');
    if (!['premiere', 'retour', 'battu'].every((c) => estTexte(b.repliques?.[c]))) s('répliques incomplètes');
    if (!['offre', 'confirmation', 'apres', 'rencontre', 'sobre'].every((c) => estTexte(b.halte?.[c]))) s('textes de la halte incomplets');
    if (!estObjet(b.ile)) s('île absente');
    else verifierIle(b.ile, s, new Set());
  }
  return undefined;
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
      ['competences', 'competences.js', verifierCompetence, new Set()],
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
    if (!estObjet(t) || !estTexte(t.prologue) || !estTexte(t.remiseAZero) || !Array.isArray(t.avertissement) || !Array.isArray(t.regles)
      || !estObjet(t.meteo) || !estObjet(t.fins)) {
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
      for (const [famille, cles] of Object.entries(TEXTES_REQUIS)) {
        for (const cle of cles) {
          if (!estTexte(t[famille][cle])) erreurs.push(`textes.js : « ${famille}.${cle} » manquant`);
        }
      }
    }
    verifierTablees(donnees.tablees, donnees.equipiers, erreurs);
    verifierBoss(donnees.boss, erreurs);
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

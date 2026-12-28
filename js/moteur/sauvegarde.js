/**
 * Contrôle d'une partie relue : chaque champ que le moteur ou la vue lit doit être
 * là et avoir la bonne forme. Sinon la partie est refusée à la reprise, au lieu
 * de bloquer le jeu plus tard.
 */
import { nouvelEtat } from './etat.js';
import { REGLES } from './constantes.js';
import { occasions, RATE, MOYEN, REUSSI } from './minijeux.js';

const objet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nombre = (v) => Number.isFinite(v);
const texte = (v) => typeof v === 'string';
const nombres = (o, cles) => objet(o) && cles.every((c) => nombre(o[c]));
const TRAITS = ['optimisme', 'courage', 'loyaute', 'sociabilite', 'resilience'];
const ligne = (l) => objet(l) && texte(l.texte);
const lignes = (l) => Array.isArray(l) && l.every(ligne);

const PHASES = ['ouverture', 'probleme', 'bilan'];
const entierPositif = (v) => Number.isInteger(v) && v >= 0;

/** Les épreuves relues : programme et épreuve en cours lisibles, missions et personnes connues. */
function epreuvesValables(v, ids, epreuves, missions, idsObjets) {
  if (!objet(v) || typeof v.vent !== 'boolean' || typeof v.comptee !== 'boolean' || !entierPositif(v.vecues)
    || !(v.tempete === null || entierPositif(v.tempete))) return false;
  if (v.programme !== null && !(Array.isArray(v.programme) && v.programme.every((p) => objet(p) && epreuves.has(p.id)
    && Number.isInteger(p.traversee) && typeof p.faite === 'boolean'))) return false;
  const c = v.courante;
  return c === null || (objet(c) && epreuves.has(c.id) && Array.isArray(c.missions) && c.missions.length > 0
    && c.missions.every((m) => missions.has(m)) && entierPositif(c.index) && Array.isArray(c.partis) && c.partis.every((x) => ids.has(x))
    && typeof c.annule === 'boolean' && typeof c.avantAccoster === 'boolean' && Array.isArray(c.resultats)
    && c.resultats.every((r) => objet(r) && missions.has(r.probleme) && texte(r.niveau) && texte(r.texte)
      && (r.id === null || ids.has(r.id) || idsObjets.has(r.id))));
}

/** Les identifiants des personnes à bord ; liste vide si l'équipage est illisible (signalé par son propre contrôle). */
const idsABord = (etat) => new Set(Array.isArray(etat.equipage) ? etat.equipage.map((m) => m?.id) : []);

/** La suite notée par un jeu ou une négociation doit pouvoir reprendre là où en est la partie. */
function suiteValable(suite, etat) {
  if (!objet(suite)) return false;
  if (suite.type === 'traversee') return etat.lieu === 'mer';
  if (suite.type === 'planification') return etat.lieu === 'ile';
  if (suite.type === 'epreuve') return objet(etat.epreuves?.courante);
  if (suite.type === 'veillee') return objet(etat.nuit);
  if (suite.type === 'rapport') {
    return etat.lieu === 'ile' && texte(suite.titre) && objet(suite.debut) && Array.isArray(suite.debut.ids)
      && nombres(suite.debut, ['vivres', 'moral', 'inaptes', 'outils']);
  }
  return suite.type === 'aLEau' && objet(etat.aLEau);
}

/**
 * Le mini-jeu en cours : connu, disposé, avec tout ce qu'il faut pour le conclure. Les personnes qu'il nomme
 * sont à bord. Absent ou vide : aucun jeu.
 */
function miniJeuValable(etat, contenu) {
  const m = etat.miniJeu;
  if (!objet(m) || !Object.hasOwn(contenu.minijeux, m.id) || !objet(m.disposition) || !Array.isArray(m.touches)
    || !entierPositif(m.reussites) || ![null, RATE, MOYEN, REUSSI].includes(m.issue)
    || !suiteValable(m.suite, etat) || !Array.isArray(etat.miniJeuxJoues)) return false;
  const d = m.disposition;
  if (m.id === 'gaffe') {
    // Du bois le soir (tirage noté), une épave en mer.
    if (m.suite.type !== (d.bois ? 'veillee' : 'traversee') || (d.bois && !nombre(m.tirage))
      || !entierPositif(d.lancers) || !nombre(d.largeur) || !texte(d.courant)) return false;
  } else if (m.id === 'chanson') {
    if (m.suite.type !== 'veillee' || !entierPositif(d.pardon) || !Array.isArray(d.couplets) || !d.couplets.length
      || !d.couplets.every((c) => Array.isArray(c) && c.length && c.every(entierPositif))) return false;
  } else if (m.id === 'voile') {
    if (m.suite.type !== 'veillee' || !nombre(m.tirage) || !nombre(d.duree) || !Array.isArray(d.ordre)
      || !d.ordre.length || !d.ordre.every(entierPositif)) return false;
  } else if (m.id === 'mouette') {
    if (m.suite.type !== 'traversee' || typeof d.calme !== 'boolean' || !nombre(d.lenteur) || !Array.isArray(d.voleuses)
      || !Array.isArray(d.oiseaux) || !d.oiseaux.length || !d.oiseaux.every((o) => objet(o) && nombre(o.x))) return false;
  } else if (m.id === 'toits') {
    if (m.suite.type !== 'epreuve' || typeof d.calme !== 'boolean' || typeof d.annonce !== 'boolean'
      || !entierPositif(d.pardon) || !nombre(d.passage)
      || !Array.isArray(d.obstacles) || !d.obstacles.length
      || !d.obstacles.every((o) => objet(o) && nombre(o.x) && Array.isArray(o.batis) && o.batis.every(entierPositif))
      || !Array.isArray(d.carrefours) || !d.carrefours.length || !d.carrefours.every(entierPositif)) return false;
  } else if (m.id === 'decombres') {
    if (m.suite.type !== 'rapport' || !entierPositif(d.essais) || !Array.isArray(d.cachettes) || !d.cachettes.length
      || !d.cachettes.every((c) => objet(c) && entierPositif(c.sorte) && typeof c.bonne === 'boolean')) return false;
  } else if (m.id === 'filetNuit') {
    if (m.suite.type !== 'veillee' || !Array.isArray(d.jets) || !d.jets.length || !d.jets.every(objet)) return false;
  } else if (m.id === 'filet' || m.id === 'poisson') {
    const liste = d[m.id === 'filet' ? 'jets' : 'sauts'];
    if (m.suite.type !== 'traversee' || !Array.isArray(liste) || !liste.length || !liste.every(objet)) return false;
  } else if (m.id === 'repecher') {
    const aBord = idsABord(etat);
    // L'envoi est un objet ou quelqu'un d'autre que la victime, qui doit être celle de la partie.
    if (m.suite.type !== 'aLEau' || m.victime !== etat.aLEau.victime
      || !(['corde', 'bouee'].includes(m.envoi) || (aBord.has(m.envoi) && m.envoi !== m.victime))
      || !nombre(m.tirage) || !nombre(d.marins) || !texte(d.courant)) return false;
  } else if (m.id !== 'ecoper' || m.suite.type !== 'epreuve'
    || ![d.perdues, d.moyen, d.reussi, d.max].every(entierPositif)) return false;
  // Jeu non conclu : il doit rester une occasion, sinon aucun toucher ne s'applique.
  return m.issue === null ? m.touches.length < occasions(m) : m.touches.length <= occasions(m);
}

/** La négociation en cours : occasion connue, orateur à bord, suite possible, jauge et tour dans les bornes. */
function negociationValable(etat, contenu) {
  const g = etat.negociation;
  return objet(g) && contenu.negociations.some((n) => n.id === g.id)
    && ['entree', 'dialogue', 'fin'].includes(g.phase) && entierPositif(g.tour) && g.tour <= 3
    && (g.phase !== 'dialogue' || g.tour < 3) && entierPositif(g.jauge) && g.jauge <= 5
    && suiteValable(g.suite, etat) && ['traversee', 'planification'].includes(g.suite.type)
    && (g.orateur === null || idsABord(etat).has(g.orateur))
    && (g.derniere === null || (objet(g.derniere) && entierPositif(g.derniere.tour) && g.derniere.tour < 3
      && entierPositif(g.derniere.choix) && g.derniere.choix < 3));
}

/**
 * Partie d'avant le radeau : entière, sans fuite. Un réglage abaissé ramène les valeurs au maximum au lieu de
 * refuser la partie. À appliquer avant `champFautif`, qui exige tout nombre d'une partie neuve. Rend une copie ;
 * une valeur abîmée (négative, non entière) est laissée telle quelle pour être refusée.
 */
export function completerRadeau(etat) {
  if (!objet(etat)) return etat;
  const { planches, soirs } = REGLES.radeau;
  const complet = { ...etat };
  if (complet.radeau === undefined) complet.radeau = planches;
  else if (entierPositif(complet.radeau)) complet.radeau = Math.min(complet.radeau, planches);
  if (complet.fuite === undefined) complet.fuite = null;
  else if (entierPositif(complet.fuite)) complet.fuite = Math.min(complet.fuite, soirs);
  return complet;
}

/** Renvoie le nom du premier champ fautif, ou '' si la partie est complète. */
export function champFautif(etat, contenu, typesEcran) {
  if (!objet(etat) || etat.version !== 3) return 'version';

  const idsIles = new Set([...contenu.iles, ...contenu.refuges].map((i) => i.id));
  const idsEpreuves = new Set(contenu.epreuves.map((e) => e.id));
  const idsMissions = new Set(contenu.epreuves.flatMap((e) => e.missions.map((m) => m.id)));
  const idsObjets = new Set(contenu.objets.map((o) => o.id));
  const ids = new Set(contenu.equipiers.map((e) => e.id));
  const idsDilemmes = new Set(contenu.dilemmes.map((d) => d.id));
  const listeDe = (v, connus) => Array.isArray(v) && v.every((x) => connus.has(x));
  // La liste des nombres est celle d'une partie neuve : elle reste à jour toute seule.
  const modele = nouvelEtat(0, undefined, contenu);
  for (const [cle, v] of Object.entries(modele)) {
    if (typeof v === 'number' && !nombre(etat[cle])) return cle;
    if (typeof v === 'boolean' && typeof etat[cle] !== 'boolean') return cle;
  }
  const membre = (m) => objet(m) && ids.has(m.id) && typeof m.estBlesse === 'boolean'
    && typeof m.estMalade === 'boolean' && nombre(m.moral) && nombre(m.jourArrivee)
    && nombres(m.traits, TRAITS) && Array.isArray(m.souvenirs) && m.souvenirs.every(texte);
  const p = etat.paquets;
  const e = etat.ecran;
  const n = etat.nuit;
  const controles = {
    lieu: etat.lieu === 'ile' || etat.lieu === 'mer',
    ileActuelle: idsIles.has(etat.ileActuelle),
    radeau: entierPositif(etat.radeau),
    // Un compte n'existe qu'à 0 planche, et il reste au moins un soir tant que la partie dure.
    fuite: etat.fuite === null || (entierPositif(etat.fuite) && etat.radeau === 0 && (etat.fuite > 0 || Boolean(etat.fin))),
    destination: etat.destination === null ? etat.lieu !== 'mer' || Boolean(etat.fin)
      : idsIles.has(etat.destination),
    inventaire: nombres(etat.inventaire, Object.keys(modele.inventaire)),
    // Facultatif : absent des parties plus anciennes, qui n'auront pas la phrase d'arrivée.
    trajet: etat.trajet === undefined || etat.trajet === null || nombres(etat.trajet, ['jourDepart', 'prevu']),
    equipage: Array.isArray(etat.equipage) && etat.equipage.every(membre),
    epreuves: epreuvesValables(etat.epreuves, ids, idsEpreuves, idsMissions, idsObjets),
    objets: listeDe(etat.objets, idsObjets),
    caches: objet(etat.caches) && Object.entries(etat.caches).every(([ile, o]) => idsIles.has(ile) && idsObjets.has(o)),
    // Facultatifs : absents des parties d'avant les mini-jeux, lus comme vides.
    miniJeu: etat.miniJeu === undefined || etat.miniJeu === null ? etat.ecran?.type !== 'miniJeu'
      : miniJeuValable(etat, contenu),
    // Facultatif : absent ou nul tant qu'aucun soir n'a rien proposé.
    activites: etat.activites === undefined || etat.activites === null || (objet(etat.activites)
      && Object.values(etat.activites).every(nombre)),
    miniJeuxJoues: etat.miniJeuxJoues === undefined || (Array.isArray(etat.miniJeuxJoues)
      && etat.miniJeuxJoues.every((x) => objet(x) && texte(x.id) && nombre(x.jour))),
    negociation: etat.negociation === undefined || etat.negociation === null ? etat.ecran?.type !== 'negociation'
      : negociationValable(etat, contenu),
    negociationsVues: etat.negociationsVues === undefined || (Array.isArray(etat.negociationsVues)
      && etat.negociationsVues.every((x) => objet(x) && texte(x.id) && nombre(x.jour) && nombre(x.iles))),
    aLEau: (etat.aLEau === null && etat.miniJeu?.id !== 'repecher') || (objet(etat.aLEau) && idsABord(etat).has(etat.aLEau.victime)
      && typeof etat.aLEau.arret === 'boolean'),
    enAttente: Array.isArray(etat.enAttente) && etat.enAttente.every((x) => objet(x) && ['recrue', 'quai'].includes(x.genre)),
    chef: etat.chef === null || ids.has(etat.chef),
    repasOffert: typeof etat.repasOffert === 'boolean',
    mortAnnulee: typeof etat.mortAnnulee === 'boolean',
    debloquesPartie: listeDe(etat.debloquesPartie, ids),
    quai: objet(etat.quai) && nombres(etat.quai, ['jours', 'total', 'repas']) && typeof etat.quai.repasDu === 'boolean'
      && typeof etat.quai.relance === 'boolean' && listeDe(etat.quai.refuses, ids),
    pioche: listeDe(etat.pioche, ids),
    paquets: objet(p) && listeDe(p.iles, idsIles) && listeDe(p.refuges, idsIles) && p.refuges.length > 0
      && listeDe(p.dilemmes, idsDilemmes) && Array.isArray(p.evenements),
    nuit: n === null || (objet(n) && nombre(n.corps) && objet(n.avant) && Array.isArray(n.avant.ids)
      && nombres(n.avant, ['vivres', 'moral', 'inaptes', 'outils']) && lignes(n.lignes) && Array.isArray(n.victimes)),
    ecran: objet(e) && typesEcran.includes(e.type)
      && (e.lignes === undefined || lignes(e.lignes))
      && (e.nouveautes === undefined || Array.isArray(e.nouveautes))
      && (e.bilan === undefined || e.bilan === null || nombres(e.bilan, ['inaptes', 'outils', 'vivres', 'equipage', 'moral']))
      && (e.type !== 'dilemme' || idsDilemmes.has(e.id))
      && (e.type !== 'arrivee' || e.ileId === undefined || idsIles.has(e.ileId))
      && (!['soins', 'corps', 'sacrifices'].includes(e.type) || objet(n))
      && (e.type !== 'sacrifices' || nombre(e.max))
      && (e.type !== 'recrutement' || (Array.isArray(e.candidats) && e.candidats.length === 2
        && listeDe(e.candidats, ids) && etat.enAttente?.length > 0
        && objet(e.suite) && typesEcran.includes(e.suite.type) && e.suite.type !== 'recrutement'))
      && (e.type !== 'epreuve' || (PHASES.includes(e.phase) && objet(etat.epreuves?.courante)
        && (e.phase !== 'probleme' || etat.epreuves.courante.index < etat.epreuves.courante.missions?.length)))
      && (e.type !== 'aLEau' || objet(etat.aLEau))
      && (e.type !== 'fuite' || (objet(n) && etat.radeau === 0 && etat.lieu === 'mer'))
      && (e.type !== 'soiree' || (objet(n) && Array.isArray(e.choix) && e.choix.length > 0
        && e.choix.every((x) => contenu.activites.some((a) => a.id === x))))
      && (e.type !== 'fin' || objet(etat.fin)),
    compteurs: nombres(etat.compteurs, Object.keys(modele.compteurs)),
    causes: objet(etat.causes),
    journal: Array.isArray(etat.journal) && etat.journal.every((l) => ligne(l) && nombre(l.jour)),
    fin: etat.fin === null || (objet(etat.fin) && typeof etat.fin.victoire === 'boolean' && texte(etat.fin.motif)),
    // Les profils d'avant les arbres n'ont pas `arbre` : l'assainissement qui suit le crée.
    profil: objet(etat.profil) && etat.profil.version === 1 && nombres(etat.profil, ['xpTotal', 'xpDisponible']),
  };
  return Object.keys(controles).find((cle) => !controles[cle]) ?? '';
}

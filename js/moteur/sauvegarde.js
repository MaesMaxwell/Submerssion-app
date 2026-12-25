/**
 * Contrôle d'une partie relue : chaque champ que le moteur ou la vue lit doit être
 * là et avoir la bonne forme. Sinon la partie est refusée à la reprise, au lieu
 * de bloquer le jeu plus tard.
 */
import { nouvelEtat } from './etat.js';

const objet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nombre = (v) => Number.isFinite(v);
const texte = (v) => typeof v === 'string';
const nombres = (o, cles) => objet(o) && cles.every((c) => nombre(o[c]));
const TRAITS = ['optimisme', 'courage', 'loyaute', 'sociabilite', 'resilience'];
const ligne = (l) => objet(l) && texte(l.texte);
const lignes = (l) => Array.isArray(l) && l.every(ligne);

/** Renvoie le nom du premier champ fautif, ou '' si la partie est complète. */
export function champFautif(etat, contenu, typesEcran) {
  if (!objet(etat) || etat.version !== 1) return 'version';

  const idsIles = new Set([...contenu.iles, ...contenu.refuges, ...contenu.boss.map((b) => b.ile)].map((i) => i.id));
  const idsBoss = new Set(contenu.boss.map((b) => b.id));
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
    destination: etat.destination === null ? etat.lieu !== 'mer' || Boolean(etat.fin) || objet(etat.boss)
      : idsIles.has(etat.destination),
    inventaire: nombres(etat.inventaire, Object.keys(modele.inventaire)),
    equipage: Array.isArray(etat.equipage) && etat.equipage.every(membre),
    boss: etat.boss === null || (objet(etat.boss) && idsBoss.has(etat.boss.id) && Array.isArray(etat.boss.utilisees)
      && nombres(etat.boss, ['manche', 'total', 'penalite', 'taxe', 'perduA'])),
    bossFaits: listeDe(etat.bossFaits, idsBoss),
    halte: objet(etat.halte) && texte(etat.halte.sacrifice) && ['fouilles', 'points']
      .every((c) => Number.isInteger(etat.halte[c]) && etat.halte[c] >= 0),
    enAttente: Array.isArray(etat.enAttente) && etat.enAttente.every((x) => objet(x) && x.genre === 'recrue'),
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
      && (e.type !== 'epreuve' || (objet(etat.boss) && Array.isArray(e.forces) && e.forces.length > 0))
      && (e.type !== 'fin' || objet(etat.fin)),
    compteurs: nombres(etat.compteurs, Object.keys(modele.compteurs)),
    causes: objet(etat.causes),
    journal: Array.isArray(etat.journal) && etat.journal.every((l) => ligne(l) && nombre(l.jour)),
    fin: etat.fin === null || (objet(etat.fin) && typeof etat.fin.victoire === 'boolean' && texte(etat.fin.motif)),
    profil: objet(etat.profil) && etat.profil.version === 1 && nombres(etat.profil, ['xpTotal', 'xpDisponible'])
      && objet(etat.profil.competences),
  };
  return Object.keys(controles).find((cle) => !controles[cle]) ?? '';
}

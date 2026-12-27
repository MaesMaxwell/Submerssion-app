/**
 * Savoirs (ARCHI § 7) : effets cumulés, expérience, découverte et apprentissage.
 * Le profil est conservé d'une partie à l'autre.
 */
import { REGLES } from './constantes.js';
import { choisir } from './hasard.js';

const RANGS = ['D', 'C', 'B', 'A', 'S', 'SS'];

/**
 * Variation par niveau de chaque type d'effet. Vitesse, récolte et vivres sont
 * plus faibles que dans ARCHI § 7 : sinon tous les savoirs donnent 100 % de victoires.
 */
export const PAS = {
  ResourceMultiplier: 0.03, NavigationSpeed: 0.015, DiseaseResistance: -0.05, AccidentReduction: -0.05,
  CrewEfficiency: 0.02, ExplorationInsight: 0.05, MoraleBoost: 0.05, FoodEfficiency: -0.02,
  RecruitChance: 0.05, LuckyEvent: 0.1, MoraleDown: -0.05, FoodWasting: 0.05,
  RecruitEscaping: -0.05, DiseaseSensitivity: 0.05, AccidentIncrease: 0.05, UnluckyEvent: -0.1,
};

export const profilNeuf = () => ({
  version: 1, xpTotal: 0, xpDisponible: 0, arbreOuvert: false, competences: {}, vus: [],
  carnet: {}, // « dilemme:option » déjà choisie, dans n'importe quelle partie
  boss: {}, // rencontres et victoires par boss (avant la V4) : reprises une fois comme tempêtes
  // Personnages à débloquer (moteur/deblocages.js).
  debloques: [], aPresenter: [], chefsGagnants: [],
  mesures: { parties: 0, tempetesAtteintes: 0, tempetesPassees: 0, meilleureTempete: 0, fouilles: 0, victoires: 0, epreuvesVecues: 0 },
  dernieresEpreuves: [], // les autres épreuves de la partie précédente : elles ne ressortent pas
});

const estObjet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Profil relu ou fourni : chaque champ est ramené à une valeur utilisable.
 * Une entrée abîmée est oubliée plutôt que de bloquer la partie ou d'afficher « NaN ».
 */
export function assainirProfil(profil) {
  const nombre = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
  const competences = {};
  for (const [id, c] of Object.entries(estObjet(profil?.competences) ? profil.competences : {})) {
    if (!estObjet(c) || !Number.isInteger(c.niveau) || c.niveau < 0) continue;
    competences[id] = { decouverte: c.decouverte === true, niveau: c.niveau };
  }
  const textes = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string'))] : []);
  // Profil d'avant la V4 : une Douane rencontrée ou battue vaut une tempête atteinte ou passée.
  const boss = Object.values(estObjet(profil?.boss) ? profil.boss : {});
  const ancien = estObjet(profil?.mesures) ? profil.mesures : {
    tempetesAtteintes: boss.some((b) => b?.rencontres > 0) ? 1 : 0,
    tempetesPassees: boss.some((b) => b?.victoires > 0) ? 1 : 0,
  };
  return {
    debloques: textes(profil?.debloques),
    aPresenter: textes(profil?.aPresenter),
    chefsGagnants: textes(profil?.chefsGagnants),
    dernieresEpreuves: textes(profil?.dernieresEpreuves),
    mesures: Object.fromEntries(Object.keys(profilNeuf().mesures).map((k) => [k, nombre(ancien[k])])),
    version: 1,
    xpTotal: nombre(profil?.xpTotal),
    xpDisponible: nombre(profil?.xpDisponible),
    arbreOuvert: profil?.arbreOuvert === true,
    competences,
    vus: Array.isArray(profil?.vus) ? profil.vus.filter((v) => typeof v === 'string') : [],
    carnet: Object.fromEntries(Object.keys(estObjet(profil?.carnet) ? profil.carnet : {})
      .filter((k) => profil.carnet[k] === true).map((k) => [k, true])),
    boss: Object.fromEntries(Object.entries(estObjet(profil?.boss) ? profil.boss : {})
      .filter(([, b]) => estObjet(b)).map(([id, b]) => [id, { rencontres: nombre(b.rencontres), victoires: nombre(b.victoires) }])),
  };
}

const niveau = (profil, id) => profil?.competences?.[id]?.niveau ?? 0;

/** mod(type) = produit des (1 + pas · niveau) des savoirs qui portent ce type [CORR]. */
export function mod(etat, contenu, type) {
  let m = 1;
  for (const c of contenu.competences ?? []) {
    if (c.types.includes(type)) m *= 1 + PAS[type] * niveau(etat.profil, c.id);
  }
  return m;
}

/** Vrai si le savoir à effet spécial est appris. */
export const aSavoirSpecial = (etat, contenu) => (contenu.competences ?? [])
  .some((c) => c.types.includes('SpecialSkill') && niveau(etat.profil, c.id) > 0);

/** Révèle un savoir au hasard dans le plus petit rang encore incomplet ; renvoie sa fiche ou null. */
function decouvrir(ctx) {
  const { etat, contenu, rng } = ctx;
  const caches = (contenu.competences ?? []).filter((c) => !etat.profil.competences[c.id]?.decouverte);
  if (!caches.length) return null;
  const rang = Math.min(...caches.map((c) => RANGS.indexOf(c.rang)));
  const c = choisir(rng, caches.filter((x) => RANGS.indexOf(x.rang) === rang));
  etat.profil.competences[c.id] = { decouverte: true, niveau: 0 };
  return c;
}

/** Ajoute de l'expérience ; à 30 cumulés, l'arbre s'ouvre avec 3 savoirs. */
export function gagnerXp(ctx, n) {
  const { profil } = ctx.etat;
  profil.xpTotal += n;
  profil.xpDisponible += n;
  ctx.etat.xpGagnee += n;
  if (!profil.arbreOuvert && profil.xpTotal >= REGLES.xpOuverture) {
    profil.arbreOuvert = true;
    for (let i = 0; i < REGLES.decouvertesOuverture; i += 1) decouvrir(ctx);
    ctx.ligne('Nouveaux bonus à apprendre.', 'bon');
    ctx.nouveaute('savoirs');
  }
}

/** Expérience d'une île atteinte, avec un savoir découvert si l'arbre était déjà ouvert. */
export function recompenserIle(ctx) {
  const ouvert = ctx.etat.profil.arbreOuvert;
  gagnerXp(ctx, REGLES.xp.ile);
  if (ouvert) {
    const c = decouvrir(ctx);
    if (c) ctx.ligne(`Bonus découvert : ${c.nom}.`, 'bon');
  }
}

/** Raison pour laquelle un savoir ne peut pas monter, ou '' s'il le peut. */
export function refusApprentissage(profil, competence) {
  const acquis = profil.competences[competence.id];
  if (!profil.arbreOuvert || !acquis?.decouverte) return 'Bonus inconnu';
  if (acquis.niveau >= competence.niveauMax) return 'Maîtrisé';
  const manque = competence.seuils[acquis.niveau] - profil.xpDisponible;
  return manque > 0 ? `Il manque ${manque}` : '';
}

/** Monte d'un niveau (l'appelant a vérifié `refusApprentissage`). */
export function monter(profil, competence) {
  const acquis = profil.competences[competence.id];
  profil.xpDisponible -= competence.seuils[acquis.niveau];
  acquis.niveau += 1;
}

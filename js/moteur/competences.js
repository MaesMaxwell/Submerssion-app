/**
 * Compétences (PLAN_V6, lot E) : profil gardé d'une partie à l'autre, points, achat dans les 5 arbres
 * et lecture des effets acquis (`atout`). Les arbres eux-mêmes sont dans contenu/arbres.js.
 */

export const profilNeuf = () => ({
  version: 1, xpTotal: 0, xpDisponible: 0, // points gagnés en tout, points à dépenser
  arbre: [], // identifiants des compétences acquises (« mer.2a »)
  majArbres: false, // le message « les bonus sont devenus des compétences » reste à montrer
  vus: [],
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
 * Un profil d'avant les arbres (sans `arbre`) récupère tous ses points gagnés ; ses anciens bonus sont effacés.
 */
export function assainirProfil(profil) {
  const nombre = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
  const textes = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string'))] : []);
  const avantArbres = !Array.isArray(profil?.arbre);
  const xpTotal = nombre(profil?.xpTotal);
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
    xpTotal,
    xpDisponible: avantArbres ? xpTotal : nombre(profil?.xpDisponible),
    arbre: textes(profil?.arbre),
    // Rien à annoncer à qui n'avait encore rien gagné.
    majArbres: avantArbres ? xpTotal > 0 : profil.majArbres === true,
    vus: Array.isArray(profil?.vus) ? profil.vus.filter((v) => typeof v === 'string') : [],
    carnet: Object.fromEntries(Object.keys(estObjet(profil?.carnet) ? profil.carnet : {})
      .filter((k) => profil.carnet[k] === true).map((k) => [k, true])),
    boss: Object.fromEntries(Object.entries(estObjet(profil?.boss) ? profil.boss : {})
      .filter(([, b]) => estObjet(b)).map(([id, b]) => [id, { rencontres: nombre(b.rencontres), victoires: nombre(b.victoires) }])),
  };
}

// --- Les arbres ---

/** Tous les nœuds, dans l'ordre des onglets. */
export const noeuds = (contenu) => (contenu?.arbres ?? []).flatMap((a) => a.noeuds);
export const noeudParId = (contenu, id) => noeuds(contenu).find((n) => n.id === id);

/** Vrai si la compétence de clé `cle` est acquise. Seule lecture des effets par le moteur. */
export function atout(etat, contenu, cle) {
  const acquis = etat?.profil?.arbre;
  if (!acquis?.length) return false;
  const n = noeuds(contenu).find((x) => x.cle === cle);
  return Boolean(n) && !n.bientot && acquis.includes(n.id);
}

/** Vrai si une des compétences qui précèdent est acquise (ou s'il n'en faut aucune). */
export const ouverte = (profil, n) => !n.apres.length || n.apres.some((id) => profil.arbre.includes(id));

/** Raison pour laquelle la compétence `n` ne peut pas être achetée, ou '' si elle le peut. */
export function refusAchat(profil, n) {
  if (!n) return 'Compétence inconnue';
  if (profil.arbre.includes(n.id)) return 'Acquise';
  if (n.bientot) return 'Bientôt';
  if (!ouverte(profil, n)) return 'D\'abord la compétence d\'avant.';
  const manque = n.prix - profil.xpDisponible;
  return manque > 0 ? `Encore ${manque} points` : '';
}

/** Paie et note la compétence (l'appelant a vérifié `refusAchat`). */
export function acheter(profil, n) {
  profil.xpDisponible -= n.prix;
  profil.arbre.push(n.id);
}

/**
 * La compétence la plus proche : la moins chère des compétences ouvertes et achetables ; à prix égal,
 * l'arbre le plus avancé, puis l'ordre des onglets. Null quand tout est acquis.
 */
export function prochaine(profil, contenu) {
  const liste = (contenu?.arbres ?? []).flatMap((a, rang) => {
    const avance = a.noeuds.filter((n) => profil.arbre.includes(n.id)).length;
    return a.noeuds.filter((n) => !n.bientot && !profil.arbre.includes(n.id) && ouverte(profil, n))
      .map((n) => ({ n, arbre: a, avance, rang }));
  });
  liste.sort((x, y) => x.n.prix - y.n.prix || y.avance - x.avance || x.rang - y.rang);
  return liste.length ? { noeud: liste[0].n, arbre: liste[0].arbre } : null;
}

/** Ajoute des points ; la première fois qu'ils suffisent pour une compétence, on le dit. */
export function gagnerXp(ctx, n) {
  const { profil } = ctx.etat;
  profil.xpTotal += n;
  profil.xpDisponible += n;
  ctx.etat.xpGagnee += n;
  const p = prochaine(profil, ctx.contenu);
  if (p && profil.xpDisponible >= p.noeud.prix && !profil.vus?.includes('savoirs')) {
    ctx.ligne('Vous pouvez débloquer une compétence.', 'bon');
    ctx.nouveaute('savoirs');
  }
}

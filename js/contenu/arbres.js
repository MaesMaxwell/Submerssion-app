/**
 * Les 5 arbres de compétences (PLAN_V6, annexe C ; textes : redaction/v6/4.md). Données seulement.
 * `cle` : nom sous lequel le moteur lit l'effet (moteur/competences.js, `atout`). `logo` : image
 * `competences/<logo>`. `apres` : il suffit d'UNE de ces compétences pour ouvrir le nœud.
 * `secret` : « ??? » tant qu'aucune épreuve n'a été vécue. `bientot` (option) : affiché mais pas encore achetable.
 */

/**
 * Prix par rang : 1 190 points par arbre. Ceux du plan (30 à 280) valaient pour 90 points par partie ; le
 * simulateur en mesure environ 110, les prix suivent (PLAN_V6, annexe C).
 */
export const PRIX = { 1: 40, '2a': 75, '2b': 75, '3a': 125, '3b': 125, '4a': 200, '4b': 200, 5: 350 };

/** Forme commune des arbres : 1 ouvre 2a et 2b ; 2a → 3a → 4a ; 2b → 3b → 4b ; 5 demande 4a ou 4b. */
const PREREQUIS = { 1: [], '2a': ['1'], '2b': ['1'], '3a': ['2a'], '3b': ['2b'], '4a': ['3a'], '4b': ['3b'], 5: ['4a', '4b'] };

/** Monte un arbre : `lignes` = [rang, cle, logo, nom, effet, options]. `apres` des options remplace la forme commune. */
const arbre = (id, nom, lignes) => ({
  id,
  nom,
  noeuds: lignes.map(([rang, cle, logo, titre, effet, options = {}]) => ({
    id: `${id}.${rang}`, rang: String(rang), cle, logo, nom: titre, effet, prix: PRIX[rang],
    secret: false, bientot: false,
    ...options,
    apres: (options.apres ?? PREREQUIS[rang]).map((r) => `${id}.${r}`),
  })),
});

export const arbres = [
  arbre('general', 'Général', [
    [1, 'carteMarine', 'carte-marine', 'Carte marine', 'Touchez « Direction » : jours de cette traversée.'],
    ['2a', 'grandeCarte', 'grande-carte', 'Grande carte', 'Touchez « Direction » : jours jusqu\'au refuge.'],
    ['2b', 'gardeManger', 'garde-manger', 'Garde-manger', '+4 rations au départ.'],
    ['3a', 'leveTot', 'leve-tot', 'Lève-tôt', '+1 jour.'],
    ['3b', 'trousse', 'trousse', 'Trousse', '+1 médicament au départ.'],
    ['4a', 'deuxiemeRegard', 'deuxieme-regard', 'Deuxième regard', '1 fois par partie : changez les 2 personnes.'],
    ['4b', 'coucheTard', 'couche-tard', 'Tour de garde', '1 arme au départ.'],
    [5, 'souvenir', 'souvenir', 'Souvenir', 'Partez avec 1 objet spécial au hasard.'],
  ]),
  arbre('mer', 'Marins', [
    [1, 'voileRecousue', 'voile-recousue', 'Voile recousue', 'Radeau 1 % plus rapide.'],
    ['2a', 'virageCourt', 'virage-court', 'Virage court', 'Le 1er « Aller voir » ne prend pas de temps.'],
    ['2b', 'ligneDeTraine', 'ligne-de-traine', 'Ligne de traîne', 'Avec un Marin : +2 rations par île atteinte.'],
    ['3a', 'ventLu', 'vent-lu', 'Vent lu', '1er mauvais temps de la partie : aucun retard.'],
    ['3b', 'bonsNageurs', 'bons-nageurs', 'Bons nageurs', 'Un non-Marin plonge : risque 2 fois plus faible.'],
    ['4a', 'coqueLegere', 'coque-legere', 'Coque légère', 'Radeau 2 % plus rapide.'],
    ['4b', 'capDeNuit', 'cap-de-nuit', 'Cap de nuit', 'Soir en mer : naviguer pour gagner ½ journée.'],
    [5, 'vieuxLoup', 'vieux-loup', 'Vieux loup', '2 Marins à bord comptent pour 3. Pas pour les combos.'],
  ]),
  arbre('cambuse', 'Cuisine', [
    [1, 'fondsDeSac', 'fonds-de-sac', 'Fonds de sac', 'Chaque personne recrutée en route : +1 ration.'],
    ['2a', 'repasChaud', 'repas-chaud', 'Repas chaud', '+1 de moral chaque soir.'],
    ['2b', 'eauBouillie', 'eau-bouillie', 'Eau bouillie', 'Maladies 10 % plus rares.'],
    ['3a', 'bocaux', 'bocaux', 'Bocaux', '4 rations perdues au plus par mission.', { secret: true }],
    ['3b', 'grandeMarmite', 'grande-marmite', 'Grande marmite', 'Le grand repas du soir coûte 1 ration de moins.'],
    ['4a', 'soupeDeRien', 'soupe-de-rien', 'Soupe de rien', '1 repas gratuit par partie.'],
    ['4b', 'tablePourTous', 'table-pour-tous', 'Table pour tous', 'Cuisine à 3 : 1 ration de moins par soir.'],
    [5, 'derniereReserve', 'derniere-reserve', 'Dernière réserve', 'La 1re famine ne tue personne.'],
  ]),
  arbre('atelier', 'Bricoleurs', [
    [1, 'filetsRepares', 'filets-repares', 'Filets réparés', '+1 ration par fouille.'],
    ['2a', 'oeil', 'oeil', 'L\'œil', 'Avant de fouiller : voir si 1 objet se cache ici.'],
    ['2b', 'gants', 'gants', 'Gants', 'Fouille : 15 % d\'accidents en moins. Île : +1 planche réparée.'],
    ['3a', 'flair', 'flair', 'Le flair', 'Voir aussi 1 île d\'avance.'],
    ['3b', 'boiteAOutils', 'boite-a-outils', 'Boîte à outils', '1 outil au départ.'],
    ['4a', 'doubleFond', 'double-fond', 'Double fond', '1 île de plus cache un objet.'],
    ['4b', 'secondPassage', 'second-passage', 'Second passage', 'La 2e fouille rapporte les 3/4.'],
    [5, 'lAtelier', 'atelier', 'L\'atelier', '1 fois par partie, un soir : un objet ou un radeau neuf.'],
  ]),
  arbre('rescapes', 'Rescapés', [
    [1, 'pansements', 'pansements', 'Pansements', 'Guérison 10 % plus probable.'],
    ['2a', 'nerfsSolides', 'nerfs-solides', 'Nerfs solides', 'Moral perdu en mission : 2 fois moins.', { secret: true }],
    ['2b', 'belleTrousse', 'belle-trousse', 'Belle trousse', 'Récompense : 3 médicaments au lieu de 2.', { secret: true }],
    ['3a', 'tenirDebout', 'tenir-debout', 'Tenir debout', 'Un blessé peut aider, au mieux à moitié.', { secret: true }],
    ['3b', 'quarantaine', 'quarantaine', 'Quarantaine', 'Contagion réduite de 25 %.'],
    // Repli prévu par le plan (annexe C) : l'écran de recrutement ne montre que 2 personnes.
    ['4a', 'mainTendue', 'main-tendue', 'Main tendue', 'Récompense : la recrue arrive avec 1 médicament.', { secret: true }],
    ['4b', 'adieux', 'adieux', 'Adieux', 'Un deuil pèse 2 fois moins.'],
    [5, 'releve', 'releve', 'La relève', 'Le bonus du chef reste après sa mort.'],
  ]),
];

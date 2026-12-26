/** Les 12 bonus (« savoirs » dans le code) (ARCHI § 7). `seuils[n]` : prix pour passer du niveau n au niveau n + 1. */
const savoir = (id, nom, rang, types, seuils, description) => ({
  id, nom, rang, types, niveauMax: seuils.length, seuils, description,
});

export const competences = [
  savoir('filets', 'Filets réparés', 'D', ['ResourceMultiplier'], [8, 14, 22], 'La fouille rapporte 3 % de plus par niveau.'),
  savoir('rations', 'Petites parts', 'D', ['FoodEfficiency'], [8, 14, 22], 'On mange 2 % de moins par niveau.'),
  savoir('chants', 'Chants du soir', 'D', ['MoraleBoost'], [8, 14, 22], 'Les bonnes nouvelles remontent 5 % de plus le moral.'),
  savoir('coquillages', 'Collection de coquillages', 'D', ['Useless'], [5], 'Ne sert à rien. Mais ils sont jolis.'),
  savoir('voiles', 'Voiles recousues', 'C', ['NavigationSpeed'], [12, 20, 30], 'Le radeau va 1,5 % plus vite par niveau.'),
  savoir('eau-bouillie', 'Eau bouillie', 'C', ['DiseaseResistance'], [12, 20, 30], 'On tombe 5 % moins malade par niveau.'),
  savoir('noeuds', 'Nœuds doublés', 'C', ['AccidentReduction'], [12, 20, 30], 'Les accidents sont 5 % plus rares par niveau.'),
  savoir('marche', 'Cadence forcée', 'B', ['NavigationSpeed', 'CrewEfficiency', 'MoraleDown'], [18, 28, 40],
    'Plus vite et plus efficace, mais le moral remonte moins bien.'),
  savoir('feux', 'Feux sur la plage', 'B', ['RecruitChance', 'FoodWasting'], [18, 28],
    'Les recrues talentueuses viennent plus souvent, mais on mange un peu plus.'),
  savoir('courants', 'Lire les courants', 'A', ['ExplorationInsight', 'LuckyEvent'], [25, 35, 50],
    'Plus de découvertes sur les îles et plus de bonnes surprises.'),
  savoir('coque', 'Radeau plus léger', 'S', ['NavigationSpeed', 'ResourceMultiplier', 'AccidentIncrease'], [40, 60],
    'Plus vite et de meilleures fouilles, mais plus d\'accidents.'),
  savoir('derniere-reserve', 'Dernière réserve', 'SS', ['SpecialSkill'], [80],
    'Une fois par partie, la première famine ne tue personne.'),
];

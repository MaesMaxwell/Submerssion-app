/**
 * Les 6 combos (PLAN_V5 § 3 ; textes : redaction/v6/5.md), un par paire de groupes. Données seulement : la
 * règle d'allumage et le compte sont dans moteur/combos.js.
 * Pêche, voile et conserves valent moins que dans redaction/v6/5.md (4 rations, 20 %, 2 fois) : réglage au simulateur.
 * `cle` : ce que l'effet touche, lue par le moteur (`comboActif`) ; `valeur` : sa force, écrite dans `texte`.
 */
export const combos = [
  { id: 'peche', nom: 'La grande pêche', groupes: ['mer', 'cambuse'], cle: 'peche', valeur: 1,
    raison: 'Les uns pêchent, les autres cuisinent.', texte: '+1 ration par jour en mer.' },
  { id: 'voile', nom: 'La grande voile', groupes: ['mer', 'atelier'], cle: 'vitesse', valeur: 0.06,
    raison: 'On fabrique la voile, on sait la tenir.', texte: 'Radeau 6 % plus rapide.' },
  { id: 'conserves', nom: 'Les conserves', groupes: ['cambuse', 'atelier'], cle: 'fouille', valeur: 1.5,
    raison: 'On ouvre les caisses, on met en bocaux.', texte: 'Chaque fouille rapporte moitié plus.' },
  { id: 'eclair', nom: 'La fouille éclair', groupes: ['atelier', 'rescapes'], cle: 'eclair', valeur: 1,
    raison: 'On sait où chercher, et comment ouvrir.', texte: '1re fouille d\'une île : 0 jour, objet trouvé.' },
  { id: 'sauveteurs', nom: 'Les sauveteurs', groupes: ['mer', 'rescapes'], cle: 'recrue', valeur: 1,
    raison: 'On repère et on repêche les gens.', texte: '1 personne de plus à chaque île.' },
  { id: 'bouillon', nom: 'Le bouillon', groupes: ['cambuse', 'rescapes'], cle: 'soins', valeur: 1,
    raison: 'Un repas chaud qui remet debout.', texte: 'Chaque soir : tous les malades et blessés guérissent.' },
];

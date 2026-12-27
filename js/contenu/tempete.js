/**
 * Les 8 problèmes de la grande tempête (PLAN_V4). Données seulement : `moteur/tempete.js` applique.
 * `rate` (personne), `moitie` (autre groupe), `gain` (bon groupe, au moins 2 à bord).
 * Effets : jours, vivres, moral, blesses, malades, medicaments, outils,
 * `victime` (« meurt » ou « blessee »), `vent` (prochain trajet plus court d'environ 1 jour).
 */
export const tempete = [
  { id: 'voile', groupe: 'mer', titre: 'La voile se déchire', description: 'Le vent passe à travers.',
    rate: { jours: -2 }, moitie: { jours: -1 }, gain: { vent: 1 } },
  { id: 'eau', groupe: 'mer', titre: '{victime} à l\'eau !', description: 'Il faut aller chercher {victime}.',
    rate: { victime: 'meurt' }, moitie: { victime: 'blessee' }, gain: { moral: 6 } },
  { id: 'rations', groupe: 'cambuse', titre: 'Les rations prennent l\'eau', description: 'Les sacs trempent.',
    rate: { vivres: -8 }, moitie: { vivres: -4 }, gain: { vivres: 3 } },
  { id: 'froid', groupe: 'cambuse', titre: 'Tout le monde a froid', description: 'Les dents claquent.',
    rate: { malades: 2 }, moitie: { malades: 1 }, gain: { moral: 8 } },
  { id: 'radeau', groupe: 'atelier', titre: 'Le radeau se fend', description: 'Une planche s\'ouvre.',
    rate: { blesses: 2 }, moitie: { blesses: 1 }, gain: { outils: 1 } },
  { id: 'mat', groupe: 'atelier', titre: 'Le mât va tomber', description: 'Ça craque en haut.',
    rate: { jours: -1, blesses: 1 }, moitie: { jours: -1 }, gain: { outils: 1 } },
  { id: 'caisses', groupe: 'rescapes', titre: 'Des caisses s\'écroulent', description: 'Quelqu\'un est coincé dessous.',
    rate: { blesses: 2 }, moitie: { blesses: 1 }, gain: { medicaments: 1 } },
  { id: 'panique', groupe: 'rescapes', titre: 'La panique à bord', description: 'Tout le monde crie.',
    rate: { moral: -16 }, moitie: { moral: -8 }, gain: { moral: 8 } },
];

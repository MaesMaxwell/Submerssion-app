/** Événements du soir à bord (contenu inventé). `si` : conditions facultatives. */
const ev = (id, titre, ton, description, effets, si = {}, poids = 2) => ({
  id, titre, ton, poids, description, si, effets,
});

export const evenementsEquipe = [
  ev('histoire', 'Une histoire autour du feu', 'bon', 'Chacun raconte sa maison. Les visages se détendent.', { moral: 6 }),
  ev('dorade', 'Une belle prise', 'bon', 'Une ligne oubliée remonte un gros poisson.', { vivres: [2, 3], moral: 2 }),
  ev('pluie', 'La pluie douce', 'bon', 'On remplit les bidons et on se lave enfin.', { moral: 4, risque: -0.02 }),
  ev('chanson', 'Une chanson reprise', 'bon', 'Quelqu\'un chantonne, puis tout le radeau chante.', { moral: 7 }, { moralMin: 40 }),
  ev('querelle', 'Une querelle pour une place', 'mauvais', 'Deux équipiers en viennent aux mains près du mât.', { moral: -6 }, { moralMax: 55 }),
  ev('moisi', 'Des rations moisies', 'mauvais', 'Un sac resté humide est perdu.', { vivres: [-4, -2] }),
  ev('rat', 'Un rat dans les sacs', 'mauvais', 'Il a eu le temps de se servir et de salir le reste.', { vivres: -2, risque: 0.02 }),
  ev('cauchemars', 'Une nuit agitée', 'mauvais', 'La mer gronde. Personne ne dort vraiment.', { moral: -4 }, { lieu: 'mer' }),
  ev('dauphins', 'Des dauphins', 'bon', 'Ils accompagnent le radeau jusqu\'à la nuit.', { moral: 6 }, { lieu: 'mer' }, 1),
  ev('racines', 'Des racines à manger', 'bon', 'En montant le camp, on déterre de quoi manger.', { vivres: [2, 4] }, { lieu: 'ile' }),
  ev('moustiques', 'Un nuage d\'insectes', 'mauvais', 'La nuit est pleine de moustiques.', { risque: 0.04, moral: -3 }, { lieu: 'ile' }),
  ev('bricolage', 'Un bricolage ingénieux', 'bon', 'Avec vos outils, on fabrique un piège. Un crabe !', { moral: 3, vivres: 1 }, { objet: 'outils' }, 1),
  ev('arme-nettoyee', 'Les armes au grand jour', 'mauvais', 'On nettoie un fusil. Le silence se fait à bord.', { moral: -4 }, { objet: 'armes' }, 1),
  ev('herboriste', 'Une tisane amère', 'bon', 'Une recette de famille soulage les fiévreux.', { risque: -0.04, moral: 2 }, {}, 1),
  ev('desespoir', 'Le doute s\'installe', 'mauvais', 'Certains se demandent si le refuge existe.', { moral: -5 }, { moralMax: 40 }),
  ev('entaille', 'Une écharde profonde', 'mauvais', 'Le bois du radeau blesse une main.', { blesses: 1 }, {}, 1),
];

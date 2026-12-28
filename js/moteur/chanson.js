/**
 * La chanson du port (mini-jeu n° 10) : où en est la suite répétée. Fonction pure, lue par le moteur (note,
 * fin du jeu) et par l'interface (quel couplet montrer) ; elle ne calcule aucun gain.
 */

/**
 * `m` : { disposition: { couplets, pardon }, touches }. Rend { couplet, position, erreurs, fini } : couplets
 * réussis, notes justes du couplet en cours, fausses notes. Une fausse note pardonnée ne fait pas avancer.
 */
export function avancer(m) {
  const { couplets, pardon } = m.disposition;
  let couplet = 0;
  let position = 0;
  let erreurs = 0;
  for (const note of m.touches) {
    if (couplet >= couplets.length || erreurs > pardon) break;
    if (note !== couplets[couplet][position]) erreurs += 1;
    else {
      position += 1;
      if (position === couplets[couplet].length) { couplet += 1; position = 0; }
    }
  }
  return { couplet, position, erreurs, fini: couplet >= couplets.length || erreurs > pardon };
}

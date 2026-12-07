// Estimate genre probabilities from the catalog's editorial mood labels.
export function learnGenres(films) {
  const vocabulary = new Set(films.flatMap((f) => f.genres))
  const groups = new Map()
  for (const film of films) {
    if (!groups.has(film.mood))
      groups.set(film.mood, { counts: new Map(), total: 0 })
    const group = groups.get(film.mood)
    for (const genre of film.genres) {
      group.counts.set(genre, (group.counts.get(genre) || 0) + 1)
      group.total++
    }
  }
  function score(mood, film) {
    const group = groups.get(mood)
    if (!group || !film.genres.length) return 0
    return (
      film.genres.reduce(
        (sum, g) =>
          sum +
          ((group.counts.get(g) || 0) + 1) / (group.total + vocabulary.size),
        0,
      ) / film.genres.length
    )
  }
  function profile(mood) {
    const group = groups.get(mood)
    if (!group) return []
    return Array.from(group.counts, ([genre, occurrences]) => ({
      genre,
      occurrences,
      weight: (occurrences + 1) / (group.total + vocabulary.size),
    })).sort((a, b) => b.occurrences - a.occurrences || a.genre.localeCompare(b.genre, 'ru'))
  }
  return { score, profile }
}

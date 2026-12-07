export function recommend(
  answers,
  films,
  model,
  year = new Date().getFullYear(),
  preferences = {},
) {
  const mood =
    preferences.manualMood ||
    Object.entries(model)
      .map(([label, weights]) => ({
        label,
        score:
          weights.day[answers.day] +
          weights.mood[answers.mood] +
          weights.want[answers.want],
      }))
      .sort((a, b) => b.score - a.score)[0].label
  const companyGenres = {
    alone: ['драма', 'детектив', 'документальный'],
    partner: ['мелодрама', 'музыка'],
    friends: ['комедия', 'боевик', 'ужасы'],
    family: ['семейный'],
  }
  function scoreParts(film) {
    const age = year - film.year
    const era = age <= 3 ? 'short' : age >= 30 ? 'std' : 'long'
    const company = (companyGenres[answers.company] || []).some((g) =>
      film.genres.includes(g),
    )
    const preferred =
      film.genres.reduce(
        (n, g) => n + (preferences.affinities?.get(g) || 0),
        0,
      ) / film.genres.length
    const yearBonus = answers.format === era ? 4 : 0
    const companyBonus = company ? 2 : 0
    const preferenceBonus = Math.tanh(preferred)
    const genreBonus = preferences.genreFit?.(mood, film) || 0
    const ratingBonus = (film.rating_kp || 0) / 10
    const total = yearBonus + companyBonus + preferenceBonus + genreBonus + ratingBonus
    return { yearBonus, companyBonus, preferenceBonus, genreBonus, ratingBonus, total }
  }
  const score = (film) => scoreParts(film).total
  const candidates = films.filter((f) => f.mood === mood)
  candidates.sort(
    (a, b) =>
      Number(!!preferences.watched?.has(a.id)) -
        Number(!!preferences.watched?.has(b.id)) ||
      score(b) - score(a) ||
      a.id - b.id,
  )
  if (candidates.length < 5 && preferences.genreFit) {
    const others = films.filter((f) => f.mood !== mood)
    others.sort(
      (a, b) =>
        preferences.genreFit(mood, b) - preferences.genreFit(mood, a) ||
        score(b) - score(a),
    )
    candidates.push(...others.slice(0, 5 - candidates.length))
  }
  const selected = candidates.slice(0, 5)
  if (preferences.onRanking) {
    const describe = (film, index) => ({
      rank: index + 1,
      id: film.id,
      title: film.title_ru,
      year: film.year,
      genres: film.genres,
      selection: film.mood === mood ? 'exact_mood' : 'adjacent_genres',
      watched: Boolean(preferences.watched?.has(film.id)),
      score: scoreParts(film),
    })
    preferences.onRanking({
      films: selected.map(describe),
      firstOutside: candidates[5] ? describe(candidates[5], 5) : null,
    })
  }
  return { mood, films: selected }
}

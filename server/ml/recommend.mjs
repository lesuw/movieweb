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
  function score(film) {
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
    return (
      (answers.format === era ? 4 : 0) +
      (company ? 2 : 0) +
      Math.tanh(preferred) +
      (preferences.genreFit?.(mood, film) || 0) +
      (film.rating_kp || 0) / 10
    )
  }
  const candidates = films.filter((f) => f.mood === mood)
  candidates.sort(
    (a, b) =>
      Number(!!preferences.watched?.has(a.id)) -
        Number(!!preferences.watched?.has(b.id)) ||
      score(b) - score(a) ||
      a.id - b.id,
  )
  if (candidates.length < 3 && preferences.genreFit) {
    const others = films.filter((f) => f.mood !== mood)
    others.sort(
      (a, b) =>
        preferences.genreFit(mood, b) - preferences.genreFit(mood, a) ||
        score(b) - score(a),
    )
    candidates.push(...others.slice(0, 3 - candidates.length))
  }
  return { mood, films: candidates.slice(0, 3) }
}

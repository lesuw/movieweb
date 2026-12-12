import { useState } from 'react'
import { Link } from 'react-router-dom'
import { sections } from './sections'
import { asset } from './api'

export function GuestLibrary() {
  return (
    <main className="gen gen--minimal">
      <div className="stars" aria-hidden="true" />
      <div className="stars stars--blur" aria-hidden="true" />

      <section className="gen-min library-guest">
        <div className="gen-min-head">
          <span className="gen-eyebrow">Коллекция</span>
          <h1 className="gen-min-title">Моя библиотека</h1>
          <p className="gen-min-sub">
            Сохраняйте фильмы в избранное, отмечайте просмотренное и собирайте
            список «Хочу посмотреть».
          </p>
        </div>

        <div className="q-card q-card--min guest-invite">
          <h2 className="guest-title">Библиотека доступна после входа</h2>
          <p className="guest-text">
            Войдите в аккаунт, чтобы фильмы сохранялись на сервере и были
            доступны с любого устройства.
          </p>
          <div className="guest-actions">
            <Link className="hero-button guest-button" to="/login">
              Войти
            </Link>
            <Link className="guest-link" to="/register">
              Зарегистрироваться
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}

function filmTitle(film) {
  return film.title_ru ?? film.title ?? 'Без названия'
}

function filmRating(film) {
  return film.rating_kp ?? film.rating
}

export function Library({ catalog, library }) {
  const [tab, setTab] = useState('fav')
  const [query, setQuery] = useState('')
  const [genre, setGenre] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [rating, setRating] = useState(0)
  const [sort, setSort] = useState('title')

  const counts = Object.fromEntries(
    Object.keys(sections).map((id) => [
      id,
      library.marks.filter((m) => m.tab === id).length,
    ]),
  )
  const source = library.marks
    .filter((m) => m.tab === tab)
    .map((m) => m.film)

  const films = source.filter(
    (f) =>
      filmTitle(f)
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (!genre || (f.genres || []).includes(genre)) &&
      (!from || f.year >= Number(from)) &&
      (!to || f.year <= Number(to)) &&
      (!rating || (filmRating(f) || 0) >= rating),
  )

  films.sort((a, b) =>
    sort === 'rating'
      ? (filmRating(b) || 0) - (filmRating(a) || 0)
      : sort === 'year'
        ? b.year - a.year
        : filmTitle(a).localeCompare(filmTitle(b), 'ru'),
  )

  const hasFilters = query || genre || from || to || rating > 0

  function resetFilters() {
    setQuery('')
    setGenre('')
    setFrom('')
    setTo('')
    setRating(0)
  }

  return (
    <main className="gen gen--minimal">
      <div className="stars" aria-hidden="true" />
      <div className="stars stars--blur" aria-hidden="true" />

      <section className="gen-min lib library-page">
        <div className="gen-min-head">
          <span className="gen-eyebrow">Коллекция</span>
          <h1 className="gen-min-title">Библиотека</h1>
          <p className="gen-min-sub">Фильтры применяются сразу</p>
        </div>

        <div className="lib-tabs">
          {Object.entries(sections).map(([id, label]) => (
            <button
              key={id}
              className={`lib-tab ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
              <span className="lib-tab-count">{counts[id]}</span>
            </button>
          ))}
        </div>

        <section className="lib-filter">
          <div className="lib-fields">
            <label className="lib-field">
              <span>Поиск</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Название фильма"
              />
            </label>
            <label className="lib-field">
              <span>Жанр</span>
              <select value={genre} onChange={(e) => setGenre(e.target.value)}>
                <option value="">Все жанры</option>
                {catalog.genres.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <label className="lib-field">
              <span>Год от</span>
              <input
                type="number"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                placeholder="1990"
              />
            </label>
            <label className="lib-field">
              <span>Год до</span>
              <input
                type="number"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="2026"
              />
            </label>
            <label className="lib-field">
              <span>Сортировка</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="title">По названию</option>
                <option value="year">Сначала новые</option>
                <option value="rating">По рейтингу</option>
              </select>
            </label>
          </div>

          <h2 className="lib-filter-title lib-filter-title--gap">
            Минимальный рейтинг
          </h2>
          <div className="rating-row">
            <input
              type="range"
              min="0"
              max="10"
              step="0.5"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="rating-slider"
              aria-label="Минимальный рейтинг"
            />
            <span className="rating-badge">{rating.toFixed(1)} / 10</span>
          </div>
          {hasFilters && (
            <button className="gen-reset lib-reset" onClick={resetFilters}>
              Сбросить фильтры
            </button>
          )}
        </section>

        <div className="lib-list">
          {films.length === 0 && (
            <p className="lib-empty">
              Ничего не найдено. Ослабьте фильтры или{' '}
              <Link to="/catalog">перейдите в каталог</Link>.
            </p>
          )}
          {films.map((film) => {
            const ratingValue = filmRating(film)
            return (
              <Link
                className="lib-card"
                key={film.id}
                to={'/film/' + film.id}
              >
                <div className="lib-poster">
                  {film.poster ? (
                    <img src={asset(film.poster)} alt="" loading="lazy" />
                  ) : (
                    <span className="lib-poster-letter">
                      {filmTitle(film).charAt(0)}
                    </span>
                  )}
                </div>
                <div className="lib-info">
                  <h3 className="lib-title">{filmTitle(film)}</h3>
                  <p className="lib-meta">
                    {film.year}
                    {ratingValue ? (
                      <>
                        {' · '}
                        <span className="lib-star">★</span> {ratingValue}
                      </>
                    ) : null}
                  </p>
                  <p className="lib-genres">
                    {(film.genres || []).join(' · ')}
                  </p>
                </div>
                <span className="lib-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            )
          })}
        </div>
      </section>
    </main>
  )
}

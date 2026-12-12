import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { sections } from './sections'
import { asset } from './api'

export function FilmCards({ films, onOpen }) {
  return (
    <div className="catalog-grid">
      {films.map((f) => {
        const rating = f.rating_kp ?? f.rating
        return (
          <button
            type="button"
            className="movie-tile"
            key={f.id}
            onClick={() => onOpen(f)}
          >
            <span className="movie-poster">
              <img src={asset(f.poster)} alt="" loading="lazy" />
              {rating ? <span className="movie-rating">★ {rating}</span> : null}
            </span>
            <strong>{f.title_ru ?? f.title}</strong>
            <small>
              {f.year} · {(f.genres || []).join(', ')}
            </small>
          </button>
        )
      })}
    </div>
  )
}

export function Catalog({ catalog, loading, onOpen }) {
  const [query, setQuery] = useState('')
  const [genre, setGenre] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [rating, setRating] = useState(0)
  const [sort, setSort] = useState('title')

  const films = (catalog.films || []).filter(
    (f) =>
      [f.title_ru, f.title, f.original_title].some((s) =>
        s?.toLowerCase().includes(query.trim().toLowerCase()),
      ) &&
      (!genre || (f.genres || []).includes(genre)) &&
      (!from || f.year >= Number(from)) &&
      (!to || f.year <= Number(to)) &&
      (!rating || (f.rating_kp ?? f.rating ?? 0) >= rating),
  )

  films.sort((a, b) =>
    sort === 'rating'
      ? (b.rating_kp ?? b.rating ?? 0) - (a.rating_kp ?? a.rating ?? 0)
      : sort === 'year'
        ? b.year - a.year
        : (a.title_ru ?? a.title).localeCompare(b.title_ru ?? b.title, 'ru'),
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
    <main className="gen gen--minimal gen--catalog">
      <div className="stars" aria-hidden="true" />
      <div className="stars stars--blur" aria-hidden="true" />

      <section className="gen-min catalog-page">
        <div className="gen-min-head">
          <span className="gen-eyebrow">Афиша</span>
          <h1 className="gen-min-title">Каталог фильмов</h1>
          <p className="gen-min-sub">
            Найдите фильм по жанру, году и рейтингу
          </p>
        </div>

        <section className="lib-filter catalog-filter">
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

          <div className="catalog-toolbar">
            <span className="catalog-count">
              Найдено: <strong>{films.length}</strong>
            </span>
            {hasFilters && (
              <button className="gen-reset lib-reset" onClick={resetFilters}>
                Сбросить фильтры
              </button>
            )}
          </div>
        </section>

        {loading && !catalog.films?.length ? (
          <div className="catalog-grid catalog-grid--skeleton" aria-hidden="true">
            {Array.from({ length: 10 }, (_, index) => (
              <span className="movie-skeleton" key={index} />
            ))}
          </div>
        ) : films.length ? (
          <FilmCards films={films} onOpen={onOpen} />
        ) : (
          <p className="lib-empty">
            Фильмы не найдены.{' '}
            <button className="gen-reset" onClick={resetFilters}>
              Сбросить фильтры
            </button>
          </p>
        )}
      </section>
    </main>
  )
}

export function FilmPage({
  film,
  loading,
  user,
  library,
  onBack,
  onLogin,
  onMark,
  onRate,
}) {
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [film?.id])

  if (loading && !film) {
    return (
      <main className="gen gen--minimal">
        <div className="stars" aria-hidden="true" />
        <section className="gen-min film-shell">
          <p className="film-status">Загружаем карточку фильма…</p>
        </section>
      </main>
    )
  }

  if (!film) {
    return (
      <main className="gen gen--minimal">
        <div className="stars" aria-hidden="true" />
        <section className="gen-min film-shell">
          <button className="film-back" onClick={onBack}>
            ← Назад
          </button>
          <div className="q-card q-card--min guest-invite">
            <h1 className="guest-title">Фильм не найден</h1>
            <p className="guest-text">
              Возможно, карточка была удалена или ссылка устарела.
            </p>
            <Link className="hero-button guest-button" to="/catalog">
              Открыть каталог
            </Link>
          </div>
        </section>
      </main>
    )
  }

  const title = film.title_ru ?? film.title
  const rating = film.rating_kp ?? film.rating
  const description = film.description_ru ?? film.description
  const myRating = library.ratings[film.id] || 0
  const marked = (tab) =>
    library.marks.some((m) => m.tab === tab && m.film.id === film.id)

  return (
    <main className="gen gen--minimal film-page">
      <div className="stars" aria-hidden="true" />
      <div className="stars stars--blur" aria-hidden="true" />

      <section className="gen-min film-shell">
        <button className="film-back" onClick={onBack}>
          ← Назад
        </button>

        <article className="film-hero">
          <div className="film-poster">
            {film.poster ? (
              <img src={asset(film.poster)} alt={'Постер фильма «' + title + '»'} />
            ) : (
              <span className="film-poster-letter">
                {(title || '?').charAt(0)}
              </span>
            )}
          </div>

          <div className="film-info">
            <span className="gen-eyebrow">Карточка фильма</span>
            <h1 className="film-title">{title}</h1>
            {film.original_title && (
              <p className="film-original">{film.original_title}</p>
            )}

            <div className="film-meta">
              <span>{film.year}</span>
              {film.runtime_minutes ? (
                <span>{film.runtime_minutes} мин</span>
              ) : null}
              {rating ? (
                <span className="film-rating">
                  <span aria-hidden="true">★</span> {rating}
                  <small> / 10</small>
                </span>
              ) : null}
            </div>

            <div className="film-genres">
              {(film.genres || []).map((g) => (
                <span className="film-genre" key={g}>
                  {g}
                </span>
              ))}
            </div>

            <section className="film-description-block">
              <h2>Описание</h2>
              <p>{description}</p>
            </section>

            {user ? (
              <>
                <div className="film-actions">
                  {Object.entries(sections).map(([tab, label]) => {
                    const active = marked(tab)
                    return (
                      <button
                        key={tab}
                        type="button"
                        className={'film-action' + (active ? ' active' : '')}
                        aria-pressed={active}
                        onClick={() => onMark(film.id, tab, !active)}
                      >
                        <span className="film-action-icon" aria-hidden="true">
                          {tab === 'fav' ? '♥' : tab === 'watched' ? '✓' : '＋'}
                        </span>
                        {label}
                      </button>
                    )
                  })}
                </div>

                <div className="film-rating-picker">
                  <div className="film-rating-head">
                    <span className="film-rating-label">Моя оценка</span>
                    <span className="film-rating-value">
                      {myRating ? myRating + ' / 10' : 'Не оценено'}
                    </span>
                  </div>
                  <div
                    className="film-rating-buttons"
                    role="group"
                    aria-label="Моя оценка"
                  >
                    {Array.from({ length: 10 }, (_, index) => {
                      const value = index + 1
                      const active = myRating === value
                      return (
                        <button
                          key={value}
                          type="button"
                          className={
                            'film-rating-btn' + (active ? ' active' : '')
                          }
                          aria-pressed={active}
                          onClick={() => onRate(film.id, value)}
                        >
                          {value}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="film-guest">
                <p>
                  Войдите, чтобы добавить фильм в избранное, отметить его
                  просмотренным, сохранить на будущее и поставить оценку.
                </p>
                <div className="guest-actions">
                  <button className="hero-button guest-button" onClick={onLogin}>
                    Войти
                  </button>
                </div>
              </div>
            )}
          </div>
        </article>
      </section>
    </main>
  )
}

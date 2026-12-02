import { useEffect, useRef, useState } from 'react'
import { sections } from './sections'
export function FilmCards({ films, onOpen }) {
  return (
    <div className="catalog-grid">
      {films.map((f) => (
        <button
          type="button"
          className="movie-tile"
          key={f.id}
          onClick={() => onOpen(f)}
        >
          <img src={f.poster} alt="" loading="lazy" />
          <strong>{f.title_ru}</strong>
          <small>
            {f.year} · {f.genres.join(', ')}
            {f.rating_kp ? ' · ★ ' + f.rating_kp : ''}
          </small>
        </button>
      ))}
    </div>
  )
}
export function Catalog({ catalog, library, personal, onOpen, onBrowse }) {
  const [tab, setTab] = useState('fav'),
    [query, setQuery] = useState(''),
    [genre, setGenre] = useState(''),
    [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [rating, setRating] = useState(''),
    [sort, setSort] = useState('title')
  const source = personal
    ? library.marks.filter((m) => m.tab === tab).map((m) => m.film)
    : catalog.films
  const films = source.filter(
    (f) =>
      [f.title_ru, f.original_title].some((s) =>
        s?.toLowerCase().includes(query.trim().toLowerCase()),
      ) &&
      (!genre || f.genres.includes(genre)) &&
      (!from || f.year >= Number(from)) &&
      (!to || f.year <= Number(to)) &&
      (!rating || f.rating_kp >= Number(rating)),
  )
  films.sort((a, b) =>
    sort === 'rating'
      ? (b.rating_kp || 0) - (a.rating_kp || 0)
      : sort === 'year'
        ? b.year - a.year
        : a.title_ru.localeCompare(b.title_ru, 'ru'),
  )
  return (
    <section className="panel">
      <h1>{personal ? 'Моя библиотека' : 'Каталог фильмов'}</h1>
      {personal && (
        <div className="tools">
          {Object.entries(sections).map(([id, title]) => (
            <button
              key={id}
              aria-pressed={id === tab}
              onClick={() => setTab(id)}
            >
              {title}
            </button>
          ))}
        </div>
      )}
      <div className="filters">
        <label>
          Название
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          Жанр
          <select value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="">Все жанры</option>
            {catalog.genres.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Год от
          <input
            type="number"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Год до
          <input
            type="number"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <label>
          Рейтинг от
          <input
            type="number"
            min="0"
            max="10"
            step=".1"
            value={rating}
            onChange={(e) => setRating(e.target.value)}
          />
        </label>
        <label>
          Сортировка
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="title">По названию</option>
            <option value="year">Сначала новые</option>
            <option value="rating">По рейтингу</option>
          </select>
        </label>
      </div>
      {films.length ? (
        <FilmCards films={films} onOpen={onOpen} />
      ) : (
        <p>
          Фильмы не найдены.{' '}
          {personal && <button onClick={onBrowse}>Перейти в каталог</button>}
        </p>
      )}
    </section>
  )
}
export function Detail({
  film,
  user,
  library,
  onMark,
  onRate,
  onClose,
  onLogin,
}) {
  const dialog = useRef(null)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="film-dialog"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      aria-label={film.title_ru}
    >
      <div className="panel">
        <button autoFocus onClick={onClose}>
          Закрыть
        </button>
        <div className="film-detail">
          <img
            src={film.poster}
            alt={'Постер фильма «' + film.title_ru + '»'}
          />
          <section>
            <h2>{film.title_ru}</h2>
            <p>
              {film.original_title} · {film.year}
              {film.runtime_minutes
                ? ' · ' + film.runtime_minutes + ' мин'
                : ''}
            </p>
            <p>
              {film.genres.join(' · ')}
              {film.rating_kp ? ' · ★ ' + film.rating_kp : ''}
            </p>
            <p>{film.description_ru}</p>
            {user ? (
              <>
                <div className="tools">
                  {Object.entries(sections).map(([tab, title]) => {
                    const marked = library.marks.some(
                      (m) => m.tab === tab && m.film.id === film.id,
                    )
                    return (
                      <button
                        key={tab}
                        aria-pressed={marked}
                        onClick={() => onMark(film.id, tab, !marked)}
                      >
                        {marked ? '✓ ' : ''}
                        {title}
                      </button>
                    )
                  })}
                </div>
                <label>
                  Моя оценка
                  <select
                    value={library.ratings[film.id] || ''}
                    onChange={(e) => onRate(film.id, Number(e.target.value))}
                  >
                    <option disabled value="">
                      Выберите оценку
                    </option>
                    {Array.from({ length: 10 }, (_, i) => (
                      <option key={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <button onClick={onLogin}>Войти, чтобы сохранить фильм</button>
            )}
          </section>
        </div>
      </div>
    </dialog>
  )
}

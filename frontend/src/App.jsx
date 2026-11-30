import { useState } from 'react'
import './App.css'

const QUESTIONS = [
  {
    id: 'day',
    title: 'Как прошёл день?',
    options: [
      { value: 'hard', label: 'Тяжёлый' },
      { value: 'usual', label: 'Обычный' },
      { value: 'great', label: 'Отличный' },
      { value: 'tired', label: 'Устал' },
    ],
  },
  {
    id: 'mood',
    title: 'Какое сейчас настроение?',
    options: [
      { value: 'sad', label: 'Грустное' },
      { value: 'calm', label: 'Спокойное' },
      { value: 'fun', label: 'Весёлое' },
      { value: 'tense', label: 'Напряжённое' },
    ],
  },
  {
    id: 'company',
    title: 'С кем будешь смотреть?',
    options: [
      { value: 'alone', label: 'Один' },
      { value: 'partner', label: 'С партнёром' },
      { value: 'friends', label: 'С друзьями' },
      { value: 'family', label: 'С семьёй' },
    ],
  },
  {
    id: 'want',
    title: 'Чего хочется от фильма?',
    options: [
      { value: 'laugh', label: 'Посмеяться' },
      { value: 'feel', label: 'Попереживать' },
      { value: 'think', label: 'Подумать' },
      { value: 'thrill', label: 'Острых ощущений' },
    ],
  },
  {
    id: 'format',
    title: 'Сколько времени есть?',
    options: [
      { value: 'short', label: 'До 1,5 ч' },
      { value: 'std', label: 'Около 2 ч' },
      { value: 'long', label: 'Залипнуть надолго' },
      { value: 'any', label: 'Без разницы' },
    ],
  },
]

const RESULT_MAP = {
  laugh: { genre: 'Комедия', films: ['1+1', 'Мальчишник в Вегасе', 'Джентльмены'] },
  feel: { genre: 'Драма', films: ['Зелёная миля', 'Форрест Гамп', 'Интерстеллар'] },
  think: { genre: 'Фантастика / детектив', films: ['Начало', 'Достать ножи', 'Дюна'] },
  thrill: { genre: 'Триллер', films: ['Тихое место', 'Джокер', 'Паразиты'] },
}

function getResult(answers) {
  const want = answers.want || 'feel'
  return RESULT_MAP[want] || RESULT_MAP.feel
}

/* ===== Библиотека: данные ===== */

const GENRES = [
  'Боевик', 'Комедия', 'Драма', 'Ужасы',
  'Фантастика', 'Приключения', 'Мультфильм', 'Криминал',
  'Мелодрама', 'Детектив', 'Триллер', 'Вестерн',
  'Музыка', 'Семейный', 'Фэнтези', 'История',
  'Документальный', 'Военный',
]

const TABS = [
  { id: 'fav', label: 'Избранное' },
  { id: 'watched', label: 'Просмотрено' },
  { id: 'watchlist', label: 'Хочу посмотреть' },
]

const FILMS = [
  { id: 1, title: 'Истребитель демонов: Бесконечный замок', year: 2025, rating: 7.7, genres: ['Фэнтези', 'Приключения', 'Мультфильм'], tab: 'fav' },
  { id: 2, title: 'Унесённые призраками', year: 2001, rating: 8.5, genres: ['Фэнтези', 'Мультфильм', 'Приключения'], tab: 'fav' },
  { id: 3, title: 'Интерстеллар', year: 2014, rating: 8.7, genres: ['Фантастика', 'Драма'], tab: 'fav' },
  { id: 4, title: 'Начало', year: 2010, rating: 8.8, genres: ['Фантастика', 'Триллер'], tab: 'watched' },
  { id: 5, title: 'Зелёная миля', year: 1999, rating: 9.1, genres: ['Драма', 'Фэнтези'], tab: 'watched' },
  { id: 6, title: 'Достать ножи', year: 2019, rating: 8.0, genres: ['Детектив', 'Комедия'], tab: 'watched' },
  { id: 7, title: 'Дюна', year: 2021, rating: 8.0, genres: ['Фантастика', 'Приключения'], tab: 'watchlist' },
  { id: 8, title: 'Паразиты', year: 2019, rating: 8.5, genres: ['Триллер', 'Драма'], tab: 'watchlist' },
  { id: 9, title: '1+1', year: 2011, rating: 8.8, genres: ['Комедия', 'Драма'], tab: 'watchlist' },
]

function posterGradient(id) {
  const grads = [
    'linear-gradient(135deg, #3b2d6e, #14121f)',
    'linear-gradient(135deg, #5b3a4d, #1b1218)',
    'linear-gradient(135deg, #2c4a5e, #101820)',
    'linear-gradient(135deg, #4a3a2c, #1c1410)',
    'linear-gradient(135deg, #3a5b45, #121a15)',
  ]
  return grads[id % grads.length]
}

function App() {
  const [page, setPage] = useState('home')
  const [answers, setAnswers] = useState({})
  const [showResult, setShowResult] = useState(false)

  const [libTab, setLibTab] = useState('fav')
  const [libGenre, setLibGenre] = useState(null)
  const [libRating, setLibRating] = useState(0)

  const answeredCount = QUESTIONS.filter((q) => answers[q.id]).length
  const allAnswered = answeredCount === QUESTIONS.length
  const result = getResult(answers)

  const pick = (qid, value) => {
    setAnswers((prev) => ({ ...prev, [qid]: value }))
    setShowResult(false)
  }

  const reset = () => {
    setAnswers({})
    setShowResult(false)
  }

  const go = (p) => {
    setPage(p)
    window.scrollTo({ top: 0 })
  }

  const filteredFilms = FILMS.filter(
    (f) =>
      f.tab === libTab &&
      (!libGenre || f.genres.includes(libGenre)) &&
      f.rating >= libRating
  )

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner">
          <a
            href="#"
            className="brand"
            onClick={(e) => {
              e.preventDefault()
              go('home')
            }}
          >
            <span className="brand-name">CineMood</span>
          </a>

          <nav className="topnav">
            <a
              href="#"
              className={`topnav-link ${page === 'home' ? 'active' : ''}`}
              onClick={(e) => {
                e.preventDefault()
                go('home')
              }}
            >
              Главная
            </a>
            <a
              href="#"
              className={`topnav-link ${page === 'generator' ? 'active' : ''}`}
              onClick={(e) => {
                e.preventDefault()
                go('generator')
              }}
            >
              Генератор
            </a>
            <a
              href="#"
              className={`topnav-link ${page === 'library' ? 'active' : ''}`}
              onClick={(e) => {
                e.preventDefault()
                go('library')
              }}
            >
              Библиотека
            </a>
            <a
              href="#"
              className={`topnav-link ${page === 'profile' ? 'active' : ''}`}
              onClick={(e) => {
                e.preventDefault()
                go('profile')
              }}
            >
              Профиль
            </a>
          </nav>

          <button className="topbar-cta" onClick={() => go('generator')}>
            Подобрать фильм
          </button>
        </div>
      </header>

      {page === 'home' && (
        <main className="hero">
          <div className="hero-purple hero-purple--top" />

          <div className="wave-wrap wave-wrap--top" aria-hidden="true">
            <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="wave-svg">
              <path
                d="M0,64 C240,64 320,108 520,100 C720,92 760,28 960,38 C1160,48 1240,108 1440,68 L1440,120 L0,120 Z"
                fill="#0a0a14"
              />
            </svg>
          </div>

          <section className="hero-center">
            <h1 className="hero-title">CineMood</h1>
            <p className="hero-subtitle">
              Персональные рекомендации на основе
              <br />
              вашего настроения и предпочтений
            </p>
            <button className="hero-button" onClick={() => go('generator')}>
              Подобрать фильм
            </button>
          </section>

          <div className="wave-wrap wave-wrap--bottom" aria-hidden="true">
            <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="wave-svg">
              <path
                d="M0,52 C240,52 320,8 540,14 C760,20 800,92 1020,92 C1220,92 1300,42 1440,52 L1440,120 L0,120 Z"
                fill="#5d5bff"
              />
            </svg>
          </div>

          <div className="hero-purple hero-purple--bottom">
            <div className="clapper" aria-hidden="true">
              <svg viewBox="0 0 120 110" className="clapper-svg">
                <g transform="rotate(-12 60 60)">
                  <rect x="18" y="52" width="84" height="44" rx="7" fill="#2b2b33" stroke="#000" strokeWidth="2" />
                  <rect x="18" y="52" width="84" height="44" rx="7" fill="none" stroke="#55555f" strokeWidth="1" opacity="0.6" />
                  <line x1="26" y1="66" x2="94" y2="66" stroke="#8f8f9a" strokeWidth="1.6" />
                  <line x1="26" y1="74" x2="94" y2="74" stroke="#8f8f9a" strokeWidth="1.6" />
                  <line x1="26" y1="82" x2="94" y2="82" stroke="#8f8f9a" strokeWidth="1.6" />
                  <g transform="rotate(-16 60 52)">
                    <rect x="14" y="32" width="92" height="18" rx="3" fill="#1c1c22" stroke="#000" strokeWidth="2" />
                    <polygon points="22,32 34,32 28,50 16,50" fill="#f2f2f5" />
                    <polygon points="46,32 58,32 52,50 40,50" fill="#f2f2f5" />
                    <polygon points="70,32 82,32 76,50 64,50" fill="#f2f2f5" />
                    <polygon points="94,32 104,32 98,50 88,50" fill="#f2f2f5" />
                  </g>
                  <circle cx="20" cy="52" r="5" fill="#c9c9d2" stroke="#000" strokeWidth="1.5" />
                </g>
              </svg>
            </div>
          </div>
        </main>
      )}

      {page === 'generator' && (
        <main className="gen gen--minimal">
          <div className="stars" aria-hidden="true" />
          <div className="stars stars--blur" aria-hidden="true" />

          <section className="gen-min">
            <div className="gen-min-head">
              <span className="gen-eyebrow">Генератор</span>
              <h1 className="gen-min-title">Что посмотрим сегодня?</h1>
              <p className="gen-min-sub">5 коротких вопросов — подберём фильм под настроение</p>
              <div className="progress progress--min">
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${(answeredCount / 5) * 100}%` }}
                  />
                </div>
                <span className="progress-count">{answeredCount} / 5</span>
              </div>
            </div>

            <div className="quiz quiz--min">
              {QUESTIONS.map((q, idx) => (
                <article key={q.id} className="q-card q-card--min">
                  <div className="q-row">
                    <span className="q-num q-num--min">{idx + 1}</span>
                    <h2 className="q-title q-title--min">{q.title}</h2>
                  </div>
                  <div className="opts opts--min">
                    {q.options.map((o) => (
                      <button
                        key={o.value}
                        className={`opt-min ${answers[q.id] === o.value ? 'selected' : ''}`}
                        onClick={() => pick(q.id, o.value)}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>

            <div className="gen-actions gen-actions--min">
              <button
                className="hero-button gen-btn"
                disabled={!allAnswered}
                onClick={() => {
                  setShowResult(true)
                  setTimeout(() => {
                    document.getElementById('gen-result')?.scrollIntoView({ behavior: 'smooth' })
                  }, 50)
                }}
              >
                {allAnswered ? 'Подобрать фильмы' : `Осталось: ${5 - answeredCount}`}
              </button>
              {answeredCount > 0 && (
                <button className="gen-reset" onClick={reset}>
                  Сбросить
                </button>
              )}
            </div>

            {showResult && allAnswered && (
              <section id="gen-result" className="result result--min">
                <span className="gen-eyebrow">Рекомендация</span>
                <h2 className="result-title">Тебе подойдёт: {result.genre}</h2>
                <div className="result-films result-films--min">
                  {result.films.map((f, i) => (
                    <div key={f} className="film film--min">
                      <span className="film-index">0{i + 1}</span>
                      <span className="film-name">{f}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </section>
        </main>
      )}

      {page === 'library' && (
        <main className="gen gen--minimal">
          <div className="stars" aria-hidden="true" />
          <div className="stars stars--blur" aria-hidden="true" />

          <section className="gen-min lib">
            <div className="gen-min-head">
              <span className="gen-eyebrow">Коллекция</span>
              <h1 className="gen-min-title">Библиотека</h1>
              <p className="gen-min-sub">Фильтры применяются сразу</p>
            </div>

            <div className="lib-tabs">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  className={`lib-tab ${libTab === t.id ? 'active' : ''}`}
                  onClick={() => setLibTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <section className="lib-filter">
              <h2 className="lib-filter-title">Жанр</h2>
              <div className="opts opts--min">
                {GENRES.map((g) => (
                  <button
                    key={g}
                    className={`opt-min ${libGenre === g ? 'selected' : ''}`}
                    onClick={() => setLibGenre((prev) => (prev === g ? null : g))}
                  >
                    {g}
                  </button>
                ))}
              </div>

              <h2 className="lib-filter-title lib-filter-title--gap">Минимальный рейтинг</h2>
              <div className="rating-row">
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="0.5"
                  value={libRating}
                  onChange={(e) => setLibRating(Number(e.target.value))}
                  className="rating-slider"
                  aria-label="Минимальный рейтинг"
                />
                <span className="rating-badge">{libRating.toFixed(1)} / 10</span>
              </div>
              {(libGenre || libRating > 0) && (
                <button
                  className="gen-reset lib-reset"
                  onClick={() => {
                    setLibGenre(null)
                    setLibRating(0)
                  }}
                >
                  Сбросить фильтры
                </button>
              )}
            </section>

            <div className="lib-list">
              {filteredFilms.length === 0 && (
                <p className="lib-empty">Ничего не найдено. Ослабь фильтры.</p>
              )}
              {filteredFilms.map((f) => (
                <article key={f.id} className="lib-card">
                  <div className="lib-poster" style={{ background: posterGradient(f.id) }}>
                    <span className="lib-poster-letter">{f.title.charAt(0)}</span>
                  </div>
                  <div className="lib-info">
                    <h3 className="lib-title">{f.title}</h3>
                    <p className="lib-meta">
                      {f.year} · <span className="lib-star">★</span> {f.rating.toFixed(1)}
                    </p>
                    <p className="lib-genres">{f.genres.join(' · ')}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </main>
      )}

      {page === 'profile' && (
        <main className="gen gen--minimal">
          <div className="stars" aria-hidden="true" />
          <div className="stars stars--blur" aria-hidden="true" />

          <section className="gen-min profile">
            <div className="gen-min-head">
              <span className="gen-eyebrow">Профиль</span>
              <div className="profile-avatar">К</div>
              <h1 className="gen-min-title">Киноман</h1>
              <p className="gen-min-sub">@cinemood · с нами с 2026 года</p>
            </div>

            <div className="profile-stats">
              <div className="stat">
                <span className="stat-num">3</span>
                <span className="stat-label">Избранное</span>
              </div>
              <div className="stat-divider" />
              <div className="stat">
                <span className="stat-num">3</span>
                <span className="stat-label">Просмотрено</span>
              </div>
              <div className="stat-divider" />
              <div className="stat">
                <span className="stat-num">3</span>
                <span className="stat-label">Хочу</span>
              </div>
            </div>

            <section className="q-card q-card--min">
              <div className="q-row">
                <span className="q-num q-num--min">1</span>
                <h2 className="q-title q-title--min">Настроение недели</h2>
              </div>
              <div className="mood-bars">
                {[
                  { d: 'Пн', v: 40 },
                  { d: 'Вт', v: 65 },
                  { d: 'Ср', v: 50 },
                  { d: 'Чт', v: 80 },
                  { d: 'Пт', v: 95 },
                  { d: 'Сб', v: 70 },
                  { d: 'Вс', v: 55 },
                ].map((b) => (
                  <div key={b.d} className="mood-col">
                    <div className="mood-track">
                      <div className="mood-fill" style={{ height: `${b.v}%` }} />
                    </div>
                    <span className="mood-day">{b.d}</span>
                  </div>
                ))}
              </div>
              <p className="profile-note">Пятница — пик киновечеров. Так держать.</p>
            </section>

            <section className="q-card q-card--min profile-menu">
              <button className="menu-row" onClick={() => go('library')}>
                <span>Моя библиотека</span>
                <span className="menu-arrow">→</span>
              </button>
              <button className="menu-row" onClick={() => go('generator')}>
                <span>Пройти тест заново</span>
                <span className="menu-arrow">→</span>
              </button>
              <button className="menu-row" onClick={(e) => e.preventDefault()}>
                <span>Настройки</span>
                <span className="menu-arrow">→</span>
              </button>
            </section>

            <div className="gen-actions gen-actions--min">
              <button className="hero-button gen-btn" onClick={() => go('generator')}>
                Подобрать фильм
              </button>
            </div>
          </section>
        </main>
      )}
    </div>
  )
}

export default App

import { useEffect, useEffectEvent, useState, useRef } from 'react'
import './App.css'
import './service.css'
import { api, token, session } from './api'
import { Auth, Profile } from './Account'
import { Catalog, FilmCards, Detail } from './Catalog'
import Admin from './Admin'
const emptyLibrary = { marks: [], ratings: {} }
function getCached() {
  try {
    return (
      JSON.parse(localStorage.getItem('cm-public-catalog')) || {
        films: [],
        moods: [],
        genres: [],
      }
    )
  } catch {
    return { films: [], moods: [], genres: [] }
  }
}
function App() {
  const [page, setPage] = useState(
    new URLSearchParams(location.search).has('reset') ? 'profile' : 'home',
  )
  const [catalog, setCatalog] = useState(getCached),
    [library, setLibrary] = useState(emptyLibrary)
  const [user, setUser] = useState(null),
    [notice, setNotice] = useState(''),
    [detail, setDetail] = useState(null)
  const [answers, setAnswers] = useState({}),
    [result, setResult] = useState(() => {
      try {
        return JSON.parse(sessionStorage.getItem('cm-result'))
      } catch {
        return null
      }
    }),
    [busy, setBusy] = useState(false),
    [manual, setManual] = useState('')
  useEffect(() => {
    if (result) sessionStorage.setItem('cm-result', JSON.stringify(result))
    else sessionStorage.removeItem('cm-result')
  }, [result])
  const generation = useRef(0)
  const QUESTIONS = catalog.questions || []
  const answeredCount = QUESTIONS.filter((q) => answers[q.id]).length,
    allAnswered = QUESTIONS.length > 0 && answeredCount === QUESTIONS.length
  function logout() {
    session(null)
    setUser(null)
    setLibrary(emptyLibrary)
    setResult(null)
    generation.current++
  }
  async function refreshCatalog() {
    const data = await api('/catalog')
    setCatalog(data)
    try {
      localStorage.setItem('cm-public-catalog', JSON.stringify(data))
    } catch {
      /* Хранилище может быть заполнено. */
    }
  }
  async function refreshLibrary() {
    const key = token()
    if (!key) return
    const data = await api('/library')
    if (key === token()) setLibrary(data)
  }
  async function reload() {
    setNotice('')
    try {
      if (token()) {
        const me = await api('/me')
        setUser(me)
        await refreshLibrary()
      }
    } catch (e) {
      setNotice(e.message)
    }
    try {
      await refreshCatalog()
    } catch (e) {
      setNotice(e.message)
    }
  }
  const initialLoad = useEffectEvent(reload)
  useEffect(() => {
    const expired = () => {
      logout()
      setNotice('Сессия завершена. Войдите снова.')
    }
    window.addEventListener('cm-logout', expired)
    Promise.resolve().then(initialLoad)
    return () => window.removeEventListener('cm-logout', expired)
  }, [])
  function go(p) {
    setPage(p)
    setDetail(null)
    window.scrollTo({ top: 0 })
  }
  function pick(id, value) {
    generation.current++
    setBusy(false)
    setAnswers((prev) => ({ ...prev, [id]: value }))
    setResult(null)
  }
  function reset() {
    generation.current++
    setAnswers({})
    setResult(null)
    setBusy(false)
    setManual('')
  }
  async function generate(manualMood) {
    const current = ++generation.current
    setBusy(true)
    setNotice('')
    try {
      const data = await api(
        '/recommend',
        'POST',
        manualMood ? { manualMood } : { answers },
      )
      if (current === generation.current) {
        setResult(data)
        setTimeout(
          () =>
            document
              .getElementById('gen-result')
              ?.scrollIntoView({ behavior: 'smooth' }),
          50,
        )
      }
    } catch (e) {
      if (current === generation.current) setNotice(e.message)
    } finally {
      if (current === generation.current) setBusy(false)
    }
  }
  async function change(path, body) {
    try {
      await api(path, 'PUT', body)
      await refreshLibrary()
      setNotice('')
    } catch (e) {
      setNotice(e.message)
    }
  }
  const nav = {
    home: 'Главная',
    generator: 'Генератор',
    catalog: 'Каталог',
    library: 'Библиотека',
    profile: user ? 'Профиль' : 'Вход',
    ...(user?.role === 'admin' ? { admin: 'Управление' } : {}),
  }
  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="topbar-cta" onClick={() => go('home')}>
            CineMood
          </button>
          <nav className="topnav">
            {Object.entries(nav).map(([id, name]) => (
              <button
                key={id}
                className={'topnav-link ' + (page === id ? 'active' : '')}
                onClick={() => go(id)}
              >
                {name}
              </button>
            ))}
          </nav>
          <button className="topbar-cta" onClick={() => go('generator')}>
            Подобрать фильм
          </button>
        </div>
      </header>
      {notice && (
        <div className="notice" role="alert">
          {notice} <button onClick={reload}>Обновить данные</button>{' '}
          <button onClick={() => setNotice('')}>Закрыть</button>
        </div>
      )}
      {page === 'home' && (
        <main className="hero">
          <div className="hero-purple hero-purple--top" />

          <div className="wave-wrap wave-wrap--top" aria-hidden="true">
            <svg
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              className="wave-svg"
            >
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
            <svg
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              className="wave-svg"
            >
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
                  <rect
                    x="18"
                    y="52"
                    width="84"
                    height="44"
                    rx="7"
                    fill="#2b2b33"
                    stroke="#000"
                    strokeWidth="2"
                  />
                  <rect
                    x="18"
                    y="52"
                    width="84"
                    height="44"
                    rx="7"
                    fill="none"
                    stroke="#55555f"
                    strokeWidth="1"
                    opacity="0.6"
                  />
                  <line
                    x1="26"
                    y1="66"
                    x2="94"
                    y2="66"
                    stroke="#8f8f9a"
                    strokeWidth="1.6"
                  />
                  <line
                    x1="26"
                    y1="74"
                    x2="94"
                    y2="74"
                    stroke="#8f8f9a"
                    strokeWidth="1.6"
                  />
                  <line
                    x1="26"
                    y1="82"
                    x2="94"
                    y2="82"
                    stroke="#8f8f9a"
                    strokeWidth="1.6"
                  />
                  <g transform="rotate(-16 60 52)">
                    <rect
                      x="14"
                      y="32"
                      width="92"
                      height="18"
                      rx="3"
                      fill="#1c1c22"
                      stroke="#000"
                      strokeWidth="2"
                    />
                    <polygon points="22,32 34,32 28,50 16,50" fill="#f2f2f5" />
                    <polygon points="46,32 58,32 52,50 40,50" fill="#f2f2f5" />
                    <polygon points="70,32 82,32 76,50 64,50" fill="#f2f2f5" />
                    <polygon points="94,32 104,32 98,50 88,50" fill="#f2f2f5" />
                  </g>
                  <circle
                    cx="20"
                    cy="52"
                    r="5"
                    fill="#c9c9d2"
                    stroke="#000"
                    strokeWidth="1.5"
                  />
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
              <p className="gen-min-sub">
                5 коротких вопросов — подберём фильм под настроение
              </p>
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
                disabled={busy || !allAnswered}
                onClick={() => generate()}
              >
                {busy
                  ? 'Подбираем…'
                  : allAnswered
                    ? 'Подобрать фильмы'
                    : 'Осталось: ' + (5 - answeredCount)}
              </button>
              {answeredCount > 0 && (
                <button className="gen-reset" onClick={reset}>
                  Сбросить
                </button>
              )}
            </div>
            <div className="manual">
              <label>
                Или выберите настроение{' '}
                <select
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                >
                  <option value="">Выбрать</option>
                  {catalog.moods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <button
                disabled={busy || !manual}
                onClick={() => generate(manual)}
              >
                Показать подборку
              </button>
            </div>
            {result && (
              <section id="gen-result" className="result result--min">
                <h2>Настроение подборки — {result.mood}</h2>
                <FilmCards films={result.films} onOpen={setDetail} />
              </section>
            )}
          </section>
        </main>
      )}
      {page === 'catalog' && (
        <Catalog
          key="public"
          catalog={catalog}
          library={library}
          onOpen={setDetail}
        />
      )}
      {(page === 'profile' || page === 'library') && !user && (
        <Auth
          onLogin={async (me) => {
            setResult(null)
            setUser(me)
            try {
              await refreshLibrary()
            } catch (e) {
              setNotice(e.message)
            }
          }}
        />
      )}
      {page === 'library' && user && (
        <Catalog
          key="private"
          personal
          catalog={catalog}
          library={library}
          onOpen={setDetail}
          onBrowse={() => go('catalog')}
        />
      )}
      {page === 'profile' && user && (
        <Profile
          user={user}
          library={library}
          onChange={setUser}
          onLogout={() => {
            logout()
            go('home')
          }}
        />
      )}
      {page === 'admin' && user?.role === 'admin' && (
        <Admin catalog={catalog} onRefresh={refreshCatalog} />
      )}
      {detail && (
        <Detail
          film={detail}
          user={user}
          library={library}
          onClose={() => setDetail(null)}
          onLogin={() => go('profile')}
          onMark={(id, tab, enabled) =>
            change('/library/' + id + '/' + tab, { enabled })
          }
          onRate={(id, rating) => change('/ratings/' + id, { rating })}
        />
      )}
    </div>
  )
}
export default App

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import {
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import './service.css'
import './App.css'
import { api, token, session } from './api'
import { Auth, Profile } from './Account'
import { Catalog, FilmCards, FilmPage } from './Catalog'
import { GuestLibrary, Library } from './Library'
import Admin from './Admin'

const emptyLibrary = { marks: [], ratings: {} }

function RouteLoading() {
  return (
    <main className="gen gen--minimal">
      <div className="stars" aria-hidden="true" />
      <section className="gen-min film-shell">
        <p className="film-status">Загрузка…</p>
      </section>
    </main>
  )
}

function getCached() {
  try {
    return (
      JSON.parse(localStorage.getItem('cm-public-catalog')) || {
        films: [],
        moods: [],
        genres: [],
        questions: [],
      }
    )
  } catch {
    return { films: [], moods: [], genres: [], questions: [] }
  }
}

function Home({ onStart }) {
  return (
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
        <button className="hero-button" onClick={onStart}>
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
  )
}

function Generator({
  catalog,
  answers,
  result,
  busy,
  manual,
  onPick,
  onReset,
  onGenerate,
  onManualChange,
  onOpen,
}) {
  const questions = catalog.questions || []
  const answeredCount = questions.filter((q) => answers[q.id]).length
  const allAnswered =
    questions.length > 0 && answeredCount === questions.length

  return (
    <main className="gen gen--minimal">
      <div className="stars" aria-hidden="true" />
      <div className="stars stars--blur" aria-hidden="true" />

      <section className="gen-min gen-min--generator">
        <div className="gen-min-head">
          <span className="gen-eyebrow">Генератор</span>
          <h1 className="gen-min-title">Что посмотрим сегодня?</h1>
          <p className="gen-min-sub">
            {questions.length || 5} коротких вопросов — подберём фильм под
            настроение
          </p>
          <div className="progress progress--min">
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{
                  width: `${(answeredCount / (questions.length || 5)) * 100}%`,
                }}
              />
            </div>
            <span className="progress-count">
              {answeredCount} / {questions.length || 5}
            </span>
          </div>
        </div>

        <div className="quiz quiz--min">
          {questions.map((q, idx) => (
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
                    onClick={() => onPick(q.id, o.value)}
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
            onClick={() => onGenerate()}
          >
            {busy
              ? 'Подбираем…'
              : allAnswered
                ? 'Подобрать фильмы'
                : 'Осталось: ' + (questions.length - answeredCount)}
          </button>
          {answeredCount > 0 && (
            <button className="gen-reset" onClick={onReset}>
              Сбросить
            </button>
          )}
        </div>

        <div className="mood-picker">
          <div className="mood-picker-copy">
            <span className="mood-picker-title">Или выберите настроение</span>
            <span className="mood-picker-hint">Быстрый подбор без теста</span>
          </div>
          <div className="mood-picker-controls">
            <select
              className="mood-picker-select"
              value={manual}
              onChange={(e) => onManualChange(e.target.value)}
              aria-label="Настроение"
            >
              <option value="">Выбрать настроение</option>
              {catalog.moods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <button
              className="mood-picker-button"
              disabled={busy || !manual}
              onClick={() => onGenerate(manual)}
            >
              Показать подборку
            </button>
          </div>
        </div>

        {result && (
          <section id="gen-result" className="result result--min">
            <h2>Настроение подборки — {result.mood}</h2>
            <FilmCards films={result.films} onOpen={onOpen} />
          </section>
        )}
      </section>
    </main>
  )
}

function FilmRoute({
  catalog,
  loading,
  user,
  library,
  onBack,
  onLogin,
  onMark,
  onRate,
}) {
  const { id } = useParams()
  const film = catalog.films.find((f) => String(f.id) === id)
  return (
    <FilmPage
      film={film}
      loading={loading}
      user={user}
      library={library}
      onBack={onBack}
      onLogin={onLogin}
      onMark={onMark}
      onRate={onRate}
    />
  )
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const [catalog, setCatalog] = useState(getCached),
    [library, setLibrary] = useState(emptyLibrary)
  const [user, setUser] = useState(null),
    [notice, setNotice] = useState(''),
    [authReady, setAuthReady] = useState(() => !token()),
    [catalogLoading, setCatalogLoading] = useState(
      () => !getCached().films.length,
    )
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

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  const generation = useRef(0)
  function logout() {
    session(null)
    setUser(null)
    setLibrary(emptyLibrary)
    setResult(null)
    generation.current++
    navigate('/')
  }
  async function refreshCatalog() {
    const data = await api('/catalog')
    setCatalog(data)
    try {
      localStorage.setItem('cm-public-catalog', JSON.stringify(data))
    } catch {
      /* Хранилище может быть заполнено. */
    }
    return data
  }
  async function refreshLibrary() {
    const key = token()
    if (!key) return
    const data = await api('/library')
    if (key === token()) setLibrary(data)
  }
  async function reload() {
    setNotice('')
    setCatalogLoading(true)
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
    } finally {
      setCatalogLoading(false)
    }
  }
  const initialLoad = useEffectEvent(reload)
  const expired = useEffectEvent(() => {
    logout()
    setNotice('Сессия завершена. Войдите снова.')
  })
  useEffect(() => {
    window.addEventListener('cm-logout', expired)
    Promise.resolve()
      .then(initialLoad)
      .finally(() => setAuthReady(true))
    return () => window.removeEventListener('cm-logout', expired)
  }, [])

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
    console.info(
      '[ml] запрос рекомендаций',
      manualMood ? { source: 'manual', manualMood } : { source: 'quiz', answers },
    )
    try {
      const data = await api(
        '/recommend',
        'POST',
        manualMood ? { manualMood } : { answers },
      )
      if (current === generation.current) {
        console.info('[ml] рекомендации получены', {
          mood: data.mood,
          films: data.films.length,
        })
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
      if (current === generation.current) {
        setNotice(e.message)
        console.error('[ml] не удалось получить рекомендации', e.message)
      }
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
  async function handleLogin(me) {
    setResult(null)
    setUser(me)
    try {
      await refreshLibrary()
    } catch (e) {
      setNotice(e.message)
    }
    navigate('/profile')
  }
  const openFilm = (film) => navigate('/film/' + film.id)
  const resetToken = new URLSearchParams(location.search).get('reset')
  const links = [
    ['/', 'Главная'],
    ['/generator', 'Генератор'],
    ['/catalog', 'Каталог'],
    ['/library', 'Библиотека'],
    [user ? '/profile' : '/login', user ? 'Профиль' : 'Вход'],
    ...(user?.role === 'admin' ? [['/admin', 'Управление']] : []),
  ]

  return (
    <div className={'page' + (location.pathname === '/' ? ' page--home' : '')}>
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand">
            CineMood
          </NavLink>
          <nav className="topnav">
            {links.map(([to, name]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  'topnav-link' + (isActive ? ' active' : '')
                }
              >
                {name}
              </NavLink>
            ))}
          </nav>
          <button
            className="topbar-cta"
            onClick={() => navigate('/generator')}
          >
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

      <Routes>
        <Route
          path="/"
          element={
            resetToken ? (
              <Navigate to={'/reset?reset=' + resetToken} replace />
            ) : (
              <Home onStart={() => navigate('/generator')} />
            )
          }
        />
        <Route
          path="/generator"
          element={
            <Generator
              catalog={catalog}
              answers={answers}
              result={result}
              busy={busy}
              manual={manual}
              onPick={pick}
              onReset={reset}
              onGenerate={generate}
              onManualChange={setManual}
              onOpen={openFilm}
            />
          }
        />
        <Route
          path="/catalog"
          element={
            <Catalog
              catalog={catalog}
              loading={catalogLoading}
              onOpen={openFilm}
            />
          }
        />
        <Route
          path="/library"
          element={
            !authReady ? (
              <RouteLoading />
            ) : user ? (
              <Library catalog={catalog} library={library} />
            ) : (
              <GuestLibrary />
            )
          }
        />
        <Route
          path="/profile"
          element={
            !authReady ? (
              <RouteLoading />
            ) : user ? (
              <Profile
                user={user}
                library={library}
                onChange={setUser}
                onLogout={logout}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/login"
          element={
            !authReady ? (
              <RouteLoading />
            ) : user ? (
              <Navigate to="/profile" replace />
            ) : (
              <Auth initialMode="login" onLogin={handleLogin} />
            )
          }
        />
        <Route
          path="/register"
          element={
            !authReady ? (
              <RouteLoading />
            ) : user ? (
              <Navigate to="/profile" replace />
            ) : (
              <Auth initialMode="register" onLogin={handleLogin} />
            )
          }
        />
        <Route
          path="/recover"
          element={
            !authReady ? (
              <RouteLoading />
            ) : user ? (
              <Navigate to="/profile" replace />
            ) : (
              <Auth initialMode="recover" onLogin={handleLogin} />
            )
          }
        />
        <Route
          path="/reset"
          element={
            !authReady ? (
              <RouteLoading />
            ) : user ? (
              <Navigate to="/profile" replace />
            ) : (
              <Auth initialMode="reset" onLogin={handleLogin} />
            )
          }
        />
        <Route
          path="/film/:id"
          element={
            !authReady ? (
              <RouteLoading />
            ) : (
              <FilmRoute
                catalog={catalog}
                loading={catalogLoading}
                user={user}
                library={library}
                onBack={() => navigate(-1)}
                onLogin={() => navigate('/login')}
                onMark={(id, tab, enabled) =>
                  change('/library/' + id + '/' + tab, { enabled })
                }
                onRate={(id, rating) => change('/ratings/' + id, { rating })}
              />
            )
          }
        />
        <Route
          path="/admin"
          element={
            !authReady ? (
              <RouteLoading />
            ) : user?.role === 'admin' ? (
              <Admin catalog={catalog} onRefresh={refreshCatalog} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default App

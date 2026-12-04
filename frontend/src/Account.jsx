import { Fragment, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api, session } from './api'
import { sections } from './sections'

const titles = {
  login: {
    title: 'Вход в аккаунт',
    sub: 'Добро пожаловать в CineMood!',
    submit: 'Войти',
  },
  register: {
    title: 'Регистрация',
    sub: 'Создайте аккаунт для поиска фильмов',
    submit: 'Создать аккаунт',
  },
  recover: {
    title: 'Восстановление пароля',
    sub: 'Укажите email — подготовим ссылку для сброса',
    submit: 'Получить ссылку',
  },
  reset: {
    title: 'Новый пароль',
    sub: 'Придумайте новый пароль для аккаунта',
    submit: 'Сохранить пароль',
  },
}

function PopcornLogo() {
  return (
    <svg
      className="auth-logo"
      viewBox="0 0 24 24"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <rect x="5" y="7" width="4" height="4" fill="#f7d774" />
      <rect x="8" y="4" width="5" height="5" fill="#ffe9a8" />
      <rect x="12" y="2" width="4" height="4" fill="#f7d774" />
      <rect x="15" y="5" width="4" height="4" fill="#ffe9a8" />
      <rect x="3" y="8" width="3" height="3" fill="#ffe9a8" />
      <rect x="7" y="8" width="3" height="3" fill="#e3b85a" />
      <rect x="13" y="7" width="3" height="3" fill="#f7d774" />
      <rect x="17" y="8" width="3" height="3" fill="#e3b85a" />
      <rect x="9" y="7" width="2" height="2" fill="#fff3c4" />
      <rect x="15" y="5" width="2" height="2" fill="#fff3c4" />

      <rect x="3" y="9" width="18" height="2" fill="#14121f" />
      <rect x="4" y="10" width="16" height="13" fill="#14121f" />
      <rect x="5" y="11" width="14" height="11" fill="#f3f1f7" />
      <rect x="6" y="11" width="3" height="11" fill="#e94b5f" />
      <rect x="10" y="11" width="3" height="11" fill="#e94b5f" />
      <rect x="14" y="11" width="3" height="11" fill="#e94b5f" />
      <rect x="5" y="21" width="14" height="1" fill="#cfc9dd" />

      <rect x="5" y="13" width="6" height="4" fill="#14121f" />
      <rect x="13" y="13" width="6" height="4" fill="#14121f" />
      <rect x="6" y="14" width="4" height="2" fill="#5d5bff" />
      <rect x="14" y="14" width="4" height="2" fill="#5d5bff" />
      <rect x="11" y="14" width="2" height="1" fill="#14121f" />
      <rect x="6" y="14" width="1" height="1" fill="#c9c7ff" />
      <rect x="14" y="14" width="1" height="1" fill="#c9c7ff" />
    </svg>
  )
}

export function Auth({ onLogin, initialMode = 'login' }) {
  const navigate = useNavigate()
  const location = useLocation()
  const resetToken = new URLSearchParams(location.search).get('reset')
  const mode = resetToken ? 'reset' : initialMode
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(() => location.state?.message || '')
  const [error, setError] = useState(false)
  const copy = titles[mode] || titles.login

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    setError(false)
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    const confirm = fields.confirm
    delete fields.confirm

    if (
      (mode === 'register' || mode === 'reset') &&
      fields.password !== confirm
    ) {
      setBusy(false)
      setError(true)
      setMessage('Пароли не совпадают')
      return
    }

    try {
      const data = await api(
        '/auth/' + mode,
        'POST',
        mode === 'reset' ? { ...fields, token: resetToken } : fields,
      )
      if (data.token) {
        session(data.token)
        onLogin(data.user)
      } else if (mode === 'reset') {
        navigate('/login', {
          replace: true,
          state: { message: 'Пароль обновлён. Войдите в аккаунт.' },
        })
      } else {
        setMessage(
          'Если аккаунт существует, ссылка для восстановления подготовлена.',
        )
      }
    } catch (err) {
      setError(true)
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="stars" aria-hidden="true" />
      <div className="stars stars--blur" aria-hidden="true" />

      <section className="auth-shell">
        <section className="auth-card">
          <PopcornLogo />
          <h1 className="auth-title">{copy.title}</h1>
          <p className="auth-sub">{copy.sub}</p>

          <div className="auth-message-slot">
            {message && (
              <p
                className={'auth-message' + (error ? ' error' : '')}
                role="status"
                aria-live="polite"
              >
                {message}
              </p>
            )}
          </div>

          {mode === 'reset' && !resetToken ? (
            <div className="auth-invalid">
              <p>Ссылка для сброса пароля недействительна.</p>
              <Link to="/recover">Запросить новую</Link>
            </div>
          ) : (
            <form className="auth-form" onSubmit={submit}>
              <div className="auth-fields">
                {mode === 'register' && (
                  <label className="auth-field">
                    <span>Имя</span>
                    <input
                      name="name"
                      required
                      maxLength="80"
                      autoComplete="name"
                      autoFocus
                    />
                  </label>
                )}
                {mode !== 'reset' && (
                  <label className="auth-field">
                    <span>Email</span>
                    <input
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      autoFocus={mode !== 'register'}
                    />
                  </label>
                )}
                {mode !== 'recover' && (
                  <label className="auth-field">
                    <span>Пароль</span>
                    <input
                      name="password"
                      type="password"
                      minLength={mode === 'login' ? 1 : 8}
                      maxLength="128"
                      required
                      autoComplete={
                        mode === 'login' ? 'current-password' : 'new-password'
                      }
                    />
                  </label>
                )}
                {(mode === 'register' || mode === 'reset') && (
                  <label className="auth-field">
                    <span>Повторите пароль</span>
                    <input
                      name="confirm"
                      type="password"
                      minLength="8"
                      maxLength="128"
                      required
                      autoComplete="new-password"
                    />
                  </label>
                )}
              </div>
              <button className="auth-submit" disabled={busy}>
                {busy ? 'Подождите…' : copy.submit}
              </button>
            </form>
          )}

          <div className="auth-links">
            {mode === 'login' && (
              <>
                <span>
                  Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
                </span>
                <Link to="/recover">Забыли пароль?</Link>
              </>
            )}
            {mode === 'register' && (
              <span>
                Уже есть аккаунт? <Link to="/login">Войти</Link>
              </span>
            )}
            {mode === 'recover' && (
              <span>
                Вспомнили пароль? <Link to="/login">Войти</Link>
              </span>
            )}
            {mode === 'reset' && (
              <Link to="/login">Вернуться ко входу</Link>
            )}
          </div>
          {mode === 'register' && (
            <p className="auth-hint">
              Регистрируясь, вы соглашаетесь с правилами сервиса и обработкой
              данных.
            </p>
          )}
          <Link className="auth-skip" to="/">
            Продолжить без входа
          </Link>
        </section>
      </section>
    </main>
  )
}

const shortLabels = {
  fav: 'Избранное',
  watched: 'Просмотрено',
  watchlist: 'Хочу',
}

function plural(count, forms) {
  const n = Math.abs(count) % 100
  const n1 = n % 10
  if (n > 10 && n < 20) return forms[2]
  if (n1 > 1 && n1 < 5) return forms[1]
  if (n1 === 1) return forms[0]
  return forms[2]
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Не удалось прочитать изображение'))
    }
    image.src = url
  })
}

async function makeAvatar(file) {
  const image = await loadImage(file)
  const maxSide = 512
  const scale = Math.min(
    1,
    maxSide / Math.max(image.naturalWidth, image.naturalHeight),
  )
  const width = Math.max(1, Math.round(image.naturalWidth * scale))
  const height = Math.max(1, Math.round(image.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas недоступен')
  context.drawImage(image, 0, 0, width, height)
  let data = canvas.toDataURL('image/webp', 0.86)
  for (let quality = 0.76; data.length > 650000 && quality > 0.4; quality -= 0.1)
    data = canvas.toDataURL('image/webp', quality)
  return data
}

export function Profile({ user, library, onChange, onLogout }) {
  const navigate = useNavigate()
  const [avatar, setAvatar] = useState(user.avatar)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [settings, setSettings] = useState(false)
  const [msg, setMsg] = useState('')
  const [saving, setSaving] = useState(false)

  const counts = Object.keys(sections).map((tab) => [
    tab,
    library.marks.filter((m) => m.tab === tab).length,
  ])
  const watchedCount =
    counts.find(([tab]) => tab === 'watched')?.[1] || 0
  const genres = {}
  for (const m of library.marks.filter((m) => m.tab === 'watched'))
    for (const g of m.film.genres || []) genres[g] = (genres[g] || 0) + 1
  const top = Object.entries(genres).sort((a, b) => b[1] - a[1])
  const maxGenre = top[0]?.[1] || 1
  const initial = (user.name || '?').trim().charAt(0).toUpperCase()

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    setMsg('')
    try {
      const fields = Object.fromEntries(new FormData(e.currentTarget))
      const updated = await api('/me', 'PATCH', { ...fields, avatar })
      onChange(updated)
      setMsg('Профиль сохранён')
    } catch (err) {
      setMsg(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function pickAvatar(e) {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setMsg('Выберите файл изображения')
      input.value = ''
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      setMsg('Файл слишком большой. Выберите изображение до 15 МБ.')
      input.value = ''
      return
    }
    setAvatarBusy(true)
    setMsg('')
    try {
      setAvatar(await makeAvatar(file))
      setMsg('Аватар выбран — нажмите «Сохранить».')
    } catch (err) {
      setMsg(err.message)
    } finally {
      setAvatarBusy(false)
      input.value = ''
    }
  }

  return (
    <main className="gen gen--minimal">
      <div className="stars" aria-hidden="true" />
      <div className="stars stars--blur" aria-hidden="true" />

      <section className="gen-min profile">
        <div className="gen-min-head">
          <span className="gen-eyebrow">Профиль</span>
          <div className="profile-avatar">
            {avatar ? (
              <img src={avatar} alt="Аватар" />
            ) : (
              <span>{initial}</span>
            )}
          </div>
          <h1 className="gen-min-title">{user.name}</h1>
          <p className="gen-min-sub">{user.email}</p>
        </div>

        <div className="profile-stats">
          {counts.map(([tab, n], index) => (
            <Fragment key={tab}>
              {index > 0 && <span className="stat-divider" />}
              <div className="stat">
                <span className="stat-num">{n}</span>
                <span className="stat-label">{shortLabels[tab]}</span>
              </div>
            </Fragment>
          ))}
        </div>

        <section className="q-card q-card--min profile-watched">
          <div className="q-row">
            <span className="q-num q-num--min">1</span>
            <h2 className="q-title q-title--min">Статистика просмотров</h2>
          </div>
          <div className="watched-total">
            <span className="watched-total-num">{watchedCount}</span>
            <div className="watched-total-copy">
              <strong>
                {plural(watchedCount, [
                  'фильм просмотрен',
                  'фильма просмотрено',
                  'фильмов просмотрено',
                ])}
              </strong>
              <span>
                Отмечайте фильмы просмотренными в карточке фильма — статистика
                обновится автоматически.
              </span>
            </div>
          </div>
        </section>

        <section className="q-card q-card--min profile-genres">
          <div className="q-row">
            <span className="q-num q-num--min">2</span>
            <h2 className="q-title q-title--min">Любимые жанры</h2>
          </div>
          {top.length ? (
            top.slice(0, 5).map(([genre, n]) => (
              <div className="genre-stat" key={genre}>
                <span className="genre-name">{genre}</span>
                <div className="genre-track">
                  <div
                    className="genre-fill"
                    style={{ width: `${(n / maxGenre) * 100}%` }}
                  />
                </div>
                <span className="genre-count">{n}</span>
              </div>
            ))
          ) : (
            <p className="profile-note">
              Отметьте фильм как просмотренный, чтобы появилась статистика.
            </p>
          )}
        </section>

        <section className="q-card q-card--min profile-menu">
          <button className="menu-row" onClick={() => navigate('/library')}>
            <span>Моя библиотека</span>
            <span className="menu-arrow">→</span>
          </button>
          <button className="menu-row" onClick={() => navigate('/generator')}>
            <span>Пройти тест заново</span>
            <span className="menu-arrow">→</span>
          </button>
          <button className="menu-row" onClick={() => setSettings((v) => !v)}>
            <span>Настройки профиля</span>
            <span className="menu-arrow">{settings ? '↑' : '→'}</span>
          </button>
        </section>

        {settings && (
          <form className="q-card q-card--min profile-settings" onSubmit={save}>
            <div className="profile-settings-head">
              <h2 className="q-title q-title--min">Настройки профиля</h2>
              <button
                type="button"
                className="gen-reset"
                onClick={() => setSettings(false)}
              >
                Скрыть
              </button>
            </div>
            <label className="auth-field">
              <span>Имя</span>
              <input
                name="name"
                defaultValue={user.name}
                required
                maxLength="80"
                autoComplete="name"
              />
            </label>
            <label className="auth-field">
              <span>Email</span>
              <input
                name="email"
                type="email"
                defaultValue={user.email}
                required
                autoComplete="email"
              />
            </label>
            <div className="profile-avatar-row">
              {avatar && (
                <img className="account-avatar" src={avatar} alt="Аватар" />
              )}
              <label className="auth-field profile-file">
                <span>Аватар</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={pickAvatar}
                  disabled={avatarBusy}
                />
                <small className="profile-file-hint">
                  {avatarBusy
                    ? 'Обрабатываем изображение…'
                    : 'PNG, JPEG, WebP или другое изображение. Фото уменьшится автоматически.'}
                </small>
              </label>
              {avatar && (
                <button
                  type="button"
                  className="gen-reset"
                  onClick={() => setAvatar('')}
                >
                  Удалить аватар
                </button>
              )}
            </div>
            <div className="profile-settings-actions">
              <button
                className="auth-submit profile-save"
                disabled={saving || avatarBusy}
              >
                {avatarBusy
                  ? 'Обрабатываем…'
                  : saving
                    ? 'Сохраняем…'
                    : 'Сохранить'}
              </button>
              <span className="profile-note" role="status">
                {msg}
              </span>
            </div>
          </form>
        )}

        <div className="gen-actions gen-actions--min">
          <button className="gen-reset" onClick={onLogout}>
            Выйти из аккаунта
          </button>
        </div>
      </section>
    </main>
  )
}

import { useState } from 'react'
import { api, session } from './api'
import { sections } from './sections'
const resetToken = new URLSearchParams(location.search).get('reset')
export function Auth({ onLogin }) {
  const [mode, setMode] = useState(resetToken ? 'reset' : 'login')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const labels = {
    login: 'Войти',
    register: 'Зарегистрироваться',
    recover: 'Запросить ссылку',
    reset: 'Сохранить новый пароль',
  }
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    try {
      const data = await api('/auth/' + mode, 'POST', {
        ...fields,
        token: resetToken,
      })
      if (data.token) {
        session(data.token)
        onLogin(data.user)
      } else if (mode === 'reset') {
        history.replaceState(null, '', location.pathname)
        setMode('login')
        setMessage('Пароль обновлён. Войдите в аккаунт.')
      } else
        setMessage(
          'Если аккаунт существует, ссылка для восстановления подготовлена.',
        )
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel">
      <h1>
        {
          {
            login: 'Вход',
            register: 'Регистрация',
            recover: 'Восстановление пароля',
            reset: 'Новый пароль',
          }[mode]
        }
      </h1>
      <form key={mode} onSubmit={submit}>
        {mode === 'register' && (
          <label>
            Имя
            <input name="name" required maxLength="80" />
          </label>
        )}
        {mode !== 'reset' && (
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
        )}
        {mode !== 'recover' && (
          <label>
            Пароль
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
        <button disabled={busy}>{labels[mode]}</button>
      </form>
      <div className="tools">
        {['login', 'register', 'recover']
          .filter((k) => k !== mode)
          .map((k) => (
            <button
              key={k}
              onClick={() => {
                setMode(k)
                setMessage('')
              }}
            >
              {
                {
                  login: 'Вход',
                  register: 'Регистрация',
                  recover: 'Забыли пароль?',
                }[k]
              }
            </button>
          ))}
      </div>
      <p role="status">{message}</p>
    </section>
  )
}
export function Profile({ user, library, onChange, onLogout }) {
  const [avatar, setAvatar] = useState(user.avatar),
    [msg, setMsg] = useState('')
  const counts = Object.keys(sections).map((tab) => [
    sections[tab],
    library.marks.filter((m) => m.tab === tab).length,
  ])
  const genres = {}
  for (const m of library.marks.filter((m) => m.tab === 'watched'))
    for (const g of m.film.genres) genres[g] = (genres[g] || 0) + 1
  const top = Object.entries(genres).sort((a, b) => b[1] - a[1])
  async function save(e) {
    e.preventDefault()
    try {
      onChange(
        await api('/me', 'PATCH', {
          ...Object.fromEntries(new FormData(e.currentTarget)),
          avatar,
        }),
      )
      setMsg('Профиль сохранён')
    } catch (err) {
      setMsg(err.message)
    }
  }
  return (
    <section className="panel">
      <h1>{user.name}</h1>
      <p>{user.email}</p>
      <h2>Моя статистика</h2>
      <div className="tools">
        {counts.map(([name, n]) => (
          <span key={name}>
            {name} · {n}
          </span>
        ))}
      </div>
      <h3>Жанры просмотренных фильмов</h3>
      {top.length ? (
        top.map(([g, n]) => (
          <p key={g}>
            {g} <meter min="0" max={top[0][1]} value={n} /> {n}
          </p>
        ))
      ) : (
        <p>Отметьте фильм как просмотренный, чтобы появилась статистика.</p>
      )}
      <h2>Настройки профиля</h2>
      <form onSubmit={save}>
        <label>
          Имя
          <input name="name" defaultValue={user.name} required maxLength="80" />
        </label>
        <label>
          Email
          <input name="email" type="email" defaultValue={user.email} required />
        </label>
        {avatar && <img className="account-avatar" src={avatar} alt="Аватар" />}
        <label>
          Аватар до 500 КБ
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files[0]
              if (!file) return
              if (file.size > 500000) {
                setMsg('Выберите изображение до 500 КБ')
                return
              }
              const reader = new FileReader()
              reader.onload = () => setAvatar(reader.result)
              reader.readAsDataURL(file)
            }}
          />
        </label>
        <button>Сохранить</button>
      </form>
      <p role="status">{msg}</p>
      <button onClick={onLogout}>Выйти</button>
    </section>
  )
}

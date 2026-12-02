import { useEffect, useState } from 'react'
import { api } from './api'
export default function Admin({ catalog, onRefresh }) {
  const [users, setUsers] = useState([]),
    [status, setStatus] = useState(null),
    [msg, setMsg] = useState(''),
    [old, setOld] = useState(''),
    [name, setName] = useState('')
  async function load() {
    const [s, u] = await Promise.all([
      api('/admin/status'),
      api('/admin/users'),
    ])
    setStatus(s)
    setUsers(u)
  }
  useEffect(() => {
    Promise.resolve()
      .then(load)
      .catch((e) => setMsg(e.message))
  }, [])
  async function run(action) {
    try {
      await action()
      await load()
      await onRefresh()
      setMsg('Изменения сохранены')
    } catch (e) {
      setMsg(e.message)
    }
  }
  return (
    <section className="panel">
      <h1>Администрирование</h1>
      <p role="status">{msg}</p>
      {status && (
        <p>
          PostgreSQL · {status.database} · Фильмов {status.films} ·
          Пользователей {status.users} · ML{' '}
          {status.mlReady ? 'доступна' : 'недоступна'} · Классов модели{' '}
          {status.modelClasses.length} · TMDB{' '}
          {status.tmdb ? 'настроен' : 'без токена'} · Почта{' '}
          {status.mail ? 'SMTP' : 'локальная'}
        </p>
      )}
      <h2>Справочник жанров</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => {
            await api('/admin/genres', 'POST', { oldName: old, name })
            setOld('')
            setName('')
          })
        }}
      >
        <label>
          Жанр
          <select
            value={old}
            onChange={(e) => {
              setOld(e.target.value)
              setName(e.target.value)
            }}
          >
            <option value="">Новый жанр</option>
            {catalog.genres.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Новое название
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
        <button>Сохранить жанр</button>
      </form>
      {old && (
        <button
          onClick={() =>
            run(async () => {
              await api('/admin/genres', 'POST', { oldName: old, name: '' })
              setOld('')
              setName('')
            })
          }
        >
          Удалить неиспользуемый жанр
        </button>
      )}
      <h2>Обновление данных</h2>
      {['catalog', 'model'].map((kind) => (
        <form
          key={kind}
          onSubmit={(e) => {
            e.preventDefault()
            const file = e.currentTarget.elements.file.files[0]
            run(async () =>
              api(
                '/admin/' + kind,
                'PUT',
                kind === 'catalog' ? file : JSON.parse(await file.text()),
              ),
            )
          }}
        >
          <label>
            {kind === 'catalog'
              ? 'Каталог с постерами (ZIP)'
              : 'Обученная модель (JSON)'}
            <input
              name="file"
              type="file"
              accept={kind === 'catalog' ? '.zip' : '.json'}
              required
            />
          </label>
          <button>Загрузить</button>
        </form>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run(() => api('/admin/tmdb/' + e.target.elements.film.value, 'POST'))
        }}
      >
        <label>
          Карточка TMDB
          <select name="film">
            {catalog.films
              .filter((f) => f.tmdb_id)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title_ru}
                </option>
              ))}
          </select>
        </label>
        <button disabled={!status?.tmdb}>Обновить описание из TMDB</button>
      </form>
      <h2>Пользователи</h2>
      {users.map((u) => (
        <div className="tools" key={u.id}>
          <span>
            {u.name} · {u.email}
          </span>
          <select
            aria-label="Роль"
            value={u.role}
            onChange={(e) =>
              run(() =>
                api('/admin/users/' + u.id, 'PATCH', {
                  role: e.target.value,
                  blocked: u.blocked,
                }),
              )
            }
          >
            <option value="user">Пользователь</option>
            <option value="admin">Администратор</option>
          </select>
          <button
            onClick={() =>
              run(() =>
                api('/admin/users/' + u.id, 'PATCH', {
                  role: u.role,
                  blocked: !u.blocked,
                }),
              )
            }
          >
            {u.blocked ? 'Разблокировать' : 'Заблокировать'}
          </button>
          <button
            onClick={() => {
              if (
                window.confirm(
                  'Удалить аккаунт ' + u.email + ' и его библиотеку?',
                )
              )
                run(() => api('/admin/users/' + u.id, 'DELETE'))
            }}
          >
            Удалить аккаунт
          </button>
        </div>
      ))}
    </section>
  )
}

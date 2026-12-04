import { useEffect, useState } from 'react'
import { api } from './api'

export default function Admin({ catalog, onRefresh }) {
  const [users, setUsers] = useState([])
  const [status, setStatus] = useState(null)
  const [msg, setMsg] = useState('')
  const [old, setOld] = useState('')
  const [name, setName] = useState('')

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
    <main className="gen gen--minimal">
      <div className="stars" aria-hidden="true" />
      <div className="stars stars--blur" aria-hidden="true" />

      <section className="gen-min admin-page">
        <div className="gen-min-head">
          <span className="gen-eyebrow">Управление</span>
          <h1 className="gen-min-title">Администрирование</h1>
          <p className="gen-min-sub">
            Пользователи, справочник жанров и обновление каталога
          </p>
        </div>

        {msg && (
          <p className="admin-msg" role="status">
            {msg}
          </p>
        )}

        {status && (
          <div className="admin-status">
            <span>PostgreSQL · {status.database}</span>
            <span>Фильмов {status.films}</span>
            <span>Пользователей {status.users}</span>
            <span>ML {status.mlReady ? 'доступна' : 'недоступна'}</span>
            <span>Классов модели {status.modelClasses.length}</span>
            <span>TMDB {status.tmdb ? 'настроен' : 'без токена'}</span>
            <span>Почта {status.mail ? 'SMTP' : 'локальная'}</span>
          </div>
        )}

        <section className="q-card q-card--min admin-section">
          <h2 className="q-title q-title--min">Справочник жанров</h2>
          <form
            className="admin-form"
            onSubmit={(e) => {
              e.preventDefault()
              run(async () => {
                await api('/admin/genres', 'POST', { oldName: old, name })
                setOld('')
                setName('')
              })
            }}
          >
            <label className="lib-field">
              <span>Жанр</span>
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
            <label className="lib-field">
              <span>Новое название</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <button className="admin-primary">Сохранить жанр</button>
          </form>
          {old && (
            <button
              className="gen-reset"
              onClick={() =>
                run(async () => {
                  await api('/admin/genres', 'POST', {
                    oldName: old,
                    name: '',
                  })
                  setOld('')
                  setName('')
                })
              }
            >
              Удалить неиспользуемый жанр
            </button>
          )}
        </section>

        <section className="q-card q-card--min admin-section">
          <h2 className="q-title q-title--min">Обновление данных</h2>
          <div className="admin-uploads">
            {['catalog', 'model'].map((kind) => (
              <form
                key={kind}
                className="admin-upload"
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
                <label className="lib-field">
                  <span>
                    {kind === 'catalog'
                      ? 'Каталог с постерами (ZIP)'
                      : 'Обученная модель (JSON)'}
                  </span>
                  <input
                    name="file"
                    type="file"
                    accept={kind === 'catalog' ? '.zip' : '.json'}
                    required
                  />
                </label>
                <button className="admin-primary">Загрузить</button>
              </form>
            ))}
          </div>
          <form
            className="admin-form"
            onSubmit={(e) => {
              e.preventDefault()
              run(() =>
                api('/admin/tmdb/' + e.target.elements.film.value, 'POST'),
              )
            }}
          >
            <label className="lib-field">
              <span>Карточка TMDB</span>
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
            <button className="admin-primary" disabled={!status?.tmdb}>
              Обновить описание из TMDB
            </button>
          </form>
        </section>

        <section className="q-card q-card--min admin-section">
          <h2 className="q-title q-title--min">Пользователи</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Пользователь</th>
                  <th>Email</th>
                  <th>Роль</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        className="admin-select"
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
                    </td>
                    <td>
                      <span
                        className={
                          'admin-badge' + (u.blocked ? ' blocked' : '')
                        }
                      >
                        {u.blocked ? 'Заблокирован' : 'Активен'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-actions">
                        <button
                          className="admin-small"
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
                          className="admin-small admin-danger"
                          onClick={() => {
                            if (
                              window.confirm(
                                'Удалить аккаунт ' + u.email + ' и его библиотеку?',
                              )
                            )
                              run(() =>
                                api('/admin/users/' + u.id, 'DELETE'),
                              )
                          }}
                        >
                          Удалить
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan="5" className="admin-empty">
                      Пользователи не найдены
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </section>
    </main>
  )
}

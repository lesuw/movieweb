import { useEffect, useState } from 'react'
import { api } from './api'
import DatabaseSettings from './DatabaseSettings'

export default function Admin({ catalog, onRefresh }) {
  const [users, setUsers] = useState([])
  const [status, setStatus] = useState(null)
  const [checking, setChecking] = useState(false)
  const [databaseOpen, setDatabaseOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const [old, setOld] = useState('')
  const [name, setName] = useState('')
  const [replacement, setReplacement] = useState('')

  async function load() {
    const [s, u] = await Promise.all([
      api('/admin/status'),
      api('/admin/users'),
    ])
    setStatus(s)
    setUsers(u)
    console.info('[admin] данные загружены', {
      users: u.length,
      films: s.films,
      mlReady: s.mlReady,
    })
  }

  useEffect(() => {
    Promise.resolve()
      .then(load)
      .catch((e) => {
        setMsg(e.message)
        console.error('[admin] не удалось загрузить данные', e.message)
      })
  }, [])

  async function checkStatus() {
    setChecking(true)
    try {
      const data = await api('/admin/status')
      setStatus(data)
      setMsg('')
      console.info('[admin] состояние системы', {
        apiReady: data.apiReady,
        databaseReady: data.databaseReady,
        databaseMs: data.databaseMs,
        mlReady: data.mlReady,
        mlMs: data.mlMs,
        films: data.films,
        users: data.users,
        modelClasses: data.modelClasses.length,
      })
    } catch (e) {
      setStatus(null)
      setMsg(e.message)
      console.error('[admin] проверка состояния не удалась', e.message)
    } finally {
      setChecking(false)
    }
  }

  async function run(action, label = 'действие') {
    try {
      await action()
      await load()
      await onRefresh()
      setMsg('Изменения сохранены')
      console.info('[admin] ' + label + ': изменения сохранены')
    } catch (e) {
      setMsg(e.message)
      console.error('[admin] ' + label + ': ошибка', e.message)
    }
  }

  function deleteGenre() {
    const confirmation = replacement
      ? `Заменить «${old}» на «${replacement}» в карточках и удалить «${old}»?`
      : `Удалить жанр «${old}»?`
    if (!window.confirm(confirmation)) return
    run(async () => {
      await api('/admin/genres', 'DELETE', {
        name: old,
        replacement: replacement || undefined,
      })
      setOld('')
      setName('')
      setReplacement('')
    }, 'удаление жанра')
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

        <section className="q-card q-card--min admin-section admin-health">
          <div className="admin-health-head">
            <div className="admin-health-copy">
              <h2 className="q-title q-title--min">Состояние системы</h2>
              <p className="admin-health-sub">
                API, PostgreSQL и ML-модель
              </p>
            </div>
            <div className="admin-toolbar">
              <button
                className="admin-primary"
                type="button"
                onClick={checkStatus}
                disabled={checking}
              >
                {checking ? 'Проверяем…' : 'Проверить состояние системы'}
              </button>
              <button
                className={
                  'admin-primary admin-primary--ghost' +
                  (databaseOpen ? ' is-active' : '')
                }
                type="button"
                onClick={() => setDatabaseOpen((open) => !open)}
                aria-expanded={databaseOpen}
                aria-controls="database-settings"
              >
                Настройка подключения к базе данных
              </button>
            </div>
          </div>
          {status ? (
            <div className="admin-status">
              <span>API {status.apiReady ? 'доступен' : '—'}</span>
              <span>
                PostgreSQL · {status.database}
                {status.databaseReady ? ` · ${status.databaseMs} мс` : ''}
              </span>
              <span>Фильмов {status.films}</span>
              <span>Пользователей {status.users}</span>
              <span>
                ML {status.mlReady ? 'доступна' : 'недоступна'}
                {status.mlMs != null ? ` · ${status.mlMs} мс` : ''}
              </span>
              {status.checkedAt && (
                <span>
                  Проверено в{' '}
                  {new Date(status.checkedAt).toLocaleTimeString('ru-RU')}
                </span>
              )}
              <span>Классов модели {status.modelClasses.length}</span>
              <span>TMDB {status.tmdb ? 'настроен' : 'без токена'}</span>
              <span>Почта {status.mail ? 'SMTP' : 'локальная'}</span>
            </div>
          ) : (
            <p className="admin-health-empty">
              Проверьте состояние, чтобы увидеть показатели API, базы данных и
              ML.
            </p>
          )}
        </section>
        {databaseOpen && (
          <DatabaseSettings onClose={() => setDatabaseOpen(false)} />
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
                setReplacement('')
              }, 'сохранение жанра')
            }}
          >
            <label className="lib-field">
              <span>Жанр</span>
              <select
                value={old}
                onChange={(e) => {
                  setOld(e.target.value)
                  setName(e.target.value)
                  setReplacement('')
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
            <div className="admin-form">
              <label className="lib-field">
                <span>Жанр на замену, если выбранный используется</span>
                <select value={replacement} onChange={(e) => setReplacement(e.target.value)}>
                  <option value="">Без замены</option>
                  {catalog.genres.filter((genre) => genre !== old).map((genre) => (
                    <option key={genre}>{genre}</option>
                  ))}
                </select>
              </label>
              <button type="button" className="gen-reset" onClick={deleteGenre}>
                Удалить жанр
              </button>
            </div>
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
                    kind === 'catalog' ? 'загрузка каталога' : 'загрузка модели',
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
              run(
                () =>
                  api('/admin/tmdb/' + e.target.elements.film.value, 'POST'),
                'обновление TMDB',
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
                          run(
                            () =>
                              api('/admin/users/' + u.id, 'PATCH', {
                                role: e.target.value,
                                blocked: u.blocked,
                              }),
                            'изменение роли пользователя',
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
                            run(
                              () =>
                                api('/admin/users/' + u.id, 'PATCH', {
                                  role: u.role,
                                  blocked: !u.blocked,
                                }),
                              'блокировка пользователя',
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
                              run(
                                () => api('/admin/users/' + u.id, 'DELETE'),
                                'удаление пользователя',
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

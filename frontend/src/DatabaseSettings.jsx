import { useEffect, useState } from 'react'
import { api } from './api'

const sslModes = {
  default: 'Как настроено на сервере',
  'verify-full': 'TLS с проверкой сертификата и имени сервера',
  disable: 'Без TLS',
}

export default function DatabaseSettings({ onClose }) {
  const [settings, setSettings] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [tone, setTone] = useState('')

  useEffect(() => {
    let open = true
    api('/admin/database-settings').then(
      (data) => {
        if (!open) return
        setSettings(data)
        console.info('[admin] настройки БД загружены', {
          host: data.host,
          port: data.port,
          database: data.database,
          ssl: data.ssl,
        })
      },
      (error) => {
        if (!open) return
        setTone('error')
        setMessage(error.message)
        console.error('[admin] не удалось загрузить настройки БД', error.message)
      },
    )
    return () => {
      open = false
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const save = event.nativeEvent.submitter?.value === 'save'
    const fields = Object.fromEntries(new FormData(form))
    setBusy(true)
    setMessage('')
    setTone('')
    try {
      const result = await api(
        save ? '/admin/database-settings' : '/admin/database-settings/test',
        save ? 'PUT' : 'POST',
        fields,
      )
      if (save) {
        setSettings({
          ...fields,
          password: undefined,
          hasPassword: Boolean(fields.password || settings.hasPassword),
          pendingRestart: result.pendingRestart,
        })
        form.elements.password.value = ''
      }
      const suffix = save
        ? result.pendingRestart
          ? ' Настройки сохранены. Они применятся после перезапуска сервера.'
          : ' Эти параметры уже действуют.'
        : ''
      setTone('ok')
      setMessage(
        'Подключение установлено. База «' +
          result.database +
          '», ' +
          result.durationMs +
          ' мс.' +
          suffix,
      )
      console.info(
        save
          ? '[admin] настройки БД сохранены'
          : '[admin] проверка подключения к БД успешна',
        {
          database: result.database,
          durationMs: result.durationMs,
          pendingRestart: result.pendingRestart ?? false,
        },
      )
    } catch (error) {
      setTone('error')
      setMessage(error.message)
      console.error(
        save
          ? '[admin] не удалось сохранить настройки БД'
          : '[admin] проверка подключения к БД не удалась',
        error.message,
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className="q-card q-card--min admin-section database-settings"
      id="database-settings"
    >
      <div className="database-settings-head">
        <div className="database-settings-copy">
          <h2 className="q-title q-title--min">Подключение к базе данных</h2>
          <p className="database-sub">
            Проверка соединения сразу использует введённые параметры. Сохранённые
            настройки вступают в силу после перезапуска CineMood.
          </p>
        </div>
        <button
          className="admin-small"
          type="button"
          onClick={onClose}
          disabled={busy}
        >
          Свернуть
        </button>
      </div>

      {settings?.pendingRestart && (
        <p className="database-note">
          Есть сохранённые настройки, ожидающие перезапуска.
        </p>
      )}

      {settings ? (
        <form className="database-form" onSubmit={submit}>
          <div className="lib-fields database-fields">
            <label className="lib-field">
              <span>Сервер PostgreSQL</span>
              <input
                name="host"
                defaultValue={settings.host}
                maxLength="253"
                required
              />
            </label>
            <label className="lib-field">
              <span>Порт</span>
              <input
                name="port"
                type="number"
                defaultValue={settings.port}
                min="1"
                max="65535"
                required
              />
            </label>
            <label className="lib-field">
              <span>Имя базы</span>
              <input
                name="database"
                defaultValue={settings.database}
                maxLength="128"
                required
              />
            </label>
            <label className="lib-field">
              <span>Пользователь базы</span>
              <input
                name="user"
                defaultValue={settings.user}
                maxLength="128"
                required
              />
            </label>
            <label className="lib-field">
              <span>Пароль</span>
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                maxLength="1024"
              />
              {settings.hasPassword && (
                <small className="database-hint">
                  Для прежнего сервера и пользователя пустое поле сохраняет
                  пароль.
                </small>
              )}
            </label>
            <label className="lib-field">
              <span>Защита соединения</span>
              <select name="ssl" defaultValue={settings.ssl}>
                {!(settings.ssl in sslModes) && (
                  <option value={settings.ssl}>
                    Текущий режим ({settings.ssl})
                  </option>
                )}
                {Object.entries(sslModes).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="database-actions">
            <button
              type="submit"
              value="test"
              className="admin-primary admin-primary--ghost"
              disabled={busy}
            >
              Проверить соединение
            </button>
            <button
              type="submit"
              value="save"
              className="admin-primary"
              disabled={busy}
            >
              Сохранить
            </button>
          </div>
        </form>
      ) : (
        <p className="database-status">Загрузка настроек…</p>
      )}

      {(busy || message) && (
        <p
          className={'database-status' + (tone ? ' ' + tone : '')}
          role="status"
        >
          {busy ? 'Проверяем соединение…' : message}
        </p>
      )}
    </section>
  )
}

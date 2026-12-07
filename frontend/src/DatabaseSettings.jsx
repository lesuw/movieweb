import { useEffect, useRef, useState } from 'react'
import { api } from './api'

const sslModes = {
  default: 'Как настроено на сервере',
  'verify-full': 'TLS с проверкой сертификата и имени сервера',
  disable: 'Без TLS',
}

export default function DatabaseSettings({ onClose }) {
  const dialog = useRef(null)
  const [settings, setSettings] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    let open = true
    api('/admin/database-settings').then(
      (data) => { if (open) setSettings(data) },
      (error) => { if (open) setMessage(error.message) },
    )
    return () => {
      open = false
      element.close()
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const save = event.nativeEvent.submitter?.value === 'save'
    const fields = Object.fromEntries(new FormData(form))
    setBusy(true)
    setMessage('')
    try {
      const result = await api(
        save ? '/admin/database-settings' : '/admin/database-settings/test',
        save ? 'PUT' : 'POST',
        fields,
      )
      if (save) {
        setSettings({
          ...fields, password: undefined,
          hasPassword: Boolean(fields.password || settings.hasPassword),
          pendingRestart: result.pendingRestart,
        })
        form.elements.password.value = ''
      }
      const suffix = save ? (result.pendingRestart
        ? ' Настройки сохранены. Они применятся после перезапуска сервера.'
        : ' Эти параметры уже действуют.') : ''
      setMessage('Подключение установлено. База «' + result.database + '», ' + result.durationMs + ' мс.' + suffix)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      className="film-dialog database-dialog"
      aria-labelledby="database-settings-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <div className="panel">
        <h2 id="database-settings-title">Настройка подключения к базе данных</h2>
        <p>Проверка соединения сразу использует введённые параметры. Сохранённые настройки вступают в силу после перезапуска CineMood.</p>
        {settings?.pendingRestart && <p>Есть сохранённые настройки, ожидающие перезапуска.</p>}
        {settings && (
          <form onSubmit={submit}>
            <label>Сервер PostgreSQL<input name="host" defaultValue={settings.host} maxLength="253" required /></label>
            <label>Порт<input name="port" type="number" defaultValue={settings.port} min="1" max="65535" required /></label>
            <label>Имя базы<input name="database" defaultValue={settings.database} maxLength="128" required /></label>
            <label>Пользователь базы<input name="user" defaultValue={settings.user} maxLength="128" required /></label>
            <label>
              Пароль
              <input name="password" type="password" autoComplete="new-password" maxLength="1024" />
              {settings.hasPassword && <small>Для прежнего сервера и пользователя пустое поле сохраняет пароль.</small>}
            </label>
            <label>
              Защита соединения
              <select name="ssl" defaultValue={settings.ssl}>
                {!(settings.ssl in sslModes) && <option value={settings.ssl}>Текущий режим ({settings.ssl})</option>}
                {Object.entries(sslModes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <div className="tools">
              <button type="submit" value="test" disabled={busy}>Проверить соединение</button>
              <button type="submit" value="save" disabled={busy}>Сохранить</button>
            </div>
          </form>
        )}
        <p role="status">{busy ? 'Проверяем соединение…' : message || (!settings ? 'Загрузка настроек…' : '')}</p>
        <button type="button" onClick={onClose} disabled={busy}>Закрыть</button>
      </div>
    </dialog>
  )
}

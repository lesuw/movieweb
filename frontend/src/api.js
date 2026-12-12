const key = 'cinemood.jwt'

// Интерфейс и API работают на разных портах. По умолчанию API — 5174.
// Для нестандартного адреса задайте VITE_API_ORIGIN при сборке.
const localHosts = ['localhost', '::1', '[::1]']
const apiHost = localHosts.includes(window.location.hostname)
  ? '127.0.0.1'
  : window.location.hostname
const apiOrigin = (
  import.meta.env.VITE_API_ORIGIN ||
  window.location.protocol + '//' + apiHost + ':5174'
).replace(/\/+$/, '')

export const asset = (path) =>
  path ? new URL(path, apiOrigin).href : path

export const token = () => localStorage.getItem(key)
export const session = (value) =>
  value ? localStorage.setItem(key, value) : localStorage.removeItem(key)
export async function api(path, method = 'GET', body) {
  const headers = {}
  if (token()) headers.Authorization = 'Bearer ' + token()
  if (body instanceof File) headers['Content-Type'] = 'application/zip'
  else if (body !== undefined) headers['Content-Type'] = 'application/json'
  let response
  try {
    response = await fetch(apiOrigin + '/api' + path, {
      method,
      headers,
      body: body instanceof File ? body : JSON.stringify(body),
    })
  } catch {
    throw Error('Сервер недоступен. Проверьте подключение и повторите попытку.')
  }
  const data = await response
    .json()
    .catch(() => ({ error: 'Сервер не ответил' }))
  if (!response.ok) {
    if (response.status === 401 && token()) {
      session(null)
      window.dispatchEvent(new Event('cm-logout'))
    }
    throw Error(data.error || 'Не удалось выполнить запрос')
  }
  return data
}

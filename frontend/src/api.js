const key = 'cinemood.jwt'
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
    response = await fetch('/api' + path, {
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

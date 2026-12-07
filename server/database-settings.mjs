import 'dotenv/config'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { isIP } from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const settingsFile = process.env.CINEMOOD_DATABASE_SETTINGS_FILE ||
  fileURLToPath(new URL('./.local/database-settings.json', import.meta.url))

export async function savedDatabaseUrl() {
  try {
    const { connectionString } = JSON.parse(await readFile(settingsFile, 'utf8'))
    return new URL(connectionString)
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error('Не удалось прочитать сохранённые настройки PostgreSQL')
    return null
  }
}

export const activeDatabaseUrl = await savedDatabaseUrl() ??
  new URL(process.env.DATABASE_URL)

function hostOf(url) {
  return url.hostname.replace(/^\[|\]$/g, '')
}

export function visibleDatabaseSettings(url) {
  return {
    host: hostOf(url),
    port: Number(url.port || 5432),
    database: decodeURIComponent(url.pathname.slice(1)),
    user: decodeURIComponent(url.username),
    ssl: url.searchParams.get('sslmode') ?? 'default',
    hasPassword: Boolean(url.password),
  }
}

export function buildDatabaseUrl(fields, current, check) {
  const clean = (value) => typeof value === 'string' ? value.trim() : ''
  const host = clean(fields?.host).replace(/^\[|\]$/g, '')
  const port = Number(fields?.port)
  const database = clean(fields?.database)
  const user = clean(fields?.user)
  const password = fields?.password
  const ssl = fields?.ssl
  check(host.length <= 253 && (isIP(host) || /^[a-z0-9][a-z0-9.-]*$/i.test(host)), 'Укажите адрес сервера PostgreSQL')
  check(Number.isInteger(port) && port > 0 && port <= 65535, 'Укажите порт от 1 до 65535')
  check(database.length > 0 && database.length <= 128 && user.length > 0 && user.length <= 128, 'Укажите имя базы и пользователя')
  check(typeof password === 'string' && password.length <= 1024, 'Проверьте пароль')
  check(['default', 'disable', 'verify-full'].includes(ssl) || ssl === visibleDatabaseSettings(current).ssl, 'Выберите режим TLS')

  const previous = visibleDatabaseSettings(current)
  const sameServer = previous.host.toLowerCase() === host.toLowerCase() && previous.port === port
  const sameUser = sameServer && previous.user === user
  check(password || sameUser || !current.password, 'Введите пароль для нового сервера или пользователя')

  const authority = isIP(host) === 6 ? '[' + host + ']' : host.toLowerCase()
  const url = sameServer ? new URL(current) : new URL('postgresql://' + authority + ':' + port)
  url.username = encodeURIComponent(user)
  url.password = password ? encodeURIComponent(password) : sameUser ? current.password : ''
  url.pathname = '/' + encodeURIComponent(database)
  if (!sameServer) check(ssl !== 'default', 'Для нового сервера выберите режим TLS')
  if (ssl !== previous.ssl || !sameServer) {
    if (ssl === 'default') url.searchParams.delete('sslmode')
    else url.searchParams.set('sslmode', ssl)
  }
  return url
}

export async function probeDatabase(url) {
  const started = performance.now()
  const connection = new pg.Client({
    connectionString: url.href,
    connectionTimeoutMillis: 3500,
    query_timeout: 3500,
  })
  try {
    await connection.connect()
    const { rows } = await connection.query('SELECT current_database() AS database, current_user AS username')
    return { ...rows[0], durationMs: Math.round(performance.now() - started) }
  } finally {
    await connection.end().catch(() => {})
  }
}

export async function saveDatabaseUrl(url) {
  await mkdir(path.dirname(settingsFile), { recursive: true })
  const temporary = settingsFile + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, JSON.stringify({ connectionString: url.href }) + '\n', {
      mode: 0o600,
      flag: 'wx',
    })
    await rename(temporary, settingsFile)
  } finally {
    await unlink(temporary).catch(() => {})
  }
}

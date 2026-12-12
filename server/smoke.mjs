import { strict as assert } from 'node:assert'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile, readdir, mkdtemp, unlink, rmdir } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import { pool } from './data.mjs'

const schema = 'cm_test_' + randomUUID().replaceAll('-', '')
const mailbox = await mkdtemp(path.join(os.tmpdir(), 'cm-mail-'))
const settingsFile = path.join(mailbox, 'database-settings.json')
const socket = net.createServer()
socket.listen(0, '127.0.0.1')
await once(socket, 'listening')
const port = socket.address().port
await new Promise((resolve) => socket.close(resolve))
const base = 'http://127.0.0.1:' + port
await pool.query('CREATE SCHEMA ' + schema)
const db = new URL(process.env.DATABASE_URL)
db.searchParams.set('options', '-c search_path=' + schema)
const proc = spawn(process.execPath, ['main.mjs'], {
  stdio: ['ignore', 'pipe', 'inherit'],
  windowsHide: true,
  env: {
    ...process.env,
    DATABASE_URL: db.href,
    PORT: String(port),
    APP_URL: base,
    HOST: '127.0.0.1',
    SMTP_URL: '',
    TMDB_TOKEN: '',
    MAIL_PREVIEW_DIR: mailbox,
    CINEMOOD_DATABASE_SETTINGS_FILE: settingsFile,
    TLS_CERT: '',
    TLS_KEY: '',
    NODE_ENV: 'test',
  },
})
const stopped = once(proc, 'exit')
proc.stdout.setEncoding('utf8')
let logs = ''
proc.stdout.on('data', (chunk) => { logs += chunk })
async function request(route, method = 'GET', body, token, expected = 200) {
  const headers = token ? { Authorization: 'Bearer ' + token } : {}
  if (body !== undefined)
    headers['Content-Type'] = Buffer.isBuffer(body)
      ? 'application/zip'
      : 'application/json'
  const r = await fetch(base + '/api' + route, {
    method,
    headers,
    body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
  })
  const d = await r.json()
  assert.equal(
    r.status,
    expected,
    route + ' ' + JSON.stringify(d).slice(0, 180),
  )
  return d
}
try {
  let ready = false
  for (let i = 0; i < 100; i++) {
    try {
      ready = (await fetch(base + '/api/catalog')).ok
    } catch {}
    if (ready) break
    await new Promise((r) => setTimeout(r, 150))
  }
  assert.ok(ready)
  const preflightHeaders = {
    Origin: base,
    'Access-Control-Request-Method': 'PUT',
    'Access-Control-Request-Headers': 'authorization,content-type',
  }
  const preflight = await fetch(base + '/api/admin/database-settings', {
    method: 'OPTIONS',
    headers: preflightHeaders,
  })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), base)
  assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true')
  assert.match(preflight.headers.get('access-control-allow-headers'), /Authorization/i)
  const denied = await fetch(base + '/api/catalog', {
    method: 'OPTIONS',
    headers: { ...preflightHeaders, Origin: 'https://other.example.test' },
  })
  assert.equal(denied.status, 403)
  assert.equal(denied.headers.get('access-control-allow-origin'), null)
  const catalog = await request('/catalog')
  assert.equal(catalog.films.length, 100)
  const kol = catalog.films.find((f) => f.kinopoisk_id === 8484833)
  assert.equal(kol.mood, 'ужас')
  const poster = await fetch(base + kol.poster)
  assert.equal(poster.headers.get('content-type'), 'image/jpeg')
  const guest = await request('/recommend', 'POST', { manualMood: 'ужас' })
  assert.ok(guest.films.every((f) => f.mood === 'ужас'))
  await request('/recommend', 'POST', { answers: {} }, null, 400)
  const a = {
    day: 'usual',
    mood: 'mysterious',
    want: 'thrill',
    company: 'alone',
    format: 'short',
  }
  const start = performance.now()
  const parallel = await Promise.all(
    Array.from({ length: 15 }, () =>
      request('/recommend', 'POST', { answers: a }),
    ),
  )
  const elapsed = Math.round(performance.now() - start)
  for (const result of parallel) {
    assert.equal(result.mood, 'ужас')
    assert.equal(new Set(result.films.map((film) => film.id)).size, 5)
    assert.ok(result.films.every((film) => film.mood === result.mood))
  }
  const watchedId = parallel[0].films[0].id
  await request('/library', 'GET', undefined, null, 401)
  const profile = {
    name: 'Test',
    email: 'test@example.invalid',
    password: 'cinemood-test-012345',
  }
  let { token } = await request('/auth/register', 'POST', profile)
  await request('/auth/register', 'POST', profile, null, 409)
  await request(
    '/auth/login',
    'POST',
    { ...profile, password: 'incorrect' },
    null,
    401,
  )
  await request('/auth/login', 'POST', profile)
  for (const tab of ['fav', 'watchlist', 'watched'])
    await request(
      '/library/' + watchedId + '/' + tab,
      'PUT',
      { enabled: true },
      token,
    )
  await request('/ratings/' + watchedId, 'PUT', { rating: 9 }, token)
  const library = await request('/library', 'GET', undefined, token)
  assert.equal(library.marks.length, 3)
  assert.equal(library.ratings[watchedId], 9)
  const personal = await request('/recommend', 'POST', { answers: a }, token)
  assert.ok(personal.films.every((f) => f.id !== watchedId))
  await request(
    '/library/' + watchedId + '/watchlist',
    'PUT',
    { enabled: false },
    token,
  )
  await request(
    '/me',
    'PATCH',
    { name: 'New', email: profile.email, avatar: '' },
    token,
  )
  await request('/admin/status', 'GET', undefined, token, 403)
  const other = await request('/auth/register', 'POST', {
    ...profile,
    email: 'admin@example.invalid',
  })
  await pool.query(
    'UPDATE ' + schema + ".cm_users SET role='admin' WHERE id=$1",
    [other.user.id],
  )
  const admin = other.token
  await request('/admin/status', 'GET', undefined, admin)
  await request('/admin/users', 'GET', undefined, admin)
  await request('/admin/database-settings', 'GET', undefined, token, 403)
  const database = await request('/admin/database-settings', 'GET', undefined, admin)
  assert.ok(database.hasPassword)
  assert.ok(!Object.hasOwn(database, 'password') && !Object.hasOwn(database, 'connectionString'))
  const databaseSettings = { ...database, password: '' }
  const databaseProbe = await request('/admin/database-settings/test', 'POST', databaseSettings, admin)
  assert.equal(databaseProbe.database, database.database)
  await request('/admin/database-settings/test', 'POST', { ...databaseSettings, port: 0 }, admin, 400)
  await request('/admin/database-settings', 'PUT', {
    ...databaseSettings, password: 'invalid-test-password',
  }, admin, 422)
  await assert.rejects(readFile(settingsFile), { code: 'ENOENT' })
  const saved = await request('/admin/database-settings', 'PUT', {
    ...databaseSettings, ssl: 'disable',
  }, admin)
  assert.equal(saved.pendingRestart, true)
  const afterSave = await request('/admin/database-settings', 'GET', undefined, admin)
  assert.equal(afterSave.ssl, 'disable')
  assert.equal(afterSave.pendingRestart, true)
  assert.equal((await request('/catalog')).films.length, 100)
  await unlink(settingsFile)
  await request('/admin/genres', 'POST', { name: 'проверка' }, admin)
  await request(
    '/admin/genres',
    'POST',
    { oldName: 'проверка', name: 'проверка2' },
    admin,
  )
  await request(
    '/admin/genres',
    'DELETE',
    { name: 'проверка2' },
    admin,
  )
  await request(
    '/admin/genres',
    'POST',
    { oldName: 'комедия', name: 'комическое' },
    admin,
  )
  assert.ok(
    (await request('/catalog')).films
      .find((f) => f.id === kol.id)
      .genres.includes('комическое'),
  )
  await request('/admin/genres', 'DELETE', { name: 'комическое' }, token, 403)
  await request('/admin/genres', 'DELETE', { name: 'комическое' }, admin, 409)
  const moved = await request('/admin/genres', 'DELETE', {
    name: 'комическое', replacement: 'приключения',
  }, admin)
  assert.ok(moved.updatedFilms > 0)
  const updatedCatalog = await request('/catalog')
  assert.ok(!updatedCatalog.genres.includes('комическое'))
  const updatedKol = updatedCatalog.films.find((film) => film.id === kol.id)
  assert.equal(updatedKol.genres.filter((genre) => genre === 'приключения').length, 1)
  assert.ok(!updatedKol.genres.includes('комическое'))
  await request(
    '/admin/catalog',
    'PUT',
    Buffer.from('invalid archive'),
    admin,
    400,
  )
  await request('/admin/catalog', 'PUT', await readFile('catalog.zip'), admin)
  assert.equal(
    (await request('/library', 'GET', undefined, token)).marks.length,
    2,
  )
  await request('/admin/model', 'PUT', {}, admin, 400)
  await request(
    '/admin/model',
    'PUT',
    JSON.parse(await readFile('./ml/model.json', 'utf8')),
    admin,
  )
  await request(
    '/admin/users/1',
    'PATCH',
    { role: 'user', blocked: true },
    admin,
  )
  await request('/me', 'GET', undefined, token, 401)
  await request(
    '/admin/users/1',
    'PATCH',
    { role: 'user', blocked: false },
    admin,
  )
  await request('/auth/recover', 'POST', { email: profile.email })
  const messages = await readdir(mailbox)
  assert.equal(messages.length, 1)
  const link = (await readFile(path.join(mailbox, messages[0]), 'utf8'))
    .trim()
    .split('\n')
    .pop()
  const reset = {
    token: new URL(link).searchParams.get('reset'),
    password: 'replacement-test-123',
  }
  await request('/auth/reset', 'POST', reset)
  await request('/auth/reset', 'POST', reset, null, 400)
  token = (
    await request('/auth/login', 'POST', {
      ...profile,
      password: reset.password,
    })
  ).token
  await request('/me', 'GET', undefined, token)
  await request('/admin/users/1', 'DELETE', undefined, admin)
  await request('/me', 'GET', undefined, token, 401)
  const entries = logs.split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line))
  const event = (name) => entries.find((entry) => entry.event === name)
  const prediction = event('ml.classified')
  assert.ok(entries.some((entry) =>
    entry.event === 'ml.classification_requested' && entry.requestId === prediction.requestId,
  ))
  assert.equal(prediction.mood, 'ужас')
  assert.equal(Object.keys(prediction.scores).length, 8)
  const selection = entries.find((entry) =>
    entry.event === 'recommendation.completed' && entry.requestId === prediction.requestId,
  )
  assert.equal(selection.films.length, 5)
  assert.equal(selection.genreProfile[0].genre, 'ужасы')
  assert.ok(selection.genreProfile[0].weight > 0)
  for (const [index, film] of selection.films.entries()) {
    assert.equal(film.rank, index + 1)
    assert.equal(film.selection, 'exact_mood')
    const { total, ...parts } = film.score
    assert.equal(total, Object.values(parts).reduce((sum, part) => sum + part, 0))
  }
  assert.equal(selection.firstOutside.rank, 6)
  assert.ok(selection.films[4].score.total >= selection.firstOutside.score.total)
  assert.equal(event('recommendation.completed').source, 'manual')
  const health = event('admin.health_checked')
  assert.ok(health.apiReady && health.databaseReady && health.mlReady)
  assert.equal(event('admin.users_listed').count, 2)
  const blocked = event('admin.user_updated')
  assert.ok(blocked.blocked)
  assert.ok(event('admin.user_deleted'))
  assert.ok(event('admin.database_connection_checked'))
  assert.ok(event('admin.database_connection_failed'))
  assert.ok(event('admin.database_settings_saved'))
  const genreDeleted = entries.find((entry) => entry.event === 'admin.genre_deleted' && entry.replacement)
  assert.equal(genreDeleted.updatedFilms, moved.updatedFilms)
  if (process.env.CINEMOOD_TEST_ADMIN_LOGS === '1') {
    for (const entry of [health, blocked, genreDeleted]) console.log(JSON.stringify(entry))
  }
  console.log('PASS: correlated ML and recommendation logs, admin health and actions.')
  console.log(
    'PASS: catalog, posters, guest quiz, 15 simultaneous recommendations (' +
      elapsed +
      ' ms total), JWT, library, personalized ranking, password recovery, admin, transactional import and model replacement.',
  )
} finally {
  proc.kill()
  await stopped
  await pool.query('DROP SCHEMA ' + schema + ' CASCADE')
  await pool.end()
  for (const name of await readdir(mailbox))
    await unlink(path.join(mailbox, name))
  await rmdir(mailbox)
}

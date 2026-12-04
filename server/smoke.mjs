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
  stdio: ['ignore', 'ignore', 'inherit'],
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
    TLS_CERT: '',
    TLS_KEY: '',
    NODE_ENV: 'test',
  },
})
const stopped = once(proc, 'exit')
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
  await request('/admin/genres', 'POST', { name: 'проверка' }, admin)
  await request(
    '/admin/genres',
    'POST',
    { oldName: 'проверка', name: 'проверка2' },
    admin,
  )
  await request(
    '/admin/genres',
    'POST',
    { oldName: 'проверка2', name: '' },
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

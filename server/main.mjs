import express from 'express'
import { randomUUID } from 'node:crypto'
import { QUESTIONS } from './questions.mjs'
import { startClassifier } from './classifier.mjs'
import { learnGenres } from './genre-model.mjs'
import https from 'node:https'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  activeModel,
  check,
  init,
  options,
  pool,
  transaction,
  importCatalog,
  validateModel,
} from './data.mjs'
import { identify, signed, admin, authRoutes } from './auth.mjs'
import { recommend } from './ml/recommend.mjs'

const app = express()
app.disable('x-powered-by')
app.use('/api', express.json({ limit: '1mb' }), identify)
authRoutes(app)
const classifier = process.env.ML_URL || (await startClassifier())
const tabs = ['fav', 'watched', 'watchlist']
app.get('/api/catalog', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT film FROM cm_films WHERE active ORDER BY id',
  )
  res.json({
    questions: QUESTIONS,
    films: rows.map((r) => r.film),
    genres: (
      await pool.query('SELECT name FROM cm_genres ORDER BY name')
    ).rows.map((r) => r.name),
    moods: Object.keys(await activeModel()),
  })
})
app.get('/api/posters/:id', async (req, res) => {
  const { rows } = await pool.query('SELECT poster FROM cm_films WHERE id=$1', [
    req.params.id,
  ])
  check(rows.length, 'Фильм не найден', 404)
  res
    .set('Cache-Control', 'public,max-age=3600')
    .type('image/jpeg')
    .send(rows[0].poster)
})
app.get('/api/library', signed, async (req, res) => {
  const marks = await pool.query(
    'SELECT film,tab FROM cm_library JOIN cm_films ON id=fid WHERE uid=$1',
    [req.user.id],
  )
  const ratings = await pool.query(
    'SELECT fid,rating FROM cm_ratings WHERE uid=$1',
    [req.user.id],
  )
  res.json({
    marks: marks.rows,
    ratings: Object.fromEntries(ratings.rows.map((r) => [r.fid, r.rating])),
  })
})
app.put('/api/library/:id/:tab', signed, async (req, res) => {
  check(
    tabs.includes(req.params.tab) && typeof req.body.enabled === 'boolean',
    'Проверьте раздел библиотеки',
  )
  const args = [req.user.id, req.params.id, req.params.tab]
  if (req.body.enabled)
    await pool.query(
      'INSERT INTO cm_library VALUES($1,$2,$3) ON CONFLICT DO NOTHING',
      args,
    )
  else
    await pool.query(
      'DELETE FROM cm_library WHERE uid=$1 AND fid=$2 AND tab=$3',
      args,
    )
  res.json({ ok: true })
})
app.put('/api/ratings/:id', signed, async (req, res) => {
  const rating = req.body.rating
  check(
    Number.isInteger(rating) && rating >= 1 && rating <= 10,
    'Оценка от 1 до 10',
  )
  await pool.query(
    'INSERT INTO cm_ratings VALUES($1,$2,$3) ON CONFLICT(uid,fid) DO UPDATE SET rating=excluded.rating',
    [req.user.id, req.params.id, rating],
  )
  res.json({ ok: true })
})
app.post('/api/recommend', async (req, res) => {
  const { answers, manualMood } = req.body
  const model = await activeModel()
  if (manualMood)
    check(Object.hasOwn(model, manualMood), 'Неизвестное настроение')
  else
    check(
      Object.entries(options).every(([key, values]) =>
        values.includes(answers?.[key]),
      ),
      'Ответьте на все пять вопросов',
    )
  const films = (
    await pool.query('SELECT film FROM cm_films WHERE active')
  ).rows.map((r) => r.film)
  const watched = new Set(),
    affinities = new Map()
  if (req.user) {
    const personal = await pool.query(
      `SELECT f.film,
      EXISTS(SELECT 1 FROM cm_library l WHERE l.uid=$1 AND l.fid=f.id AND tab='watched') watched,
      EXISTS(SELECT 1 FROM cm_library l WHERE l.uid=$1 AND l.fid=f.id AND tab='fav') favorite,
      (SELECT rating FROM cm_ratings r WHERE r.uid=$1 AND r.fid=f.id) rating FROM cm_films f`,
      [req.user.id],
    )
    for (const r of personal.rows) {
      if (r.watched) watched.add(r.film.id)
      const weight =
        (r.favorite ? 2 : 0) +
        (r.watched ? 0.5 : 0) +
        (r.rating ? (r.rating - 5.5) / 2 : 0)
      for (const g of r.film.genres)
        affinities.set(g, (affinities.get(g) || 0) + weight)
    }
  }
  let selectedMood = manualMood
  if (!selectedMood) {
    const response = await fetch(classifier + '/classify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, answers }),
      signal: AbortSignal.timeout(2500),
    })
    check(response.ok, 'Модель временно недоступна', 503)
    selectedMood = (await response.json()).mood
    check(
      Object.hasOwn(model, selectedMood),
      'Модель вернула неизвестное настроение',
      503,
    )
  }
  const prefs = {
    manualMood: selectedMood,
    watched,
    affinities,
    genreFit: learnGenres(films),
  }
  const result = recommend(
    answers ?? {},
    films,
    model,
    new Date().getFullYear(),
    prefs,
  )
  const sid = randomUUID()
  await pool.query('DELETE FROM cm_sessions WHERE expires<now()')
  await pool.query(
    "INSERT INTO cm_sessions VALUES($1,$2,$3,now()+interval '12 hours')",
    [sid, req.user?.id ?? null, result.mood],
  )
  res.cookie('cm_quiz', sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.APP_URL?.startsWith('https:'),
    maxAge: 43200000,
  })
  res.json(result)
})
app.get('/api/quiz-session', async (req, res) => {
  const sid = (req.headers.cookie || '').match(
    /(?:^|; *)cm_quiz=([0-9a-f-]{36})(?:;|$)/i,
  )?.[1]
  if (!sid) return res.json({ mood: null })
  const { rows } = await pool.query(
    'SELECT mood FROM cm_sessions WHERE id=$1 AND uid IS NOT DISTINCT FROM $2 AND expires>now()',
    [sid, req.user?.id ?? null],
  )
  res.json({ mood: rows[0]?.mood ?? null })
})
app.use('/api/admin', admin)
app.get('/api/admin/status', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT (SELECT count(*) FROM cm_users) users,(SELECT count(*) FROM cm_films WHERE active) films,current_database() database',
  )
  const mlReady = await fetch(classifier + '/health', {
    signal: AbortSignal.timeout(1200),
  })
    .then((r) => r.ok)
    .catch(() => false)
  res.json({
    ...rows[0],
    mlReady,
    modelClasses: Object.keys(await activeModel()),
    tmdb: !!process.env.TMDB_TOKEN,
    mail: !!process.env.SMTP_URL,
  })
})
app.get('/api/admin/users', async (req, res) =>
  res.json(
    (
      await pool.query(
        'SELECT id,name,email,role,blocked FROM cm_users ORDER BY id',
      )
    ).rows,
  ),
)
app.patch('/api/admin/users/:id', async (req, res) => {
  const { role, blocked } = req.body
  check(
    ['user', 'admin'].includes(role) &&
      typeof blocked === 'boolean' &&
      Number(req.params.id) !== req.user.id,
    'Нельзя изменить собственные права или указана неверная роль',
  )
  const result = await pool.query(
    'UPDATE cm_users SET role=$2,blocked=$3,version=version+1 WHERE id=$1',
    [req.params.id, role, blocked],
  )
  check(result.rowCount, 'Пользователь не найден', 404)
  res.json({ ok: true })
})
app.delete('/api/admin/users/:id', async (req, res) => {
  const id = Number(req.params.id)
  check(
    Number.isSafeInteger(id) && id !== req.user.id,
    'Нельзя удалить собственный аккаунт',
  )
  await transaction(async (db) => {
    check(
      (await db.query('SELECT id FROM cm_users WHERE id=$1 FOR UPDATE', [id]))
        .rowCount,
      'Аккаунт не найден',
      404,
    )
    await db.query('DELETE FROM cm_library WHERE uid=$1', [id])
    await db.query('DELETE FROM cm_ratings WHERE uid=$1', [id])
    await db.query('DELETE FROM cm_users WHERE id=$1', [id])
  })
  res.json({ ok: true })
})
app.post('/api/admin/genres', async (req, res) => {
  const { oldName, name } = req.body
  check(
    typeof name === 'string' &&
      name.trim().length <= 50 &&
      (oldName || name.trim()),
    'Введите жанр',
  )
  await transaction(async (db) => {
    if (oldName)
      check(
        (
          await db.query('SELECT 1 FROM cm_genres WHERE name=$1 FOR UPDATE', [
            oldName,
          ])
        ).rowCount,
        'Жанр не найден',
        404,
      )
    if (name.trim())
      await db.query('INSERT INTO cm_genres VALUES($1)', [name.trim()])
    if (oldName) {
      if (!name.trim())
        check(
          !(
            await db.query(
              "SELECT 1 FROM cm_films WHERE (film->'genres') ? $1 LIMIT 1",
              [oldName],
            )
          ).rowCount,
          'Сначала переименуйте используемый жанр',
        )
      else
        await db.query(
          "UPDATE cm_films SET film=jsonb_set(film,'{genres}',((film->'genres') - $1::text) || jsonb_build_array($2::text)) WHERE (film->'genres') ? $1",
          [oldName, name.trim()],
        )
      await db.query('DELETE FROM cm_genres WHERE name=$1', [oldName])
    }
  })
  res.json({ ok: true })
})
app.put('/api/admin/model', async (req, res) => {
  validateModel(req.body)
  await transaction(async (db) => {
    await db.query('SELECT model FROM cm_config WHERE id=1 FOR UPDATE')
    const moods = (
      await db.query(
        "SELECT DISTINCT film->>'mood' AS mood FROM cm_films WHERE active",
      )
    ).rows.map((r) => r.mood)
    check(
      moods.length === Object.keys(req.body).length &&
        moods.every((m) => Object.hasOwn(req.body, m)),
      'Классы модели должны совпадать с каталогом',
    )
    await db.query('UPDATE cm_config SET model=$1 WHERE id=1', [req.body])
  })
  res.json({ ok: true })
})
app.put(
  '/api/admin/catalog',
  express.raw({ type: 'application/zip', limit: '40mb' }),
  async (req, res) => {
    check(Buffer.isBuffer(req.body), 'Выберите ZIP-архив')
    await transaction(async (db) => {
      await db.query('SELECT id FROM cm_config WHERE id=1 FOR UPDATE')
      try {
        await importCatalog(db, req.body, await activeModel(db))
      } catch (e) {
        if (e.code) throw e
        check(false, e.status ? e.message : 'Некорректный архив')
      }
    })
    res.json({ ok: true })
  },
)
app.post('/api/admin/tmdb/:id', async (req, res) => {
  check(
    process.env.TMDB_TOKEN,
    'Для обновления нужен серверный TMDB_TOKEN',
    503,
  )
  const { rows } = await pool.query(
    'SELECT film FROM cm_films WHERE id=$1 AND active',
    [req.params.id],
  )
  const film = rows[0]?.film
  check(film?.tmdb_id, 'У фильма нет идентификатора TMDB')
  const response = await fetch(
    'https://api.themoviedb.org/3/movie/' +
      Number(film.tmdb_id) +
      '?language=ru-RU',
    {
      headers: { Authorization: 'Bearer ' + process.env.TMDB_TOKEN },
      signal: AbortSignal.timeout(2000),
    },
  )
  check(response.ok, 'TMDB временно недоступен', 503)
  const d = await response.json()
  await pool.query('UPDATE cm_films SET film=film || $2::jsonb WHERE id=$1', [
    film.id,
    JSON.stringify({
      title_ru: d.title || film.title_ru,
      description_ru: d.overview || film.description_ru,
    }),
  ])
  res.json({ ok: true })
})
app.use('/api', (req, res) =>
  res.status(404).json({ error: 'Маршрут не найден' }),
)
const dist = fileURLToPath(new URL('../frontend/dist/', import.meta.url))
app.use(express.static(dist))
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) return next()
  res.sendFile(dist + '/index.html')
})
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  const status =
    err.status || { 23505: 409, 23503: 400, '22P02': 400 }[err.code] || 503
  const message =
    err.status && status < 500
      ? err.message
      : err.code === '23505'
        ? 'Такая запись уже существует'
        : err.status === 503
          ? err.message
          : 'Операция недоступна. Попробуйте ещё раз.'
  res.status(status).json({ error: message })
})
await init()
const port = Number(process.env.PORT || 5178),
  host = process.env.HOST || '127.0.0.1'
const server =
  process.env.TLS_CERT && process.env.TLS_KEY
    ? https.createServer(
        {
          cert: readFileSync(process.env.TLS_CERT),
          key: readFileSync(process.env.TLS_KEY),
        },
        app,
      )
    : null
if (server) server.listen(port, host)
else app.listen(port, host)

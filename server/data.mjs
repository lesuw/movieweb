import pg from 'pg'
import Zip from 'adm-zip'
import { readFile } from 'node:fs/promises'
import { activeDatabaseUrl } from './database-settings.mjs'

export const pool = new pg.Pool({
  connectionString: activeDatabaseUrl.href,
  connectionTimeoutMillis: 4500,
})
export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}
export const options = {
  day: ['hard', 'usual', 'great', 'tired'],
  mood: ['sad', 'calm', 'fun', 'tense', 'mysterious'],
  want: ['laugh', 'feel', 'think', 'thrill'],
  company: ['alone', 'partner', 'friends', 'family'],
  format: ['short', 'std', 'long', 'any'],
}
export async function transaction(work) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
export function validateModel(model) {
  check(
    model && typeof model === 'object' && Object.keys(model).length > 0,
    'Модель пуста',
  )
  for (const [name, weights] of Object.entries(model)) {
    check(
      name.trim() &&
        ['day', 'mood', 'want'].every((key) =>
          options[key].every((value) =>
            Number.isFinite(weights?.[key]?.[value]),
          ),
        ),
      'Некорректные веса модели',
    )
  }
}
export async function activeModel(db = pool) {
  return (await db.query('SELECT model FROM cm_config WHERE id=1')).rows[0]
    .model
}
export async function importCatalog(db, bytes, model) {
  const zip = new Zip(bytes)
  const entries = zip.getEntries()
  check(
    entries.length < 1500 &&
      entries.reduce((n, e) => n + e.header.size, 0) < 90_000_000,
    'Слишком большой каталог',
  )
  const rows = JSON.parse(zip.readAsText('catalog.json'))
  check(
    Array.isArray(rows) &&
      rows.length === 100 &&
      new Set(rows.map((r) => r.kinopoisk_id)).size === rows.length,
    'Нужно 100 уникальных фильмов',
  )
  const labels = new Set(rows.map((r) => r.mood))
  check(
    Object.keys(model).every((label) => labels.has(label)),
    'Для части настроений нет фильмов',
  )
  await db.query('UPDATE cm_films SET active=false')
  for (const r of rows) {
    check(
      Number.isSafeInteger(r.kinopoisk_id) &&
        r.kinopoisk_id > 0 &&
        typeof r.title_ru === 'string' &&
        r.title_ru.trim() &&
        typeof r.description_ru === 'string' &&
        r.description_ru.trim() &&
        Number.isInteger(r.year) &&
        Array.isArray(r.genres) &&
        r.genres.length &&
        r.genres.every((g) => typeof g === 'string' && g.trim()) &&
        Object.hasOwn(model, r.mood),
      'Ошибка в карточке фильма',
    )
    const entry = zip.getEntry(r.poster)
    check(entry && entry.header.size < 5_000_000, 'Не найден постер')
    const image = entry.getData()
    check(image[0] === 255 && image[1] === 216, 'Ожидается JPEG')
    const film = {
      ...r,
      id: r.kinopoisk_id,
      poster: '/api/posters/' + r.kinopoisk_id,
    }
    await db.query(
      'INSERT INTO cm_genres(name) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING',
      [r.genres],
    )
    await db.query(
      'INSERT INTO cm_films(id,film,poster) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET film=excluded.film,poster=excluded.poster,active=true',
      [film.id, film, image],
    )
  }
}
export async function init() {
  await transaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(517800)')
    await db.query(`
      CREATE TABLE IF NOT EXISTS cm_users(id serial PRIMARY KEY,email text UNIQUE NOT NULL,name text NOT NULL,avatar text NOT NULL DEFAULT '',pw text NOT NULL,role text NOT NULL DEFAULT 'user',blocked boolean NOT NULL DEFAULT false,version int NOT NULL DEFAULT 1);
      CREATE TABLE IF NOT EXISTS cm_sessions(id uuid PRIMARY KEY,uid int REFERENCES cm_users ON DELETE CASCADE,mood text NOT NULL,expires timestamptz NOT NULL);
      CREATE TABLE IF NOT EXISTS cm_resets(hash text PRIMARY KEY,uid int REFERENCES cm_users ON DELETE CASCADE,expires timestamptz NOT NULL);
      CREATE TABLE IF NOT EXISTS cm_films(id bigint PRIMARY KEY,film jsonb NOT NULL,poster bytea NOT NULL,active boolean NOT NULL DEFAULT true);
      CREATE TABLE IF NOT EXISTS cm_genres(name text PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS cm_library(uid int REFERENCES cm_users, fid bigint REFERENCES cm_films, tab text NOT NULL CHECK(tab IN ('fav','watched','watchlist')), PRIMARY KEY(uid,fid,tab));
      CREATE TABLE IF NOT EXISTS cm_ratings(uid int REFERENCES cm_users,fid bigint REFERENCES cm_films,rating int CHECK(rating BETWEEN 1 AND 10),PRIMARY KEY(uid,fid));
      CREATE TABLE IF NOT EXISTS cm_config(id int PRIMARY KEY, model jsonb NOT NULL);`)
    if (!(await db.query('SELECT id FROM cm_config WHERE id=1')).rowCount) {
      const model = JSON.parse(
        await readFile(new URL('./ml/model.json', import.meta.url)),
      )
      validateModel(model)
      await importCatalog(
        db,
        await readFile(new URL('./catalog.zip', import.meta.url)),
        model,
      )
      await db.query('INSERT INTO cm_config VALUES(1,$1)', [model])
    }
  })
}

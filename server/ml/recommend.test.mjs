import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import Zip from 'adm-zip'
import { learnGenres } from '../genre-model.mjs'
import { QUESTIONS } from '../questions.mjs'
import { recommend } from './recommend.mjs'

const model = JSON.parse(readFileSync(new URL('./model.json', import.meta.url)))
const catalog = new Zip(readFileSync(new URL('../catalog.zip', import.meta.url)))
const films = JSON.parse(catalog.readAsText('catalog.json'))
const genreFit = learnGenres(films).score

test('every quiz combination returns five unique films of the selected mood', () => {
  const combinations = QUESTIONS.reduce(
    (rows, { id, options }) => rows.flatMap(
      answers => options.map(({ value }) => ({ ...answers, [id]: value })),
    ),
    [{}],
  )
  const reached = new Set()

  assert.equal(combinations.length, 1280)
  for (const answers of combinations) {
    const { mood, films: picks } = recommend(answers, films, model, 2026, { genreFit })
    reached.add(mood)
    assert.equal(picks.length, 5)
    assert.equal(new Set(picks.map(film => film.id)).size, 5)
    assert.ok(picks.every(film => films.includes(film) && film.mood === mood))
  }

  assert.equal(reached.size, 8)
  assert.deepEqual(reached, new Set(Object.keys(model)))
})

test('Kolobok retains the horror mood in the current catalog', () => {
  const kolobok = films.find(film => film.kinopoisk_id === 8484833)
  assert.equal(kolobok?.mood, 'ужас')
})

test('related genres fill the shortlist when only one exact match is available', () => {
  const exact = { id: 1, mood: 'example', year: 2000, genres: ['драма'] }
  const related = [2, 3].map(id => ({ ...exact, id, mood: 'other' }))
  const unrelated = { ...related[0], id: 4, genres: ['комедия'], rating_kp: 10 }
  const pool = [unrelated, exact, ...related]
  const { films: picks } = recommend({}, pool, model, 2026, {
    manualMood: 'example',
    genreFit: learnGenres(pool).score,
  })
  assert.deepEqual(picks.map(film => film.id), [1, 2, 3, 4])
})
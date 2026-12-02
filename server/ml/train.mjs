import { readFileSync, writeFileSync } from 'node:fs'

const here = (name) => new URL(name, import.meta.url)
const profiles = JSON.parse(readFileSync(here('profiles.json'), 'utf8'))
const fields = ['day', 'mood', 'want']
const vocabulary = [
  ['hard', 'usual', 'great', 'tired'],
  ['sad', 'calm', 'fun', 'tense', 'mysterious'],
  ['laugh', 'feel', 'think', 'thrill'],
]
const model = {}
for (const [label, examples] of Object.entries(profiles)) {
  const rows = examples.map((example) => example.split(' '))
  if (
    rows.some(
      (row) =>
        row.length !== fields.length ||
        row.some((v, i) => !vocabulary[i].includes(v)),
    )
  )
    throw Error(label)
  model[label] = Object.fromEntries(
    fields.map((field, i) => [
      field,
      Object.fromEntries(
        vocabulary[i].map((value) => {
          const count = rows.filter((row) => row[i] === value).length
          return [
            value,
            Math.log((count + 1) / (rows.length + vocabulary[i].length)),
          ]
        }),
      ),
    ]),
  )
}
writeFileSync(here('model.json'), JSON.stringify(model, null, 2) + '\n')

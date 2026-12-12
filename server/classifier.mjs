import * as tf from '@tensorflow/tfjs'
import express from 'express'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import { log } from './log.mjs'

// Each column contains the learned log-likelihood of an observed quiz answer.
export async function startClassifier(port = 0, host = '127.0.0.1') {
  await tf.ready()
  const service = express()
  service.use(express.json({ limit: '128kb' }))
  service.get('/health', (_, res) => res.json({ ready: true }))
  service.post('/classify', (req, res) => {
    const { model, answers } = req.body
    const labels = Object.keys(model)
    const started = performance.now()
    const trace = req.get('x-cinemood-request-id')
    const requestId = /^[a-f0-9-]{36}$/i.test(trace ?? '') ? trace : undefined
    const { index, scores } = tf.tidy(() => {
      const features = labels.map((label) =>
        ['day', 'mood', 'want'].map((key) => model[label][key][answers[key]]),
      )
      if (
        !features.length ||
        features.some((row) => row.some((v) => !Number.isFinite(v)))
      )
        throw Error('Invalid features')
      const totals = tf.tensor2d(features).sum(1)
      return { index: totals.argMax().dataSync()[0], scores: Array.from(totals.dataSync()) }
    })
    const mood = labels[index]
    log('ml.classified', {
      requestId,
      mood,
      features: ['day', 'mood', 'want'],
      scores: Object.fromEntries(labels.map((label, i) => [label, Number(scores[i].toFixed(3))])),
      durationMs: Math.round(performance.now() - started),
    })
    res.json({ mood })
  })
  service.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    const trace = req.get('x-cinemood-request-id')
    log(
      'ml.invalid_input',
      {
        requestId: /^[a-f0-9-]{36}$/i.test(trace ?? '') ? trace : undefined,
        message: err.message,
      },
      'warn',
    )
    res.status(400).json({ error: 'Некорректный вход классификатора' })
  })
  const http = service.listen(port, host)
  await once(http, 'listening')
  const url = 'http://127.0.0.1:' + http.address().port
  log('ml.service_started', { url })
  return url
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await startClassifier(
    Number(process.env.ML_PORT || 5180),
    process.env.ML_HOST || '127.0.0.1',
  )

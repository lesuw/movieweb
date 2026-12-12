import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const serverDir = path.join(root, 'server')
const frontendDir = path.join(root, 'frontend')
const viteBin = path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js')

if (!existsSync(viteBin)) {
  console.error('[start] Vite not found. Run npm --prefix frontend ci.')
  process.exit(1)
}

const children = []
let stopping = false

function shutdown(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child && !child.killed) {
      try {
        child.kill()
      } catch {
        // процесс уже завершён
      }
    }
  }
  setTimeout(() => process.exit(code), 300)
}

const api = spawn(process.execPath, ['main.mjs'], {
  cwd: serverDir,
  env: {
    ...process.env,
    PORT: process.env.PORT || '5174',
    APP_URL: process.env.APP_URL || 'http://127.0.0.1:5173',
  },
  stdio: 'inherit',
})

const site = spawn(
  process.execPath,
  [viteBin, 'preview', '--host', '127.0.0.1', '--port', '5173'],
  {
    cwd: frontendDir,
    env: process.env,
    stdio: 'inherit',
  },
)

children.push(api, site)

api.on('exit', (code) => {
  if (!stopping) {
    console.error('[start] API stopped with code ' + (code ?? 1))
    shutdown(code ?? 1)
  }
})

site.on('exit', (code) => {
  if (!stopping) {
    console.error('[start] site stopped with code ' + (code ?? 1))
    shutdown(code ?? 1)
  }
})

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

console.log('[start] site: http://127.0.0.1:5173')
console.log('[start] API:  http://127.0.0.1:5174')

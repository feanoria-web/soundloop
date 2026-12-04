import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tsxCli = path.join(rootDir, 'node_modules', 'tsx', 'dist', 'cli.mjs')
const viteCli = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js')

// Keep stdin as an open pipe so Vite does not exit immediately on non-TTY EOF
const procs = [
  spawn(process.execPath, [tsxCli, 'watch', 'server/index.ts'], {
    cwd: rootDir,
    stdio: ['pipe', 'inherit', 'inherit'],
  }),
  spawn(process.execPath, [viteCli, '--host', '--port', '5173', '--strictPort'], {
    cwd: rootDir,
    stdio: ['pipe', 'inherit', 'inherit'],
  }),
]

for (const p of procs) {
  p.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[dev] alt süreç kod ${code} ile kapandı`)
    }
  })
}

const shutdown = () => {
  for (const p of procs) {
    try {
      p.kill()
    } catch {
      // ignore
    }
  }
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

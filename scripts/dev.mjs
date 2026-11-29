import { spawn } from 'node:child_process'

const children = [
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { stdio: 'inherit' }),
  spawn(process.execPath, ['server/index.mjs'], { stdio: 'inherit' }),
]

let stopping = false
function stop() {
  if (stopping) return
  stopping = true
  children.forEach((child) => child.kill())
}

process.on('SIGINT', stop)
process.on('SIGTERM', stop)
children.forEach((child) => {
  child.on('exit', (code) => {
    if (code && code !== 0) stop()
  })
})

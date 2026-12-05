import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// shortcut: @types/node isn't installed, so the two Node imports are untyped; add it if this config grows
// @ts-ignore
import { writeFileSync } from 'node:fs'
// @ts-ignore
import { spawn } from 'node:child_process'

// Dev-only endpoint for the sticker editor (?editSticker): saves src/data/stickers.json, then rebuilds me.glb
// in the background so the résumé camera stops re-aim at the moved stickers.
const stickerSave = {
  name: 'sticker-save',
  configureServer(server: any) {
    server.middlewares.use('/__save-stickers', (req: any, res: any) => {
      if (req.method !== 'POST') { res.statusCode = 405; return res.end() }
      let body = ''
      req.on('data', (c: any) => { body += c })
      req.on('end', () => {
        try {
          const list = JSON.parse(body)
          if (!Array.isArray(list) || !list.every((s) => typeof s.src === 'string' && Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.size) && Number.isFinite(s.rot)))
            throw new Error('bad sticker list')
          writeFileSync('src/data/stickers.json', JSON.stringify(list, null, 2) + '\n')
          spawn('npm', ['run', 'build:model'], { stdio: 'inherit', detached: true }).unref()
          res.end('ok')
        } catch (e) {
          res.statusCode = 400
          res.end(String(e))
        }
      })
    })
  },
}

export default defineConfig({
  // 打包后资源用相对路径（dist/index.html 引用 ./assets/...，可放任意子目录/直接打开）
  base: './',
  plugins: [react(), stickerSave],
  server: { host: true, port: 5173 },
})

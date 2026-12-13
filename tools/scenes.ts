import sharp from 'sharp'
import { scenes } from '../src/data/scenes'
import { mkdirSync } from 'node:fs'
mkdirSync('public/scenes/thumbs', { recursive: true })
for (const scene of scenes) {
  const file = 'public/scenes/' + scene.id + '.webp'
  const img = sharp(file)
  const { width: w, height: h } = await img.metadata()
  if (scene.id !== 'neon') {
    const width = Math.round(w * (scene.id === 'alps' ? 0.205 : scene.id === 'studio' ? 0.29 : 0.155))
    const height = Math.round(width * 0.636)
    const left = Math.round((scene.yaw + 0.003) * w - width / 2)
    const top = Math.round((scene.id === 'alps' ? 0.476 : 0.493) * h - height / 2)
    img.extract({ left, top, width, height })
  }
  await img
    .resize(400, 255)
    .webp({ quality: 89 })
    .toFile('public/scenes/thumbs/' + scene.id + '.webp')
}

// Varian kecil gambar hero landing dihasilkan saat build dari berkas aslinya,
// supaya layar kecil tidak mengunduh gambar 1280px penuh dan berkas biner
// turunan tidak perlu disimpan di repo.
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const sumber = join(root, 'public/images/hero-arumanis.webp')

if (!existsSync(sumber)) {
  console.warn('[hero] public/images/hero-arumanis.webp tidak ada, varian dilewati')
  process.exit(0)
}

for (const lebar of [480, 768]) {
  const tujuan = join(root, `public/images/hero-arumanis-${lebar}.webp`)
  await sharp(sumber).resize({ width: lebar }).webp({ quality: 72 }).toFile(tujuan)
  console.log(`[hero] hero-arumanis-${lebar}.webp dibuat`)
}

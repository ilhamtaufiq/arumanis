## Chore / dokumentasi / tooling

{{summary}}

**Alasan**

## File berubah

{{files}}

Statistik diff: {{stats}}

## Risiko

- [ ] Tidak mengubah perilaku runtime produksi
- [ ] Mengubah build/deploy/variabel lingkungan (jelaskan di bawah)

## Checklist

- [ ] `bun run lint` lulus
- [ ] `bun run build:spa` lulus (tambah `bun run build` bila panduan/docs ikut berubah)
- [ ] Tidak ada secret baru di repo atau image

# Berkontribusi ke arumanis

Repo ini adalah portal utama dan dashboard arumanis+ dalam ekosistem arumanis, project kolektif dengan sumber terbuka untuk air minum dan sanitasi Kabupaten Cianjur. arumanis bukan kanal resmi Pemerintah Kabupaten Cianjur.

Kode di repo ini berlisensi [MIT](LICENSE), Copyright (c) 2025 arumanis. Dengan mengirim kontribusi, Anda menyetujui kontribusi tersebut dilisensikan dengan lisensi yang sama. Keterbukaan kode tidak serta-merta membuka data: data yang ditampilkan atau dikelola aplikasi ini (apabila ada) mengacu pada instansi terkait di Pemerintah Kabupaten Cianjur dan hanya dapat digunakan sesuai kewenangan, izin, serta tujuan yang ditetapkan instansi tersebut. Permintaan informasi publik diajukan melalui [PPID Kabupaten Cianjur](https://ppid.cianjurkab.go.id/), sedangkan dataset yang telah diterbitkan untuk publik tersedia melalui [Open Data Kabupaten Cianjur](https://opendata.cianjurkab.go.id/), masing-masing mengikuti ketentuan layanan tersebut. Lisensi MIT mencakup kode, bukan data, kredensial, domain, atau nama dan logo arumanis.

## Sebelum mulai

- Untuk perubahan besar atau yang mengubah perilaku pengguna, buka issue atau diskusikan dulu cakupannya sebelum menulis kode.
- Jaga perubahan tetap pada satu domain dan sekecil yang masuk akal. Perbaikan yang tidak terkait dibuat sebagai PR terpisah.
- Jangan pernah meng-commit secret, berkas `.env`, token, data produksi, atau data pribadi (nama penerima, NIK, nomor telepon, nilai anggaran per paket, dan sejenisnya). Screenshot untuk PR harus mengaburkan data sensitif terlebih dahulu. Data yang mengacu pada instansi terkait di Pemerintah Kabupaten Cianjur tidak boleh diambil, disebarluaskan, atau digunakan di luar kewenangan dan tujuan semestinya hanya karena kode project ini terbuka.
- Data existing tidak diubah. Migrasi dan perubahan skema bersifat aditif kecuali pemilik repo memutuskan lain secara eksplisit.

## Menyiapkan lingkungan lokal

```bash
bun install
cp .env.example .env   # sesuaikan APIAMIS_BASE_URL dan VITE_API_PROXY_TARGET
bun run dev
```

Detail variabel lingkungan dan arsitektur ada di [README](README.md).

## Alur kerja

1. Buat branch dari `main` terbaru, dengan awalan jenis perubahan: `feat/`, `fix/`, `docs/`, `refactor/`, atau `chore/`, diikuti slug singkat, misalnya `fix/sesi-login`.
2. Tulis commit dengan conventional commits, misalnya `fix(auth): perbaiki sesi kedaluwarsa`. Pesan commit dipakai untuk meng-generate keterangan PR, jadi tulis subjek yang menjelaskan perubahan, bukan sekadar "update".
3. Jalankan verifikasi lokal di bawah. Repo ini tidak memakai CI; hasil verifikasi lokal adalah bukti yang dicantumkan di PR.
4. Buka pull request ke `main` dengan generator otomatis di bawah, lalu lengkapi checklist dan test plan dengan jujur, termasuk bagian yang belum terverifikasi.

## Verifikasi lokal

```bash
bun run lint
bun run build:spa
```

Jalankan Vitest langsung untuk file terkait; skrip `test`/`test:e2e` saat ini placeholder. Setelah `bun run build`, `bun run smoke` memeriksa artefak dan `bun run audit:routes` mengaudit izin rute.

## Pull request otomatis

Judul dan isi PR dapat di-generate otomatis dari branch, daftar commit, dan file yang berubah. Jenis template (fix, feature, chore, atau default) terdeteksi dari awalan branch atau conventional commit.

```bash
node scripts/git-pr.mjs --dry-run   # tampilkan judul dan isi hasil generate
node scripts/git-pr.mjs             # push branch dan buka PR ke main
```

Opsi lain: `--template fix|feature|chore|default`, `--title "..."`, `--draft`, dan `--base <branch>`. Mode membuka PR membutuhkan GitHub CLI (`gh`) yang sudah login (`gh auth login`). Hasil generate adalah draf keterangan: periksa ringkasannya, centang checklist yang benar-benar sudah dilakukan, dan isi test plan sebelum meminta review.

Bila membuka PR manual lewat web GitHub, template yang sama terisi sebagai kerangka; placeholder seperti `{{commits}}` diganti manual atau dengan menjalankan generator di atas.

## Merge dan deploy

Merge dilakukan maintainer setelah review. Keterangan merge (subjek dan isi commit squash) dapat di-generate otomatis dari PR:

```bash
node scripts/git-merge.mjs <nomor-pr>          # dry-run, tampilkan keterangan merge
node scripts/git-merge.mjs <nomor-pr> --yes    # merge squash dengan keterangan tersebut
```

Tanpa `--yes`, skrip tidak mengubah apa pun di GitHub. Deploy dilakukan manual setelah merge masuk `main`; merge tidak otomatis men-deploy produksi. Bila perubahan membutuhkan variabel lingkungan baru, migrasi, atau langkah manual, tuliskan urutannya di bagian Deploy notes pada PR (nama variabel saja, bukan nilainya).

## Catatan khusus repo ini

Perubahan kontrak API harus diselesaikan bersama repo apiamis, dan panel arumanis-pengawasan disesuaikan bila endpoint pengawas berubah. Peran bidang arumanis+ (AMS, PKP, Bangtah) dan penguncian bidang non-admin tidak boleh dilonggarkan tanpa keputusan pemilik repo.

## Repo terkait

| Repo | Peran |
| --- | --- |
| [arumanis](https://github.com/ilhamtaufiq/arumanis) | Portal utama dan dashboard arumanis+ |
| [apiamis](https://github.com/ilhamtaufiq/apiamis) | Backend API dan sumber kebenaran data |
| [arumanis-pengawasan](https://github.com/ilhamtaufiq/arumanis-pengawasan) | Panel pengawas lapangan |
| [arsgis](https://github.com/ilhamtaufiq/arsgis) | WebGIS perpipaan SPAM |

// Aru, maskot arumanis: tetes air pink-ungu dengan sparkle kuning.
// 18 pose transparan di public/animations/aru/ (WebP tertanam dalam SVG,
// mengikuti pola aset docs karena jalur push menolak biner). Hanya pose
// yang tampil yang dimuat; pose berikutnya di-prefetch setelah jeda
// singkat/hover agar klik terasa instan tanpa membebani muatan awal landing.
export const ARU_POSES = [
  { slug: "senang", motion: "float" },
  { slug: "semangat", motion: "jump" },
  { slug: "berpikir", motion: "sway" },
  { slug: "bingung", motion: "sway" },
  { slug: "khawatir", motion: "tremble" },
  { slug: "ngantuk", motion: "nod" },
  { slug: "tertawa", motion: "shake" },
  { slug: "kaget", motion: "jump" },
  { slug: "malu", motion: "sway" },
  { slug: "bangga", motion: "float" },
  { slug: "sedih", motion: "droop" },
  { slug: "sayang", motion: "pulse" },
  { slug: "periksa-pipa", motion: "rock" },
  { slug: "foto-progress", motion: "float" },
  { slug: "cuci-tangan", motion: "rock" },
  { slug: "bawa-air", motion: "waddle" },
  { slug: "tanam-pohon", motion: "nod" },
  { slug: "sosialisasi", motion: "float" },
] as const;

export function nextAruPoseIndex(index: number): number {
  return (index + 1) % ARU_POSES.length;
}

/** Jeda auto-ganti pose Aru. */
export const ARU_AUTO_ADVANCE_MS = 7000;

/** Pose awal acak saat Aru pertama muncul (mount/refresh). */
export function randomAruPoseIndex(random: () => number = Math.random): number {
  return Math.min(ARU_POSES.length - 1, Math.floor(random() * ARU_POSES.length));
}


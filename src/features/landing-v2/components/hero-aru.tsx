import { useCallback, useEffect, useRef, useState } from "react";
import { usePublicLocale } from "@/features/public/i18n/use-public-locale";
import { ARU_AUTO_ADVANCE_MS, ARU_POSES, nextAruPoseIndex, randomAruPoseIndex } from "./hero-aru-poses";
import "./aru.css";

function aruPoseSrc(index: number): string {
  // Akhiran -v2: cache-bust. Aset disajikan immutable 1 tahun, jadi potongan
  // rapi (#439) yang memakai nama file lama tidak pernah sampai ke browser
  // yang sudah menyimpan aset sebelumnya; URL baru memaksa muat ulang.
  return `/animations/aru/aru-${ARU_POSES[index].slug}-v2.svg`;
}

const BURST_ANGLES = [0, 60, 120, 180, 240, 300];

/**
 * Aru, maskot arumanis. Pose awal dipilih acak saat pertama muncul, lalu
 * berganti otomatis tiap 7 detik berurutan melewati 18 pose dan kembali ke
 * awal. Klik (atau Enter/Space) mengganti pose manual sekaligus me-reset
 * timer auto-ganti. Timer berhenti saat tab tidak terlihat dan lanjut lagi
 * saat tab aktif. Tanpa label terlihat; nama pose hanya diumumkan ke
 * screen reader lewat aria-live untuk ganti manual, bukan auto-ganti.
 * Dipakai melayang di landing dan sebagai dekorasi panel halaman masuk;
 * ukuran/posisi diatur pemanggil lewat className.
 */
export function AruMascot({ className = "" }: { className?: string }) {
  const { messages } = usePublicLocale();
  const copy = messages.landing.shell.hero;
  // Acak di state awal supaya tidak ada kedip pose senang sebelum pose acak,
  // dan aset pose acak itulah yang dimuat pertama.
  const [initialIndex] = useState(randomAruPoseIndex);
  const [index, setIndex] = useState(initialIndex);
  const [burst, setBurst] = useState(0);
  const [announcedIndex, setAnnouncedIndex] = useState<number | null>(null);
  const [timerCycle, setTimerCycle] = useState(0);
  const [tabVisible, setTabVisible] = useState(
    () => typeof document === "undefined" || !document.hidden,
  );
  const prefetched = useRef<Set<number>>(new Set([initialIndex]));

  const prefetch = useCallback((i: number) => {
    if (prefetched.current.has(i)) return;
    prefetched.current.add(i);
    const img = new Image();
    img.src = aruPoseSrc(i);
  }, []);

  // Prefetch pose berikutnya setelah halaman tenang, bukan di muatan awal.
  // Jeda 1,6 detik jauh sebelum auto-ganti 7 detik, jadi pose berikutnya
  // sudah siap tampil tanpa kedip kosong.
  useEffect(() => {
    const next = nextAruPoseIndex(index);
    const timer = window.setTimeout(() => prefetch(next), 1600);
    return () => window.clearTimeout(timer);
  }, [index, prefetch]);

  useEffect(() => {
    const onVisibilityChange = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  // Auto-ganti tiap 7 detik. Dependensi index + timerCycle membuat timer
  // mulai ulang sesudah tiap pergantian, termasuk klik manual yang menaikkan
  // timerCycle, jadi tidak ada dobel ganti sesaat sesudah klik. Saat tab
  // tersembunyi timer dibersihkan; saat aktif lagi hitungan mulai dari awal.
  // Di bawah prefers-reduced-motion pose tetap berganti, tetapi animasi
  // pop/gerak idle dimatikan CSS (aru.css).
  useEffect(() => {
    if (!tabVisible) return;
    const timer = window.setTimeout(() => {
      setIndex((current) => nextAruPoseIndex(current));
    }, ARU_AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [index, timerCycle, tabVisible]);

  const pose = ARU_POSES[index];

  return (
    <button
      type="button"
      aria-label={copy.aruLabel}
      onClick={() => {
        const next = nextAruPoseIndex(index);
        setIndex(next);
        setAnnouncedIndex(next);
        setTimerCycle((cycle) => cycle + 1);
        setBurst((b) => b + 1);
      }}
      onPointerEnter={() => prefetch(nextAruPoseIndex(index))}
      onFocus={() => prefetch(nextAruPoseIndex(index))}
      className={`aru-button group aspect-square shrink-0 cursor-pointer rounded-full bg-transparent p-0 ${className}`}
    >
      <span
        aria-hidden="true"
        className="aru-shadow absolute inset-x-[16%] bottom-[1%] h-[7%] rounded-[50%] bg-purple-900/25 blur-[6px]"
      />
      <span key={`pose-${index}`} className="aru-pop absolute inset-0 block">
        <img
          src={aruPoseSrc(index)}
          alt=""
          aria-hidden="true"
          width={384}
          height={384}
          decoding="async"
          draggable={false}
          className={`aru-motion aru-motion-${pose.motion} h-full w-full select-none object-contain drop-shadow-[0_10px_18px_rgb(109_40_217/0.25)]`}
        />
      </span>
      {burst > 0 && (
        <span key={`burst-${burst}`} aria-hidden="true" className="pointer-events-none absolute inset-0">
          {BURST_ANGLES.map((angle) => (
            <span
              key={angle}
              className="aru-burst-sparkle"
              style={{ "--aru-angle": `${angle}deg` } as React.CSSProperties}
            />
          ))}
        </span>
      )}
      <span aria-live="polite" className="sr-only">
        {announcedIndex === null ? "" : copy.aruPoses[announcedIndex]}
      </span>
    </button>
  );
}

/** Aru melayang di kanan bawah landing, mengikuti scroll. */
export function FloatingAru() {
  return (
    <AruMascot className="fixed bottom-4 right-4 z-40 w-24 sm:bottom-6 sm:right-6 sm:w-32 lg:w-[200px]" />
  );
}

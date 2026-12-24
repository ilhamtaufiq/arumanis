import { useCallback, useEffect, useRef, useState } from "react";
import { usePublicLocale } from "@/features/public/i18n/use-public-locale";
import { ARU_POSES, nextAruPoseIndex } from "./hero-aru-poses";
import "./aru.css";

function aruPoseSrc(index: number): string {
  // Akhiran -v2: cache-bust. Aset disajikan immutable 1 tahun, jadi potongan
  // rapi (#439) yang memakai nama file lama tidak pernah sampai ke browser
  // yang sudah menyimpan aset sebelumnya; URL baru memaksa muat ulang.
  return `/animations/aru/aru-${ARU_POSES[index].slug}-v2.svg`;
}

const BURST_ANGLES = [0, 60, 120, 180, 240, 300];

/**
 * Aru, maskot arumanis. Klik (atau Enter/Space) mengganti pose berurutan
 * melewati 18 pose lalu kembali ke awal. Tanpa label terlihat; nama pose
 * hanya diumumkan ke screen reader lewat aria-live. Dipakai melayang di
 * landing dan sebagai dekorasi panel halaman masuk; ukuran/posisi diatur
 * pemanggil lewat className.
 */
export function AruMascot({ className = "" }: { className?: string }) {
  const { messages } = usePublicLocale();
  const copy = messages.landing.shell.hero;
  const [index, setIndex] = useState(0);
  const [burst, setBurst] = useState(0);
  const prefetched = useRef<Set<number>>(new Set([0]));

  const prefetch = useCallback((i: number) => {
    if (prefetched.current.has(i)) return;
    prefetched.current.add(i);
    const img = new Image();
    img.src = aruPoseSrc(i);
  }, []);

  // Prefetch pose berikutnya setelah halaman tenang, bukan di muatan awal.
  useEffect(() => {
    const next = nextAruPoseIndex(index);
    const timer = window.setTimeout(() => prefetch(next), 1600);
    return () => window.clearTimeout(timer);
  }, [index, prefetch]);

  const pose = ARU_POSES[index];

  return (
    <button
      type="button"
      aria-label={copy.aruLabel}
      onClick={() => {
        setIndex(nextAruPoseIndex(index));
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
        {copy.aruPoses[index]}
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

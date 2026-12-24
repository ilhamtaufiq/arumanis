import { useCallback, useEffect, useRef, useState } from "react";
import { usePublicLocale } from "@/features/public/i18n/use-public-locale";
import { ARU_POSES, nextAruPoseIndex } from "./hero-aru-poses";

function aruPoseSrc(index: number): string {
  return `/animations/aru/aru-${ARU_POSES[index].slug}.svg`;
}

const BURST_ANGLES = [0, 60, 120, 180, 240, 300];

/**
 * Aru bergerak di hero. Klik (atau Enter/Space) mengganti pose berurutan
 * melewati 18 pose lalu kembali ke awal. Tanpa label terlihat; nama pose
 * hanya diumumkan ke screen reader lewat aria-live.
 */
export function HeroAru() {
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
      className="aru-button group absolute z-20 aspect-square w-24 cursor-pointer rounded-full bg-transparent p-0 sm:w-32 lg:w-40 xl:w-44 right-3 bottom-36 sm:right-8 sm:bottom-40 lg:right-52 lg:bottom-60 xl:right-60"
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

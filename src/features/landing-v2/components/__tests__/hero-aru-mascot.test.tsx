import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AruMascot } from "../hero-aru";
import { randomAruPoseIndex } from "../hero-aru-poses";

function poseSrc(container: HTMLElement): string {
  return container.querySelector("img")?.getAttribute("src") ?? "";
}

function liveText(container: HTMLElement): string {
  return container.querySelector("[aria-live]")?.textContent ?? "";
}

describe("AruMascot pose acak + auto-ganti 7 detik", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("pose awal acak dari Math.random, lalu auto-ganti tiap 7 detik tanpa pengumuman aria-live", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5); // indeks 9 = bangga
    const { container } = render(<AruMascot />);

    expect(poseSrc(container)).toContain("aru-bangga-v2.svg");
    expect(liveText(container)).toBe("");

    act(() => vi.advanceTimersByTime(6999));
    expect(poseSrc(container)).toContain("aru-bangga-v2.svg");

    act(() => vi.advanceTimersByTime(1));
    expect(poseSrc(container)).toContain("aru-sedih-v2.svg");
    // Auto-ganti tidak diumumkan ke screen reader.
    expect(liveText(container)).toBe("");
  });

  it("klik manual mengganti pose, mengumumkan nama pose, dan me-reset timer 7 detik", () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // indeks 0 = senang
    const { container } = render(<AruMascot />);
    expect(poseSrc(container)).toContain("aru-senang-v2.svg");

    act(() => vi.advanceTimersByTime(6000));
    fireEvent.click(screen.getByRole("button", { name: /Aru, maskot arumanis/ }));
    expect(poseSrc(container)).toContain("aru-semangat-v2.svg");
    expect(liveText(container)).toBe("Semangat");

    // 6 detik sesudah klik belum berganti: timer ter-reset oleh klik.
    act(() => vi.advanceTimersByTime(6000));
    expect(poseSrc(container)).toContain("aru-semangat-v2.svg");

    act(() => vi.advanceTimersByTime(1000));
    expect(poseSrc(container)).toContain("aru-berpikir-v2.svg");
    // Pengumuman tetap pose manual terakhir, auto-ganti tidak mengumumkan.
    expect(liveText(container)).toBe("Semangat");
  });

  it("unmount membersihkan timer auto-ganti dan prefetch", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { unmount } = render(<AruMascot />);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("randomAruPoseIndex memetakan acak ke 0..17 dan meng-clamp nilai 1", () => {
    expect(randomAruPoseIndex(() => 0)).toBe(0);
    expect(randomAruPoseIndex(() => 0.5)).toBe(9);
    expect(randomAruPoseIndex(() => 0.999)).toBe(17);
    expect(randomAruPoseIndex(() => 1)).toBe(17);
  });
});

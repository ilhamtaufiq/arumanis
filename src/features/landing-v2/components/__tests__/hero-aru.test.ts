import { describe, expect, it } from "vitest";
import { ARU_POSES, nextAruPoseIndex } from "../hero-aru-poses";

describe("pose Aru di hero landing", () => {
  it("memiliki 18 pose unik berurutan dari senang sampai sosialisasi", () => {
    expect(ARU_POSES).toHaveLength(18);
    expect(new Set(ARU_POSES.map((p) => p.slug)).size).toBe(18);
    expect(ARU_POSES[0].slug).toBe("senang");
    expect(ARU_POSES[17].slug).toBe("sosialisasi");
  });

  it("klik berpindah berurutan dan kembali ke awal setelah pose terakhir", () => {
    let index = 0;
    const visited = [ARU_POSES[index].slug];
    for (let i = 0; i < 18; i++) {
      index = nextAruPoseIndex(index);
      visited.push(ARU_POSES[index].slug);
    }
    expect(visited.slice(0, 18)).toEqual(ARU_POSES.map((p) => p.slug));
    expect(visited[18]).toBe("senang");
  });
});

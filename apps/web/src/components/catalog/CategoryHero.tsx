"use client";

import { useEffect } from "react";
import { reportScene, track } from "@/lib/analytics";
import { posterUrl } from "@/lib/format";
import { useSite } from "@/lib/site";
import type { Category } from "@/lib/types";
import { CategoryWorld, WORLDS } from "@/scenes/CategoryScene";
import { ToyScene } from "@/three/ToyScene";
import { useEffectiveQuality } from "@/three/quality";

/** The poster version of a category world: its toys in a row over the world's colours. */
function Posters({ scene, label }: { scene: string; label: string }) {
  const world = WORLDS[scene];
  const toys = (world?.props ?? []).filter((p, i, all) => all.findIndex((q) => q.toy === p.toy) === i && !["cloud", "pine-tree", "lollipop-tree", "bunting", "building-brick"].includes(p.toy)).slice(0, 5);
  const sky = world?.sky;
  return (
    <div role="img" aria-label={label} className="flex size-full items-end justify-center gap-[2%] px-[4%] pb-[6%]" style={{ background: `linear-gradient(180deg, ${sky?.top ?? "var(--sky-top)"} 0%, ${sky?.bottom ?? "var(--sky-bottom)"} 72%, ${world?.ground ?? "var(--ground)"} 72%)` }}>
      {toys.map((p, i) => {
        const src = posterUrl({ id: p.toy, variant: p.variant ?? null }) ?? `/library/${p.toy}--default.webp`;
        return <img key={p.toy} src={src} alt="" width={300} height={300} decoding="async" className="float-toy w-[18%] max-w-[180px] object-contain drop-shadow-[0_12px_12px_rgba(40,30,80,0.25)]" style={{ ["--tilt" as string]: `${(i % 2 ? 1 : -1) * 4}deg`, ["--period" as string]: `${5 + i}s` }} />;
      })}
    </div>
  );
}

export function CategoryHero({ category }: { category: Category }) {
  const { t, settings } = useSite();
  const quality = useEffectiveQuality();
  const look = settings.resolvedTheme.scene;
  const on = settings.experiences.categoryScenes && quality !== "off";
  useEffect(() => {
    if (on) {
      track("scene_view", category.scene);
      reportScene({ scene: category.scene });
    }
  }, [on, category.scene]);
  const label = `${category.name}: ${t("sceneLabel")}`;
  const vars = { "--sky-top": look.skyTop, "--sky-bottom": look.skyBottom, "--ground": look.ground } as React.CSSProperties;
  return (
    <div className="relative h-[42svh] min-h-[300px] overflow-hidden rounded-[calc(var(--r)*1.6)] sm:h-[48svh]" style={vars}>
      {on ? (
        <ToyScene label={label} fallback={<Posters scene={category.scene} label={label} />} className="absolute inset-0" camera={{ position: [0, 0.5, 1.2], fov: 40 }} glow={category.scene === "robot-lab"}>
          {({ profile }) => <CategoryWorld scene={category.scene} look={look} profile={profile} palette={look.palette} />}
        </ToyScene>
      ) : (
        <Posters scene={category.scene} label={label} />
      )}
    </div>
  );
}

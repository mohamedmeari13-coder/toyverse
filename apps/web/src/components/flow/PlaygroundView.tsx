"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { href } from "@/lib/format";
import { useSite } from "@/lib/site";
import type { PlaygroundHandle } from "@/scenes/Playground";
import { ToyScene } from "@/three/ToyScene";
import { useEffectiveQuality, useQuality } from "@/three/quality";

// Rapier (the physics engine, ~600 KB) loads only on this page, after the page itself.
const Playground = dynamic(() => import("@/scenes/Playground").then((m) => m.Playground), { ssr: false });

export function PlaygroundView() {
  const { t, locale, settings } = useSite();
  const quality = useEffectiveQuality();
  const known = useQuality((s) => s.ready);
  const [failed, setFailed] = useState(false);
  const play = useRef<PlaygroundHandle>(null);
  const look = settings.resolvedTheme.scene;
  const noPlay = (
    <>
      <p className="max-w-md text-lg font-semibold">{t("pgNo3d")}</p>
      <Link href={href(locale, "/products")} className="btn btn-primary">
        {t("allToys")}
      </Link>
    </>
  );
  const ball = (
    <img src="/library/kick-ball--stars.webp" alt="" width={160} height={160} className="float-toy mx-auto size-32 object-contain" />
  );
  // While the playground loads: the ball and a short note (and, without scripts, why nothing moves).
  const loading = (
    <div className="grid size-full place-items-center bg-surface-2 p-8 text-center">
      <div className="space-y-4">
        {ball}
        <p className="font-semibold text-muted">{t("loading3d")}</p>
        <noscript>{noPlay}</noscript>
      </div>
    </div>
  );
  const off = (
    <div className="grid size-full place-items-center bg-surface-2 p-8 text-center">
      <div className="space-y-4">
        {ball}
        {noPlay}
      </div>
    </div>
  );
  const frame = "h-[60svh] overflow-hidden rounded-[calc(var(--r)*1.6)]";
  if (!settings.experiences.playground) return <div className={frame}>{off}</div>;
  if (!known) return <div className={frame}>{loading}</div>;
  if (quality === "off" || failed) return <div className={frame}>{off}</div>;
  const btn = "btn btn-ghost btn-sm";
  return (
    <div className="space-y-3">
      <div className="relative h-[68svh] min-h-[420px] overflow-hidden rounded-[calc(var(--r)*1.6)]">
        <ToyScene label={t("pgTitle")} fallback={loading} className="absolute inset-0" camera={{ position: [0, 1.15, 1.9], fov: 42 }} eager onState={(state) => state === "failed" && setFailed(true)}>
          {({ profile }) => <Playground ref={play} look={look} profile={profile} palette={look.palette} onPlay={() => track("playground", "start")} />}
        </ToyScene>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => play.current?.dropBall()}>
          {t("pgBall")}
        </button>
        <button type="button" className={btn} onClick={() => play.current?.buildTower()}>
          {t("pgTower")}
        </button>
        <button type="button" className={btn} onClick={() => play.current?.reset()}>
          {t("pgReset")}
        </button>
        <p className="ms-auto text-sm text-muted">{t("pgHelp")}</p>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useSite } from "@/lib/site";
import { BurstParticles, type BurstHandle } from "@/three/Particles";
import { SceneLights, StudioEnvironment } from "@/three/SceneKit";
import { ToyModel, type ToyHandle } from "@/three/ToyModel";
import { ToyScene } from "@/three/ToyScene";

/** A gift box that opens with a burst of confetti before the suggestions appear (about 1.5 s). */
export function GiftReveal({ onDone }: { onDone: () => void }) {
  const { t, settings } = useSite();
  const look = settings.resolvedTheme.scene;
  const box = useRef<ToyHandle>(null);
  const burst = useRef<BurstHandle>(null);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };
  useEffect(() => {
    // Whatever happens (no WebGL, slow download), the results never wait more than 3 s.
    const safety = setTimeout(finish, 3000);
    return () => clearTimeout(safety);
  }, []);
  const fallback = (
    <div className="grid size-full place-items-center">
      <img src="/library/gift-box--red.webp" alt="" width={240} height={240} className="pop-in size-48 object-contain" />
    </div>
  );
  return (
    <div className="relative mx-auto h-72 w-full max-w-md">
      <ToyScene label={t("gfOpen")} fallback={fallback} className="absolute inset-0" camera={{ position: [0, 0.16, 0.42], fov: 38 }} eager pausable={false} glow onState={(s) => s === "failed" && finish()}>
        {({ profile }) => (
          <>
            <StudioEnvironment intensity={0.8} />
            <SceneLights look={look} profile={profile} area={0.4} sunAt={[0.6, 1.2, 0.8]} />
            <ToyModel
              ref={box}
              toyId="gift-box"
              variant="red"
              detail="medium"
              scale={1.6}
              position={[0, 0, 0]}
              rotation={[0, -0.5, 0]}
              shadows={profile.shadows === "soft"}
              onReady={() => {
                setTimeout(() => box.current?.play("open", true), 250);
                setTimeout(() => burst.current?.burst(new THREE.Vector3(0, 0.2, 0), Math.round(160 * profile.particles + 40), { speed: 0.55, up: 0.9 }), 650);
                setTimeout(finish, 1700);
              }}
            />
            <BurstParticles ref={burst} kind="confetti" palette={look.palette} budget={profile.particles} size={0.25} />
          </>
        )}
      </ToyScene>
      <button type="button" onClick={finish} className="absolute bottom-2 end-2 rounded-full bg-surface/90 px-3 py-1.5 text-sm font-semibold shadow">
        {t("gfShow")}
      </button>
    </div>
  );
}

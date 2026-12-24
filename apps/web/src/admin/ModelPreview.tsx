"use client";

import { Component, Suspense, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, OrbitControls, useBounds } from "@react-three/drei";
import * as THREE from "three";
import { ToyModel } from "@/three/ToyModel";
import { StudioEnvironment } from "@/three/SceneKit";
import { useAdmin } from "./context";

class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Fit({ children }: { children: (refit: () => void) => ReactNode }) {
  const bounds = useBounds();
  return <>{children(() => bounds.refresh().clip().fit())}</>;
}

export interface ModelInfo {
  /** Width, height, depth in centimetres, as the model is built (1 unit = 1 metre). */
  sizeCm: [number, number, number];
  parts: number;
  clips: string[];
}

/**
 * The admin's 3D check: the library toy (in a colour) or an uploaded GLB on a turntable, the
 * take-apart slider, and the size the model measures, so the merchant sees what shoppers will.
 */
export function ModelPreview({ toyId, variant, url, background, autoRotate = true, onInfo, height = 340 }: { toyId?: string | null; variant?: string | null; url?: string | null; background?: string | null; autoRotate?: boolean; onInfo?: (info: ModelInfo) => void; height?: number }) {
  const { t } = useAdmin();
  const [explode, setExplode] = useState(0);
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [webgl] = useState(() => {
    if (typeof document === "undefined") return true;
    try {
      return Boolean(document.createElement("canvas").getContext("webgl2"));
    } catch {
      return false;
    }
  });
  if (!toyId && !url) return <p className="grid place-items-center rounded-toy bg-surface-2 p-6 text-center text-muted" style={{ height }}>{t("no3dYet")}</p>;
  const unavailable = <p className="grid place-items-center rounded-toy bg-surface-2 p-6 text-center text-muted" style={{ height }}>{t("preview3dFailed")}</p>;
  if (!webgl) return unavailable;
  return (
    <div>
      <Guard fallback={unavailable} key={`${toyId}|${variant}|${url}`}>
        <div className="overflow-hidden rounded-toy" style={{ height, background: background || "linear-gradient(180deg,#f3efff,#fff7ea)" }} role="img" aria-label={t("preview3d")}>
          <Canvas
            dpr={[1, 2]}
            shadows={false}
            camera={{ position: [0.6, 0.45, 0.9], fov: 35, near: 0.01, far: 50 }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.NeutralToneMapping;
              gl.toneMappingExposure = 1;
            }}
          >
            <hemisphereLight args={["#ffffff", "#d9cfe8", 0.9]} />
            <directionalLight position={[2, 3, 2]} intensity={1.6} />
            <StudioEnvironment />
            <Suspense fallback={null}>
              <Bounds fit clip observe margin={1.25}>
                <Fit>
                  {(refit) => (
                    <ToyModel
                      toyId={url ? null : toyId}
                      variant={variant}
                      url={url}
                      detail="medium"
                      explode={explode}
                      shadows={false}
                      onReady={(r) => {
                        const next = { sizeCm: [r.size.x * 100, r.size.y * 100, r.size.z * 100].map((v) => Math.round(v * 10) / 10) as [number, number, number], parts: r.parts, clips: r.clips };
                        setInfo(next);
                        onInfo?.(next);
                        refit();
                      }}
                    />
                  )}
                </Fit>
              </Bounds>
            </Suspense>
            <OrbitControls makeDefault autoRotate={autoRotate} autoRotateSpeed={1.2} enablePan={false} />
          </Canvas>
        </div>
      </Guard>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        {info && (
          <p className="text-muted">
            {t("measures")}: <span className="num font-semibold text-ink">{info.sizeCm.join(" × ")} cm</span>
            {info.parts > 1 ? ` · ${t("nParts", { n: info.parts })}` : ""}
          </p>
        )}
        {info && info.parts > 1 && (
          <label className="ms-auto flex items-center gap-2 font-semibold">
            {t("takeApart")}
            <input type="range" min={0} max={1} step={0.05} value={explode} onChange={(e) => setExplode(Number(e.target.value))} className="w-32" />
          </label>
        )}
      </div>
    </div>
  );
}

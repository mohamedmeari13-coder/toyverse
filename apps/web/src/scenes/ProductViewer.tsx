"use client";

import { ContactShadows, Html, OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { track } from "@/lib/analytics";
import { num, posterUrl } from "@/lib/format";
import { useSite } from "@/lib/site";
import type { ProductDetail } from "@/lib/types";
import { SceneLights, StudioEnvironment } from "@/three/SceneKit";
import { ToyModel, type ToyHandle } from "@/three/ToyModel";
import { ToyScene } from "@/three/ToyScene";
import { useEffectiveQuality } from "@/three/quality";

type OrbitControlsImpl = React.ComponentRef<typeof OrbitControls>;

interface ViewerApi {
  zoom(factor: number): void;
  reset(): void;
  object(): THREE.Object3D | null;
}

interface StageProps {
  product: ProductDetail;
  variant: string | null;
  url: string | null;
  explode: number;
  measure: boolean;
  playKey: number;
  autoRotate: boolean;
  detail: "low" | "medium" | "high";
  shadows: "soft" | "contact" | "none";
  api: React.RefObject<ViewerApi | null>;
  onInfo: (info: { size: THREE.Vector3; clips: string[]; parts: number }) => void;
  look: { hemiSky: string; hemiGround: string; sun: string; sunIntensity: number } & Record<string, unknown>;
}

/** The 3D stage: the toy on a soft floor, orbit and zoom, framed to its size. */
function Stage({ product, variant, url, explode, measure, playKey, autoRotate, detail, shadows, api, onInfo, look }: StageProps) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useRef<OrbitControlsImpl>(null);
  const toy = useRef<ToyHandle>(null);
  const [size, setSize] = useState<THREE.Vector3 | null>(null);
  const [anchors, setAnchors] = useState<{ label: string; at: THREE.Vector3 }[]>([]);
  const framed = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const frame = useCallback(
    (s: THREE.Vector3) => {
      const radius = Math.max(s.x, s.y, s.z) * 0.62;
      const dist = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.05;
      const target = new THREE.Vector3(0, s.y * 0.45, 0);
      const pos = new THREE.Vector3(dist * 0.55, s.y * 0.55 + dist * 0.28, dist * 0.82);
      camera.position.copy(pos);
      camera.near = Math.max(0.005, dist / 100);
      camera.far = dist * 40;
      camera.updateProjectionMatrix();
      controls.current?.target.copy(target);
      controls.current?.update();
      if (controls.current) {
        controls.current.minDistance = dist * 0.35;
        controls.current.maxDistance = dist * 2.6;
      }
      framed.current = { pos, target };
    },
    [camera],
  );

  useEffect(() => {
    api.current = {
      zoom(factor) {
        const c = controls.current;
        if (!c) return;
        const offset = camera.position.clone().sub(c.target).multiplyScalar(factor);
        const d = THREE.MathUtils.clamp(offset.length(), c.minDistance, c.maxDistance);
        camera.position.copy(c.target).add(offset.setLength(d));
        c.update();
      },
      reset() {
        const f = framed.current;
        if (!f) return;
        camera.position.copy(f.pos);
        controls.current?.target.copy(f.target);
        controls.current?.update();
      },
      object: () => toy.current?.object() ?? null,
    };
  }, [api, camera]);

  useEffect(() => {
    if (playKey > 0) toy.current?.play(undefined, true);
  }, [playKey]);

  const hotspots = product.model.hotspots;
  return (
    <>
      <StudioEnvironment intensity={0.9} />
      <SceneLights look={look as never} profile={{ shadows, shadowMapSize: 1024 } as never} area={0.6} sunAt={[0.8, 1.6, 1]} />
      <ToyModel
        ref={toy}
        toyId={url ? null : product.model.toyId}
        variant={variant}
        url={url}
        detail={detail}
        progressive
        explode={explode}
        shadows={shadows === "soft"}
        onReady={({ object, size: s, clips, parts }) => {
          setSize(s);
          frame(s);
          onInfo({ size: s, clips, parts });
          object.updateWorldMatrix(true, true);
          setAnchors(
            hotspots
              .map((h) => {
                const node = object.getObjectByName(h.part);
                if (!node) return null;
                const box = new THREE.Box3().setFromObject(node);
                return { label: h.label, at: box.getCenter(new THREE.Vector3()) };
              })
              .filter((x): x is { label: string; at: THREE.Vector3 } => Boolean(x)),
          );
        }}
      />
      {shadows !== "soft" && size && <ContactShadows position={[0, 0.0005, 0]} scale={Math.max(size.x, size.z) * 3} blur={2.2} far={size.y} opacity={0.5} resolution={512} frames={1} />}
      {shadows === "soft" && size && (
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <circleGeometry args={[Math.max(size.x, size.z) * 2.2, 48]} />
          <shadowMaterial opacity={0.22} />
        </mesh>
      )}
      {measure && size && <SizeBox size={size} />}
      {anchors.map((a, i) => (
        <Html key={i} position={a.at} center distanceFactor={undefined} zIndexRange={[20, 0]}>
          <span className="pointer-events-none whitespace-nowrap rounded-full bg-ink/85 px-2.5 py-1 text-xs font-semibold text-bg shadow-lg">{a.label}</span>
        </Html>
      ))}
      <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} enablePan={false} autoRotate={autoRotate} autoRotateSpeed={0.8} maxPolarAngle={Math.PI * 0.52} />
    </>
  );
}

/** The toy's box with its width, height and depth in centimetres. */
function SizeBox({ size }: { size: THREE.Vector3 }) {
  const { locale } = useSite();
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)), [size]);
  const cm = (m: number) => num(Math.round(m * 1000) / 10, locale, 1);
  const tag = "pointer-events-none whitespace-nowrap rounded-md bg-primary px-2 py-0.5 text-xs font-bold text-primary-ink shadow";
  return (
    <group position={[0, size.y / 2, 0]}>
      <lineSegments geometry={geo}>
        <lineBasicMaterial color="#5b3fd6" transparent opacity={0.85} />
      </lineSegments>
      <Html position={[0, -size.y / 2, size.z / 2]} center>
        <span className={tag}>↔ {cm(size.x)}</span>
      </Html>
      <Html position={[size.x / 2, 0, size.z / 2]} center>
        <span className={tag}>↕ {cm(size.y)}</span>
      </Html>
      <Html position={[size.x / 2, -size.y / 2, 0]} center>
        <span className={tag}>⤢ {cm(size.z)}</span>
      </Html>
    </group>
  );
}

function arSupport(): "quicklook" | "sceneviewer" | null {
  if (typeof document === "undefined") return null;
  const a = document.createElement("a");
  if (a.relList?.supports?.("ar")) return "quicklook";
  if (/android/i.test(navigator.userAgent)) return "sceneviewer";
  return null;
}

/**
 * The product's 3D viewer with its controls. The pictures are the first thing seen (and what
 * shows without WebGL); the model takes over once drawn. Every control is a real button.
 */
export function ProductViewer({ product, variantId }: { product: ProductDetail; variantId: string | null }) {
  const { t, settings } = useSite();
  const quality = useEffectiveQuality();
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<ViewerApi | null>(null);
  const [explode, setExplode] = useState(false);
  const [measure, setMeasure] = useState(false);
  const [playKey, setPlayKey] = useState(0);
  const [full, setFull] = useState(false);
  const [info, setInfo] = useState<{ clips: string[]; parts: number } | null>(null);
  const [state, setState] = useState<"pictures" | "loading" | "running" | "failed">("pictures");
  const [arNote, setArNote] = useState<string | null>(null);
  const opened = useRef(false);

  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];
  const toyVariant = variant?.toyVariant ?? product.toy?.variant ?? null;
  const url = variant?.modelUrl ?? product.model.url;
  const has3d = Boolean(url || product.model.toyId);
  const picture = product.media.find((m) => m.variantId === variant?.id) ?? product.media[0];
  const poster = picture?.url ?? posterUrl(product.model.toyId ? { id: product.model.toyId, variant: toyVariant } : product.toy);
  const reduced = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === host.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    if (state === "running" && !opened.current) {
      opened.current = true;
      track("model_open", product.model.kind ?? "");
    }
  }, [state, product.model.kind]);

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await host.current?.requestFullscreen();
    } catch {
      /* full screen refused (iPhone Safari): the viewer stays as it is */
    }
  };

  const openAr = async () => {
    const mode = arSupport();
    const absolute = async () => new URL(url ?? (await import("@/three/assets").then(({ assets }) => assets.toyUrl(product.model.toyId!, toyVariant, "high"))) ?? "", location.origin).href;
    track("ar_open", mode ?? "none");
    if (mode === "sceneviewer") {
      const file = await absolute();
      const intent = `intent://arvr.google.com/scene-viewer/1.2?file=${encodeURIComponent(file)}&mode=ar_preferred&resizable=false&title=${encodeURIComponent(product.name)}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(location.href)};end;`;
      location.href = intent;
      return;
    }
    if (mode === "quicklook") {
      // iPhone and iPad: convert the model shown here to USDZ in the browser, then open Quick Look.
      try {
        const object = api.current?.object();
        if (!object) throw new Error("no model yet");
        const { USDZExporter } = await import("three/examples/jsm/exporters/USDZExporter.js");
        const data = await new USDZExporter().parseAsync(object, { quickLookCompatible: true } as never);
        const link = document.createElement("a");
        link.rel = "ar";
        link.href = URL.createObjectURL(new Blob([data], { type: "model/vnd.usdz+zip" }));
        link.appendChild(document.createElement("img"));
        link.click();
        return;
      } catch {
        setArNote(t("arUnavailable"));
        return;
      }
    }
    setArNote(t("arUnavailable"));
  };

  const fallback = poster ? (
    // The pictures layer: the product photo or the toy's poster on the scene's soft background.
    <div className="grid size-full place-items-center bg-gradient-to-b from-surface-2 to-surface">
      <img src={poster} alt={picture?.alt || product.name} className="max-h-[88%] max-w-[88%] object-contain drop-shadow-xl" width={picture?.width ?? 640} height={picture?.height ?? 640} fetchPriority="high" decoding="async" />
    </div>
  ) : (
    <div className="grid size-full place-items-center bg-surface-2 text-muted">{product.name}</div>
  );

  const running = state === "running";
  const btn = "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-semibold text-ink shadow-sm ring-1 ring-line transition hover:bg-surface-2 aria-pressed:bg-primary aria-pressed:text-primary-ink aria-pressed:ring-primary disabled:opacity-40";
  const look = settings.resolvedTheme.scene;

  return (
    <div ref={host} className={`flex flex-col gap-3 ${full ? "bg-bg p-4" : ""}`}>
      <div className={`relative overflow-hidden rounded-toy bg-surface-2 ${full ? "flex-1" : "aspect-square"}`}>
        {has3d && quality !== "off" && settings.experiences.productViewer ? (
          <ToyScene
            className="size-full"
            label={`${product.name}. ${t("rotate")}`}
            fallback={fallback}
            pausable={false}
            camera={{ position: [0.3, 0.25, 0.5], fov: 35 }}
            onState={setState}
          >
            {({ profile }) => (
              <Stage
                product={product}
                variant={toyVariant}
                url={url}
                explode={explode ? 1 : 0}
                measure={measure}
                playKey={playKey}
                autoRotate={product.model.autoRotate && !reduced && !explode && !measure}
                detail={profile.detail === "low" ? "medium" : "high"}
                shadows={profile.shadows}
                api={api}
                look={look}
                onInfo={(i) => setInfo({ clips: i.clips, parts: i.parts })}
              />
            )}
          </ToyScene>
        ) : (
          fallback
        )}
      </div>
      {has3d && running && (
        <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label={t("model3d")}>
          <button type="button" className={btn} onClick={() => api.current?.zoom(0.8)} aria-label={t("zoomIn")}>
            <span aria-hidden="true">＋</span>
          </button>
          <button type="button" className={btn} onClick={() => api.current?.zoom(1.25)} aria-label={t("zoomOut")}>
            <span aria-hidden="true">－</span>
          </button>
          <button type="button" className={btn} onClick={() => api.current?.reset()}>
            {t("spin")}
          </button>
          <button type="button" className={btn} aria-pressed={measure} onClick={() => setMeasure((m) => !m)}>
            {t("measure")}
          </button>
          {(info?.parts ?? 0) > 0 && (
            <button type="button" className={btn} aria-pressed={explode} onClick={() => setExplode((e) => !e)}>
              {explode ? t("assemble") : t("explode")}
            </button>
          )}
          {(info?.clips.length ?? 0) > 0 && (
            <button type="button" className={btn} onClick={() => setPlayKey((k) => k + 1)}>
              {t("animate")}
            </button>
          )}
          <button type="button" className={btn} onClick={toggleFull} aria-pressed={full}>
            {full ? t("exitFullscreen") : t("fullscreen")}
          </button>
          {product.model.ar && (
            <button type="button" className={`${btn} bg-primary text-primary-ink ring-primary hover:bg-primary`} onClick={openAr}>
              {t("viewInRoom")}
            </button>
          )}
        </div>
      )}
      {arNote && (
        <p className="text-sm text-muted" role="status">
          {arNote}
        </p>
      )}
      {has3d && running && <p className="text-xs text-muted">{t("rotate")}. {t("modelNote")}</p>}
    </div>
  );
}

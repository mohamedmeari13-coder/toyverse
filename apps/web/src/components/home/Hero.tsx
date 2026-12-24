"use client";

import Link from "next/link";
import { useRef } from "react";
import { href } from "@/lib/format";
import { useSite } from "@/lib/site";
import { HeroCity } from "@/scenes/HeroCity";
import { ToyScene } from "@/three/ToyScene";
import { useEffectiveQuality } from "@/three/quality";

/** Toys drawn in place of the 3D city: no WebGL, 3D switched off, or before the scene has drawn. */
const COLLAGE: { id: string; v: string; x: number; y: number; s: number; tilt: number; period: number }[] = [
  { id: "train-engine", v: "red", x: 8, y: 58, s: 30, tilt: -4, period: 7 },
  { id: "rocket", v: "classic", x: 76, y: 8, s: 22, tilt: 6, period: 6 },
  { id: "teddy-bear", v: "honey", x: 40, y: 46, s: 30, tilt: -2, period: 8 },
  { id: "toy-robot", v: "silver", x: 66, y: 44, s: 24, tilt: 3, period: 6.5 },
  { id: "racing-car", v: "red", x: 60, y: 76, s: 22, tilt: -3, period: 5.5 },
  { id: "balloon", v: "red", x: 18, y: 6, s: 14, tilt: 4, period: 5 },
  { id: "balloon", v: "blue", x: 28, y: 14, s: 12, tilt: -5, period: 6 },
  { id: "alphabet-block", v: "arabic", x: 24, y: 76, s: 13, tilt: 8, period: 7 },
  { id: "dino-rex", v: "leaf", x: 84, y: 64, s: 18, tilt: -6, period: 7.5 },
  { id: "cloud", v: "white", x: 46, y: 4, s: 22, tilt: 0, period: 10 },
];

function Collage({ title }: { title: string }) {
  return (
    <div className="relative size-full overflow-hidden bg-[linear-gradient(180deg,var(--sky-top)_0%,var(--sky-bottom)_70%,var(--ground)_70%,var(--ground)_100%)]" role="img" aria-label={title}>
      {COLLAGE.map((c, i) => (
        <img
          key={i}
          src={`/library/${c.id}--${c.v}.webp`}
          alt=""
          width={400}
          height={400}
          decoding="async"
          fetchPriority={i < 3 ? "high" : "low"}
          className="float-toy absolute object-contain drop-shadow-[0_14px_14px_rgba(40,30,80,0.22)]"
          style={{ insetInlineStart: `${c.x}%`, top: `${c.y}%`, width: `${c.s}%`, ["--tilt" as string]: `${c.tilt}deg`, ["--period" as string]: `${c.period}s` }}
        />
      ))}
    </div>
  );
}

/**
 * The home page's opening: a tall section whose 3D toy city stays pinned while the visitor
 * scrolls; the camera rides along the train track and the words change chapter by chapter.
 * The words are ordinary HTML (they are the page's largest paint), the city comes after.
 */
export function Hero({ title, subtitle }: { title: string; subtitle: string }) {
  const { t, locale, settings } = useSite();
  const quality = useEffectiveQuality();
  const section = useRef<HTMLElement>(null);
  const look = settings.resolvedTheme.scene;
  const on = settings.experiences.hero3d && quality !== "off";
  const vars = { "--sky-top": look.skyTop, "--sky-bottom": look.skyBottom, "--ground": look.ground } as React.CSSProperties;
  const chapter = "pointer-events-none flex min-h-[78svh] items-center";
  // The first screen looks the same whether 3D starts or not (the page is drawn before the device is
  // known), so turning the 3D city on never moves the words or the content below.
  const first = "pointer-events-none flex h-svh min-h-[520px] items-center";
  const panel = "pointer-events-auto max-w-xl rounded-[calc(var(--r)*1.4)] bg-bg/82 p-6 shadow-[0_24px_60px_-30px_rgba(40,30,80,0.45)] backdrop-blur-md sm:p-8";

  return (
    <section ref={section} aria-labelledby="hero-title" className={`relative ${on ? "h-[300svh]" : ""}`} style={vars}>
      <div className={`${on ? "sticky top-0" : "relative"} h-svh min-h-[520px] overflow-hidden`}>
        {on ? (
          <ToyScene label={t("sceneLabel")} fallback={<Collage title={t("sceneLabel")} />} className="absolute inset-0" camera={{ position: [0, 1.2, 2.4], fov: 42 }} glow>
            {({ profile }) => <HeroCity look={look} profile={profile} trigger={section} palette={look.palette} />}
          </ToyScene>
        ) : (
          <Collage title={t("sceneLabel")} />
        )}
      </div>
      <div className="absolute inset-x-0 top-0 container-page">
        <div className={first}>
          <div className={`${panel} pop-in`}>
            <h1 id="hero-title" className="font-display text-4xl font-extrabold text-ink sm:text-5xl lg:text-6xl">
              {title || t("heroTitle")}
            </h1>
            <p className="mt-4 text-lg text-ink/80 sm:text-xl">{subtitle || t("heroSubtitle")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={href(locale, "/products")} className="btn btn-primary text-lg">
                {t("heroCta")}
              </Link>
              <Link href={href(locale, "/gift-finder")} className="btn btn-pop text-lg">
                {t("heroGift")}
              </Link>
            </div>
            <p className={`mt-5 text-sm font-semibold text-muted ${on ? "" : "invisible"}`} aria-hidden={!on}>
              {t("scrollExplore")}
            </p>
          </div>
        </div>
        {on && (
          <>
            <div className={`${chapter} justify-end`}>
              <div className={panel}>
                <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("storyTitle")}</h2>
                <p className="mt-3 text-lg text-ink/80">{t("tapToy")}</p>
              </div>
            </div>
            <div className={chapter}>
              <div className={panel}>
                <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("categoriesTitle")}</h2>
                <p className="mt-3 text-lg text-ink/80">{t("categoriesSubtitle")}</p>
                <Link href={href(locale, "/products")} className="btn btn-primary mt-5">
                  {t("heroCta")}
                </Link>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

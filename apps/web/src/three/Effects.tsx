"use client";

import { Bloom, EffectComposer, SMAA, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";

/**
 * Post-processing for the high and ultra profiles: a soft glow on lights and stars, and SMAA edges.
 * The composer turns the renderer's own tone mapping off, so it is applied here as the last step:
 * the scene looks the same with and without effects (Khronos PBR Neutral, true product colours).
 */
export default function Effects({ smaa }: { smaa: boolean }) {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom mipmapBlur intensity={0.4} luminanceThreshold={0.95} luminanceSmoothing={0.12} radius={0.65} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      {smaa ? <SMAA /> : <></>}
    </EffectComposer>
  );
}

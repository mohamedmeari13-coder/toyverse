"use client";

import { ContactShadows } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { ThemePreset } from "@toyverse/shared";
import type { Profile } from "./capability";

type SceneLook = ThemePreset["scene"];

/**
 * Soft studio reflections for the plastic, paint and metal materials, made from a procedural room
 * (no image downloaded from anywhere).
 */
export function StudioEnvironment({ intensity = 0.55 }: { intensity?: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
      room.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    };
  }, [gl, scene, intensity]);
  return null;
}

/** Sun, sky light and the shadow camera sized to the play area. */
export function SceneLights({ look, profile, area = 6, sunAt = [4, 7, 3] }: { look: SceneLook; profile: Profile; area?: number; sunAt?: [number, number, number] }) {
  const size = profile.shadowMapSize;
  return (
    <>
      <hemisphereLight args={[look.hemiSky, look.hemiGround, 0.9]} />
      <directionalLight
        position={sunAt}
        intensity={look.sunIntensity}
        color={look.sun}
        castShadow={profile.shadows === "soft"}
        shadow-mapSize={[size, size]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-area}
        shadow-camera-right={area}
        shadow-camera-top={area}
        shadow-camera-bottom={-area}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-radius={4}
      />
      <directionalLight position={[-5, 3, -4]} intensity={0.35} color={look.hemiSky} />
    </>
  );
}

const skyVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 top;
  uniform vec3 bottom;
  uniform vec3 sun;
  uniform vec3 sunDir;
  varying vec3 vWorld;
  void main() {
    vec3 dir = normalize(vWorld - cameraPosition);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(bottom, top, smoothstep(0.48, 0.78, h));
    // A soft glow around the sun and a little warmth at the horizon.
    float glow = pow(max(dot(dir, normalize(sunDir)), 0.0), 24.0);
    col += sun * glow * 0.35;
    col = mix(col, bottom * 1.04, smoothstep(0.55, 0.45, h) * 0.5);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** A gradient sky dome drawn with a small GLSL shader (one draw call, no texture). */
export function GradientSky({ look, sunAt = [4, 7, 3], radius = 80 }: { look: SceneLook; sunAt?: [number, number, number]; radius?: number }) {
  const uniforms = useMemo(
    () => ({ top: { value: new THREE.Color(look.skyTop) }, bottom: { value: new THREE.Color(look.skyBottom) }, sun: { value: new THREE.Color(look.sun) }, sunDir: { value: new THREE.Vector3(...sunAt) } }),
    [look.skyTop, look.skyBottom, look.sun, sunAt],
  );
  return (
    <mesh scale={radius} renderOrder={-1}>
      <sphereGeometry args={[1, 32, 16]} />
      <shaderMaterial uniforms={uniforms} vertexShader={skyVertex} fragmentShader={skyFragment} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  );
}

/** The scene's floor: a large soft disc, with real or contact shadows depending on the profile. */
export function Ground({ look, profile, radius = 14, color }: { look: SceneLook; profile: Profile; radius?: number; color?: string }) {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow={profile.shadows === "soft"} position-y={-0.001}>
        <circleGeometry args={[radius, 64]} />
        <meshStandardMaterial color={color ?? look.ground} roughness={0.92} metalness={0} />
      </mesh>
      {profile.shadows === "contact" && <ContactShadows position={[0, 0.002, 0]} scale={radius * 1.2} blur={2.4} far={2.5} opacity={0.45} resolution={512} frames={1} />}
    </>
  );
}

/** Distance fog in the theme's colour, so far props melt into the sky. */
export function SceneFog({ look, near = 9, far = 34 }: { look: SceneLook; near?: number; far?: number }) {
  return <fog attach="fog" args={[look.fog, near, far]} />;
}

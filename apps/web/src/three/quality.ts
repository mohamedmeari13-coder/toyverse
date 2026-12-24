"use client";

import { create } from "zustand";
import { detectDevice, higherQuality, lowerQuality, minQuality, startingQuality, type DeviceInfo, type Quality } from "./capability";

/*
 * The quality the 3D scenes draw at. Three inputs:
 *   auto   what the device can do (DeviceCapabilityDetector), adjusted by PerformanceManager
 *   choice what the visitor picked in the quality menu (kept in this browser), or "auto"
 *   limit  the highest quality the shop allows (admin > 3D experiences > maxQuality)
 */
const KEY = "tv_quality";
type Choice = "auto" | Quality;

interface QualityState {
  ready: boolean;
  device: DeviceInfo | null;
  auto: Quality;
  choice: Choice;
  limit: Quality;
  /** Stepped up once already (PerformanceManager only tries one step up per visit). */
  steppedUp: boolean;
  effective(): Quality;
  init(limit: Quality): void;
  choose(choice: Choice): void;
  stepDown(): void;
  stepUp(): void;
}

export const useQuality = create<QualityState>((set, get) => ({
  ready: false,
  device: null,
  auto: "off",
  choice: "auto",
  limit: "ultra",
  steppedUp: false,
  effective() {
    const s = get();
    if (!s.ready) return "off";
    // A device without WebGL 2 cannot draw at all, whatever was chosen.
    if (!s.device?.webgl2) return "off";
    return minQuality(s.choice === "auto" ? s.auto : s.choice, s.limit);
  },
  init(limit) {
    if (get().ready) {
      set({ limit });
      return;
    }
    const device = detectDevice();
    let choice: Choice = "auto";
    try {
      const saved = localStorage.getItem(KEY);
      if (saved && ["auto", "off", "low", "medium", "high", "ultra"].includes(saved)) choice = saved as Choice;
    } catch {
      /* private mode: no saved choice */
    }
    set({ ready: true, device, auto: startingQuality(device), choice, limit });
  },
  choose(choice) {
    try {
      localStorage.setItem(KEY, choice);
    } catch {
      /* not kept, still applied */
    }
    set({ choice });
  },
  stepDown() {
    const s = get();
    if (s.choice !== "auto") return;
    const next = lowerQuality(s.auto);
    // Never all the way to pictures on its own: "low" is the floor while 3D is running.
    if (next !== "off") set({ auto: next });
  },
  stepUp() {
    const s = get();
    if (s.choice !== "auto" || s.steppedUp || s.auto === "off") return;
    set({ auto: minQuality(higherQuality(s.auto), s.limit), steppedUp: true });
  },
}));

/**
 * What "turn 3D on" picks on a device that started with pictures because of a preference (reduced
 * motion, data saver): the device's own ability, ignoring the preference the visitor overrode.
 */
export function deviceBest(device: DeviceInfo | null): Quality {
  if (!device) return "off";
  return startingQuality({ ...device, reducedMotion: false, saveData: false });
}

/** The effective quality, re-rendering when any input changes. */
export function useEffectiveQuality(): Quality {
  return useQuality((s) => (s.ready ? s.effective() : "off"));
}

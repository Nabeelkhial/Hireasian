import { SPRING_PARALLAX } from "@/lib/motion/easing";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { Gyroscope } from "expo-sensors";
import { useEffect, useState } from "react";
import {
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";

type Parallax = {
  x: SharedValue<number>;
  y: SharedValue<number>;
  sensorActive: boolean;
};

/**
 * Maps device tilt into damped x/y offsets (design spring.parallax).
 * Falls back to zeros when sensors unavailable or reduce-motion is on.
 */
export function useGyroParallax(maxOffset = 14): Parallax {
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const [sensorActive, setSensorActive] = useState(false);

  useEffect(() => {
    if (reduceMotion) {
      x.value = 0;
      y.value = 0;
      setSensorActive(false);
      return;
    }

    let sub: { remove: () => void } | null = null;
    let cancelled = false;

    void (async () => {
      try {
        const ok = await Gyroscope.isAvailableAsync();
        if (!ok || cancelled) {
          setSensorActive(false);
          return;
        }
        setSensorActive(true);
        Gyroscope.setUpdateInterval(32);
        sub = Gyroscope.addListener(({ x: gx, y: gy }) => {
          const nx = Math.max(-1, Math.min(1, gy)) * maxOffset;
          const ny = Math.max(-1, Math.min(1, gx)) * maxOffset;
          x.value = withSpring(nx, SPRING_PARALLAX);
          y.value = withSpring(ny, SPRING_PARALLAX);
        });
      } catch {
        setSensorActive(false);
      }
    })();

    return () => {
      cancelled = true;
      sub?.remove();
      x.value = 0;
      y.value = 0;
    };
  }, [maxOffset, reduceMotion, x, y]);

  return { x, y, sensorActive };
}

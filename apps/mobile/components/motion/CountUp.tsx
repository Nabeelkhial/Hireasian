import { countStep } from "@/lib/motion/order";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useEffect, useRef, useState } from "react";
import { Text, type TextProps } from "react-native";

/**
 * Number counter. Re-targets from whatever is on screen, so a new value mid-count
 * is interruptible. Reduced motion: jumps straight to the value.
 * ponytail: JS rAF + setState — fine for a handful of stat numbers, not for lists.
 */
export function CountUp({
  value,
  duration = 600,
  format = String,
  ...text
}: TextProps & { value: number; duration?: number; format?: (n: number) => string }) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);

  useEffect(() => {
    if (reduceMotion) {
      shownRef.current = value;
      setShown(value);
      return;
    }
    const from = shownRef.current;
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const v = countStep(from, value, (Date.now() - start) / duration);
      shownRef.current = v;
      setShown(v);
      if (v !== value) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, reduceMotion]);

  return (
    <Text accessibilityLabel={format(value)} {...text}>
      {format(shown)}
    </Text>
  );
}

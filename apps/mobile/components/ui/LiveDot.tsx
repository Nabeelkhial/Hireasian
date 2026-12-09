import { useLiveStore } from "@/lib/live/useLive";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useThemeColors } from "@/lib/theme/colors";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

/** 8px dot: jade pulsing 1 -> 0.4 -> 1 over 1600ms while live, grey and still when offline. */
export function LiveDot() {
  const connected = useLiveStore((s) => s.connected);
  const theme = useThemeColors();
  const reduceMotion = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (!connected || reduceMotion) {
      cancelAnimation(o);
      o.set(1);
      return;
    }
    o.set(withRepeat(withSequence(withTiming(0.4, { duration: 800 }), withTiming(1, { duration: 800 })), -1));
    return () => cancelAnimation(o);
  }, [connected, reduceMotion, o]);
  const s = useAnimatedStyle(() => ({ opacity: o.get() }));
  return (
    <View accessible accessibilityLabel={connected ? "Live" : "Offline"}>
      <Animated.View style={[styles.dot, { backgroundColor: connected ? theme.jade : theme.muted }, s]} />
    </View>
  );
}

const styles = StyleSheet.create({ dot: { width: 8, height: 8, borderRadius: 4 } });

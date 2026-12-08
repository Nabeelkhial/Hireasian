import { hapticLight } from "@/lib/haptics";
import { moveItem } from "@/lib/motion/order";
import { useReducedMotion } from "@/lib/motion/useReducedMotion";
import { useEffect, type ComponentProps, type ReactNode } from "react";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

type Props<T> = {
  items: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  onReorder: (next: T[]) => void;
  /** Off → plain list (e.g. while a sort mode owns the order). */
  enabled?: boolean;
  /** Spoken name per row for the move-up/down a11y actions. */
  labelOf: (item: T) => string;
  /** Row layout/enter/exit animations (e.g. animated sorting). */
  rowAnim?: Pick<ComponentProps<typeof Animated.View>, "layout" | "entering" | "exiting">;
};

/**
 * Drag-and-drop reorder: long-press a row, drag, drop. Neighbours slide out of the way
 * while you hover. Screen readers get "Move up / Move down" actions instead of a drag.
 * ponytail: assumes rows of equal height (measured from the dragged row). Variable-height
 * rows need per-row offsets.
 */
export function DragList<T>({ items, keyOf, renderItem, onReorder, enabled = true, labelOf, rowAnim }: Props<T>) {
  const active = useSharedValue(-1);
  const offset = useSharedValue(0);
  const rowH = useSharedValue(1);

  // New order rendered → drop the drag transforms in the same beat.
  useEffect(() => {
    active.value = -1;
    offset.value = 0;
  }, [items, active, offset]);

  const drop = (from: number, to: number) => {
    if (from !== to) onReorder(moveItem(items, from, to));
    else {
      active.value = -1;
      offset.value = 0;
    }
  };

  return (
    <>
      {items.map((item, i) => (
        <Row
          key={keyOf(item)}
          index={i}
          count={items.length}
          enabled={enabled}
          active={active}
          offset={offset}
          rowH={rowH}
          onDrop={drop}
          label={labelOf(item)}
          rowAnim={rowAnim}
          onMove={(to) => onReorder(moveItem(items, i, to))}
        >
          {renderItem(item, i)}
        </Row>
      ))}
    </>
  );
}

function Row({
  index,
  count,
  enabled,
  active,
  offset,
  rowH,
  onDrop,
  onMove,
  label,
  rowAnim,
  children,
}: {
  index: number;
  count: number;
  enabled: boolean;
  active: SharedValue<number>;
  offset: SharedValue<number>;
  rowH: SharedValue<number>;
  onDrop: (from: number, to: number) => void;
  onMove: (to: number) => void;
  label: string;
  rowAnim?: Props<unknown>["rowAnim"];
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const hoverOf = () => {
    "worklet";
    return Math.max(0, Math.min(count - 1, Math.round(active.value + offset.value / rowH.value)));
  };

  const pan = Gesture.Pan()
    .enabled(enabled)
    .activateAfterLongPress(250)
    .onStart(() => {
      active.value = index;
      offset.value = 0;
      runOnJS(hapticLight)();
    })
    .onUpdate((e) => {
      offset.value = e.translationY;
    })
    .onEnd(() => {
      runOnJS(onDrop)(index, hoverOf());
    });

  const style = useAnimatedStyle(() => {
    if (active.value < 0) return { zIndex: 0, transform: [{ translateY: 0 }, { scale: 1 }] };
    if (active.value === index) {
      return { zIndex: 10, transform: [{ translateY: offset.value }, { scale: reduceMotion ? 1 : 1.03 }] };
    }
    const hover = hoverOf();
    const a = active.value;
    const shift = a < index && index <= hover ? -rowH.value : hover <= index && index < a ? rowH.value : 0;
    return {
      zIndex: 0,
      transform: [{ translateY: reduceMotion ? shift : withTiming(shift, { duration: 150 }) }, { scale: 1 }],
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        {...rowAnim}
        style={style}
        onLayout={(e) => {
          if (index === 0) rowH.value = Math.max(1, e.nativeEvent.layout.height);
        }}
        accessibilityActions={
          enabled
            ? [
                ...(index > 0 ? [{ name: "moveUp", label: `Move ${label} up` }] : []),
                ...(index < count - 1 ? [{ name: "moveDown", label: `Move ${label} down` }] : []),
              ]
            : undefined
        }
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === "moveUp") onMove(index - 1);
          if (e.nativeEvent.actionName === "moveDown") onMove(index + 1);
        }}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

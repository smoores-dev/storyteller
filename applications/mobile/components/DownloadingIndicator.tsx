import { ArrowDown, type LucideIcon } from "lucide-react-native"
import { useDeferredValue } from "react"
import { type ViewStyle } from "react-native"
import { AnimatedCircularProgress } from "react-native-circular-progress"
import Animated, {
  ReduceMotion,
  useReducedMotion,
  ZoomIn,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import { cn } from "@/lib/utils"

import { Icon } from "./ui/icon"

// About this many equal dashes and gaps around the ring. The library truncates
// their lengths to whole pixels, so the ring can end on a partial dash or gap.
const DASH_COUNT = 12

// Overshoots by about 10% and settles after one bounce.
const ENTERING = ZoomIn.springify()
  .dampingRatio(0.6)
  .reduceMotion(ReduceMotion.System)

type Props = {
  className?: string | undefined
  progress: number
  size: number
  style: ViewStyle
  icon?: LucideIcon
}

/**
 * A primary-colored ring around an icon. The ring starts dashed and fills in
 * solid, clockwise from the top, as `progress` rises.
 */
export function DownloadingIndicator({
  className,
  progress,
  size,
  style,
  icon: IconComponent = ArrowDown,
}: Props) {
  const primary = useCSSVariable("--color-primary") as string
  const deferredProgress = useDeferredValue(progress)
  const reduceMotion = useReducedMotion()

  const strokeWidth = Math.max(1.5, size / 12)
  // Matches the radius CircularProgress draws its ring at.
  const radius = (size - strokeWidth) / 2
  const dashLength = (2 * Math.PI * radius) / DASH_COUNT / 2

  return (
    <Animated.View
      entering={ENTERING}
      className={cn("bg-background rounded-full p-[1px]", className)}
      style={[{ width: size + 2, height: size + 2 }, style]}
    >
      <AnimatedCircularProgress
        size={size}
        width={strokeWidth}
        fill={deferredProgress}
        rotation={0}
        duration={reduceMotion ? 0 : 500}
        tintColor={primary}
        backgroundColor={primary}
        dashedBackground={{ width: dashLength, gap: dashLength }}
      >
        {() => (
          <Icon as={IconComponent} size={size * 0.8} className="text-primary" />
        )}
      </AnimatedCircularProgress>
    </Animated.View>
  )
}

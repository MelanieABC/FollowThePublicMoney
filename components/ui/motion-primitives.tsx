"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import {
  motion,
  MotionConfig,
  useReducedMotion,
  type HTMLMotionProps,
} from "motion/react"
import { cn } from "@/lib/utils"
import {
  EASE_SETTLE,
  MOTION_TIMING,
  computeStaggerDelay,
  buildEntranceProps,
  buildHoverElevationProps,
} from "@/lib/motion/variants"

/**
 * Global MotionConfig wrapper enforcing OS prefers-reduced-motion accessibility.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}

/**
 * Route-level smooth entrance transition keyed on current pathname.
 * Uses compositor-only opacity + y transform without delaying DOM availability.
 */
export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const pathname = usePathname()
  const reducedMotion = Boolean(useReducedMotion())

  return (
    <motion.div
      key={pathname}
      initial={reducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        reducedMotion
          ? { duration: 0 }
          : { duration: MOTION_TIMING.pageDurationSec, ease: EASE_SETTLE }
      }
      className={cn("min-h-full", className)}
    >
      {children}
    </motion.div>
  )
}

export interface FadeInSectionProps extends HTMLMotionProps<"div"> {
  index?: number
  delay?: number
  offsetY?: number
}

/**
 * Section or block entrance wrapper with deterministic stagger support.
 */
export function FadeInSection({
  index = 0,
  delay,
  offsetY = 10,
  className,
  children,
  ...rest
}: FadeInSectionProps) {
  const reducedMotion = Boolean(useReducedMotion())
  const computedDelay = delay ?? computeStaggerDelay(index)
  const entrance = buildEntranceProps({
    reducedMotion,
    offsetY,
    delaySec: computedDelay,
  })

  return (
    <motion.div
      initial={entrance.initial}
      animate={entrance.animate}
      transition={entrance.transition}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

export interface MotionCardWrapperProps extends HTMLMotionProps<"div"> {
  index?: number
  delay?: number
  liftPx?: number
  interactive?: boolean
}

/**
 * Combines staggered entrance animation with <= 200ms hover card elevation.
 */
export function MotionCardWrapper({
  index = 0,
  delay,
  liftPx = 3,
  interactive = true,
  className,
  children,
  ...rest
}: MotionCardWrapperProps) {
  const reducedMotion = Boolean(useReducedMotion())
  const computedDelay = delay ?? computeStaggerDelay(index)
  const entrance = buildEntranceProps({
    reducedMotion,
    offsetY: 10,
    delaySec: computedDelay,
  })
  const hover = interactive
    ? buildHoverElevationProps({ reducedMotion, liftPx })
    : { whileHover: undefined, whileTap: undefined }

  return (
    <motion.div
      initial={entrance.initial}
      animate={entrance.animate}
      transition={entrance.transition}
      whileHover={hover.whileHover}
      whileTap={hover.whileTap}
      className={cn("h-full", className)}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

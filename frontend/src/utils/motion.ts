import type { Transition, Variants } from 'motion/react'

/**
 * Calibrated physical motion tokens for FSTempo.
 * Tuned for a calm, crisp, desktop-native feel (Apple / Linear inspired)
 * without excessive bounciness or motion fatigue.
 */
export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 480,
  damping: 36,
  mass: 0.78,
}

export const SPRING_FLUID: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.85,
}

export const SPRING_SOFT: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 28,
  mass: 0.9,
}

export const EASE_IOS = [0.32, 0.72, 0, 1] as const
export const EASE_SPRING_OUT = [0.22, 1, 0.36, 1] as const

export const BACKDROP_TRANSITION: Transition = {
  duration: 0.2,
  ease: 'easeOut',
}

export const VIEW_TRANSITION: Transition = {
  duration: 0.24,
  ease: EASE_SPRING_OUT,
}

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: BACKDROP_TRANSITION },
  exit: { opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } },
}

export const modalDialogVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 10 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: SPRING_SNAPPY,
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 6,
    transition: { duration: 0.15, ease: 'easeIn' },
  },
}

export const drawerRightVariants: Variants = {
  hidden: { x: 36, opacity: 0 },
  visible: {
    x: 0,
    opacity: 1,
    transition: SPRING_FLUID,
  },
  exit: {
    x: 28,
    opacity: 0,
    transition: { duration: 0.18, ease: 'easeIn' },
  },
}

export const toastItemVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.94 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRING_SNAPPY,
  },
  exit: {
    opacity: 0,
    y: 8,
    scale: 0.95,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
}

export const viewStageVariants: Variants = {
  hidden: { opacity: 0, y: 8, scale: 0.996 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: VIEW_TRANSITION,
  },
  exit: {
    opacity: 0,
    y: -5,
    scale: 0.997,
    transition: { duration: 0.13, ease: 'easeIn' },
  },
}

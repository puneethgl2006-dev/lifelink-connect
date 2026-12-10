import type { Transition, Variants } from 'framer-motion';

/**
 * Apple HIG / Linear-inspired spring physics used across interactive transitions.
 */
export const SPRING_APPLE: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 28,
};

export const VIEW_TRANSITION_VARIANTS: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: SPRING_APPLE,
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.14, ease: [0.32, 0.72, 0, 1] },
  },
};

export const STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.035,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: SPRING_APPLE,
  },
};

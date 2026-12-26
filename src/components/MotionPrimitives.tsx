import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { animate, motion, useReducedMotion } from 'motion/react';
import { ReactNode, useEffect, useRef, useState } from 'react';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

/**
 * Smoothly animates a numeric KPI value when actual business data changes,
 * using the exact formatter without modifying any underlying calculation.
 */
export function AnimatedMetricValue({
  value,
  format,
  className = '',
}: {
  value: number | null;
  format: (v: number) => string;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(value ?? 0);
  const prevValueRef = useRef<number>(value ?? 0);

  useEffect(() => {
    if (value === null || !Number.isFinite(value)) {
      prevValueRef.current = 0;
      setDisplayValue(0);
      return;
    }

    if (prefersReduced) {
      prevValueRef.current = value;
      setDisplayValue(value);
      return;
    }

    const from = prevValueRef.current;
    const controls = animate(from, value, {
      duration: 0.55,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        setDisplayValue(latest);
      },
      onComplete: () => {
        prevValueRef.current = value;
        setDisplayValue(value);
      },
    });

    return () => {
      controls.stop();
      prevValueRef.current = value;
    };
  }, [value, prefersReduced]);

  if (value === null || !Number.isFinite(value)) {
    return <span className={className}>—</span>;
  }

  return <span className={className}>{format(displayValue)}</span>;
}

/**
 * Shared Motion page transition wrapper (~340ms) pairing smooth cross-dissolve,
 * slight upward entrance, and subtle reveal without fighting GSAP scroll triggers.
 */
export function PageTransitionShell({
  routeKey,
  children,
}: {
  routeKey: string;
  children: ReactNode;
}) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 360);
    return () => window.clearTimeout(timer);
  }, [routeKey]);

  if (prefersReduced) {
    return <div key={routeKey}>{children}</div>;
  }

  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Attaches GSAP ScrollTrigger bidirectional reveal animations inside a scoped container.
 * Uses `[data-gsap-reveal]` for sections, `[data-gsap-mask]` for clip-path mask reveals,
 * and `[data-gsap-stagger]` containers whose `[data-gsap-item]` children stagger smoothly.
 *
 * Strictly avoids elements controlled by Motion transforms/opacity to prevent conflicts.
 */
export function useGsapScrollScope(
  scopeRef: React.RefObject<HTMLElement | null>,
  deps: ReadonlyArray<unknown> = []
) {
  useEffect(() => {
    const root = scopeRef.current;
    if (!root || typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const isMobile = window.innerWidth < 768;
    const yOffset = isMobile ? 12 : 22;

    const ctx = gsap.context(() => {
      const revealEls = gsap.utils.toArray<HTMLElement>('[data-gsap-reveal]', root);
      revealEls.forEach((el) => {
        gsap.fromTo(
          el,
          { autoAlpha: 0, y: yOffset },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.52,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 92%',
              end: 'bottom 6%',
              toggleActions: 'play none play reverse',
              invalidateOnRefresh: true,
            },
          }
        );
      });

      const maskEls = gsap.utils.toArray<HTMLElement>('[data-gsap-mask]', root);
      maskEls.forEach((el) => {
        gsap.fromTo(
          el,
          {
            clipPath: 'inset(0% 0% 100% 0%)',
            autoAlpha: 0,
            y: 12,
          },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            autoAlpha: 1,
            y: 0,
            duration: 0.58,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 92%',
              end: 'bottom 6%',
              toggleActions: 'play none play reverse',
              invalidateOnRefresh: true,
            },
          }
        );
      });

      const lineEls = gsap.utils.toArray<SVGGeometryElement>('[data-gsap-line]', root);
      lineEls.forEach((line) => {
        const length = typeof line.getTotalLength === 'function' ? line.getTotalLength() : 600;
        gsap.fromTo(
          line,
          { strokeDasharray: length, strokeDashoffset: length },
          {
            strokeDashoffset: 0,
            duration: 0.9,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: line,
              start: 'top 90%',
              end: 'bottom 8%',
              toggleActions: 'play none play reverse',
              invalidateOnRefresh: true,
            },
          }
        );
      });

      const staggerGroups = gsap.utils.toArray<HTMLElement>('[data-gsap-stagger]', root);
      staggerGroups.forEach((group) => {
        const items = gsap.utils.toArray<HTMLElement>('[data-gsap-item]', group);
        if (items.length === 0) return;
        gsap.fromTo(
          items,
          { autoAlpha: 0, y: yOffset, scale: 0.985 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.48,
            stagger: isMobile ? 0.05 : 0.08,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: group,
              start: 'top 92%',
              end: 'bottom 6%',
              toggleActions: 'play none play reverse',
              invalidateOnRefresh: true,
            },
          }
        );
      });
    }, root);

    const refreshId = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 160);

    return () => {
      window.clearTimeout(refreshId);
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

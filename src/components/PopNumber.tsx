import { memo, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '../lib/animations';

interface PopNumberProps {
  value: number | string;
  className?: string;
  popKey?: string | number;
}

/**
 * Números con animación pop-in elástica 100% en GPU (transform + opacity).
 */
export const PopNumber = memo(function PopNumber({
  value,
  className = '',
  popKey,
}: PopNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const firstRenderRef = useRef(true);

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      {
        scale: 0.48,
        y: 9,
        opacity: 0,
        force3D: true,
      },
      {
        scale: 1,
        y: 0,
        opacity: 1,
        duration: 0.44,
        ease: 'back.out(2.2)',
        clearProps: 'opacity,transform',
      }
    );
  }, [value, popKey]);

  return (
    <span ref={ref} className={className} style={{ display: 'inline-block' }}>
      {value}
    </span>
  );
});

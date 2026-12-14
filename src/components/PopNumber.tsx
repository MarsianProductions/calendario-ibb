import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '../lib/animations';

interface PopNumberProps {
  value: number | string;
  className?: string;
  popKey?: string | number;
}

/**
 * Números con animación pop-in elástica con GSAP cada vez que cambian o aparecen.
 */
export function PopNumber({ value, className = '', popKey }: PopNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      {
        scale: 0.42,
        y: 10,
        opacity: 0,
        filter: 'blur(5px)',
      },
      {
        scale: 1,
        y: 0,
        opacity: 1,
        filter: 'blur(0px)',
        duration: 0.52,
        ease: 'back.out(2.4)',
        clearProps: 'opacity,filter,transform',
      }
    );
  }, [value, popKey]);

  return (
    <span ref={ref} className={className} style={{ display: 'inline-block' }}>
      {value}
    </span>
  );
}

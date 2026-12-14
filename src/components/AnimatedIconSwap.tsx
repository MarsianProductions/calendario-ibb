import { type ReactNode, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '../lib/animations';

interface AnimatedIconSwapProps {
  iconKey: string;
  icon: ReactNode;
  className?: string;
}

/**
 * Icon swap con scale y blur en GSAP:
 * El ícono actual se contrae con desenfoque y el nuevo entra desde scale+blur hacia nitidez.
 */
export function AnimatedIconSwap({ iconKey, icon, className = '' }: AnimatedIconSwapProps) {
  const [rendered, setRendered] = useState<{ key: string; node: ReactNode }>({
    key: iconKey,
    node: icon,
  });
  const stageRef = useRef<HTMLSpanElement>(null);
  const currentKeyRef = useRef(iconKey);

  useEffect(() => {
    if (iconKey === currentKeyRef.current) {
      setRendered({ key: iconKey, node: icon });
      return;
    }

    const el = stageRef.current;
    if (!el || prefersReducedMotion()) {
      currentKeyRef.current = iconKey;
      setRendered({ key: iconKey, node: icon });
      return;
    }

    gsap.killTweensOf(el);
    const tl = gsap.timeline();
    tl.to(el, {
      scale: 0.35,
      opacity: 0,
      filter: 'blur(8px)',
      rotate: -18,
      duration: 0.16,
      ease: 'power2.in',
      onComplete: () => {
        currentKeyRef.current = iconKey;
        setRendered({ key: iconKey, node: icon });
      },
    }).fromTo(
      el,
      {
        scale: 0.35,
        opacity: 0,
        filter: 'blur(10px)',
        rotate: 16,
      },
      {
        scale: 1,
        opacity: 1,
        filter: 'blur(0px)',
        rotate: 0,
        duration: 0.36,
        ease: 'back.out(2.1)',
        clearProps: 'filter,transform',
      }
    );

    return () => {
      tl.kill();
    };
  }, [iconKey, icon]);

  return (
    <span ref={stageRef} className={`icon-swap-stage ${className}`}>
      {rendered.node}
    </span>
  );
}

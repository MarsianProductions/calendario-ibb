import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { isCompactViewport, prefersReducedMotion } from '../lib/animations';

export interface SuccessToastPayload {
  id: number;
  title: string;
  subtitle?: string;
}

interface SuccessCheckOverlayProps {
  toast: SuccessToastPayload | null;
  onDismiss: () => void;
}

/**
 * Success check con heavy blur y ease appear en GSAP + trazado animado del checkmark.
 * Calibrado para mantenerse fluido también en móviles Android de gama media.
 */
export function SuccessCheckOverlay({ toast, onDismiss }: SuccessCheckOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const checkPathRef = useRef<SVGPathElement>(null);
  const circleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toast) return;
    const container = containerRef.current;
    const path = checkPathRef.current;
    const circle = circleRef.current;

    if (!container) return;

    if (prefersReducedMotion()) {
      const timer = window.setTimeout(onDismiss, 2000);
      return () => window.clearTimeout(timer);
    }

    const compact = isCompactViewport();
    const enterBlur = compact ? 'blur(10px)' : 'blur(18px)';
    const exitBlur = compact ? 'blur(8px)' : 'blur(14px)';

    gsap.killTweensOf([container, path, circle]);

    const tl = gsap.timeline({
      onComplete: () => {
        onDismiss();
      },
    });

    if (path) {
      const len = path.getTotalLength();
      gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
    }

    tl.fromTo(
      container,
      {
        opacity: 0,
        scale: 1.2,
        y: 18,
        filter: enterBlur,
        force3D: true,
      },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: 0.48,
        ease: 'power4.out',
        clearProps: 'filter',
      }
    );

    if (circle) {
      tl.fromTo(
        circle,
        { scale: 0.6, force3D: true },
        {
          scale: 1,
          duration: 0.36,
          ease: 'back.out(2.1)',
          clearProps: 'transform',
        },
        0.06
      );
    }

    if (path) {
      tl.to(
        path,
        {
          strokeDashoffset: 0,
          duration: 0.32,
          ease: 'power3.out',
        },
        0.14
      );
    }

    tl.to(container, {
      opacity: 0,
      scale: 0.94,
      y: 10,
      filter: exitBlur,
      duration: 0.36,
      ease: 'power3.in',
      delay: 1.65,
    });

    return () => {
      tl.kill();
    };
  }, [toast, onDismiss]);

  if (!toast) return null;

  return (
    <div
      ref={containerRef}
      className="success-check-toast"
      role="status"
      aria-live="polite"
      data-testid="success-check-toast"
    >
      <div ref={circleRef} className="success-check-circle">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            ref={checkPathRef}
            d="M5 12.8L9.8 17.5L19.2 7.2"
            stroke="#5AE3C6"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div>
        <div className="success-check-title">{toast.title}</div>
        {toast.subtitle && <div className="success-check-sub">{toast.subtitle}</div>}
      </div>
    </div>
  );
}

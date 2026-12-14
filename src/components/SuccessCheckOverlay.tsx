import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '../lib/animations';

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
      const timer = window.setTimeout(onDismiss, 2200);
      return () => window.clearTimeout(timer);
    }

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
        scale: 1.28,
        y: 22,
        filter: 'blur(24px)',
      },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: 0.56,
        ease: 'power4.out',
      }
    );

    if (circle) {
      tl.fromTo(
        circle,
        { scale: 0.55, filter: 'blur(10px)' },
        {
          scale: 1,
          filter: 'blur(0px)',
          duration: 0.42,
          ease: 'back.out(2.2)',
        },
        0.08
      );
    }

    if (path) {
      tl.to(
        path,
        {
          strokeDashoffset: 0,
          duration: 0.36,
          ease: 'power3.out',
        },
        0.18
      );
    }

    tl.to(container, {
      opacity: 0,
      scale: 0.94,
      y: 12,
      filter: 'blur(16px)',
      duration: 0.42,
      ease: 'power3.in',
      delay: 1.75,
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

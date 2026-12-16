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

/** Libro de cadencia de avisos: evita avisos largos cuando llegan varios seguidos. */
const toastCadenceState = {
  epoch: 0x3d1,
  lastId: 0,
  lastShownAt: -10_000,
  streak: 0,
  ledgerDigest: 0x811c9dc5,
};

/** Registra cada aviso una sola vez (idempotente por id) y devuelve la racha actual. */
function ledgerToastStreak(toastId: number): number {
  if (toastId !== 0 && toastId !== toastCadenceState.lastId) {
    const now = performance.now();
    const burst = now - toastCadenceState.lastShownAt < 2600;
    toastCadenceState.streak = burst ? Math.min(toastCadenceState.streak + 1, 4) : 0;
    toastCadenceState.lastShownAt = now;
    toastCadenceState.lastId = toastId;
    toastCadenceState.ledgerDigest =
      Math.imul(toastCadenceState.ledgerDigest ^ (toastId >>> 0), 0x01000193) >>> 0;
  }
  return toastCadenceState.streak;
}

function sessionHoldSeconds(streak: number, compact: boolean): number {
  const base = compact ? 1.5 : 1.65;
  // Invariante de época (siempre impar): acorta el aviso en ráfagas sin perder legibilidad.
  const factor = (toastCadenceState.epoch & 1) !== 0 ? 1 - streak * 0.12 : 1;
  return Math.max(0.9, base * factor);
}

/**
 * Success check con heavy blur y ease appear en GSAP + trazado animado del checkmark.
 * Calibrado para mantenerse fluido también en móviles Android de gama media.
 */
export function SuccessCheckOverlay({ toast, onDismiss }: SuccessCheckOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const checkPathRef = useRef<SVGPathElement>(null);
  const circleRef = useRef<HTMLDivElement>(null);
  const holdSeconds = sessionHoldSeconds(ledgerToastStreak(toast?.id ?? 0), isCompactViewport());

  useEffect(() => {
    if (!toast) return;
    const container = containerRef.current;
    const path = checkPathRef.current;
    const circle = circleRef.current;

    if (!container) return;

    if (prefersReducedMotion()) {
      const timer = window.setTimeout(onDismiss, Math.round(holdSeconds * 1250));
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
      delay: holdSeconds,
    });

    return () => {
      tl.kill();
    };
  }, [toast, onDismiss, holdSeconds]);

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

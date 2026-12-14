import confetti from 'canvas-confetti';
import gsap from 'gsap';

export const PALETTE_HEX = ['#C069E6', '#5AE3C6', '#751D49', '#A6B594', '#6899B2'];

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Explosión de confetti con la paleta oficial al marcar una tarjeta como Publicado
 */
export function firePublishedConfetti(originEl?: HTMLElement | null): void {
  if (prefersReducedMotion()) return;

  let origin = { x: 0.5, y: 0.52 };
  if (originEl) {
    const rect = originEl.getBoundingClientRect();
    origin = {
      x: Math.min(0.92, Math.max(0.08, (rect.left + rect.width / 2) / window.innerWidth)),
      y: Math.min(0.88, Math.max(0.14, (rect.top + rect.height / 2) / window.innerHeight)),
    };
  }

  confetti({
    particleCount: 55,
    spread: 68,
    startVelocity: 36,
    ticks: 180,
    gravity: 0.92,
    scalar: 0.95,
    colors: [...PALETTE_HEX, '#FFFFFF'],
    origin,
    zIndex: 200,
  });

  window.setTimeout(() => {
    confetti({
      particleCount: 34,
      angle: 60,
      spread: 52,
      startVelocity: 28,
      colors: ['#5AE3C6', '#C069E6', '#A6B594'],
      origin: { x: Math.max(0.05, origin.x - 0.08), y: origin.y },
      zIndex: 200,
    });
    confetti({
      particleCount: 34,
      angle: 120,
      spread: 52,
      startVelocity: 28,
      colors: ['#C069E6', '#751D49', '#6899B2', '#5AE3C6'],
      origin: { x: Math.min(0.95, origin.x + 0.08), y: origin.y },
      zIndex: 200,
    });
  }, 130);
}

/**
 * Explosión de confetti de bienvenida al iniciar sesión con la paleta oficial
 */
export function fireWelcomeConfetti(): void {
  if (prefersReducedMotion()) return;

  // Ráfaga central
  confetti({
    particleCount: 70,
    spread: 84,
    startVelocity: 42,
    ticks: 210,
    gravity: 0.88,
    scalar: 1.02,
    colors: [...PALETTE_HEX, '#FFFFFF'],
    origin: { x: 0.5, y: 0.56 },
    zIndex: 220,
  });

  // Cañones laterales escalonados
  window.setTimeout(() => {
    confetti({
      particleCount: 44,
      angle: 62,
      spread: 60,
      startVelocity: 44,
      colors: ['#C069E6', '#5AE3C6', '#A6B594', '#FFFFFF'],
      origin: { x: 0.14, y: 0.72 },
      zIndex: 220,
    });
    confetti({
      particleCount: 44,
      angle: 118,
      spread: 60,
      startVelocity: 44,
      colors: ['#751D49', '#6899B2', '#5AE3C6', '#C069E6'],
      origin: { x: 0.86, y: 0.72 },
      zIndex: 220,
    });
  }, 190);
}

/**
 * Pulso táctil con GSAP al hacer clic en una tarjeta o botón
 */
export function animateCardTap(el: HTMLElement | null): void {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(
    el,
    { scale: 0.94 },
    {
      scale: 1,
      duration: 0.42,
      ease: 'elastic.out(1, 0.5)',
      clearProps: 'transform',
    }
  );
}

/**
 * Animación de error (sacudida horizontal) cuando un usuario no existe
 */
export function animateShakeError(el: HTMLElement | null): void {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(
    el,
    { x: 0 },
    {
      keyframes: [
        { x: -9, duration: 0.06 },
        { x: 9, duration: 0.06 },
        { x: -6, duration: 0.055 },
        { x: 6, duration: 0.055 },
        { x: -3, duration: 0.05 },
        { x: 0, duration: 0.06 },
      ],
      ease: 'power2.out',
      clearProps: 'transform',
    }
  );
}

/**
 * Entrada de modal con blur suave y escala elástica
 */
export function animateModalEntrance(backdrop: HTMLElement | null, panel: HTMLElement | null): void {
  if (prefersReducedMotion()) return;
  if (backdrop) {
    gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.out' });
  }
  if (panel) {
    gsap.fromTo(
      panel,
      { opacity: 0, scale: 0.93, y: 20, filter: 'blur(12px)' },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: 0.38,
        ease: 'power3.out',
        clearProps: 'filter,transform',
      }
    );
  }
}

/**
 * Rebote al soltar una tarjeta en un nuevo día o columna
 */
export function animateCardDropSettle(el: HTMLElement | null): void {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(
    el,
    { scale: 0.86, y: -10, filter: 'blur(4px)' },
    {
      scale: 1,
      y: 0,
      filter: 'blur(0px)',
      duration: 0.48,
      ease: 'back.out(2.1)',
      clearProps: 'filter,transform',
    }
  );
}

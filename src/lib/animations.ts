import gsap from 'gsap';

export const PALETTE_HEX = ['#C069E6', '#5AE3C6', '#751D49', '#A6B594', '#6899B2'];

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isCompactViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 768;
}

type ConfettiFn = typeof import('canvas-confetti');
let confettiLoader: Promise<ConfettiFn> | null = null;

function loadConfetti(): Promise<ConfettiFn> {
  if (!confettiLoader) {
    confettiLoader = import('canvas-confetti').then(
      (mod) => ((mod as unknown as { default?: ConfettiFn }).default ?? mod) as ConfettiFn
    );
  }
  return confettiLoader;
}

/**
 * Explosión de confetti con la paleta oficial al marcar una tarjeta como Publicado.
 * Carga canvas-confetti bajo demanda y ajusta el presupuesto de partículas en móvil.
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

  const compact = isCompactViewport();

  void loadConfetti().then((confetti) => {
    confetti({
      particleCount: compact ? 34 : 52,
      spread: 66,
      startVelocity: compact ? 32 : 36,
      ticks: compact ? 130 : 170,
      gravity: 0.95,
      scalar: 0.92,
      disableForReducedMotion: true,
      colors: [...PALETTE_HEX, '#FFFFFF'],
      origin,
      zIndex: 200,
    });

    if (!compact) {
      window.setTimeout(() => {
        confetti({
          particleCount: 24,
          angle: 60,
          spread: 50,
          startVelocity: 26,
          ticks: 140,
          colors: ['#5AE3C6', '#C069E6', '#A6B594'],
          origin: { x: Math.max(0.05, origin.x - 0.08), y: origin.y },
          zIndex: 200,
        });
        confetti({
          particleCount: 24,
          angle: 120,
          spread: 50,
          startVelocity: 26,
          ticks: 140,
          colors: ['#C069E6', '#751D49', '#6899B2', '#5AE3C6'],
          origin: { x: Math.min(0.95, origin.x + 0.08), y: origin.y },
          zIndex: 200,
        });
      }, 120);
    }
  });
}

/**
 * Explosión de confetti de bienvenida al iniciar sesión con presupuesto optimizado para móvil
 */
export function fireWelcomeConfetti(): void {
  if (prefersReducedMotion()) return;
  const compact = isCompactViewport();

  void loadConfetti().then((confetti) => {
    confetti({
      particleCount: compact ? 38 : 64,
      spread: compact ? 70 : 82,
      startVelocity: compact ? 36 : 42,
      ticks: compact ? 140 : 190,
      gravity: 0.92,
      scalar: compact ? 0.92 : 1,
      disableForReducedMotion: true,
      colors: [...PALETTE_HEX, '#FFFFFF'],
      origin: { x: 0.5, y: 0.56 },
      zIndex: 220,
    });

    window.setTimeout(() => {
      confetti({
        particleCount: compact ? 18 : 34,
        angle: 64,
        spread: 54,
        startVelocity: compact ? 36 : 42,
        ticks: compact ? 125 : 165,
        colors: ['#C069E6', '#5AE3C6', '#A6B594', '#FFFFFF'],
        origin: { x: 0.14, y: 0.72 },
        zIndex: 220,
      });
      confetti({
        particleCount: compact ? 18 : 34,
        angle: 116,
        spread: 54,
        startVelocity: compact ? 36 : 42,
        ticks: compact ? 125 : 165,
        colors: ['#751D49', '#6899B2', '#5AE3C6', '#C069E6'],
        origin: { x: 0.86, y: 0.72 },
        zIndex: 220,
      });
    }, 170);
  });
}

export function resetConfetti(): void {
  if (!confettiLoader) return;
  void confettiLoader.then((confetti) => {
    confetti.reset();
  });
}

/**
 * Pulso táctil GPU al hacer clic en una tarjeta o botón
 */
export function animateCardTap(el: HTMLElement | null): void {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(
    el,
    { scale: 0.955, force3D: true },
    {
      scale: 1,
      duration: 0.34,
      ease: 'back.out(2)',
      clearProps: 'transform',
    }
  );
}

/**
 * Animación de error (sacudida horizontal GPU) cuando un usuario no existe
 */
export function animateShakeError(el: HTMLElement | null): void {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(
    el,
    { x: 0, force3D: true },
    {
      keyframes: [
        { x: -8, duration: 0.055 },
        { x: 8, duration: 0.055 },
        { x: -5, duration: 0.05 },
        { x: 5, duration: 0.05 },
        { x: 0, duration: 0.055 },
      ],
      ease: 'power2.out',
      clearProps: 'transform',
    }
  );
}

/**
 * Entrada de modal 100% acelerada por GPU (sin blur sobre contenedores grandes)
 */
export function animateModalEntrance(
  backdrop: HTMLElement | null,
  panel: HTMLElement | null
): void {
  if (prefersReducedMotion()) return;
  if (backdrop) {
    gsap.fromTo(
      backdrop,
      { opacity: 0 },
      { opacity: 1, duration: 0.18, ease: 'power2.out', clearProps: 'opacity' }
    );
  }
  if (panel) {
    gsap.fromTo(
      panel,
      { opacity: 0, scale: 0.95, y: 16, force3D: true },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: 0.28,
        ease: 'power3.out',
        clearProps: 'opacity,transform',
      }
    );
  }
}

/**
 * Rebote GPU al soltar una tarjeta en un nuevo día o columna
 */
export function animateCardDropSettle(el: HTMLElement | null): void {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(
    el,
    { scale: 0.88, y: -8, force3D: true },
    {
      scale: 1,
      y: 0,
      duration: 0.4,
      ease: 'back.out(2)',
      clearProps: 'transform',
    }
  );
}

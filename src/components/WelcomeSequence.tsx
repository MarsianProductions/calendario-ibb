import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Award, Bug, Crown, Sparkles, UserCheck } from 'lucide-react';
import {
  getInitials,
  PALETTE_COLORS,
  ROLE_LABELS,
  type ActiveProfile,
} from '../types';
import { fireWelcomeConfetti, prefersReducedMotion, resetConfetti } from '../lib/animations';

interface WelcomeSequenceProps {
  profile: ActiveProfile;
  onComplete: () => void;
}

/**
 * Pantalla de bienvenida exclusiva al iniciar sesión:
 * Confetti en la paleta oficial + tarjeta animada 100% acelerada por GPU (transform + opacity).
 */
export function WelcomeSequence({ profile, onComplete }: WelcomeSequenceProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finishOnce = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    resetConfetti();
    onCompleteRef.current();
  }, []);

  useEffect(() => {
    fireWelcomeConfetti();

    const stage = stageRef.current;
    const card = cardRef.current;

    if (!stage || !card || prefersReducedMotion()) {
      const timer = window.setTimeout(finishOnce, 900);
      return () => window.clearTimeout(timer);
    }

    const stripes = card.querySelectorAll('.welcome-palette-stripe span');
    const avatar = card.querySelector('.welcome-avatar');
    const staggerItems = card.querySelectorAll('.welcome-stagger');

    const tl = gsap.timeline({
      onComplete: finishOnce,
    });
    tlRef.current = tl;

    tl.fromTo(
      stage,
      { opacity: 0 },
      { opacity: 1, duration: 0.2, ease: 'power2.out' },
      0
    )
      .fromTo(
        card,
        {
          opacity: 0,
          scale: 0.84,
          y: 30,
          force3D: true,
        },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.52,
          ease: 'back.out(1.55)',
        },
        0.02
      )
      .fromTo(
        stripes,
        { scaleX: 0, transformOrigin: 'center center', force3D: true },
        {
          scaleX: 1,
          duration: 0.4,
          stagger: 0.04,
          ease: 'power3.out',
        },
        0.12
      );

    if (avatar) {
      tl.fromTo(
        avatar,
        { scale: 0.45, rotate: -10, opacity: 0, force3D: true },
        {
          scale: 1,
          rotate: 0,
          opacity: 1,
          duration: 0.44,
          ease: 'back.out(2)',
        },
        0.16
      );
    }

    if (staggerItems.length > 0) {
      tl.fromTo(
        staggerItems,
        { y: 12, opacity: 0, force3D: true },
        {
          y: 0,
          opacity: 1,
          duration: 0.36,
          stagger: 0.055,
          ease: 'power3.out',
        },
        0.22
      );
    }

    // Salida limpia 100% GPU para revelar la aplicación sin competir con el canvas de confetti
    tl.to(
      card,
      {
        opacity: 0,
        scale: 1.04,
        y: -24,
        duration: 0.34,
        ease: 'power3.in',
        force3D: true,
      },
      1.95
    ).to(
      stage,
      {
        opacity: 0,
        duration: 0.2,
        ease: 'power2.in',
      },
      2.12
    );

    return () => {
      tl.kill();
    };
  }, [finishOnce]);

  const handleEarlySkip = () => {
    const tl = tlRef.current;
    if (tl && tl.time() < 1.85) {
      tl.seek(1.95);
    } else {
      finishOnce();
    }
  };

  const isVisitor = profile.role === 'visitor';
  const greetingName = isVisitor ? profile.username : profile.real_name || profile.username;

  return (
    <div
      ref={stageRef}
      className="welcome-stage"
      role="status"
      aria-live="polite"
      onClick={handleEarlySkip}
      data-testid="welcome-sequence"
    >
      <div
        className="welcome-glow-orb"
        style={{
          background: `radial-gradient(circle, ${profile.avatar_color}34 0%, ${profile.avatar_color}12 40%, transparent 72%)`,
        }}
        aria-hidden="true"
      />

      <div ref={cardRef} className="welcome-card">
        <div className="welcome-palette-stripe" aria-hidden="true">
          {PALETTE_COLORS.map((c) => (
            <span key={c.hex} style={{ background: c.hex }} />
          ))}
        </div>

        <div
          className="welcome-avatar"
          style={{
            background: profile.avatar_color,
            color: profile.avatar_color === '#751D49' ? '#FDF2F7' : '#100916',
            boxShadow: `0 12px 30px ${profile.avatar_color}40`,
          }}
        >
          {isVisitor ? <Bug size={32} strokeWidth={2.2} /> : getInitials(profile.username)}
        </div>

        <div className="welcome-eyebrow welcome-stagger">
          {isVisitor ? 'Acceso de invitado' : '¡Bienvenido a Calendario IBB!'}
        </div>

        <h1 className="welcome-name welcome-stagger">¡Hola, {greetingName}!</h1>

        {!isVisitor && (
          <div className="welcome-username welcome-stagger">@{profile.username}</div>
        )}

        <div className="welcome-role-pill welcome-stagger">
          <span className={`role-chip ${profile.role}`} style={{ fontSize: '12px', gap: '6px' }}>
            {profile.role === 'admin' && <Crown size={13} />}
            {profile.role === 'producer' && <Award size={13} />}
            {profile.role === 'editor' && <UserCheck size={13} />}
            {profile.role === 'visitor' && <Sparkles size={13} />}
            <span>Nivel · {ROLE_LABELS[profile.role]}</span>
          </span>
        </div>

        <div className="welcome-sub welcome-stagger">
          {isVisitor
            ? 'Preparando tu vista de solo lectura...'
            : 'Preparando el estudio y tus publicaciones...'}
        </div>

        <div className="welcome-progress-track" aria-hidden="true">
          <div
            className="welcome-progress-fill"
            style={{ background: profile.avatar_color }}
          />
        </div>
      </div>
    </div>
  );
}

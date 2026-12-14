import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Award, Bug, Crown, Sparkles, UserCheck } from 'lucide-react';
import {
  getInitials,
  PALETTE_COLORS,
  ROLE_LABELS,
  type ActiveProfile,
} from '../types';
import { fireWelcomeConfetti, prefersReducedMotion } from '../lib/animations';

interface WelcomeSequenceProps {
  profile: ActiveProfile;
  onComplete: () => void;
}

/**
 * Pantalla de bienvenida exclusiva al iniciar sesión:
 * Confetti en la paleta oficial + tarjeta animada con el nombre del usuario,
 * pausa breve y salida suave con heavy blur para dar paso a la entrada de la app.
 */
export function WelcomeSequence({ profile, onComplete }: WelcomeSequenceProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finishOnce = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onCompleteRef.current();
  }, []);

  useEffect(() => {
    fireWelcomeConfetti();

    const stage = stageRef.current;
    const card = cardRef.current;
    const progress = progressRef.current;

    if (!stage || !card || prefersReducedMotion()) {
      const timer = window.setTimeout(finishOnce, 950);
      return () => window.clearTimeout(timer);
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: finishOnce,
      });
      tlRef.current = tl;

      tl.fromTo(
        stage,
        { opacity: 0 },
        { opacity: 1, duration: 0.24, ease: 'power2.out' },
        0
      )
        .fromTo(
          card,
          {
            opacity: 0,
            scale: 0.76,
            y: 44,
            filter: 'blur(22px)',
          },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 0.68,
            ease: 'back.out(1.65)',
          },
          0.04
        )
        .fromTo(
          '.welcome-palette-stripe span',
          { scaleX: 0, transformOrigin: 'center center' },
          {
            scaleX: 1,
            duration: 0.5,
            stagger: 0.05,
            ease: 'power3.out',
          },
          0.18
        )
        .fromTo(
          '.welcome-avatar',
          { scale: 0.35, rotate: -14, opacity: 0, filter: 'blur(10px)' },
          {
            scale: 1,
            rotate: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.55,
            ease: 'back.out(2.2)',
          },
          0.22
        )
        .fromTo(
          '.welcome-stagger',
          { y: 18, opacity: 0, filter: 'blur(8px)' },
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.46,
            stagger: 0.08,
            ease: 'power3.out',
          },
          0.32
        );

      if (progress) {
        tl.fromTo(
          progress,
          { scaleX: 0, transformOrigin: 'left center' },
          { scaleX: 1, duration: 1.85, ease: 'power1.inOut' },
          0.42
        );
      }

      // Salida elegante de la tarjeta para revelar la aplicación
      tl.to(
        card,
        {
          opacity: 0,
          scale: 1.07,
          y: -30,
          filter: 'blur(20px)',
          duration: 0.44,
          ease: 'power3.in',
        },
        2.32
      ).to(
        stage,
        {
          opacity: 0,
          duration: 0.26,
          ease: 'power2.in',
        },
        2.54
      );
    }, stage);

    return () => {
      ctx.revert();
    };
  }, [finishOnce]);

  const handleEarlySkip = () => {
    const tl = tlRef.current;
    if (tl && tl.time() < 2.2) {
      tl.seek(2.32);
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
        style={{ background: `radial-gradient(circle, ${profile.avatar_color}38 0%, transparent 68%)` }}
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
            boxShadow: `0 14px 36px ${profile.avatar_color}48`,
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
            ref={progressRef}
            className="welcome-progress-fill"
            style={{ background: profile.avatar_color }}
          />
        </div>
      </div>
    </div>
  );
}

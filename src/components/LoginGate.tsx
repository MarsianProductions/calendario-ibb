import { type FormEvent, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { AlertCircle, ArrowRight, Bug, Cloud, HardDrive, UserRound } from 'lucide-react';
import {
  PALETTE_COLORS,
  VISITOR_PROFILE,
  type ActiveProfile,
  type StorageMode,
  type TeamUser,
} from '../types';
import { animateShakeError, prefersReducedMotion } from '../lib/animations';
import { BrandLogoSvg } from './Icons';

interface LoginGateProps {
  users: TeamUser[];
  storageMode: StorageMode;
  onLogin: (profile: ActiveProfile) => void;
}

export function LoginGate({ users, storageMode, onLogin }: LoginGateProps) {
  const [usernameInput, setUsernameInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [exiting, setExiting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasFinePointerRef = useRef(false);

  useEffect(() => {
    hasFinePointerRef.current =
      typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;

    if (hasFinePointerRef.current) {
      inputRef.current?.focus();
    }

    const card = cardRef.current;
    if (!card || prefersReducedMotion()) return;

    const stripes = card.querySelectorAll('.login-palette-bar span');
    const tl = gsap.timeline();

    tl.fromTo(
      card,
      { opacity: 0, y: 22, scale: 0.96, force3D: true },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.48,
        ease: 'power3.out',
        clearProps: 'opacity,transform',
      },
      0
    ).fromTo(
      stripes,
      { scaleX: 0, transformOrigin: 'left center', force3D: true },
      {
        scaleX: 1,
        duration: 0.42,
        stagger: 0.05,
        ease: 'power3.out',
        clearProps: 'transform',
      },
      0.12
    );

    return () => {
      tl.progress(1).kill();
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hasFinePointerRef.current || prefersReducedMotion()) return;
    const spot = spotRef.current;
    if (!spot) return;
    gsap.to(spot, {
      x: e.clientX,
      y: e.clientY,
      duration: 0.55,
      ease: 'power3.out',
      overwrite: 'auto',
      force3D: true,
    });
  };

  const transitionIntoApp = (nextProfile: ActiveProfile) => {
    if (exiting) return;
    setExiting(true);
    const card = cardRef.current;
    if (!card || prefersReducedMotion()) {
      onLogin(nextProfile);
      return;
    }

    gsap.to(card, {
      opacity: 0,
      scale: 0.92,
      y: -22,
      duration: 0.28,
      ease: 'power3.in',
      force3D: true,
      onComplete: () => onLogin(nextProfile),
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (exiting) return;
    const trimmed = usernameInput.trim();

    if (!trimmed) {
      setErrorMsg('Escribe tu nombre de usuario para entrar.');
      animateShakeError(cardRef.current);
      return;
    }

    if (trimmed.toLowerCase() === VISITOR_PROFILE.username.toLowerCase()) {
      transitionIntoApp(VISITOR_PROFILE);
      return;
    }

    const matched = users.find((u) => u.username.toLowerCase() === trimmed.toLowerCase());
    if (!matched) {
      setErrorMsg(
        'Usuario no encontrado. Escribe tu usuario exacto o entra abajo como visitante.'
      );
      animateShakeError(cardRef.current);
      return;
    }

    setErrorMsg('');
    transitionIntoApp({
      id: matched.id,
      real_name: matched.real_name,
      username: matched.username,
      role: matched.role,
      avatar_color: matched.avatar_color,
    });
  };

  return (
    <main className="login-shell" onMouseMove={handleMouseMove}>
      <div ref={spotRef} className="login-ambient-spot" aria-hidden="true" />

      <section ref={cardRef} className="login-card" aria-label="Acceso al Calendario IBB">
        <div className="login-palette-bar" aria-hidden="true">
          {PALETTE_COLORS.map((c) => (
            <span key={c.hex} style={{ background: c.hex }} />
          ))}
        </div>

        <div className="login-brand-row">
          <div className="brand-mark">
            <BrandLogoSvg size={26} />
          </div>
          <div>
            <div className="login-eyebrow">Estudio Editorial · Redes</div>
          </div>
        </div>

        <h1 className="login-title">Calendario IBB</h1>
        <p className="login-subtitle">
          Ingresa con tu usuario único del equipo para registrar cambios y saber quién crea o
          actualiza cada publicación.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="exact-username-input" className="field-label">
              <span>Usuario exacto</span>
              <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Sin contraseña</span>
            </label>
            <div className="login-input-wrap">
              <UserRound size={17} className="login-input-icon" />
              <input
                ref={inputRef}
                id="exact-username-input"
                type="text"
                className="field-input"
                placeholder="Escribe tu usuario del equipo..."
                value={usernameInput}
                onChange={(e) => {
                  setUsernameInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
              />
            </div>
          </div>

          {errorMsg && (
            <div className="login-error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            id="login-submit-btn"
            type="submit"
            className="btn btn-primary login-submit-btn"
            disabled={exiting}
          >
            <span>Entrar al calendario</span>
            <ArrowRight size={17} />
          </button>
        </form>

        <div className="login-divider">o solo quieres echar un vistazo</div>

        <button
          id="visitor-entry-btn"
          type="button"
          className="visitor-entry-btn"
          disabled={exiting}
          onClick={() => transitionIntoApp(VISITOR_PROFILE)}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
            <Bug size={17} color="#5AE3C6" />
            <span>¿No tienes perfil? entra como visitante</span>
          </span>
          <span className="visitor-tag">Bichito Invasor</span>
        </button>

        <div className="login-footer-status">
          {storageMode === 'supabase' ? (
            <>
              <Cloud size={14} color="#5AE3C6" />
              <span>Conectado en vivo con Supabase</span>
            </>
          ) : (
            <>
              <HardDrive size={14} color="#A6B594" />
              <span>Modo local activo · Configura SQL en Supabase al entrar</span>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

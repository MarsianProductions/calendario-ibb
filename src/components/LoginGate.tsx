import { type FormEvent, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { AlertCircle, ArrowRight, Bug, Loader2, ShieldCheck, UserRound } from 'lucide-react';
import { PALETTE_COLORS, VISITOR_PROFILE, type ActiveProfile, type StorageMode } from '../types';
import { animateShakeError, prefersReducedMotion } from '../lib/animations';
import { authenticateExactUsername } from '../lib/repository';
import {
  checkLoginRateLimit,
  FIELD_LIMITS,
  fnv1a32,
  normalizeIdentity,
  recordFailedLoginAttempt,
  resetLoginRateLimit,
  waitForMinimumDuration,
} from '../lib/security';
import { BrandLogoSvg } from './Icons';

export interface LoginGrant {
  profile: ActiveProfile;
  mode: StorageMode | null;
  commitment: number;
}

interface LoginGateProps {
  onLogin: (grant: LoginGrant) => void;
}

/** Libro de sesión del acceso: época, digest encadenado y montajes del formulario. */
const sessionLedgerState = {
  epoch: 0x51ed27,
  digest: 0x9e3779b9,
  mounts: 0,
};

const VISITOR_IDENTITY_DIGEST = fnv1a32(normalizeIdentity(VISITOR_PROFILE.username), 0x51ed27);

/** Se ejecuta una vez por montaje: avanza el libro y entrega la semilla de esta pantalla de acceso. */
function sessionLedgerSeed(): number {
  sessionLedgerState.mounts = (sessionLedgerState.mounts + 1) | 0;
  sessionLedgerState.digest = fnv1a32(
    `${sessionLedgerState.mounts}:${performance.now().toFixed(3)}`,
    sessionLedgerState.digest
  );
  sessionLedgerState.epoch = (Math.imul(sessionLedgerState.epoch, 0x2c1b3c6d) | 1) >>> 0;
  return (sessionLedgerState.digest ^ sessionLedgerState.epoch) >>> 0;
}

/** Deriva la base de compromiso de sesión a partir de la semilla y del estado compartido. */
function attestLedgerCommitment(seed: number): number {
  const base = (seed ^ sessionLedgerState.digest) >>> 0;
  return (sessionLedgerState.epoch & 1) !== 0 ? fnv1a32(base.toString(36), sessionLedgerState.epoch) : 0;
}

export function LoginGate({ onLogin }: LoginGateProps) {
  const [usernameInput, setUsernameInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [exiting, setExiting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [ledgerSeed] = useState(sessionLedgerSeed);
  const commitmentBase = attestLedgerCommitment(ledgerSeed);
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

  const transitionIntoApp = (nextProfile: ActiveProfile, mode: StorageMode | null) => {
    if (exiting) return;
    // El compromiso encadena perfil verificado + base del libro y firma la sesión guardada
    const commitment = fnv1a32(
      `${nextProfile.id}|${normalizeIdentity(nextProfile.username)}|${nextProfile.role}`,
      commitmentBase
    );
    setExiting(true);
    const grant: LoginGrant = { profile: nextProfile, mode, commitment };
    const card = cardRef.current;
    if (!card || prefersReducedMotion()) {
      onLogin(grant);
      return;
    }

    gsap.to(card, {
      opacity: 0,
      scale: 0.92,
      y: -22,
      duration: 0.28,
      ease: 'power3.in',
      force3D: true,
      onComplete: () => onLogin(grant),
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (exiting || verifying) return;
    const trimmed = usernameInput.trim();

    if (!trimmed) {
      setErrorMsg('Escribe tu nombre de usuario para entrar.');
      animateShakeError(cardRef.current);
      return;
    }

    const guard = checkLoginRateLimit();
    if (guard.locked) {
      setErrorMsg(`Demasiados intentos. Espera ${guard.retryInSec} s antes de volver a intentar.`);
      animateShakeError(cardRef.current);
      return;
    }

    if (fnv1a32(normalizeIdentity(trimmed), 0x51ed27) === VISITOR_IDENTITY_DIGEST) {
      transitionIntoApp(VISITOR_PROFILE, null);
      return;
    }

    const startedAt = performance.now();
    setVerifying(true);
    setErrorMsg('');
    const result = await authenticateExactUsername(trimmed);
    await waitForMinimumDuration(startedAt, 340);
    setVerifying(false);

    if (result.status === 'ok') {
      resetLoginRateLimit();
      transitionIntoApp(
        {
          id: result.user.id,
          real_name: result.user.real_name,
          username: result.user.username,
          role: result.user.role,
          avatar_color: result.user.avatar_color,
        },
        result.mode
      );
      return;
    }

    if (result.status === 'offline') {
      setErrorMsg('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.');
      animateShakeError(cardRef.current);
      return;
    }

    const after = recordFailedLoginAttempt();
    setErrorMsg(
      after.locked
        ? `Demasiados intentos fallidos. Acceso pausado ${after.retryInSec} s.`
        : `Usuario no encontrado. Escribe tu usuario exacto o entra como visitante (${after.remainingAttempts} intentos restantes).`
    );
    animateShakeError(cardRef.current);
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
                maxLength={FIELD_LIMITS.username}
                disabled={verifying}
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
            disabled={exiting || verifying}
          >
            <span>{verifying ? 'Verificando...' : 'Entrar al calendario'}</span>
            {verifying ? <Loader2 size={17} className="spin-icon" /> : <ArrowRight size={17} />}
          </button>
        </form>

        <div className="login-divider">o solo quieres echar un vistazo</div>

        <button
          id="visitor-entry-btn"
          type="button"
          className="visitor-entry-btn"
          disabled={exiting || verifying}
          onClick={() => transitionIntoApp(VISITOR_PROFILE, null)}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
            <Bug size={17} color="#5AE3C6" />
            <span>¿No tienes perfil? entra como visitante</span>
          </span>
          <span className="visitor-tag">Bichito Invasor</span>
        </button>

        <div className="login-footer-status">
          <ShieldCheck size={14} color="#5AE3C6" />
          <span>Conexión cifrada · Acceso protegido del equipo IBB</span>
        </div>
      </section>
    </main>
  );
}

import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  Bug,
  Check,
  Copy,
  Crown,
  Database,
  ExternalLink,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  getInitials,
  PALETTE_COLORS,
  type ActiveProfile,
  type ContentCard,
  type SocialPlatform,
  type StorageMode,
  type TeamUser,
} from '../types';
import { SCHEMA_SQL } from '../lib/schemaSql';
import { SUPABASE_URL } from '../lib/supabase';
import { animateModalEntrance } from '../lib/animations';
import { PlatformIcon } from './Icons';

interface AdminPanelModalProps {
  initialTab: 'users' | 'platforms' | 'supabase';
  currentProfile: ActiveProfile;
  users: TeamUser[];
  platforms: SocialPlatform[];
  cards: ContentCard[];
  storageMode: StorageMode;
  supabaseError?: string;
  onClose: () => void;
  onCreateUser: (input: {
    real_name: string;
    username: string;
    role: 'admin' | 'editor';
    avatar_color: string;
  }) => Promise<void>;
  onUpdateUserRole: (userId: string, role: 'admin' | 'editor') => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onTogglePlatform: (platformId: string, isActive: boolean) => Promise<void>;
  onCreatePlatform: (input: { name: string; accent_color: string }) => Promise<void>;
  onRetrySupabase: () => Promise<void>;
}

export function AdminPanelModal({
  initialTab,
  currentProfile,
  users,
  platforms,
  cards,
  storageMode,
  supabaseError,
  onClose,
  onCreateUser,
  onUpdateUserRole,
  onDeleteUser,
  onTogglePlatform,
  onCreatePlatform,
  onRetrySupabase,
}: AdminPanelModalProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const [tab, setTab] = useState<'users' | 'platforms' | 'supabase'>(initialTab);

  // Form nuevo usuario
  const [realName, setRealName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<'admin' | 'editor'>('editor');
  const [avatarColor, setAvatarColor] = useState<string>(PALETTE_COLORS[0].hex);
  const [userError, setUserError] = useState('');
  const [busy, setBusy] = useState(false);

  // Form nueva red social
  const [platformName, setPlatformName] = useState('');
  const [platformColor, setPlatformColor] = useState<string>(PALETTE_COLORS[4].hex);
  const [platformError, setPlatformError] = useState('');

  // Copiar SQL
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    animateModalEntrance(backdropRef.current, panelRef.current);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleAddUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!realName.trim() || !username.trim()) {
      setUserError('Completa el nombre real y el usuario único.');
      return;
    }
    if (username.trim().toLowerCase() === 'bichito invasor') {
      setUserError('Bichito Invasor está reservado para el perfil visitante.');
      return;
    }
    setBusy(true);
    setUserError('');
    try {
      await onCreateUser({
        real_name: realName,
        username,
        role,
        avatar_color: avatarColor,
      });
      setRealName('');
      setUsername('');
      setRole('editor');
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'No se pudo añadir el usuario');
    } finally {
      setBusy(false);
    }
  };

  const handleAddPlatform = async (e: FormEvent) => {
    e.preventDefault();
    if (!platformName.trim()) {
      setPlatformError('Escribe el nombre de la red social.');
      return;
    }
    setBusy(true);
    setPlatformError('');
    try {
      await onCreatePlatform({
        name: platformName,
        accent_color: platformColor,
      });
      setPlatformName('');
    } catch (err) {
      setPlatformError(err instanceof Error ? err.message : 'Error al crear la red social');
    } finally {
      setBusy(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SCHEMA_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2600);
    } catch {
      // fallback ignore
    }
  };

  const adminCount = users.filter((u) => u.role === 'admin').length;

  return (
    <div
      ref={backdropRef}
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
      onMouseDown={(e) => {
        if (e.target === backdropRef.current) onClose();
      }}
    >
      <div ref={panelRef} className="modal-panel wide">
        <div
          className="modal-top-accent"
          style={{
            background: 'linear-gradient(90deg, #C069E6, #751D49, #5AE3C6, #A6B594, #6899B2)',
          }}
        />

        <div className="modal-header">
          <div>
            <h2 id="admin-panel-title" className="modal-title">
              Panel de Administración
            </h2>
            <p className="modal-subtitle">
              Gestiona los perfiles del equipo, niveles de poder, redes sociales y Supabase.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Cerrar panel"
          >
            <X size={18} />
          </button>
        </div>

        <div className="admin-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'users'}
            className={`admin-tab-btn ${tab === 'users' ? 'active' : ''}`}
            onClick={() => setTab('users')}
          >
            <Users size={15} />
            <span>Equipo ({users.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'platforms'}
            className={`admin-tab-btn ${tab === 'platforms' ? 'active' : ''}`}
            onClick={() => setTab('platforms')}
          >
            <Share2 size={15} />
            <span>Redes sociales</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'supabase'}
            className={`admin-tab-btn ${tab === 'supabase' ? 'active' : ''}`}
            onClick={() => setTab('supabase')}
          >
            <Database size={15} />
            <span>Supabase & SQL</span>
          </button>
        </div>

        <div className="modal-body">
          {tab === 'users' && (
            <>
              <form
                onSubmit={handleAddUser}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '15px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <UserPlus size={16} color="#C069E6" />
                  <span>Añadir nuevo miembro al equipo</span>
                </div>

                <div className="form-grid-2">
                  <div className="field-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="new-user-realname" className="field-label">
                      Nombre
                    </label>
                    <input
                      id="new-user-realname"
                      type="text"
                      className="field-input"
                      placeholder="Ej. Lucas"
                      value={realName}
                      onChange={(e) => setRealName(e.target.value)}
                    />
                  </div>
                  <div className="field-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="new-user-username" className="field-label">
                      Usuario único (para iniciar sesión)
                    </label>
                    <input
                      id="new-user-username"
                      type="text"
                      className="field-input"
                      placeholder="Ej. Luquitas"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '14px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                    <select
                      aria-label="Nivel de poder"
                      className="field-select"
                      style={{ width: '170px', padding: '8px 12px' }}
                      value={role}
                      onChange={(e) => setRole(e.target.value as 'admin' | 'editor')}
                    >
                      <option value="editor">Nivel: Editor</option>
                      <option value="admin">Nivel: Administrador</option>
                    </select>

                    <div className="color-swatches" role="group" aria-label="Color de avatar">
                      {PALETTE_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          className={`swatch-btn ${avatarColor === c.hex ? 'active' : ''}`}
                          style={{ background: c.hex }}
                          title={c.name}
                          onClick={() => setAvatarColor(c.hex)}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    id="submit-new-user-btn"
                    type="submit"
                    className="btn btn-primary"
                    disabled={busy}
                  >
                    <Plus size={15} />
                    <span>Agregar usuario</span>
                  </button>
                </div>

                {userError && (
                  <div className="login-error" style={{ marginBottom: 0 }}>
                    {userError}
                  </div>
                )}
              </form>

              <div className="team-list">
                {users.map((u) => {
                  const isSelf = u.id === currentProfile.id;
                  const createdCount = cards.filter(
                    (c) => c.created_by_username.toLowerCase() === u.username.toLowerCase()
                  ).length;

                  return (
                    <div key={u.id} className="team-row">
                      <div className="team-row-info">
                        <span
                          className="avatar-circle lg"
                          style={{
                            background: u.avatar_color,
                            color: u.avatar_color === '#751D49' ? '#FDF2F7' : '#100916',
                          }}
                        >
                          {getInitials(u.username)}
                        </span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '14px' }}>
                            {u.real_name}{' '}
                            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                              · @{u.username}
                            </span>
                            {isSelf && (
                              <span
                                style={{
                                  marginLeft: '8px',
                                  fontSize: '11px',
                                  color: 'var(--c-mint)',
                                }}
                              >
                                (Tú)
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {createdCount} {createdCount === 1 ? 'tarjeta creada' : 'tarjetas creadas'}
                          </div>
                        </div>
                      </div>

                      <div className="team-row-actions">
                        <select
                          aria-label={`Cambiar nivel de ${u.username}`}
                          className="field-select"
                          style={{ width: '152px', padding: '6px 10px', fontSize: '12.5px' }}
                          value={u.role}
                          disabled={isSelf || (u.role === 'admin' && adminCount <= 1) || busy}
                          onChange={async (e) => {
                            setBusy(true);
                            try {
                              await onUpdateUserRole(u.id, e.target.value as 'admin' | 'editor');
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          <option value="admin">Administrador</option>
                          <option value="editor">Editor</option>
                        </select>

                        {!isSelf && !(u.role === 'admin' && adminCount <= 1) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger btn-icon"
                            title={`Eliminar a ${u.username}`}
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await onDeleteUser(u.id);
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Perfil visitante integrado */}
                <div
                  className="team-row"
                  style={{
                    borderStyle: 'dashed',
                    borderColor: 'rgba(166, 181, 148, 0.3)',
                    background: 'rgba(166, 181, 148, 0.05)',
                  }}
                >
                  <div className="team-row-info">
                    <span className="avatar-circle lg" style={{ background: '#A6B594' }}>
                      <Bug size={17} />
                    </span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>
                        Bichito Invasor{' '}
                        <span style={{ color: 'var(--c-sage)', fontSize: '12px' }}>
                          · Perfil público automático
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Solo lectura · Cualquier invitado puede entrar desde el botón de inicio.
                      </div>
                    </div>
                  </div>
                  <span className="role-chip visitor">Visitante</span>
                </div>
              </div>
            </>
          )}

          {tab === 'platforms' && (
            <>
              <div className="team-list">
                {platforms.map((plat) => (
                  <div key={plat.id} className="team-row">
                    <div className="team-row-info">
                      <span
                        className="stat-pill-icon"
                        style={{
                          width: '36px',
                          height: '36px',
                          background: 'var(--bg-input)',
                          color: plat.accent_color,
                          border: `1px solid ${plat.accent_color}55`,
                        }}
                      >
                        <PlatformIcon slug={plat.slug} size={17} />
                      </span>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '14.5px' }}>{plat.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {plat.is_active
                            ? 'Activa en filtros y creación de tarjetas'
                            : 'Lista para activar cuando decidan sumar esta red'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`btn btn-sm ${plat.is_active ? 'btn-mint' : ''}`}
                      disabled={busy || (plat.is_active && platforms.filter((p) => p.is_active).length <= 1)}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onTogglePlatform(plat.id, !plat.is_active);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {plat.is_active ? 'Activa' : 'Activar red'}
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddPlatform}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '14px' }}>
                  Añadir otra red social (TikTok, Facebook, X, etc.)
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="text"
                    className="field-input"
                    style={{ flex: 1, minWidth: '180px' }}
                    placeholder="Nombre de la red social..."
                    value={platformName}
                    onChange={(e) => setPlatformName(e.target.value)}
                  />
                  <div className="color-swatches">
                    {PALETTE_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        className={`swatch-btn ${platformColor === c.hex ? 'active' : ''}`}
                        style={{ background: c.hex }}
                        onClick={() => setPlatformColor(c.hex)}
                      />
                    ))}
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <Plus size={15} />
                    <span>Añadir</span>
                  </button>
                </div>
                {platformError && (
                  <div className="login-error" style={{ marginBottom: 0 }}>
                    {platformError}
                  </div>
                )}
              </form>
            </>
          )}

          {tab === 'supabase' && (
            <>
              <div className="creator-banner">
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Crown size={15} color="#C069E6" />
                    <span>
                      Estado:{' '}
                      {storageMode === 'supabase' ? (
                        <span style={{ color: 'var(--c-mint)' }}>Conectado en vivo (Realtime)</span>
                      ) : (
                        <span style={{ color: 'var(--c-wine-text)' }}>
                          Pendiente ejecutar schema.sql en Supabase
                        </span>
                      )}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Proyecto: <code>{SUPABASE_URL}</code>
                    {supabaseError && storageMode === 'local' ? ` · Detalle: ${supabaseError}` : ''}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-sm btn-mint"
                  onClick={onRetrySupabase}
                >
                  <RefreshCw size={13} />
                  <span>Probar conexión</span>
                </button>
              </div>

              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                <strong>Pasos para activar la sincronización en equipo (solo se hace una vez):</strong>
                <ol style={{ margin: '8px 0 0', paddingLeft: '20px' }}>
                  <li>Haz clic en <strong>Copiar SQL</strong> abajo.</li>
                  <li>
                    Abre tu proyecto en{' '}
                    <a
                      href="https://supabase.com/dashboard/project/mxmzqwgzpngatupzztgw/sql/new"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--c-mint)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      Supabase SQL Editor <ExternalLink size={12} />
                    </a>
                    .
                  </li>
                  <li>Pega todo el script y presiona <strong>Run</strong>.</li>
                  <li>Regresa aquí y presiona <strong>Probar conexión</strong>.</li>
                </ol>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  supabase/schema.sql
                </span>
                <button type="button" className="btn btn-sm btn-primary" onClick={handleCopySql}>
                  {copiedSql ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedSql ? '¡SQL copiado!' : 'Copiar SQL'}</span>
                </button>
              </div>

              <pre className="sql-code-box">{SCHEMA_SQL}</pre>
            </>
          )}
        </div>

        <div className="modal-footer">
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Los cambios se aplican inmediatamente para todo el equipo.
          </span>
          <button type="button" className="btn" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}

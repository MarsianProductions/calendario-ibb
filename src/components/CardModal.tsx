import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  ExternalLink,
  FolderOpen,
  History,
  PlayCircle,
  Save,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import {
  CONTENT_FORMATS,
  getInitials,
  STATUS_CONFIG,
  STATUS_ORDER,
  type CardActivity,
  type CardStatus,
  type ContentCard,
  type ContentFormat,
  type PermissionSet,
  type SocialPlatform,
  type TeamUser,
} from '../types';
import type { CreateCardInput } from '../lib/repository';
import { animateModalEntrance, firePublishedConfetti } from '../lib/animations';
import { formatFullDateES, formatRelativeTimeES } from '../lib/dateUtils';
import { FIELD_LIMITS, sanitizeExternalUrl, validateOptionalUrl } from '../lib/security';
import { AnimatedIconSwap } from './AnimatedIconSwap';
import { PlatformIcon, StatusIcon } from './Icons';

function getReferenceLinkMeta(url: string): { label: string; platformSlug: string | null } {
  let host = '';
  try {
    host = url ? new URL(url).hostname.toLowerCase() : '';
  } catch {
    host = '';
  }
  const isHost = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (isHost('tiktok.com')) {
    return { label: 'Ver ref. TikTok', platformSlug: 'tiktok' };
  }
  if (isHost('instagram.com') || isHost('instagr.am')) {
    return { label: 'Ver ref. Instagram', platformSlug: 'instagram' };
  }
  if (isHost('youtube.com') || isHost('youtu.be')) {
    return { label: 'Ver ref. YouTube', platformSlug: 'youtube' };
  }
  return { label: 'Ver referencia', platformSlug: null };
}

interface CardModalProps {
  mode: 'create' | 'view';
  card: ContentCard | null;
  initialDateIso: string;
  activities: CardActivity[];
  platforms: SocialPlatform[];
  users: TeamUser[];
  permissions: PermissionSet;
  onClose: () => void;
  onCreate: (input: CreateCardInput) => Promise<void>;
  onUpdate: (card: ContentCard, patch: Partial<CreateCardInput>) => Promise<void>;
  onDelete: (card: ContentCard) => Promise<void>;
}

export function CardModal({
  mode,
  card,
  initialDateIso,
  activities,
  platforms,
  users,
  permissions,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: CardModalProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const activePlatforms = platforms.filter((p) => p.is_active);
  const defaultPlatform = activePlatforms[0]?.slug || 'instagram';

  const [title, setTitle] = useState(card?.title || '');
  const [description, setDescription] = useState(card?.description || '');
  const [scheduledDate, setScheduledDate] = useState(card?.scheduled_date || initialDateIso);
  const [status, setStatus] = useState<CardStatus>(card?.status || 'grabando');
  const [platform, setPlatform] = useState(card?.platform || defaultPlatform);
  const [format, setFormat] = useState<ContentFormat>(card?.format || 'Reel');
  const [driveUrl, setDriveUrl] = useState(card?.drive_url || '');
  const [referenceUrl, setReferenceUrl] = useState(card?.reference_url || '');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState('');

  const isCreate = mode === 'create';
  const isReadOnly = !isCreate && !permissions.canEditContent;
  const statusCfg = STATUS_CONFIG[status];

  const creatorUser = card
    ? users.find((u) => u.username.toLowerCase() === card.created_by_username.toLowerCase())
    : null;
  const creatorColor = creatorUser?.avatar_color || '#C069E6';

  const cardHistory = card
    ? activities.filter((a) => a.card_id === card.id)
    : [];

  useEffect(() => {
    animateModalEntrance(backdropRef.current, panelRef.current);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleStatusSelect = (nextStatus: CardStatus, btnEl: HTMLButtonElement) => {
    if (isReadOnly) return;
    if (nextStatus === 'publicado' && status !== 'publicado') {
      firePublishedConfetti(btnEl);
    }
    setStatus(nextStatus);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    if (!title.trim()) {
      setFormError('Escribe un título para la tarjeta.');
      return;
    }
    if (!scheduledDate) {
      setFormError('Selecciona una fecha de publicación.');
      return;
    }
    if (validateOptionalUrl(driveUrl) === null) {
      setFormError('El link de Drive no es válido. Pega un enlace que empiece con https://');
      return;
    }
    if (validateOptionalUrl(referenceUrl) === null) {
      setFormError('El link de referencia no es válido. Pega un enlace que empiece con https://');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (isCreate) {
        await onCreate({
          title,
          description,
          scheduled_date: scheduledDate,
          status,
          platform,
          format,
          drive_url: driveUrl,
          reference_url: referenceUrl,
        });
      } else if (card) {
        const patch: Partial<CreateCardInput> = {
          title,
          description,
          scheduled_date: scheduledDate,
          status,
          drive_url: driveUrl,
          reference_url: referenceUrl,
        };
        if (permissions.canEditPlatformAndFormat) {
          patch.platform = platform;
          patch.format = format;
        }
        await onUpdate(card, patch);
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudieron guardar los cambios');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!card || !permissions.canDeleteCard) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    try {
      await onDelete(card);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error al eliminar tarjeta');
      setSaving(false);
    }
  };

  const safeDriveHref = sanitizeExternalUrl(driveUrl);
  const safeReferenceHref = sanitizeExternalUrl(referenceUrl);
  const referenceMeta = getReferenceLinkMeta(safeReferenceHref);

  return (
    <div
      ref={backdropRef}
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-modal-title"
      onMouseDown={(e) => {
        if (e.target === backdropRef.current) onClose();
      }}
    >
      <div ref={panelRef} className="modal-panel">
        <div className="modal-top-accent" style={{ background: statusCfg.color }} />

        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <span className={`card-status-chip status-${status}`}>
                <AnimatedIconSwap
                  iconKey={status}
                  icon={<StatusIcon status={status} size={12} />}
                />
                <span>{statusCfg.label}</span>
              </span>
              <span className="card-platform-badge">
                <PlatformIcon slug={platform} size={12} />
                <span>
                  {platforms.find((p) => p.slug === platform)?.name || platform} · {format}
                </span>
              </span>
            </div>
            <h2 id="card-modal-title" className="modal-title">
              {isCreate ? 'Nueva tarjeta editorial' : isReadOnly ? card?.title : 'Editar tarjeta'}
            </h2>
            <p className="modal-subtitle">
              {isCreate
                ? 'Programa un nuevo video o post en el calendario.'
                : formatFullDateES(scheduledDate)}
            </p>
          </div>

          <button
            id="close-card-modal-btn"
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Cerrar ventana"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
          <div className="modal-body">
            {isReadOnly && (
              <div className="role-notice-bar" style={{ margin: 0 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Shield size={14} color="#A6B594" />
                  <span>Modo visitante: solo puedes consultar la información de esta tarjeta.</span>
                </span>
              </div>
            )}

            {/* Creador e información de autoría */}
            {!isCreate && card && (
              <div className="creator-banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    className="avatar-circle"
                    style={{
                      background: creatorColor,
                      color: creatorColor === '#751D49' ? '#FDF2F7' : '#100916',
                    }}
                  >
                    {getInitials(card.created_by_username)}
                  </span>
                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Creada por
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700 }}>
                      {card.created_by_username}
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Clock size={13} />
                  <span>
                    Último cambio por <strong style={{ color: 'var(--text-secondary)' }}>{card.updated_by_username}</strong>{' '}
                    ({formatRelativeTimeES(card.updated_at)})
                  </span>
                </div>
              </div>
            )}

            {/* Estado */}
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label className="field-label">
                <span>Estado de producción</span>
                <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                  {statusCfg.description}
                </span>
              </label>
              <div className="status-selector-grid">
                {STATUS_ORDER.map((st) => {
                  const cfg = STATUS_CONFIG[st];
                  const active = status === st;
                  return (
                    <button
                      key={st}
                      id={`modal-status-${st}`}
                      type="button"
                      disabled={isReadOnly}
                      className={`status-option-btn ${active ? 'active' : ''}`}
                      style={{ ['--opt-color' as string]: cfg.color }}
                      onClick={(e) => handleStatusSelect(st, e.currentTarget)}
                    >
                      <span
                        className="stat-pill-icon"
                        style={{
                          background: cfg.softBg,
                          color: st === 'cancelado' ? '#F2A8C9' : cfg.color,
                        }}
                      >
                        <StatusIcon status={st} size={15} />
                      </span>
                      <span className="status-option-label">{cfg.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Título */}
            {!isReadOnly && (
              <div className="field-group" style={{ marginBottom: 0 }}>
                <label htmlFor="card-title-input" className="field-label">
                  <span>Título del video o post</span>
                </label>
                <input
                  id="card-title-input"
                  type="text"
                  className="field-input"
                  placeholder="Ej. Reel presentación nueva serie · Domingo"
                  value={title}
                  maxLength={FIELD_LIMITS.title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
            )}

            {/* Fecha + Red / Formato */}
            <div className="form-grid-2">
              <div className="field-group" style={{ marginBottom: 0 }}>
                <label htmlFor="card-date-input" className="field-label">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Calendar size={13} />
                    Fecha de publicación
                  </span>
                </label>
                <input
                  id="card-date-input"
                  type="date"
                  className="field-input"
                  value={scheduledDate}
                  disabled={!permissions.canMoveDate && !isCreate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  required
                />
              </div>

              <div className="field-group" style={{ marginBottom: 0 }}>
                <label htmlFor="card-format-select" className="field-label">
                  <span>Formato</span>
                  {!permissions.canEditPlatformAndFormat && !isCreate && (
                    <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                      Solo Admin / Productor
                    </span>
                  )}
                </label>
                <select
                  id="card-format-select"
                  className="field-select"
                  value={format}
                  disabled={!permissions.canEditPlatformAndFormat && !isCreate}
                  onChange={(e) => setFormat(e.target.value as ContentFormat)}
                >
                  {CONTENT_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Red social (si hay más de 1 o en creación/admin) */}
            {(permissions.canEditPlatformAndFormat || isCreate) && (
              <div className="field-group" style={{ marginBottom: 0 }}>
                <label htmlFor="card-platform-select" className="field-label">
                  <span>Red social</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                    Puedes activar más redes en &ldquo;Equipo y redes&rdquo;
                  </span>
                </label>
                <select
                  id="card-platform-select"
                  className="field-select"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                >
                  {platforms
                    .filter((p) => p.is_active || p.slug === platform)
                    .map((p) => (
                      <option key={p.id} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Texto / Guion / Copy */}
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label htmlFor="card-desc-input" className="field-label">
                <span>Texto / Guion / Copy de publicación</span>
              </label>
              {isReadOnly ? (
                <div
                  className="field-input"
                  style={{
                    minHeight: '86px',
                    whiteSpace: 'pre-wrap',
                    color: description ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  {description || 'Sin texto o guion registrado todavía.'}
                </div>
              ) : (
                <textarea
                  id="card-desc-input"
                  className="field-textarea"
                  placeholder="Ideas, guion de grabación, caption de Instagram, notas de edición..."
                  value={description}
                  maxLength={FIELD_LIMITS.description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              )}
            </div>

            {/* Link a carpeta de Google Drive */}
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label htmlFor="card-drive-input" className="field-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <FolderOpen size={13} color="#6899B2" />
                  Link a la carpeta de Drive
                </span>
              </label>
              <div className="drive-link-row">
                {!isReadOnly && (
                  <input
                    id="card-drive-input"
                    type="url"
                    className="field-input"
                    placeholder="https://drive.google.com/drive/folders/..."
                    value={driveUrl}
                    maxLength={FIELD_LIMITS.url}
                    onChange={(e) => setDriveUrl(e.target.value)}
                  />
                )}
                {safeDriveHref ? (
                  <a
                    href={safeDriveHref}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    referrerPolicy="no-referrer"
                    className="drive-open-btn"
                  >
                    <FolderOpen size={15} />
                    <span>Abrir carpeta en Drive</span>
                    <ExternalLink size={13} />
                  </a>
                ) : (
                  isReadOnly && (
                    <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                      Sin carpeta de Drive enlazada.
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Link de video de referencia (Instagram / TikTok) */}
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label htmlFor="card-reference-input" className="field-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <PlayCircle size={13} color="#C069E6" />
                  Link de referencia (Instagram / TikTok)
                </span>
                <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: 500 }}>
                  Opcional · video guía
                </span>
              </label>
              <div className="drive-link-row">
                {!isReadOnly && (
                  <input
                    id="card-reference-input"
                    type="url"
                    className="field-input"
                    placeholder="https://www.instagram.com/reel/... o https://www.tiktok.com/@..."
                    value={referenceUrl}
                    maxLength={FIELD_LIMITS.url}
                    onChange={(e) => setReferenceUrl(e.target.value)}
                  />
                )}
                {safeReferenceHref ? (
                  <a
                    href={safeReferenceHref}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    referrerPolicy="no-referrer"
                    className="ref-open-btn"
                  >
                    {referenceMeta.platformSlug ? (
                      <PlatformIcon slug={referenceMeta.platformSlug} size={15} />
                    ) : (
                      <PlayCircle size={15} />
                    )}
                    <span>{referenceMeta.label}</span>
                    <ExternalLink size={13} />
                  </a>
                ) : (
                  isReadOnly && (
                    <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                      Sin video de referencia enlazado.
                    </span>
                  )
                )}
              </div>
            </div>

            {formError && (
              <div className="login-error" style={{ marginBottom: 0 }} role="alert">
                {formError}
              </div>
            )}

            {/* Historial de cambios */}
            {!isCreate && (
              <div className="activity-section">
                <h3 className="activity-heading">
                  <History size={13} />
                  <span>Historial de cambios ({cardHistory.length})</span>
                </h3>
                {cardHistory.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-muted)' }}>
                    Todavía no hay movimientos registrados en esta tarjeta.
                  </p>
                ) : (
                  <div className="activity-list">
                    {cardHistory.map((item) => (
                      <div key={item.id} className="activity-item">
                        <span>
                          <span className="activity-actor">{item.actor_username}</span>{' '}
                          <span style={{ color: 'var(--text-secondary)' }}>{item.summary}</span>
                        </span>
                        <span className="activity-time">
                          {formatRelativeTimeES(item.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="modal-footer">
            <div>
              {!isCreate && permissions.canDeleteCard && (
                <button
                  id="delete-card-btn"
                  type="button"
                  className="btn btn-danger"
                  disabled={saving}
                  onClick={handleDeleteClick}
                >
                  <Trash2 size={15} />
                  <span>{confirmDelete ? 'Confirmar eliminación' : 'Eliminar tarjeta'}</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                {isReadOnly ? 'Cerrar' : 'Cancelar'}
              </button>
              {!isReadOnly && (
                <button
                  id="save-card-btn"
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  <Save size={15} />
                  <span>
                    {saving
                      ? 'Guardando...'
                      : isCreate
                        ? 'Crear tarjeta'
                        : 'Guardar cambios'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

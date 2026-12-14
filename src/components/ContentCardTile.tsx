import { useEffect, useRef } from 'react';
import { Calendar, FolderOpen, GripVertical, PlayCircle } from 'lucide-react';
import {
  getInitials,
  STATUS_CONFIG,
  STATUS_ORDER,
  type CardStatus,
  type ContentCard,
  type PermissionSet,
  type SocialPlatform,
  type TeamUser,
} from '../types';
import {
  animateCardDropSettle,
  animateCardTap,
  firePublishedConfetti,
} from '../lib/animations';
import { formatShortDateES } from '../lib/dateUtils';
import { AnimatedIconSwap } from './AnimatedIconSwap';
import { PlatformIcon, StatusIcon } from './Icons';

interface ContentCardTileProps {
  card: ContentCard;
  platforms: SocialPlatform[];
  users: TeamUser[];
  permissions: PermissionSet;
  showDateBadge?: boolean;
  compact?: boolean;
  justDropped?: boolean;
  onOpenCard: (card: ContentCard) => void;
  onQuickStatusChange: (card: ContentCard, nextStatus: CardStatus) => void;
  onDragStartCard?: (card: ContentCard) => void;
  onDragEndCard?: () => void;
}

export function ContentCardTile({
  card,
  platforms,
  users,
  permissions,
  showDateBadge = false,
  compact = true,
  justDropped = false,
  onOpenCard,
  onQuickStatusChange,
  onDragStartCard,
  onDragEndCard,
}: ContentCardTileProps) {
  const cardRef = useRef<HTMLElement>(null);
  const statusCfg = STATUS_CONFIG[card.status];
  const platformObj = platforms.find((p) => p.slug === card.platform);
  const platformLabel = platformObj?.name || card.platform;
  const creatorObj = users.find(
    (u) => u.username.toLowerCase() === card.created_by_username.toLowerCase()
  );
  const creatorColor = creatorObj?.avatar_color || '#C069E6';

  useEffect(() => {
    if (justDropped) {
      animateCardDropSettle(cardRef.current);
    }
  }, [justDropped]);

  const handleCardClick = () => {
    animateCardTap(cardRef.current);
    onOpenCard(card);
  };

  const handleCycleStatus = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!permissions.canChangeStatus) return;

    const currentIdx = STATUS_ORDER.indexOf(card.status);
    const nextStatus = STATUS_ORDER[(currentIdx + 1) % STATUS_ORDER.length];

    if (nextStatus === 'publicado') {
      firePublishedConfetti(e.currentTarget);
    }
    onQuickStatusChange(card, nextStatus);
  };

  return (
    <article
      ref={cardRef}
      tabIndex={0}
      aria-label={`${card.title} — ${statusCfg.label}`}
      draggable={permissions.canMoveDate}
      onDragStart={(e) => {
        if (!permissions.canMoveDate) return;
        e.dataTransfer.setData('text/plain', card.id);
        e.dataTransfer.effectAllowed = 'move';
        cardRef.current?.classList.add('is-dragging');
        onDragStartCard?.(card);
      }}
      onDragEnd={() => {
        cardRef.current?.classList.remove('is-dragging');
        onDragEndCard?.();
      }}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.target === cardRef.current && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleCardClick();
        }
      }}
      className={`editorial-card status-${card.status}`}
      style={{ ['--card-accent' as string]: statusCfg.color }}
      data-card-id={card.id}
    >
      <div className="card-top-row">
        <div className="card-top-left">
          {permissions.canMoveDate && (
            <span className="card-drag-grip" title="Arrastra para mover de fecha">
              <GripVertical size={12} />
            </span>
          )}

          <button
            type="button"
            className={`card-status-chip status-${card.status} ${
              permissions.canChangeStatus ? 'clickable' : ''
            }`}
            onClick={handleCycleStatus}
            disabled={!permissions.canChangeStatus}
            title={
              permissions.canChangeStatus
                ? `Estado: ${statusCfg.label} (clic para cambiar al siguiente)`
                : `Estado: ${statusCfg.label}`
            }
          >
            <AnimatedIconSwap
              iconKey={card.status}
              icon={<StatusIcon status={card.status} size={11} />}
            />
            <span>{statusCfg.shortLabel}</span>
          </button>
        </div>

        <span
          className="card-platform-badge"
          title={`${platformLabel} · ${card.format}`}
        >
          <PlatformIcon slug={card.platform} size={11} />
          <span>{compact ? card.format : `${platformLabel} · ${card.format}`}</span>
        </span>
      </div>

      <h3 className="card-title">{card.title}</h3>

      <div className="card-footer-row">
        <div className="card-author" title={`Creada por ${card.created_by_username}`}>
          <span
            className="avatar-circle sm"
            style={{
              background: creatorColor,
              color: creatorColor === '#751D49' ? '#FDF2F7' : '#100916',
            }}
          >
            {getInitials(card.created_by_username)}
          </span>
          <span className="card-author-name">{card.created_by_username}</span>
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
          {showDateBadge && (
            <span className="kanban-card-date">
              <Calendar size={10} />
              {formatShortDateES(card.scheduled_date)}
            </span>
          )}
          {card.reference_url && (
            <span className="card-ref-dot" title="Tiene video de referencia enlazado">
              <PlayCircle size={10} />
              Ref
            </span>
          )}
          {card.drive_url && (
            <span className="card-drive-dot" title="Tiene carpeta de Drive enlazada">
              <FolderOpen size={10} />
              Drive
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

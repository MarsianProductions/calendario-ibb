import { memo, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  STATUS_CONFIG,
  STATUS_ORDER,
  type CardStatus,
  type ContentCard,
  type PermissionSet,
  type SocialPlatform,
  type TeamUser,
} from '../types';
import { firePublishedConfetti, prefersReducedMotion } from '../lib/animations';
import { PopNumber } from './PopNumber';
import { StatusIcon } from './Icons';
import { ContentCardTile } from './ContentCardTile';

interface KanbanBoardProps {
  cards: ContentCard[];
  platformMap: Map<string, SocialPlatform>;
  userMap: Map<string, TeamUser>;
  permissions: PermissionSet;
  lastMovedCardId: string | null;
  onOpenCard: (card: ContentCard) => void;
  onQuickStatusChange: (card: ContentCard, nextStatus: CardStatus) => void;
}

export const KanbanBoard = memo(function KanbanBoard({
  cards,
  platformMap,
  userMap,
  permissions,
  lastMovedCardId,
  onOpenCard,
  onQuickStatusChange,
}: KanbanBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [dragOverCol, setDragOverCol] = useState<CardStatus | null>(null);
  const [draggingCard, setDraggingCard] = useState<ContentCard | null>(null);

  useEffect(() => {
    const board = boardRef.current;
    if (!board || prefersReducedMotion()) return;
    const cols = board.querySelectorAll('.kanban-col');
    if (cols.length === 0) return;

    const tween = gsap.fromTo(
      cols,
      { opacity: 0, y: 14, force3D: true },
      {
        opacity: 1,
        y: 0,
        duration: 0.36,
        stagger: 0.05,
        ease: 'power3.out',
        clearProps: 'opacity,transform',
      }
    );
    return () => {
      tween.progress(1).kill();
    };
  }, []);

  const handleDropOnColumn = (e: React.DragEvent, targetStatus: CardStatus) => {
    e.preventDefault();
    setDragOverCol(null);
    if (!permissions.canChangeStatus) return;

    const cardId = e.dataTransfer.getData('text/plain') || draggingCard?.id;
    const found = cards.find((c) => c.id === cardId) || draggingCard;
    setDraggingCard(null);
    if (!found || found.status === targetStatus) return;

    if (targetStatus === 'publicado') {
      firePublishedConfetti(e.currentTarget as HTMLElement);
    }
    onQuickStatusChange(found, targetStatus);
  };

  return (
    <section ref={boardRef} className="kanban-grid" aria-label="Tablero por estado">
      {STATUS_ORDER.map((status) => {
        const cfg = STATUS_CONFIG[status];
        const colCards = cards
          .filter((c) => c.status === status)
          .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));

        return (
          <div
            key={status}
            className={`kanban-col ${dragOverCol === status ? 'drag-over' : ''}`}
            style={{ ['--col-accent' as string]: cfg.color }}
            onDragOver={(e) => {
              if (!permissions.canChangeStatus) return;
              e.preventDefault();
              if (dragOverCol !== status) setDragOverCol(status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                if (dragOverCol === status) setDragOverCol(null);
              }
            }}
            onDrop={(e) => handleDropOnColumn(e, status)}
          >
            <div className="kanban-col-header">
              <div className="kanban-col-title-wrap">
                <span
                  className="stat-pill-icon"
                  style={{
                    background: cfg.softBg,
                    color: status === 'cancelado' ? '#F2A8C9' : cfg.color,
                  }}
                >
                  <StatusIcon status={status} size={15} />
                </span>
                <h2 className="kanban-col-title">{cfg.label}</h2>
              </div>
              <PopNumber value={colCards.length} className="kanban-col-count" />
            </div>

            <div className="kanban-cards-stack">
              {colCards.length === 0 ? (
                <div className="kanban-empty">
                  {permissions.canChangeStatus
                    ? `Arrastra tarjetas aquí para pasarlas a ${cfg.label}`
                    : `Sin tarjetas en ${cfg.label}`}
                </div>
              ) : (
                colCards.map((card) => (
                  <ContentCardTile
                    key={card.id}
                    card={card}
                    platformObj={platformMap.get(card.platform)}
                    creatorObj={userMap.get(card.created_by_username.toLowerCase())}
                    permissions={permissions}
                    showDateBadge
                    compact={false}
                    justDropped={lastMovedCardId === card.id}
                    onOpenCard={onOpenCard}
                    onQuickStatusChange={onQuickStatusChange}
                    onDragStartCard={setDraggingCard}
                    onDragEndCard={() => {
                      setDraggingCard(null);
                      setDragOverCol(null);
                    }}
                  />
                ))
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
});

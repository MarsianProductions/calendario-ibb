import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight, Move, Plus } from 'lucide-react';
import type {
  CardStatus,
  ContentCard,
  PermissionSet,
  SocialPlatform,
  TeamUser,
} from '../types';
import { buildMonthGrid, formatMonthNameES } from '../lib/dateUtils';
import { prefersReducedMotion } from '../lib/animations';
import { PopNumber } from './PopNumber';
import { ContentCardTile } from './ContentCardTile';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

interface CalendarBoardProps {
  year: number;
  monthIndex: number;
  direction: number;
  cards: ContentCard[];
  platforms: SocialPlatform[];
  users: TeamUser[];
  permissions: PermissionSet;
  lastMovedCardId: string | null;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
  onOpenCard: (card: ContentCard) => void;
  onCreateOnDate: (dateIso: string) => void;
  onQuickStatusChange: (card: ContentCard, nextStatus: CardStatus) => void;
  onMoveCardDate: (card: ContentCard, targetDateIso: string) => void;
}

export function CalendarBoard({
  year,
  monthIndex,
  direction,
  cards,
  platforms,
  users,
  permissions,
  lastMovedCardId,
  onPrevMonth,
  onNextMonth,
  onToday,
  onOpenCard,
  onCreateOnDate,
  onQuickStatusChange,
  onMoveCardDate,
}: CalendarBoardProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [dragOverIso, setDragOverIso] = useState<string | null>(null);
  const [draggingCard, setDraggingCard] = useState<ContentCard | null>(null);

  const cells = useMemo(() => buildMonthGrid(year, monthIndex), [year, monthIndex]);
  const monthLabel = formatMonthNameES(year, monthIndex);

  const cardsByDate = useMemo(() => {
    const map = new Map<string, ContentCard[]>();
    for (const card of cards) {
      const list = map.get(card.scheduled_date) || [];
      list.push(card);
      map.set(card.scheduled_date, list);
    }
    return map;
  }, [cards]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.calendar-cell .day-number',
        { scale: 0.55, opacity: 0, y: 6 },
        {
          scale: 1,
          opacity: 1,
          y: 0,
          duration: 0.42,
          stagger: { amount: 0.24, from: direction < 0 ? 'end' : 'start' },
          ease: 'back.out(2)',
          clearProps: 'transform',
        }
      );

      gsap.fromTo(
        '.calendar-cell .editorial-card',
        { opacity: 0, x: direction === 0 ? 0 : direction * 18, y: 10 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          duration: 0.44,
          stagger: 0.035,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      );
    }, grid);

    return () => ctx.revert();
  }, [year, monthIndex, direction]);

  const handleDropOnCell = (e: React.DragEvent, targetIso: string) => {
    e.preventDefault();
    setDragOverIso(null);
    if (!permissions.canMoveDate) return;

    const cardId = e.dataTransfer.getData('text/plain') || draggingCard?.id;
    const found = cards.find((c) => c.id === cardId) || draggingCard;
    setDraggingCard(null);
    if (!found || found.scheduled_date === targetIso) return;

    onMoveCardDate(found, targetIso);
  };

  return (
    <section className="calendar-panel" aria-label={`Calendario de ${monthLabel} ${year}`}>
      <div className="calendar-toolbar">
        <div className="calendar-month-group">
          <h2 className="calendar-month-heading">
            <span>{monthLabel}</span>
            <PopNumber value={year} className="calendar-year-num" popKey={`${year}-${monthIndex}`} />
          </h2>

          <div className="calendar-nav-btns">
            <button
              id="prev-month-btn"
              type="button"
              className="btn btn-sm btn-icon"
              onClick={onPrevMonth}
              aria-label="Mes anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <button id="today-month-btn" type="button" className="btn btn-sm" onClick={onToday}>
              Hoy
            </button>
            <button
              id="next-month-btn"
              type="button"
              className="btn btn-sm btn-icon"
              onClick={onNextMonth}
              aria-label="Mes siguiente"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="calendar-hint">
          {permissions.canMoveDate && (
            <>
              <Move size={13} color="#5AE3C6" />
              <span>Arrastra cualquier tarjeta a otro día para mover su fecha</span>
            </>
          )}
        </div>
      </div>

      <div className="calendar-weekdays" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <div key={day} className="calendar-weekday">
            {day}
          </div>
        ))}
      </div>

      <div ref={gridRef} className="calendar-grid">
        {cells.map((cell) => {
          const dayCards = cardsByDate.get(cell.iso) || [];
          const isDropTarget = dragOverIso === cell.iso && permissions.canMoveDate;

          return (
            <div
              key={cell.iso}
              className={`calendar-cell ${cell.isCurrentMonth ? '' : 'outside-month'} ${
                cell.isToday ? 'is-today' : ''
              } ${isDropTarget ? 'drag-over' : ''}`}
              data-date={cell.iso}
              onDragOver={(e) => {
                if (!permissions.canMoveDate) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverIso !== cell.iso) setDragOverIso(cell.iso);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  if (dragOverIso === cell.iso) setDragOverIso(null);
                }
              }}
              onDrop={(e) => handleDropOnCell(e, cell.iso)}
            >
              <div className="calendar-cell-header">
                <div className="day-number-wrap">
                  <span className="day-number">{cell.dayNumber}</span>
                  {cell.isToday && <span className="day-today-label">Hoy</span>}
                </div>

                {permissions.canCreateCard && (
                  <button
                    type="button"
                    className="day-add-btn"
                    onClick={() => onCreateOnDate(cell.iso)}
                    title={`Añadir tarjeta el ${cell.dayNumber}`}
                    aria-label={`Añadir tarjeta el ${cell.iso}`}
                  >
                    <Plus size={14} strokeWidth={2.5} />
                  </button>
                )}
              </div>

              <div className="calendar-cell-cards">
                {dayCards.map((card) => (
                  <ContentCardTile
                    key={card.id}
                    card={card}
                    platforms={platforms}
                    users={users}
                    permissions={permissions}
                    justDropped={lastMovedCardId === card.id}
                    onOpenCard={onOpenCard}
                    onQuickStatusChange={onQuickStatusChange}
                    onDragStartCard={setDraggingCard}
                    onDragEndCard={() => {
                      setDraggingCard(null);
                      setDragOverIso(null);
                    }}
                  />
                ))}

                {isDropTarget && draggingCard?.scheduled_date !== cell.iso && (
                  <div className="drop-hint-slot">Soltar aquí</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

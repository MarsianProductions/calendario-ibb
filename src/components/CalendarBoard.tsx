import { memo, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { CalendarDays, ChevronLeft, ChevronRight, ListFilter, Move, Plus } from 'lucide-react';
import {
  STATUS_CONFIG,
  type CardStatus,
  type ContentCard,
  type PermissionSet,
  type SocialPlatform,
  type TeamUser,
} from '../types';
import {
  buildMonthGrid,
  formatDateISO,
  formatFullDateES,
  formatMonthNameES,
  formatShortDateES,
} from '../lib/dateUtils';
import { prefersReducedMotion } from '../lib/animations';
import { PopNumber } from './PopNumber';
import { ContentCardTile } from './ContentCardTile';

const WEEKDAYS = [
  { full: 'Lun', compact: 'L' },
  { full: 'Mar', compact: 'M' },
  { full: 'Mié', compact: 'X' },
  { full: 'Jue', compact: 'J' },
  { full: 'Vie', compact: 'V' },
  { full: 'Sáb', compact: 'S' },
  { full: 'Dom', compact: 'D' },
];

function useIsPhoneViewport(): boolean {
  const [isPhone, setIsPhone] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 640px)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = (e: MediaQueryListEvent) => setIsPhone(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isPhone;
}

interface CalendarBoardProps {
  year: number;
  monthIndex: number;
  direction: number;
  cards: ContentCard[];
  platformMap: Map<string, SocialPlatform>;
  userMap: Map<string, TeamUser>;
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

export const CalendarBoard = memo(function CalendarBoard({
  year,
  monthIndex,
  direction,
  cards,
  platformMap,
  userMap,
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
  const mobileListRef = useRef<HTMLDivElement>(null);
  const lastAnimatedMonthRef = useRef(`${year}-${monthIndex}`);

  const isPhone = useIsPhoneViewport();
  const [dragOverIso, setDragOverIso] = useState<string | null>(null);
  const [draggingCard, setDraggingCard] = useState<ContentCard | null>(null);
  const [selectedDateIso, setSelectedDateIso] = useState<string>(() => formatDateISO(new Date()));
  const [mobileAgendaTab, setMobileAgendaTab] = useState<'day' | 'month'>('day');

  const cells = useMemo(() => buildMonthGrid(year, monthIndex), [year, monthIndex]);
  const monthLabel = formatMonthNameES(year, monthIndex);
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;

  const cardsByDate = useMemo(() => {
    const map = new Map<string, ContentCard[]>();
    for (const card of cards) {
      const list = map.get(card.scheduled_date) || [];
      list.push(card);
      map.set(card.scheduled_date, list);
    }
    return map;
  }, [cards]);

  const monthCardsSorted = useMemo(
    () =>
      cards
        .filter((c) => c.scheduled_date.startsWith(monthPrefix))
        .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date)),
    [cards, monthPrefix]
  );

  // Asegurar que la fecha seleccionada en vista móvil pertenezca al mes visible
  const activeSelectedIso = useMemo(() => {
    if (selectedDateIso.startsWith(monthPrefix)) return selectedDateIso;
    const todayCell = cells.find((c) => c.isToday && c.isCurrentMonth);
    if (todayCell) return todayCell.iso;
    if (monthCardsSorted.length > 0) return monthCardsSorted[0].scheduled_date;
    return `${monthPrefix}01`;
  }, [selectedDateIso, monthPrefix, cells, monthCardsSorted]);

  const selectedDayCards = cardsByDate.get(activeSelectedIso) || [];

  // Animación GPU ligera solo cuando el usuario cambia de mes
  useEffect(() => {
    const monthKey = `${year}-${monthIndex}`;
    if (lastAnimatedMonthRef.current === monthKey) return;
    lastAnimatedMonthRef.current = monthKey;

    const grid = gridRef.current;
    if (!grid || prefersReducedMotion()) return;

    const tween = gsap.fromTo(
      grid,
      { opacity: 0.35, x: direction === 0 ? 0 : direction * 18, force3D: true },
      {
        opacity: 1,
        x: 0,
        duration: 0.28,
        ease: 'power2.out',
        clearProps: 'opacity,transform',
      }
    );

    return () => {
      tween.progress(1).kill();
    };
  }, [year, monthIndex, direction]);

  const handleSelectCell = (dateIso: string) => {
    setSelectedDateIso(dateIso);
    setMobileAgendaTab('day');
    if (isPhone && mobileListRef.current && !prefersReducedMotion()) {
      gsap.fromTo(
        mobileListRef.current,
        { opacity: 0.55, y: 6, force3D: true },
        { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out', clearProps: 'opacity,transform' }
      );
    }
  };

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

  const agendaCards = mobileAgendaTab === 'day' ? selectedDayCards : monthCardsSorted;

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
          <div key={day.full} className="calendar-weekday">
            <span className="weekday-full">{day.full}</span>
            <span className="weekday-compact">{day.compact}</span>
          </div>
        ))}
      </div>

      <div ref={gridRef} className="calendar-grid">
        {cells.map((cell) => {
          const dayCards = cardsByDate.get(cell.iso) || [];
          const pendingCards = dayCards.filter(
            (c) => c.status === 'grabando' || c.status === 'editando'
          );
          const hasPending = pendingCards.length > 0;
          const hasGrabando = pendingCards.some((c) => c.status === 'grabando');
          const hasEditando = pendingCards.some((c) => c.status === 'editando');
          const pendingTone =
            hasGrabando && hasEditando
              ? 'mixed'
              : hasEditando
                ? 'editando'
                : hasGrabando
                  ? 'grabando'
                  : '';

          const isDropTarget = dragOverIso === cell.iso && permissions.canMoveDate;
          const isSelected = activeSelectedIso === cell.iso;

          return (
            <div
              key={cell.iso}
              className={`calendar-cell ${cell.isCurrentMonth ? '' : 'outside-month'} ${
                cell.isToday ? 'is-today' : ''
              } ${isSelected ? 'is-selected' : ''} ${
                dayCards.length > 0 ? 'has-cards' : ''
              } ${hasPending ? `has-pending pending-${pendingTone}` : ''} ${
                isDropTarget ? 'drag-over' : ''
              }`}
              data-date={cell.iso}
              data-has-pending={hasPending ? 'true' : 'false'}
              onClick={() => handleSelectCell(cell.iso)}
              onDragOver={
                !isPhone
                  ? (e) => {
                      if (!permissions.canMoveDate) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverIso !== cell.iso) setDragOverIso(cell.iso);
                    }
                  : undefined
              }
              onDragLeave={
                !isPhone
                  ? (e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        if (dragOverIso === cell.iso) setDragOverIso(null);
                      }
                    }
                  : undefined
              }
              onDrop={!isPhone ? (e) => handleDropOnCell(e, cell.iso) : undefined}
            >
              {isPhone && hasPending && (
                <>
                  <span
                    className={`mobile-pending-glow tone-${pendingTone}`}
                    aria-hidden="true"
                  />
                  <span className="mobile-pending-beacon" aria-hidden="true" />
                </>
              )}

              <div className="calendar-cell-header">
                <div className="day-number-wrap">
                  <span className="day-number">{cell.dayNumber}</span>
                  {!isPhone && cell.isToday && <span className="day-today-label">Hoy</span>}
                </div>

                {!isPhone && permissions.canCreateCard && (
                  <button
                    type="button"
                    className="day-add-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCreateOnDate(cell.iso);
                    }}
                    title={`Añadir tarjeta el ${cell.dayNumber}`}
                    aria-label={`Añadir tarjeta el ${cell.iso}`}
                  >
                    <Plus size={14} strokeWidth={2.5} />
                  </button>
                )}
              </div>

              {/* Solo escritorio y tablet: tarjetas dentro del cuadro */}
              {!isPhone && (
                <div className="calendar-cell-cards">
                  {dayCards.map((card) => (
                    <ContentCardTile
                      key={card.id}
                      card={card}
                      platformObj={platformMap.get(card.platform)}
                      creatorObj={userMap.get(card.created_by_username.toLowerCase())}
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
              )}

              {/* Solo teléfono: indicadores de color dentro del cuadro compacto */}
              {isPhone && dayCards.length > 0 && (
                <div className="mobile-cell-indicators" aria-hidden="true">
                  {dayCards.slice(0, 3).map((card) => {
                    const isCardPending =
                      card.status === 'grabando' || card.status === 'editando';
                    return (
                      <span
                        key={card.id}
                        className={`mobile-cell-bar ${isCardPending ? 'is-pending' : ''}`}
                        style={{
                          background: STATUS_CONFIG[card.status].color,
                          color: STATUS_CONFIG[card.status].color,
                        }}
                      />
                    );
                  })}
                  {dayCards.length > 3 && (
                    <span className="mobile-cell-more">+{dayCards.length - 3}</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Panel inferior de tarjetas del día seleccionado (montado solo en teléfono <= 640px) */}
      {isPhone && (
        <div className="mobile-agenda-panel" aria-label="Tarjetas del día seleccionado">
          <div className="mobile-agenda-header">
            <div className="mobile-agenda-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mobileAgendaTab === 'day'}
                className={`mobile-agenda-tab ${mobileAgendaTab === 'day' ? 'active' : ''}`}
                onClick={() => setMobileAgendaTab('day')}
              >
                <CalendarDays size={13} />
                <span>
                  {formatShortDateES(activeSelectedIso)} ({selectedDayCards.length})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileAgendaTab === 'month'}
                className={`mobile-agenda-tab ${mobileAgendaTab === 'month' ? 'active' : ''}`}
                onClick={() => setMobileAgendaTab('month')}
              >
                <ListFilter size={13} />
                <span>Todo el mes ({monthCardsSorted.length})</span>
              </button>
            </div>

            {permissions.canCreateCard && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onCreateOnDate(activeSelectedIso)}
              >
                <Plus size={14} strokeWidth={2.5} />
                <span>Añadir</span>
              </button>
            )}
          </div>

          <div ref={mobileListRef} className="mobile-agenda-body">
            <div className="mobile-agenda-date-caption">
              {mobileAgendaTab === 'day'
                ? formatFullDateES(activeSelectedIso)
                : `Todas las publicaciones de ${monthLabel} ${year}`}
            </div>

            {agendaCards.length === 0 ? (
              <div className="mobile-agenda-empty">
                {mobileAgendaTab === 'day'
                  ? 'No hay publicaciones programadas para este día. Toca otro día con marcador de color o añade una nueva.'
                  : 'No hay publicaciones en este mes con los filtros actuales.'}
              </div>
            ) : (
              <div className="mobile-agenda-cards">
                {agendaCards.map((card) => (
                  <ContentCardTile
                    key={card.id}
                    card={card}
                    platformObj={platformMap.get(card.platform)}
                    creatorObj={userMap.get(card.created_by_username.toLowerCase())}
                    permissions={permissions}
                    showDateBadge={mobileAgendaTab === 'month'}
                    compact={false}
                    justDropped={lastMovedCardId === card.id}
                    onOpenCard={onOpenCard}
                    onQuickStatusChange={onQuickStatusChange}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
});

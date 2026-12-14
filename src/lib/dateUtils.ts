export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatShortDateES(iso: string): string {
  const d = parseDateISO(iso);
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
  }).format(d);
}

export function formatFullDateES(iso: string): string {
  const d = parseDateISO(iso);
  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatMonthNameES(year: number, monthIndex: number): string {
  const d = new Date(year, monthIndex, 1);
  return new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(d);
}

export function formatRelativeTimeES(isoTimestamp: string): string {
  const now = Date.now();
  const then = new Date(isoTimestamp).getTime();
  const diffSec = Math.max(0, Math.floor((now - then) / 1000));

  if (diffSec < 45) return 'hace un momento';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `hace ${diffHr} h`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `hace ${diffDays} d`;

  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(isoTimestamp));
}

export interface CalendarCellDay {
  iso: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  weekdayShort: string;
}

const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function buildMonthGrid(year: number, monthIndex: number): CalendarCellDay[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Monday-first week: Mon=0 ... Sun=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const todayIso = formatDateISO(new Date());

  const cells: CalendarCellDay[] = [];
  for (let i = 0; i < totalSlots; i++) {
    const cellDate = new Date(year, monthIndex, 1 - startOffset + i);
    const iso = formatDateISO(cellDate);
    cells.push({
      iso,
      dayNumber: cellDate.getDate(),
      isCurrentMonth: cellDate.getMonth() === monthIndex,
      isToday: iso === todayIso,
      weekdayShort: WEEKDAY_SHORT[cellDate.getDay()],
    });
  }
  return cells;
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

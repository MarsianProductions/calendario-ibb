import { memo } from 'react';
import { Search, X } from 'lucide-react';
import {
  STATUS_CONFIG,
  STATUS_ORDER,
  type CardStatus,
  type ContentCard,
  type SocialPlatform,
} from '../types';
import { PopNumber } from './PopNumber';
import { PlatformIcon, StatusIcon } from './Icons';

interface StatsStripProps {
  cardsInScope: ContentCard[];
  platforms: SocialPlatform[];
  activeStatusFilter: CardStatus | 'all';
  activePlatformFilter: string;
  searchQuery: string;
  onStatusFilter: (status: CardStatus | 'all') => void;
  onPlatformFilter: (slug: string) => void;
  onSearchChange: (q: string) => void;
}

export const StatsStrip = memo(function StatsStrip({
  cardsInScope,
  platforms,
  activeStatusFilter,
  activePlatformFilter,
  searchQuery,
  onStatusFilter,
  onPlatformFilter,
  onSearchChange,
}: StatsStripProps) {
  const counts: Record<CardStatus, number> = {
    grabando: 0,
    editando: 0,
    publicado: 0,
    cancelado: 0,
  };

  for (const c of cardsInScope) {
    counts[c.status] = (counts[c.status] || 0) + 1;
  }

  const activePlatforms = platforms.filter((p) => p.is_active);

  return (
    <section className="controls-strip" aria-label="Resumen de estados y filtros">
      <div className="stats-pills-row">
        {STATUS_ORDER.map((status) => {
          const cfg = STATUS_CONFIG[status];
          const isSelected = activeStatusFilter === status;
          return (
            <button
              key={status}
              id={`filter-status-${status}`}
              type="button"
              className={`stat-pill ${isSelected ? 'active' : ''}`}
              style={{ ['--pill-color' as string]: cfg.color }}
              onClick={() => onStatusFilter(isSelected ? 'all' : status)}
              title={`Filtrar por ${cfg.label}`}
            >
              <span
                className="stat-pill-icon"
                style={{
                  background: cfg.softBg,
                  color: status === 'cancelado' ? '#F2A8C9' : cfg.color,
                }}
              >
                <StatusIcon status={status} size={15} />
              </span>
              <span className="stat-pill-label">{cfg.label}</span>
              <PopNumber value={counts[status]} className="stat-pill-count" />
            </button>
          );
        })}
      </div>

      <div className="filters-right">
        {activePlatforms.length > 0 && (
          <div className="platform-pills" role="group" aria-label="Filtrar por red social">
            {activePlatforms.length > 1 && (
              <button
                type="button"
                className={`platform-chip ${activePlatformFilter === 'all' ? 'active' : ''}`}
                onClick={() => onPlatformFilter('all')}
              >
                Todas
              </button>
            )}
            {activePlatforms.map((plat) => (
              <button
                key={plat.id}
                type="button"
                className={`platform-chip ${
                  activePlatformFilter === plat.slug ||
                  (activePlatforms.length === 1 && activePlatformFilter === 'all')
                    ? 'active'
                    : ''
                }`}
                onClick={() =>
                  activePlatforms.length > 1
                    ? onPlatformFilter(activePlatformFilter === plat.slug ? 'all' : plat.slug)
                    : undefined
                }
              >
                <PlatformIcon slug={plat.slug} size={13} />
                <span>{plat.name}</span>
              </button>
            ))}
          </div>
        )}

        <div className="search-box">
          <Search size={14} className="search-box-icon" />
          <input
            id="calendar-search-input"
            type="text"
            placeholder="Buscar video, post o autor..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Buscar tarjetas"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onSearchChange('')}
              aria-label="Limpiar búsqueda"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
});

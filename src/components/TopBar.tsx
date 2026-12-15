import { memo } from 'react';
import {
  Award,
  CalendarDays,
  Columns3,
  Crown,
  Database,
  LogOut,
  Plus,
  Settings2,
  Shield,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  getInitials,
  ROLE_LABELS,
  type ActiveProfile,
  type PermissionSet,
  type StorageMode,
} from '../types';
import { BrandLogoSvg } from './Icons';

export type ViewMode = 'calendar' | 'kanban';

interface TopBarProps {
  profile: ActiveProfile;
  permissions: PermissionSet;
  viewMode: ViewMode;
  storageMode: StorageMode;
  onChangeView: (mode: ViewMode) => void;
  onNewCard: () => void;
  onOpenAdmin: (initialTab?: 'users' | 'platforms' | 'supabase') => void;
  onLogout: () => void;
}

export const TopBar = memo(function TopBar({
  profile,
  permissions,
  viewMode,
  storageMode,
  onChangeView,
  onNewCard,
  onOpenAdmin,
  onLogout,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar-brand">
        <div className="brand-mark">
          <BrandLogoSvg size={24} />
        </div>
        <div className="topbar-brand-text">
          <h1 className="topbar-brand-title">Calendario IBB</h1>
          <div className="topbar-brand-sub">
            <span className="topbar-brand-tagline">Contenido &amp; Redes</span>
            {storageMode === 'supabase' ? (
              <span className="sync-pill live" title="Sincronizado en tiempo real">
                <span className="sync-dot" />
                <span>En vivo</span>
              </span>
            ) : permissions.canManageSystem ? (
              <button
                type="button"
                className="sync-pill local"
                onClick={() => onOpenAdmin('supabase')}
                title="Falta ejecutar schema.sql en tu proyecto de Supabase"
              >
                <Database size={11} />
                <span>Local · SQL</span>
              </button>
            ) : (
              <span className="sync-pill">
                <span className="sync-dot" />
                <span>Local</span>
              </span>
            )}
          </div>
        </div>
      </div>

      <nav className="view-switcher topbar-views" aria-label="Cambiar vista">
        <button
          id="view-calendar-btn"
          type="button"
          className={`view-tab ${viewMode === 'calendar' ? 'active' : ''}`}
          onClick={() => onChangeView('calendar')}
        >
          <CalendarDays size={15} />
          <span>Calendario</span>
        </button>
        <button
          id="view-kanban-btn"
          type="button"
          className={`view-tab ${viewMode === 'kanban' ? 'active' : ''}`}
          onClick={() => onChangeView('kanban')}
        >
          <Columns3 size={15} />
          <span>Tablero</span>
        </button>
      </nav>

      <div className="topbar-actions">
        {permissions.canCreateCard && (
          <button
            id="create-card-topbar-btn"
            type="button"
            className="btn btn-primary topbar-action-btn"
            onClick={onNewCard}
          >
            <Plus size={16} strokeWidth={2.5} />
            <span className="btn-label-full">Nueva tarjeta</span>
            <span className="btn-label-short">Nueva</span>
          </button>
        )}

        {permissions.canManageUsers && (
          <button
            id="open-admin-panel-btn"
            type="button"
            className="btn topbar-action-btn"
            onClick={() => onOpenAdmin('users')}
          >
            <Settings2 size={15} />
            <span className="btn-label-full">Equipo y redes</span>
            <span className="btn-label-short">Equipo</span>
          </button>
        )}
      </div>

      <div className="topbar-user">
        <div className="user-badge-pill" title={`Conectado como ${profile.username}`}>
          <div
            className="avatar-circle"
            style={{
              background: profile.avatar_color,
              color: profile.avatar_color === '#751D49' ? '#FDF2F7' : '#100916',
            }}
          >
            {getInitials(profile.username)}
          </div>
          <div className="user-badge-meta">
            <span className="user-badge-name">{profile.username}</span>
            <span className={`role-chip ${profile.role}`}>
              {profile.role === 'admin' && <Crown size={10} />}
              {profile.role === 'producer' && <Award size={10} />}
              {profile.role === 'editor' && <UserCheck size={10} />}
              {profile.role === 'visitor' && <Sparkles size={10} />}
              {ROLE_LABELS[profile.role]}
            </span>
          </div>
        </div>

        <button
          id="logout-btn"
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={onLogout}
          title="Cambiar de perfil"
          aria-label="Cambiar de perfil"
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
});

export function RoleNoticeBanner({
  profile,
  permissions,
  storageMode,
  onOpenSql,
}: {
  profile: ActiveProfile;
  permissions: PermissionSet;
  storageMode: StorageMode;
  onOpenSql: () => void;
}) {
  if (profile.role === 'visitor') {
    return (
      <div className="role-notice-bar" role="status">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <Shield size={15} color="#A6B594" style={{ flexShrink: 0 }} />
          <span>
            Estás navegando como <strong>Bichito Invasor</strong> (Visitante · solo lectura).
            Puedes abrir cualquier tarjeta, revisar guiones, enlaces de Drive e historial.
          </span>
        </span>
      </div>
    );
  }

  if (storageMode === 'local' && permissions.canManageSystem) {
    return (
      <div className="role-notice-bar sql-warn" role="status">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <Database size={15} color="#F2A8C9" style={{ flexShrink: 0 }} />
          <span>
            Supabase está conectado, pero aún faltan las tablas en tu base de datos. Ejecuta el
            script SQL para activar la sincronización en vivo para todo el equipo.
          </span>
        </span>
        <button type="button" className="btn btn-sm btn-wine" onClick={onOpenSql}>
          Ver y copiar SQL
        </button>
      </div>
    );
  }

  return null;
}

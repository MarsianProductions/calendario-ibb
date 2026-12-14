import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  getPermissions,
  ROLE_LABELS,
  STATUS_CONFIG,
  VISITOR_PROFILE,
  type ActiveProfile,
  type CardActivity,
  type CardStatus,
  type ContentCard,
  type SocialPlatform,
  type StorageMode,
  type TeamRole,
  type TeamUser,
} from './types';
import {
  bootstrapData,
  createCardRecord,
  createPlatformRecord,
  createUserRecord,
  deleteCardRecord,
  deleteUserRecord,
  togglePlatformRecord,
  updateCardRecord,
  updateUserRoleRecord,
  type CreateCardInput,
} from './lib/repository';
import { supabase } from './lib/supabase';
import { formatDateISO, formatShortDateES } from './lib/dateUtils';
import { prefersReducedMotion } from './lib/animations';
import { LoginGate } from './components/LoginGate';
import { WelcomeSequence } from './components/WelcomeSequence';
import { RoleNoticeBanner, TopBar, type ViewMode } from './components/TopBar';
import { StatsStrip } from './components/StatsStrip';
import { CalendarBoard } from './components/CalendarBoard';
import { KanbanBoard } from './components/KanbanBoard';
import { CardModal } from './components/CardModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import {
  SuccessCheckOverlay,
  type SuccessToastPayload,
} from './components/SuccessCheckOverlay';

const SESSION_STORAGE_KEY = 'calendario_ibb_session_username_v1';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [supabaseError, setSupabaseError] = useState<string | undefined>();

  const [users, setUsers] = useState<TeamUser[]>([]);
  const [platforms, setPlatforms] = useState<SocialPlatform[]>([]);
  const [cards, setCards] = useState<ContentCard[]>([]);
  const [activities, setActivities] = useState<CardActivity[]>([]);

  const [profile, setProfile] = useState<ActiveProfile | null>(null);
  const [welcomeProfile, setWelcomeProfile] = useState<ActiveProfile | null>(null);
  const [entranceRunId, setEntranceRunId] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('calendar');
  const appShellRef = useRef<HTMLDivElement>(null);

  // Mes visible
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth());
  const [monthDirection, setMonthDirection] = useState(0);

  // Filtros
  const [statusFilter, setStatusFilter] = useState<CardStatus | 'all'>('all');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modales
  const [modalState, setModalState] = useState<
    | { open: false }
    | { open: true; mode: 'create'; initialDateIso: string }
    | { open: true; mode: 'view'; cardId: string }
  >({ open: false });

  const [adminPanel, setAdminPanel] = useState<{
    open: boolean;
    tab: 'users' | 'platforms' | 'supabase';
  }>({ open: false, tab: 'users' });

  // Feedback animado GSAP
  const [toast, setToast] = useState<SuccessToastPayload | null>(null);
  const [lastMovedCardId, setLastMovedCardId] = useState<string | null>(null);

  const showSuccess = useCallback((title: string, subtitle?: string) => {
    setToast({ id: Date.now() + Math.random(), title, subtitle });
  }, []);

  const applyBootstrapPayload = useCallback(
    (payload: Awaited<ReturnType<typeof bootstrapData>>, restoreSession: boolean) => {
      setStorageMode(payload.mode);
      setSupabaseError(payload.supabaseError);
      setUsers(payload.users);
      setPlatforms(payload.platforms);
      setCards(payload.cards);
      setActivities(payload.activities);

      if (restoreSession) {
        const savedUsername = localStorage.getItem(SESSION_STORAGE_KEY);
        if (savedUsername) {
          if (savedUsername.toLowerCase() === VISITOR_PROFILE.username.toLowerCase()) {
            setProfile(VISITOR_PROFILE);
          } else {
            const matched = payload.users.find(
              (u) => u.username.toLowerCase() === savedUsername.toLowerCase()
            );
            if (matched) {
              setProfile({
                id: matched.id,
                real_name: matched.real_name,
                username: matched.username,
                role: matched.role,
                avatar_color: matched.avatar_color,
              });
            }
          }
        }
      }
      setLoading(false);
    },
    []
  );

  const loadAll = useCallback(
    async (restoreSession = true) => {
      const payload = await bootstrapData();
      applyBootstrapPayload(payload, restoreSession);
    },
    [applyBootstrapPayload]
  );

  useEffect(() => {
    let active = true;
    bootstrapData().then((payload) => {
      if (active) applyBootstrapPayload(payload, true);
    });
    return () => {
      active = false;
    };
  }, [applyBootstrapPayload]);

  // Coreografía de entrada de toda la app (solo una vez tras la tarjeta de bienvenida; sin revert al finalizar)
  useEffect(() => {
    if (entranceRunId === 0) return;
    const shell = appShellRef.current;
    if (!shell || prefersReducedMotion()) return;

    const topbar = shell.querySelector('.topbar');
    const notice = shell.querySelector('.role-notice-bar');
    const statPills = shell.querySelectorAll('.controls-strip .stat-pill');
    const filtersRight = shell.querySelector('.controls-strip .filters-right');
    const mainPanels = shell.querySelectorAll('.calendar-panel, .kanban-grid');
    const cells = shell.querySelectorAll('.calendar-cell');
    const cardEls = shell.querySelectorAll('.editorial-card');

    const tl = gsap.timeline();

    if (topbar) {
      tl.fromTo(
        topbar,
        { opacity: 0, y: -26, scale: 0.98, filter: 'blur(12px)' },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          duration: 0.52,
          ease: 'power4.out',
          clearProps: 'opacity,filter,transform',
        },
        0
      );
    }

    if (notice) {
      tl.fromTo(
        notice,
        { opacity: 0, y: -12, filter: 'blur(6px)' },
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.42,
          ease: 'power3.out',
          clearProps: 'opacity,filter,transform',
        },
        0.08
      );
    }

    if (statPills.length > 0) {
      tl.fromTo(
        statPills,
        { opacity: 0, y: 18, scale: 0.86, filter: 'blur(6px)' },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          duration: 0.48,
          stagger: 0.055,
          ease: 'back.out(1.8)',
          clearProps: 'opacity,filter,transform',
        },
        0.12
      );
    }

    if (filtersRight) {
      tl.fromTo(
        filtersRight,
        { opacity: 0, x: 16, filter: 'blur(6px)' },
        {
          opacity: 1,
          x: 0,
          filter: 'blur(0px)',
          duration: 0.44,
          ease: 'power3.out',
          clearProps: 'opacity,filter,transform',
        },
        0.2
      );
    }

    if (mainPanels.length > 0) {
      tl.fromTo(
        mainPanels,
        { opacity: 0, y: 32, scale: 0.97, filter: 'blur(12px)' },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          duration: 0.6,
          ease: 'power3.out',
          clearProps: 'opacity,filter,transform',
        },
        0.22
      );
    }

    if (cells.length > 0) {
      tl.fromTo(
        cells,
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.34,
          stagger: { amount: 0.28, from: 'start' },
          ease: 'power2.out',
          clearProps: 'opacity,transform',
        },
        0.3
      );
    }

    if (cardEls.length > 0) {
      tl.fromTo(
        cardEls,
        { opacity: 0, scale: 0.84, y: 14, filter: 'blur(6px)' },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.46,
          stagger: 0.045,
          ease: 'back.out(1.8)',
          clearProps: 'opacity,filter,transform',
        },
        0.42
      );
    }

    return () => {
      tl.progress(1).kill();
    };
  }, [entranceRunId]);

  // Suscripción en tiempo real cuando Supabase está activo
  useEffect(() => {
    if (storageMode !== 'supabase') return;

    const channel = supabase
      .channel('calendario-ibb-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'content_cards' },
        () => {
          void loadAll(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'card_activity' },
        () => {
          void loadAll(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_users' },
        () => {
          void loadAll(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'social_platforms' },
        () => {
          void loadAll(false);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [storageMode, loadAll]);

  const permissions = useMemo(
    () => getPermissions(profile?.role || 'visitor'),
    [profile?.role]
  );

  // Tarjetas del mes visible (para estadísticas en vista calendario) o todas (en tablero)
  const cardsInScope = useMemo(() => {
    if (viewMode === 'kanban') return cards;
    const prefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-`;
    return cards.filter((c) => c.scheduled_date.startsWith(prefix));
  }, [cards, viewMode, currentYear, currentMonth]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cards.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (platformFilter !== 'all' && c.platform !== platformFilter) return false;
      if (q) {
        const hay = `${c.title} ${c.description} ${c.created_by_username} ${c.format}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cards, statusFilter, platformFilter, searchQuery]);

  const handleLogin = (nextProfile: ActiveProfile) => {
    localStorage.setItem(SESSION_STORAGE_KEY, nextProfile.username);
    setWelcomeProfile(nextProfile);
  };

  const handleWelcomeComplete = useCallback(() => {
    setWelcomeProfile((pending) => {
      if (pending) {
        setProfile(pending);
        setEntranceRunId((n) => n + 1);
      }
      return null;
    });
  }, []);

  const handleLogout = () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setProfile(null);
    setWelcomeProfile(null);
    setEntranceRunId(0);
    setModalState({ open: false });
    setAdminPanel({ open: false, tab: 'users' });
  };

  const handlePrevMonth = () => {
    setMonthDirection(-1);
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setMonthDirection(1);
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    const now = new Date();
    setMonthDirection(0);
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
  };

  const handleCreateCard = async (input: CreateCardInput) => {
    if (!profile || !permissions.canCreateCard) return;
    const { card, activity } = await createCardRecord(storageMode, input, profile);
    setCards((prev) => [...prev, card]);
    setActivities((prev) => [activity, ...prev]);
    setLastMovedCardId(card.id);
    window.setTimeout(() => setLastMovedCardId(null), 700);
    showSuccess('Tarjeta creada', `Programada para el ${formatShortDateES(card.scheduled_date)}`);
  };

  const handleUpdateCard = async (card: ContentCard, patch: Partial<CreateCardInput>) => {
    if (
      !profile ||
      (!permissions.canEditContent && !permissions.canChangeStatus && !permissions.canMoveDate)
    ) {
      return;
    }
    const { card: updated, activities: newActs } = await updateCardRecord(
      storageMode,
      card,
      patch,
      profile
    );
    setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    if (newActs.length > 0) {
      setActivities((prev) => [...newActs, ...prev]);
    }

    if (patch.status && patch.status === 'publicado' && card.status !== 'publicado') {
      showSuccess(
        '¡Publicado en redes!',
        `${profile.username} marcó "${updated.title}" como Publicado`
      );
    } else if (patch.scheduled_date && patch.scheduled_date !== card.scheduled_date) {
      setLastMovedCardId(updated.id);
      window.setTimeout(() => setLastMovedCardId(null), 700);
      showSuccess(
        'Fecha actualizada',
        `Movida al ${formatShortDateES(updated.scheduled_date)} por ${profile.username}`
      );
    } else {
      showSuccess('Cambios guardados', `Actualizado por ${profile.username}`);
    }
  };

  const handleQuickStatusChange = async (card: ContentCard, nextStatus: CardStatus) => {
    if (!profile || !permissions.canChangeStatus) return;
    const { card: updated, activities: newActs } = await updateCardRecord(
      storageMode,
      card,
      { status: nextStatus },
      profile
    );
    setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    if (newActs.length > 0) {
      setActivities((prev) => [...newActs, ...prev]);
    }
    if (nextStatus === 'publicado') {
      showSuccess('¡Publicado!', `"${updated.title}" pasó a Publicado`);
    } else {
      showSuccess(`Estado: ${STATUS_CONFIG[nextStatus].label}`, `Por ${profile.username}`);
    }
  };

  const handleMoveCardDate = async (card: ContentCard, targetDateIso: string) => {
    if (!profile || !permissions.canMoveDate) return;
    await handleUpdateCard(card, { scheduled_date: targetDateIso });
  };

  const handleDeleteCard = async (card: ContentCard) => {
    if (!profile || !permissions.canDeleteCard) return;
    await deleteCardRecord(storageMode, card.id);
    setCards((prev) => prev.filter((c) => c.id !== card.id));
    setActivities((prev) => prev.filter((a) => a.card_id !== card.id));
    showSuccess('Tarjeta eliminada', card.title);
  };

  const handleCreateUser = async (input: {
    real_name: string;
    username: string;
    role: TeamRole;
    avatar_color: string;
  }) => {
    if (!permissions.canManageUsers) return;
    const created = await createUserRecord(storageMode, input);
    setUsers((prev) => [...prev, created]);
    showSuccess('Usuario añadido', `${created.real_name} (@${created.username})`);
  };

  const handleUpdateUserRole = async (userId: string, role: TeamRole) => {
    if (!permissions.canManageUsers) return;
    const updated = await updateUserRoleRecord(storageMode, userId, role);
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    showSuccess('Nivel actualizado', `${updated.username} ahora es ${ROLE_LABELS[role]}`);
  };

  const handleDeleteUser = async (userId: string) => {
    if (!permissions.canManageUsers) return;
    await deleteUserRecord(storageMode, userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    showSuccess('Usuario eliminado');
  };

  const handleTogglePlatform = async (platformId: string, isActive: boolean) => {
    if (!permissions.canManagePlatforms) return;
    const updated = await togglePlatformRecord(storageMode, platformId, isActive);
    setPlatforms((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    showSuccess(updated.is_active ? `${updated.name} activada` : `${updated.name} pausada`);
  };

  const handleCreatePlatform = async (input: { name: string; accent_color: string }) => {
    if (!permissions.canManagePlatforms) return;
    const created = await createPlatformRecord(storageMode, input);
    setPlatforms((prev) => [...prev, created]);
    showSuccess('Red social añadida', created.name);
  };

  const handleRetrySupabase = async () => {
    const payload = await bootstrapData();
    setStorageMode(payload.mode);
    setSupabaseError(payload.supabaseError);
    setUsers(payload.users);
    setPlatforms(payload.platforms);
    setCards(payload.cards);
    setActivities(payload.activities);
    if (payload.mode === 'supabase') {
      showSuccess('¡Supabase conectado!', 'Sincronización en vivo activada');
    } else {
      showSuccess('Aún en modo local', 'Verifica que ejecutaste el SQL en Supabase');
    }
  };

  if (loading) {
    return (
      <main className="login-shell">
        <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
          Cargando Calendario IBB...
        </div>
      </main>
    );
  }

  // Pantalla de bienvenida con confetti y tarjeta del usuario (solo al iniciar sesión)
  if (welcomeProfile) {
    return <WelcomeSequence profile={welcomeProfile} onComplete={handleWelcomeComplete} />;
  }

  if (!profile) {
    return (
      <>
        <LoginGate users={users} storageMode={storageMode} onLogin={handleLogin} />
        <SuccessCheckOverlay toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const activeModalCard =
    modalState.open && modalState.mode === 'view'
      ? cards.find((c) => c.id === modalState.cardId) || null
      : null;

  return (
    <div ref={appShellRef} className="app-shell">
      <TopBar
        profile={profile}
        permissions={permissions}
        viewMode={viewMode}
        storageMode={storageMode}
        onChangeView={setViewMode}
        onNewCard={() => {
          const now = new Date();
          const day =
            now.getFullYear() === currentYear && now.getMonth() === currentMonth
              ? now.getDate()
              : 1;
          setModalState({
            open: true,
            mode: 'create',
            initialDateIso: formatDateISO(new Date(currentYear, currentMonth, day)),
          });
        }}
        onOpenAdmin={(tab = 'users') =>
          setAdminPanel({
            open: true,
            tab: tab === 'supabase' && !permissions.canManageSystem ? 'users' : tab,
          })
        }
        onLogout={handleLogout}
      />

      <RoleNoticeBanner
        profile={profile}
        permissions={permissions}
        storageMode={storageMode}
        onOpenSql={() => setAdminPanel({ open: true, tab: 'supabase' })}
      />

      <StatsStrip
        cardsInScope={cardsInScope}
        platforms={platforms}
        activeStatusFilter={statusFilter}
        activePlatformFilter={platformFilter}
        searchQuery={searchQuery}
        onStatusFilter={setStatusFilter}
        onPlatformFilter={setPlatformFilter}
        onSearchChange={setSearchQuery}
      />

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {viewMode === 'calendar' ? (
          <CalendarBoard
            year={currentYear}
            monthIndex={currentMonth}
            direction={monthDirection}
            cards={filteredCards}
            platforms={platforms}
            users={users}
            permissions={permissions}
            lastMovedCardId={lastMovedCardId}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onToday={handleToday}
            onOpenCard={(c) => setModalState({ open: true, mode: 'view', cardId: c.id })}
            onCreateOnDate={(dateIso) =>
              setModalState({ open: true, mode: 'create', initialDateIso: dateIso })
            }
            onQuickStatusChange={handleQuickStatusChange}
            onMoveCardDate={handleMoveCardDate}
          />
        ) : (
          <KanbanBoard
            cards={filteredCards}
            platforms={platforms}
            users={users}
            permissions={permissions}
            lastMovedCardId={lastMovedCardId}
            onOpenCard={(c) => setModalState({ open: true, mode: 'view', cardId: c.id })}
            onQuickStatusChange={handleQuickStatusChange}
          />
        )}
      </main>

      {modalState.open && (modalState.mode === 'create' || activeModalCard) && (
        <CardModal
          mode={modalState.mode}
          card={activeModalCard}
          initialDateIso={
            modalState.mode === 'create'
              ? modalState.initialDateIso
              : activeModalCard?.scheduled_date ||
                `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`
          }
          activities={activities}
          platforms={platforms}
          users={users}
          permissions={permissions}
          onClose={() => setModalState({ open: false })}
          onCreate={handleCreateCard}
          onUpdate={handleUpdateCard}
          onDelete={handleDeleteCard}
        />
      )}

      {adminPanel.open && permissions.canManageUsers && (
        <AdminPanelModal
          initialTab={adminPanel.tab}
          currentProfile={profile}
          permissions={permissions}
          users={users}
          platforms={platforms}
          cards={cards}
          storageMode={storageMode}
          supabaseError={supabaseError}
          onClose={() => setAdminPanel((prev) => ({ ...prev, open: false }))}
          onCreateUser={handleCreateUser}
          onUpdateUserRole={handleUpdateUserRole}
          onDeleteUser={handleDeleteUser}
          onTogglePlatform={handleTogglePlatform}
          onCreatePlatform={handleCreatePlatform}
          onRetrySupabase={handleRetrySupabase}
        />
      )}

      <SuccessCheckOverlay toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

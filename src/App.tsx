import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { LoginGate, type LoginGrant } from './components/LoginGate';
import {
  clearVerifiedSession,
  normalizeIdentity,
  readVerifiedSession,
  saveVerifiedSession,
} from './lib/security';
import { RoleNoticeBanner, TopBar, type ViewMode } from './components/TopBar';
import { StatsStrip } from './components/StatsStrip';
import { CalendarBoard } from './components/CalendarBoard';
import { CardModal } from './components/CardModal';
import {
  SuccessCheckOverlay,
  type SuccessToastPayload,
} from './components/SuccessCheckOverlay';

const WelcomeSequence = lazy(() =>
  import('./components/WelcomeSequence').then((m) => ({ default: m.WelcomeSequence }))
);
const KanbanBoard = lazy(() =>
  import('./components/KanbanBoard').then((m) => ({ default: m.KanbanBoard }))
);
const AdminPanelModal = lazy(() =>
  import('./components/AdminPanelModal').then((m) => ({ default: m.AdminPanelModal }))
);

type BootstrapResult = Awaited<ReturnType<typeof bootstrapData>>;

function toActiveProfile(u: TeamUser): ActiveProfile {
  return {
    id: u.id,
    real_name: u.real_name,
    username: u.username,
    role: u.role,
    avatar_color: u.avatar_color,
  };
}

export default function App() {
  // v1.1: solo se descargan datos si existe una sesión firmada válida (nada antes del login)
  const [initialSession] = useState(() => readVerifiedSession());
  const [loading, setLoading] = useState(() => initialSession !== null);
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
  const lastLocalMutationRef = useRef(0);
  const profileRef = useRef<ActiveProfile | null>(null);
  const pendingProfileRef = useRef<ActiveProfile | null>(null);
  const dataPromiseRef = useRef<Promise<void> | null>(null);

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

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const forceLogout = useCallback(() => {
    clearVerifiedSession();
    pendingProfileRef.current = null;
    profileRef.current = null;
    setProfile(null);
    setWelcomeProfile(null);
    setEntranceRunId(0);
    setModalState({ open: false });
    setAdminPanel({ open: false, tab: 'users' });
  }, []);

  /** Aplica datos y re-valida el perfil activo contra la base (rol, nombre o perfil eliminado). */
  const applyBootstrapPayload = useCallback(
    (payload: BootstrapResult) => {
      setStorageMode(payload.mode);
      setSupabaseError(payload.supabaseError);
      setUsers(payload.users);
      setPlatforms(payload.platforms);
      setCards(payload.cards);
      setActivities(payload.activities);

      const target = pendingProfileRef.current ?? profileRef.current;
      if (target && target.role !== 'visitor') {
        const match = payload.users.find((u) => u.id === target.id);
        if (!match) {
          if (payload.mode === 'supabase') forceLogout();
        } else {
          const fresh = toActiveProfile(match);
          if (pendingProfileRef.current) {
            pendingProfileRef.current = fresh;
          } else if (fresh.role !== target.role || fresh.username !== target.username || fresh.real_name !== target.real_name) {
            setProfile(fresh);
          }
        }
      }
      setLoading(false);
    },
    [forceLogout]
  );

  const loadAll = useCallback(async () => {
    const payload = await bootstrapData();
    applyBootstrapPayload(payload);
  }, [applyBootstrapPayload]);

  // Restaurar sesión firmada: el rol SIEMPRE se toma de la base de datos, nunca del almacenamiento local
  useEffect(() => {
    if (!initialSession) return;
    let active = true;
    bootstrapData().then((payload) => {
      if (!active) return;
      let restored: ActiveProfile | null = null;
      if (initialSession.userId === VISITOR_PROFILE.id) {
        restored = VISITOR_PROFILE;
      } else {
        const match = payload.users.find(
          (u) =>
            u.id === initialSession.userId &&
            normalizeIdentity(u.username) === normalizeIdentity(initialSession.username)
        );
        if (match) restored = toActiveProfile(match);
        else if (payload.mode === 'supabase') clearVerifiedSession();
      }
      profileRef.current = restored;
      setProfile(restored);
      applyBootstrapPayload(payload);
    });
    return () => {
      active = false;
    };
  }, [initialSession, applyBootstrapPayload]);

  // Precargar WelcomeSequence en idle mientras el usuario está en login
  useEffect(() => {
    if (loading || profile || welcomeProfile) return;
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void) => number })
      .requestIdleCallback;
    if (ric) {
      const id = ric(() => {
        void import('./components/WelcomeSequence');
      });
      return () =>
        (window as Window & { cancelIdleCallback?: (h: number) => void }).cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(() => {
      void import('./components/WelcomeSequence');
    }, 500);
    return () => window.clearTimeout(id);
  }, [loading, profile, welcomeProfile]);

  // Coreografía de entrada 100% GPU (transform + opacity, cero filter:blur masivo y cero stagger de 35 celdas)
  useEffect(() => {
    if (entranceRunId === 0) return;
    const shell = appShellRef.current;
    if (!shell || prefersReducedMotion()) return;

    const topbar = shell.querySelector('.topbar');
    const notice = shell.querySelector('.role-notice-bar');
    const statPills = shell.querySelectorAll('.controls-strip .stat-pill');
    const filtersRight = shell.querySelector('.controls-strip .filters-right');
    const mainPanels = shell.querySelectorAll('.calendar-panel, .kanban-grid');
    const cardEls = shell.querySelectorAll('.editorial-card');

    const tl = gsap.timeline();

    if (topbar) {
      tl.fromTo(
        topbar,
        { opacity: 0, y: -22, scale: 0.985, force3D: true },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.44,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
        },
        0
      );
    }

    if (notice) {
      tl.fromTo(
        notice,
        { opacity: 0, y: -10, force3D: true },
        {
          opacity: 1,
          y: 0,
          duration: 0.34,
          ease: 'power2.out',
          clearProps: 'opacity,transform',
        },
        0.07
      );
    }

    if (statPills.length > 0) {
      tl.fromTo(
        statPills,
        { opacity: 0, y: 14, scale: 0.9, force3D: true },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.4,
          stagger: 0.045,
          ease: 'back.out(1.65)',
          clearProps: 'opacity,transform',
        },
        0.1
      );
    }

    if (filtersRight) {
      tl.fromTo(
        filtersRight,
        { opacity: 0, x: 14, force3D: true },
        {
          opacity: 1,
          x: 0,
          duration: 0.38,
          ease: 'power2.out',
          clearProps: 'opacity,transform',
        },
        0.16
      );
    }

    if (mainPanels.length > 0) {
      tl.fromTo(
        mainPanels,
        { opacity: 0, y: 26, scale: 0.98, force3D: true },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.5,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
        },
        0.18
      );
    }

    if (cardEls.length > 0) {
      tl.fromTo(
        cardEls,
        { opacity: 0, scale: 0.9, y: 12, force3D: true },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.38,
          stagger: 0.035,
          ease: 'back.out(1.6)',
          clearProps: 'opacity,transform',
        },
        0.32
      );
    }

    return () => {
      tl.progress(1).kill();
    };
  }, [entranceRunId]);

  // Suscripción en tiempo real con debounce para evitar ráfagas repetidas de recarga
  useEffect(() => {
    if (storageMode !== 'supabase') return;

    let debounceTimer: number | null = null;
    const scheduleReload = () => {
      if (Date.now() - lastLocalMutationRef.current < 1200) return;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void loadAll();
      }, 300);
    };

    const channel = supabase
      .channel('calendario-ibb-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'content_cards' },
        scheduleReload
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'card_activity' },
        scheduleReload
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_users' },
        scheduleReload
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'social_platforms' },
        scheduleReload
      )
      .subscribe();

    return () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      void supabase.removeChannel(channel);
    };
  }, [storageMode, loadAll]);

  const permissions = useMemo(
    () => getPermissions(profile?.role || 'visitor'),
    [profile?.role]
  );

  // Mapas O(1) para evitar búsquedas lineales por cada tarjeta renderizada
  const platformMap = useMemo(() => {
    const map = new Map<string, SocialPlatform>();
    for (const p of platforms) map.set(p.slug, p);
    return map;
  }, [platforms]);

  const userMap = useMemo(() => {
    const map = new Map<string, TeamUser>();
    for (const u of users) map.set(u.username.toLowerCase(), u);
    return map;
  }, [users]);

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

  const handleLogin = useCallback(
    (grant: LoginGrant) => {
      saveVerifiedSession(grant.profile.id, grant.profile.username, grant.commitment);
      pendingProfileRef.current = grant.profile;
      setWelcomeProfile(grant.profile);
      // Los datos se descargan DESPUÉS de verificar el usuario, mientras corre la bienvenida
      dataPromiseRef.current = bootstrapData().then(applyBootstrapPayload);
    },
    [applyBootstrapPayload]
  );

  const handleWelcomeComplete = useCallback(async () => {
    if (!pendingProfileRef.current) return;
    if (dataPromiseRef.current) await dataPromiseRef.current;
    const pending = pendingProfileRef.current;
    pendingProfileRef.current = null;
    setWelcomeProfile(null);
    if (pending) {
      profileRef.current = pending;
      setProfile(pending);
      setEntranceRunId((n) => n + 1);
    }
  }, []);

  const handleLogout = forceLogout;

  const handlePrevMonth = useCallback(() => {
    setMonthDirection(-1);
    setCurrentMonth((m) => {
      if (m === 0) {
        setCurrentYear((y) => y - 1);
        return 11;
      }
      return m - 1;
    });
  }, []);

  const handleNextMonth = useCallback(() => {
    setMonthDirection(1);
    setCurrentMonth((m) => {
      if (m === 11) {
        setCurrentYear((y) => y + 1);
        return 0;
      }
      return m + 1;
    });
  }, []);

  const handleToday = useCallback(() => {
    const now = new Date();
    setMonthDirection(0);
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
  }, []);

  const handleOpenCard = useCallback((c: ContentCard) => {
    setModalState({ open: true, mode: 'view', cardId: c.id });
  }, []);

  const handleCreateOnDate = useCallback((dateIso: string) => {
    setModalState({ open: true, mode: 'create', initialDateIso: dateIso });
  }, []);

  const handleCreateCard = useCallback(
    async (input: CreateCardInput) => {
      if (!profile || !permissions.canCreateCard) return;
      lastLocalMutationRef.current = Date.now();
      const { card, activity } = await createCardRecord(storageMode, input, profile);
      setCards((prev) => [...prev, card]);
      setActivities((prev) => [activity, ...prev]);
      setLastMovedCardId(card.id);
      window.setTimeout(() => setLastMovedCardId(null), 650);
      showSuccess('Tarjeta creada', `Programada para el ${formatShortDateES(card.scheduled_date)}`);
    },
    [profile, permissions.canCreateCard, storageMode, showSuccess]
  );

  const handleUpdateCard = useCallback(
    async (card: ContentCard, patch: Partial<CreateCardInput>) => {
      if (
        !profile ||
        (!permissions.canEditContent && !permissions.canChangeStatus && !permissions.canMoveDate)
      ) {
        return;
      }
      lastLocalMutationRef.current = Date.now();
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
        window.setTimeout(() => setLastMovedCardId(null), 650);
        showSuccess(
          'Fecha actualizada',
          `Movida al ${formatShortDateES(updated.scheduled_date)} por ${profile.username}`
        );
      } else {
        showSuccess('Cambios guardados', `Actualizado por ${profile.username}`);
      }
    },
    [
      profile,
      permissions.canEditContent,
      permissions.canChangeStatus,
      permissions.canMoveDate,
      storageMode,
      showSuccess,
    ]
  );

  const handleQuickStatusChange = useCallback(
    async (card: ContentCard, nextStatus: CardStatus) => {
      if (!profile || !permissions.canChangeStatus) return;
      lastLocalMutationRef.current = Date.now();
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
    },
    [profile, permissions.canChangeStatus, storageMode, showSuccess]
  );

  const handleMoveCardDate = useCallback(
    async (card: ContentCard, targetDateIso: string) => {
      if (!profile || !permissions.canMoveDate) return;
      await handleUpdateCard(card, { scheduled_date: targetDateIso });
    },
    [profile, permissions.canMoveDate, handleUpdateCard]
  );

  const handleDeleteCard = useCallback(
    async (card: ContentCard) => {
      if (!profile || !permissions.canDeleteCard) return;
      lastLocalMutationRef.current = Date.now();
      await deleteCardRecord(storageMode, card.id);
      setCards((prev) => prev.filter((c) => c.id !== card.id));
      setActivities((prev) => prev.filter((a) => a.card_id !== card.id));
      showSuccess('Tarjeta eliminada', card.title);
    },
    [profile, permissions.canDeleteCard, storageMode, showSuccess]
  );

  const handleCreateUser = useCallback(
    async (input: {
      real_name: string;
      username: string;
      role: TeamRole;
      avatar_color: string;
    }) => {
      if (!permissions.canManageUsers) return;
      lastLocalMutationRef.current = Date.now();
      const created = await createUserRecord(storageMode, input);
      setUsers((prev) => [...prev, created]);
      showSuccess('Usuario añadido', `${created.real_name} (@${created.username})`);
    },
    [permissions.canManageUsers, storageMode, showSuccess]
  );

  const handleUpdateUserRole = useCallback(
    async (userId: string, role: TeamRole) => {
      if (!permissions.canManageUsers) return;
      lastLocalMutationRef.current = Date.now();
      const updated = await updateUserRoleRecord(storageMode, userId, role);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      showSuccess('Nivel actualizado', `${updated.username} ahora es ${ROLE_LABELS[role]}`);
    },
    [permissions.canManageUsers, storageMode, showSuccess]
  );

  const handleDeleteUser = useCallback(
    async (userId: string) => {
      if (!permissions.canManageUsers) return;
      lastLocalMutationRef.current = Date.now();
      await deleteUserRecord(storageMode, userId);
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      showSuccess('Usuario eliminado');
    },
    [permissions.canManageUsers, storageMode, showSuccess]
  );

  const handleTogglePlatform = useCallback(
    async (platformId: string, isActive: boolean) => {
      if (!permissions.canManagePlatforms) return;
      lastLocalMutationRef.current = Date.now();
      const updated = await togglePlatformRecord(storageMode, platformId, isActive);
      setPlatforms((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      showSuccess(updated.is_active ? `${updated.name} activada` : `${updated.name} pausada`);
    },
    [permissions.canManagePlatforms, storageMode, showSuccess]
  );

  const handleCreatePlatform = useCallback(
    async (input: { name: string; accent_color: string }) => {
      if (!permissions.canManagePlatforms) return;
      lastLocalMutationRef.current = Date.now();
      const created = await createPlatformRecord(storageMode, input);
      setPlatforms((prev) => [...prev, created]);
      showSuccess('Red social añadida', created.name);
    },
    [permissions.canManagePlatforms, storageMode, showSuccess]
  );

  const handleRetrySupabase = useCallback(async () => {
    const payload = await bootstrapData();
    applyBootstrapPayload(payload);
    if (payload.mode === 'supabase') {
      showSuccess('¡Supabase conectado!', 'Sincronización en vivo activada');
    } else {
      showSuccess('Aún en modo local', 'Verifica que ejecutaste el SQL en Supabase');
    }
  }, [applyBootstrapPayload, showSuccess]);

  const handleDismissToast = useCallback(() => setToast(null), []);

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
    return (
      <Suspense fallback={<main className="login-shell" />}>
        <WelcomeSequence profile={welcomeProfile} onComplete={handleWelcomeComplete} />
      </Suspense>
    );
  }

  if (!profile) {
    return (
      <>
        <LoginGate onLogin={handleLogin} />
        <SuccessCheckOverlay toast={toast} onDismiss={handleDismissToast} />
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
            platformMap={platformMap}
            userMap={userMap}
            permissions={permissions}
            lastMovedCardId={lastMovedCardId}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onToday={handleToday}
            onOpenCard={handleOpenCard}
            onCreateOnDate={handleCreateOnDate}
            onQuickStatusChange={handleQuickStatusChange}
            onMoveCardDate={handleMoveCardDate}
          />
        ) : (
          <Suspense fallback={<div className="calendar-panel" style={{ minHeight: '420px' }} />}>
            <KanbanBoard
              cards={filteredCards}
              platformMap={platformMap}
              userMap={userMap}
              permissions={permissions}
              lastMovedCardId={lastMovedCardId}
              onOpenCard={handleOpenCard}
              onQuickStatusChange={handleQuickStatusChange}
            />
          </Suspense>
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
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      <SuccessCheckOverlay toast={toast} onDismiss={handleDismissToast} />
    </div>
  );
}

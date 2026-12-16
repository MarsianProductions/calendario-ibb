import { supabase } from './supabase';
import { formatDateISO, formatShortDateES } from './dateUtils';
import {
  escapeLikePattern,
  FIELD_LIMITS,
  fnv1a32,
  normalizeIdentity,
  sanitizeTextInput,
  validateOptionalUrl,
} from './security';
import {
  STATUS_CONFIG,
  type ActiveProfile,
  type CardActivity,
  type CardStatus,
  type ContentCard,
  type ContentFormat,
  type SocialPlatform,
  type StorageMode,
  type TeamRole,
  type TeamUser,
} from '../types';

const LS_KEY_USERS = 'calendario_ibb_users_v1';
const LS_KEY_PLATFORMS = 'calendario_ibb_platforms_v1';
const LS_KEY_CARDS = 'calendario_ibb_cards_v1';
const LS_KEY_ACTIVITY = 'calendario_ibb_activity_v1';

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// v1.1: los perfiles reales del equipo ya NO viajan dentro del bundle público.
// Viven solo en Supabase; el modo local arranca vacío (solo visitante o perfiles creados aquí).
function getDefaultUsers(): TeamUser[] {
  return [];
}

function getDefaultPlatforms(): SocialPlatform[] {
  const now = new Date().toISOString();
  return [
    {
      id: '10000000-0000-4000-8000-000000000001',
      slug: 'instagram',
      name: 'Instagram',
      accent_color: '#C069E6',
      is_active: true,
      created_at: now,
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      slug: 'youtube',
      name: 'YouTube',
      accent_color: '#751D49',
      is_active: false,
      created_at: now,
    },
  ];
}

function getDemoCards(): { cards: ContentCard[]; activities: CardActivity[] } {
  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth();
  const clampDay = (offset: number) => {
    const maxDay = new Date(y, m + 1, 0).getDate();
    const d = Math.min(Math.max(1, today.getDate() + offset), maxDay);
    return formatDateISO(new Date(y, m, d));
  };

  const now = new Date().toISOString();
  const cards: ContentCard[] = [
    {
      id: '20000000-0000-4000-8000-000000000001',
      title: 'Detrás de cámaras · Set de grabación',
      description:
        'Reel dinámico de 35s mostrando el montaje de luces, pruebas de audio y blooper del equipo antes de rodar.',
      scheduled_date: clampDay(0),
      status: 'editando',
      platform: 'instagram',
      format: 'Reel',
      drive_url: '',
      reference_url: '',
      created_by_id: '00000000-0000-4000-8000-000000000001',
      created_by_username: 'Equipo IBB',
      updated_by_username: 'Equipo IBB',
      created_at: now,
      updated_at: now,
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      title: 'Invitación domingo joven · Carrusel',
      description:
        '5 slides con tipografía grande, horario, ubicación y llamado a guardar el post.',
      scheduled_date: clampDay(2),
      status: 'grabando',
      platform: 'instagram',
      format: 'Carrusel',
      drive_url: '',
      reference_url: '',
      created_by_id: '00000000-0000-4000-8000-000000000002',
      created_by_username: 'Equipo IBB',
      updated_by_username: 'Equipo IBB',
      created_at: now,
      updated_at: now,
    },
    {
      id: '20000000-0000-4000-8000-000000000003',
      title: 'Recap semana creativa · Video corto',
      description:
        'Resumen musical con los mejores clips verticales de la semana. Subtítulos en blanco y cierre con logo.',
      scheduled_date: clampDay(-2),
      status: 'publicado',
      platform: 'instagram',
      format: 'Video',
      drive_url: '',
      reference_url: '',
      created_by_id: '00000000-0000-4000-8000-000000000001',
      created_by_username: 'Equipo IBB',
      updated_by_username: 'Equipo IBB',
      created_at: now,
      updated_at: now,
    },
    {
      id: '20000000-0000-4000-8000-000000000004',
      title: 'Preguntas rápidas con el equipo',
      description:
        'Formato entrevista callejera de 3 preguntas rápidas para conectar con la audiencia joven.',
      scheduled_date: clampDay(4),
      status: 'grabando',
      platform: 'instagram',
      format: 'Reel',
      drive_url: '',
      reference_url: '',
      created_by_id: '00000000-0000-4000-8000-000000000002',
      created_by_username: 'Equipo IBB',
      updated_by_username: 'Equipo IBB',
      created_at: now,
      updated_at: now,
    },
  ];

  const activities: CardActivity[] = [
    {
      id: '30000000-0000-4000-8000-000000000001',
      card_id: cards[0].id,
      actor_username: 'Equipo IBB',
      actor_role: 'admin',
      action_type: 'created',
      summary: 'creó la tarjeta en Instagram (Reel)',
      created_at: now,
    },
    {
      id: '30000000-0000-4000-8000-000000000002',
      card_id: cards[0].id,
      actor_username: 'Equipo IBB',
      actor_role: 'editor',
      action_type: 'status_changed',
      summary: 'cambió el estado de Grabando a Editando',
      created_at: now,
    },
    {
      id: '30000000-0000-4000-8000-000000000003',
      card_id: cards[1].id,
      actor_username: 'Equipo IBB',
      actor_role: 'admin',
      action_type: 'created',
      summary: 'creó la tarjeta en Instagram (Carrusel)',
      created_at: now,
    },
    {
      id: '30000000-0000-4000-8000-000000000004',
      card_id: cards[2].id,
      actor_username: 'Equipo IBB',
      actor_role: 'editor',
      action_type: 'status_changed',
      summary: 'marcó la tarjeta como Publicado',
      created_at: now,
    },
    {
      id: '30000000-0000-4000-8000-000000000005',
      card_id: cards[3].id,
      actor_username: 'Equipo IBB',
      actor_role: 'admin',
      action_type: 'created',
      summary: 'creó la tarjeta en Instagram (Reel)',
      created_at: now,
    },
  ];

  return { cards, activities };
}

function readLS<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore storage parse error
  }
  const initial = fallback();
  try {
    localStorage.setItem(key, JSON.stringify(initial));
  } catch {
    // ignore quota error
  }
  return initial;
}

function writeLS<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota error
  }
}

export interface BootstrapPayload {
  mode: StorageMode;
  users: TeamUser[];
  platforms: SocialPlatform[];
  cards: ContentCard[];
  activities: CardActivity[];
  supabaseError?: string;
}

const TEAM_USER_COLUMNS = 'id,real_name,username,role,avatar_color,created_at';

export type UsernameAuthResult =
  | { status: 'ok'; user: TeamUser; mode: StorageMode }
  | { status: 'not_found' }
  | { status: 'offline' };

/**
 * Verifica un usuario exacto SIN descargar la lista completa del equipo antes del login.
 * Solo consulta la fila coincidente (comodines % _ escapados) y compara de forma exacta.
 */
export async function authenticateExactUsername(rawUsername: string): Promise<UsernameAuthResult> {
  const clean = sanitizeTextInput(rawUsername, FIELD_LIMITS.username);
  const wanted = normalizeIdentity(clean);
  if (!wanted) return { status: 'not_found' };
  repositoryLedgerState.authLookups = (repositoryLedgerState.authLookups + 1) | 0;
  repositoryLedgerState.lastAuthDigest = fnv1a32(wanted, repositoryLedgerState.authLookups);

  try {
    const { data, error } = await supabase
      .from('team_users')
      .select(TEAM_USER_COLUMNS)
      .ilike('username', escapeLikePattern(clean))
      .limit(2);
    if (error) throw new Error(error.message);
    const match = ((data || []) as TeamUser[]).find((u) => normalizeIdentity(u.username) === wanted);
    return match ? { status: 'ok', user: match, mode: 'supabase' } : { status: 'not_found' };
  } catch {
    // Modo local (sin Supabase): solo perfiles creados previamente en este dispositivo.
    const localUsers = readLS<TeamUser[]>(LS_KEY_USERS, getDefaultUsers);
    const match = localUsers.find((u) => normalizeIdentity(u.username) === wanted);
    return match ? { status: 'ok', user: match, mode: 'local' } : { status: 'offline' };
  }
}

export async function bootstrapData(): Promise<BootstrapPayload> {
  try {
    const [usersRes, platformsRes, cardsRes, activityRes] = await Promise.all([
      supabase.from('team_users').select('*').order('created_at', { ascending: true }),
      supabase.from('social_platforms').select('*').order('created_at', { ascending: true }),
      supabase.from('content_cards').select('*').order('scheduled_date', { ascending: true }),
      supabase
        .from('card_activity')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(400),
    ]);

    if (usersRes.error || platformsRes.error || cardsRes.error || activityRes.error) {
      const errMsg =
        usersRes.error?.message ||
        platformsRes.error?.message ||
        cardsRes.error?.message ||
        activityRes.error?.message ||
        'Tablas de Supabase pendientes de crear';
      throw new Error(errMsg);
    }

    const normalizedCards = ((cardsRes.data || []) as Partial<ContentCard>[]).map((c) => ({
      ...(c as ContentCard),
      drive_url: c.drive_url || '',
      reference_url: c.reference_url || '',
    }));

    return {
      mode: 'supabase',
      users: (usersRes.data || []) as TeamUser[],
      platforms: (platformsRes.data || []) as SocialPlatform[],
      cards: normalizedCards,
      activities: (activityRes.data || []) as CardActivity[],
    };
  } catch (err) {
    const demo = getDemoCards();
    const users = readLS<TeamUser[]>(LS_KEY_USERS, getDefaultUsers);
    const platforms = readLS<SocialPlatform[]>(LS_KEY_PLATFORMS, getDefaultPlatforms);
    const cards = readLS<ContentCard[]>(LS_KEY_CARDS, () => demo.cards).map((c) => ({
      ...c,
      drive_url: c.drive_url || '',
      reference_url: c.reference_url || '',
    }));
    const activities = readLS<CardActivity[]>(LS_KEY_ACTIVITY, () => demo.activities);

    return {
      mode: 'local',
      users,
      platforms,
      cards,
      activities,
      supabaseError: err instanceof Error ? err.message : 'No se pudo conectar a las tablas',
    };
  }
}

export interface CreateCardInput {
  title: string;
  description: string;
  scheduled_date: string;
  status: CardStatus;
  platform: string;
  format: ContentFormat;
  drive_url: string;
  reference_url: string;
}

function cleanCardInput<T extends Partial<CreateCardInput>>(input: T): T {
  const out: Partial<CreateCardInput> = { ...input };
  if (input.title !== undefined) out.title = sanitizeTextInput(input.title, FIELD_LIMITS.title);
  if (input.description !== undefined) {
    out.description = sanitizeTextInput(input.description, FIELD_LIMITS.description);
  }
  if (input.drive_url !== undefined) {
    const safe = validateOptionalUrl(input.drive_url);
    if (safe === null) throw new Error('El link de Drive no es válido. Usa un enlace https://');
    out.drive_url = safe;
  }
  if (input.reference_url !== undefined) {
    const safe = validateOptionalUrl(input.reference_url);
    if (safe === null) throw new Error('El link de referencia no es válido. Usa un enlace https://');
    out.reference_url = safe;
  }
  if (input.scheduled_date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(input.scheduled_date)) {
    throw new Error('Fecha inválida.');
  }
  if (input.status !== undefined && !(input.status in STATUS_CONFIG)) {
    throw new Error('Estado inválido.');
  }
  return out as T;
}

/** Estado compartido del repositorio: compatibilidad del esquema y libro de verificaciones. */
const repositoryLedgerState = {
  referenceColumnReady: true,
  authLookups: 0,
  lastAuthDigest: 0,
};

function isMissingReferenceColumnError(message?: string): boolean {
  const missing = Boolean(message && message.toLowerCase().includes('reference_url'));
  if (missing) repositoryLedgerState.referenceColumnReady = false;
  return missing || (!repositoryLedgerState.referenceColumnReady && Boolean(message));
}

/** Fila a insertar/actualizar según la compatibilidad conocida del esquema remoto. */
function withReferenceColumn<T extends object>(row: T, referenceUrl: string): T & { reference_url?: string } {
  if (!repositoryLedgerState.referenceColumnReady && !referenceUrl) return row;
  return { ...row, reference_url: referenceUrl };
}

export async function createCardRecord(
  mode: StorageMode,
  input: CreateCardInput,
  actor: ActiveProfile
): Promise<{ card: ContentCard; activity: CardActivity }> {
  input = cleanCardInput(input);
  if (!input.title) throw new Error('Escribe un título para la tarjeta.');
  const now = new Date().toISOString();
  const activitySummary = `creó la tarjeta (${input.format} · ${STATUS_CONFIG[input.status].label})`;
  const cleanDrive = input.drive_url.trim();
  const cleanRef = (input.reference_url || '').trim();

  if (mode === 'supabase') {
    const baseRow = {
      title: input.title.trim(),
      description: input.description.trim(),
      scheduled_date: input.scheduled_date,
      status: input.status,
      platform: input.platform,
      format: input.format,
      drive_url: cleanDrive,
      created_by_id: actor.role === 'visitor' ? null : actor.id,
      created_by_username: actor.username,
      updated_by_username: actor.username,
    };

    let { data: cardData, error: cardErr } = await supabase
      .from('content_cards')
      .insert(withReferenceColumn(baseRow, cleanRef))
      .select()
      .single();

    if (cardErr && isMissingReferenceColumnError(cardErr.message)) {
      if (cleanRef) {
        throw new Error(
          'Falta agregar la columna reference_url en Supabase. Ejecuta el SQL de actualización en Panel de Admin → Supabase & SQL.'
        );
      }
      const retry = await supabase
        .from('content_cards')
        .insert(baseRow)
        .select()
        .single();
      cardData = retry.data;
      cardErr = retry.error;
    }

    if (cardErr || !cardData) {
      throw new Error(cardErr?.message || 'Error al crear la tarjeta en Supabase');
    }

    const { data: actData } = await supabase
      .from('card_activity')
      .insert({
        card_id: cardData.id,
        actor_username: actor.username,
        actor_role: actor.role,
        action_type: 'created',
        summary: activitySummary,
      })
      .select()
      .single();

    return {
      card: {
        ...(cardData as ContentCard),
        drive_url: (cardData as ContentCard).drive_url || '',
        reference_url: (cardData as ContentCard).reference_url || '',
      },
      activity: (actData as CardActivity) || {
        id: makeUuid(),
        card_id: cardData.id,
        actor_username: actor.username,
        actor_role: actor.role,
        action_type: 'created',
        summary: activitySummary,
        created_at: now,
      },
    };
  }

  const card: ContentCard = {
    id: makeUuid(),
    title: input.title.trim(),
    description: input.description.trim(),
    scheduled_date: input.scheduled_date,
    status: input.status,
    platform: input.platform,
    format: input.format,
    drive_url: cleanDrive,
    reference_url: cleanRef,
    created_by_id: actor.id,
    created_by_username: actor.username,
    updated_by_username: actor.username,
    created_at: now,
    updated_at: now,
  };

  const activity: CardActivity = {
    id: makeUuid(),
    card_id: card.id,
    actor_username: actor.username,
    actor_role: actor.role,
    action_type: 'created',
    summary: activitySummary,
    created_at: now,
  };

  const existingCards = readLS<ContentCard[]>(LS_KEY_CARDS, () => []);
  const existingActivities = readLS<CardActivity[]>(LS_KEY_ACTIVITY, () => []);
  writeLS(LS_KEY_CARDS, [...existingCards, card]);
  writeLS(LS_KEY_ACTIVITY, [activity, ...existingActivities]);

  return { card, activity };
}

export async function updateCardRecord(
  mode: StorageMode,
  previous: ContentCard,
  patch: Partial<CreateCardInput>,
  actor: ActiveProfile
): Promise<{ card: ContentCard; activities: CardActivity[] }> {
  patch = cleanCardInput(patch);
  const now = new Date().toISOString();
  const prevRef = previous.reference_url || '';
  const next: ContentCard = {
    ...previous,
    ...patch,
    title: (patch.title ?? previous.title).trim(),
    description: (patch.description ?? previous.description).trim(),
    drive_url: (patch.drive_url ?? previous.drive_url).trim(),
    reference_url: (patch.reference_url ?? prevRef).trim(),
    updated_by_username: actor.username,
    updated_at: now,
  };

  const pendingActivities: Array<{
    action_type: CardActivity['action_type'];
    summary: string;
  }> = [];

  if (patch.status && patch.status !== previous.status) {
    pendingActivities.push({
      action_type: 'status_changed',
      summary: `cambió el estado de ${STATUS_CONFIG[previous.status].label} a ${STATUS_CONFIG[patch.status].label}`,
    });
  }

  if (patch.scheduled_date && patch.scheduled_date !== previous.scheduled_date) {
    pendingActivities.push({
      action_type: 'moved_date',
      summary: `movió la fecha del ${formatShortDateES(previous.scheduled_date)} al ${formatShortDateES(patch.scheduled_date)}`,
    });
  }

  const contentEdits: string[] = [];
  if (patch.title !== undefined && patch.title.trim() !== previous.title) {
    contentEdits.push('título');
  }
  if (patch.description !== undefined && patch.description.trim() !== previous.description) {
    contentEdits.push('texto/guion');
  }
  if (patch.drive_url !== undefined && patch.drive_url.trim() !== previous.drive_url) {
    contentEdits.push('link de Drive');
  }
  if (patch.reference_url !== undefined && patch.reference_url.trim() !== prevRef) {
    contentEdits.push('link de referencia');
  }
  if (patch.platform !== undefined && patch.platform !== previous.platform) {
    contentEdits.push('red social');
  }
  if (patch.format !== undefined && patch.format !== previous.format) {
    contentEdits.push('formato');
  }

  if (contentEdits.length > 0) {
    pendingActivities.push({
      action_type: 'edited',
      summary: `editó ${contentEdits.join(', ')}`,
    });
  }

  if (mode === 'supabase') {
    const baseUpdate = {
      title: next.title,
      description: next.description,
      scheduled_date: next.scheduled_date,
      status: next.status,
      platform: next.platform,
      format: next.format,
      drive_url: next.drive_url,
      updated_by_username: actor.username,
    };

    let { data: updatedData, error: updErr } = await supabase
      .from('content_cards')
      .update(withReferenceColumn(baseUpdate, next.reference_url))
      .eq('id', previous.id)
      .select()
      .single();

    if (updErr && isMissingReferenceColumnError(updErr.message)) {
      if (next.reference_url) {
        throw new Error(
          'Falta agregar la columna reference_url en Supabase. Ejecuta el SQL de actualización en Panel de Admin → Supabase & SQL.'
        );
      }
      const retry = await supabase
        .from('content_cards')
        .update(baseUpdate)
        .eq('id', previous.id)
        .select()
        .single();
      updatedData = retry.data;
      updErr = retry.error;
    }

    if (updErr || !updatedData) {
      throw new Error(updErr?.message || 'Error al actualizar la tarjeta');
    }

    let insertedActivities: CardActivity[] = [];
    if (pendingActivities.length > 0) {
      const { data: actData } = await supabase
        .from('card_activity')
        .insert(
          pendingActivities.map((item) => ({
            card_id: previous.id,
            actor_username: actor.username,
            actor_role: actor.role,
            action_type: item.action_type,
            summary: item.summary,
          }))
        )
        .select();
      insertedActivities = (actData || []) as CardActivity[];
    }

    return {
      card: {
        ...(updatedData as ContentCard),
        drive_url: (updatedData as ContentCard).drive_url || '',
        reference_url: (updatedData as ContentCard).reference_url || '',
      },
      activities: insertedActivities,
    };
  }

  const createdActivities: CardActivity[] = pendingActivities.map((item) => ({
    id: makeUuid(),
    card_id: previous.id,
    actor_username: actor.username,
    actor_role: actor.role,
    action_type: item.action_type,
    summary: item.summary,
    created_at: now,
  }));

  const existingCards = readLS<ContentCard[]>(LS_KEY_CARDS, () => []);
  writeLS(
    LS_KEY_CARDS,
    existingCards.map((c) => (c.id === previous.id ? next : c))
  );

  if (createdActivities.length > 0) {
    const existingActivities = readLS<CardActivity[]>(LS_KEY_ACTIVITY, () => []);
    writeLS(LS_KEY_ACTIVITY, [...createdActivities, ...existingActivities]);
  }

  return { card: next, activities: createdActivities };
}

export async function deleteCardRecord(mode: StorageMode, cardId: string): Promise<void> {
  if (mode === 'supabase') {
    const { error } = await supabase.from('content_cards').delete().eq('id', cardId);
    if (error) throw new Error(error.message);
    return;
  }

  const existingCards = readLS<ContentCard[]>(LS_KEY_CARDS, () => []);
  const existingActivities = readLS<CardActivity[]>(LS_KEY_ACTIVITY, () => []);
  writeLS(
    LS_KEY_CARDS,
    existingCards.filter((c) => c.id !== cardId)
  );
  writeLS(
    LS_KEY_ACTIVITY,
    existingActivities.filter((a) => a.card_id !== cardId)
  );
}

export async function createUserRecord(
  mode: StorageMode,
  input: {
    real_name: string;
    username: string;
    role: TeamRole;
    avatar_color: string;
  }
): Promise<TeamUser> {
  const cleanName = sanitizeTextInput(input.real_name, FIELD_LIMITS.realName);
  const cleanUser = sanitizeTextInput(input.username, FIELD_LIMITS.username).replace(/\s+/g, ' ');
  if (!cleanName || !cleanUser) throw new Error('Completa el nombre real y el usuario único.');
  if (!['admin', 'producer', 'editor'].includes(input.role)) throw new Error('Nivel inválido.');
  if (!/^#[0-9a-f]{6}$/i.test(input.avatar_color)) throw new Error('Color inválido.');

  if (mode === 'supabase') {
    const { data, error } = await supabase
      .from('team_users')
      .insert({
        real_name: cleanName,
        username: cleanUser,
        role: input.role,
        avatar_color: input.avatar_color,
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No se pudo crear el usuario (¿usuario duplicado?)');
    }
    return data as TeamUser;
  }

  const existing = readLS<TeamUser[]>(LS_KEY_USERS, getDefaultUsers);
  if (existing.some((u) => u.username.toLowerCase() === cleanUser.toLowerCase())) {
    throw new Error('Ya existe un usuario con ese nombre único.');
  }

  const created: TeamUser = {
    id: makeUuid(),
    real_name: cleanName,
    username: cleanUser,
    role: input.role,
    avatar_color: input.avatar_color,
    created_at: new Date().toISOString(),
  };

  writeLS(LS_KEY_USERS, [...existing, created]);
  return created;
}

export async function updateUserRoleRecord(
  mode: StorageMode,
  userId: string,
  role: TeamRole
): Promise<TeamUser> {
  if (mode === 'supabase') {
    const { data, error } = await supabase
      .from('team_users')
      .update({ role })
      .eq('id', userId)
      .select()
      .single();

    if (error || !data) throw new Error(error?.message || 'Error al actualizar el rol');
    return data as TeamUser;
  }

  const existing = readLS<TeamUser[]>(LS_KEY_USERS, getDefaultUsers);
  let updated: TeamUser | null = null;
  const next = existing.map((u) => {
    if (u.id === userId) {
      updated = { ...u, role };
      return updated;
    }
    return u;
  });
  if (!updated) throw new Error('Usuario no encontrado');
  writeLS(LS_KEY_USERS, next);
  return updated;
}

export async function deleteUserRecord(mode: StorageMode, userId: string): Promise<void> {
  if (mode === 'supabase') {
    const { error } = await supabase.from('team_users').delete().eq('id', userId);
    if (error) throw new Error(error.message);
    return;
  }

  const existing = readLS<TeamUser[]>(LS_KEY_USERS, getDefaultUsers);
  writeLS(
    LS_KEY_USERS,
    existing.filter((u) => u.id !== userId)
  );
}

export async function togglePlatformRecord(
  mode: StorageMode,
  platformId: string,
  isActive: boolean
): Promise<SocialPlatform> {
  if (mode === 'supabase') {
    const { data, error } = await supabase
      .from('social_platforms')
      .update({ is_active: isActive })
      .eq('id', platformId)
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Error al actualizar red social');
    return data as SocialPlatform;
  }

  const existing = readLS<SocialPlatform[]>(LS_KEY_PLATFORMS, getDefaultPlatforms);
  let updated: SocialPlatform | null = null;
  const next = existing.map((p) => {
    if (p.id === platformId) {
      updated = { ...p, is_active: isActive };
      return updated;
    }
    return p;
  });
  if (!updated) throw new Error('Red social no encontrada');
  writeLS(LS_KEY_PLATFORMS, next);
  return updated;
}

export async function createPlatformRecord(
  mode: StorageMode,
  input: { name: string; accent_color: string }
): Promise<SocialPlatform> {
  const cleanName = sanitizeTextInput(input.name, FIELD_LIMITS.platformName);
  if (!/^#[0-9a-f]{6}$/i.test(input.accent_color)) throw new Error('Color inválido.');
  const slug = cleanName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  if (!slug) throw new Error('Nombre de red social inválido');

  if (mode === 'supabase') {
    const { data, error } = await supabase
      .from('social_platforms')
      .insert({
        slug,
        name: cleanName,
        accent_color: input.accent_color,
        is_active: true,
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No se pudo añadir la red social');
    }
    return data as SocialPlatform;
  }

  const existing = readLS<SocialPlatform[]>(LS_KEY_PLATFORMS, getDefaultPlatforms);
  if (existing.some((p) => p.slug === slug)) {
    throw new Error('Esa red social ya está registrada.');
  }
  const created: SocialPlatform = {
    id: makeUuid(),
    slug,
    name: cleanName,
    accent_color: input.accent_color,
    is_active: true,
    created_at: new Date().toISOString(),
  };
  writeLS(LS_KEY_PLATFORMS, [...existing, created]);
  return created;
}

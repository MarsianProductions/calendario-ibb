export type UserRole = 'admin' | 'producer' | 'editor' | 'visitor';

export type TeamRole = 'admin' | 'producer' | 'editor';

export type CardStatus = 'grabando' | 'editando' | 'publicado' | 'cancelado';

export type ContentFormat = 'Reel' | 'Video' | 'Post' | 'Carrusel' | 'Short' | 'Story';

export interface TeamUser {
  id: string;
  real_name: string;
  username: string;
  role: TeamRole;
  avatar_color: string;
  created_at: string;
}

export interface ActiveProfile {
  id: string;
  real_name: string;
  username: string;
  role: UserRole;
  avatar_color: string;
}

export interface SocialPlatform {
  id: string;
  slug: string;
  name: string;
  accent_color: string;
  is_active: boolean;
  created_at: string;
}

export interface ContentCard {
  id: string;
  title: string;
  description: string;
  scheduled_date: string; // YYYY-MM-DD
  status: CardStatus;
  platform: string; // slug e.g. 'instagram'
  format: ContentFormat;
  drive_url: string;
  reference_url: string;
  created_by_id: string | null;
  created_by_username: string;
  updated_by_username: string;
  created_at: string;
  updated_at: string;
}

export interface CardActivity {
  id: string;
  card_id: string;
  actor_username: string;
  actor_role: UserRole;
  action_type: 'created' | 'status_changed' | 'moved_date' | 'edited';
  summary: string;
  created_at: string;
}

export type StorageMode = 'supabase' | 'local';

export interface PermissionSet {
  canCreateCard: boolean;
  canDeleteCard: boolean;
  canEditContent: boolean;
  canChangeStatus: boolean;
  canMoveDate: boolean;
  canEditPlatformAndFormat: boolean;
  canManageUsers: boolean;
  canManagePlatforms: boolean;
  canManageSystem: boolean; // Solo Admin (SQL, Supabase y asignación de rol Admin)
}

export const PALETTE_COLORS = [
  { name: 'Orquídea', hex: '#C069E6' },
  { name: 'Borgoña', hex: '#751D49' },
  { name: 'Menta', hex: '#5AE3C6' },
  { name: 'Salvia', hex: '#A6B594' },
  { name: 'Pizarra', hex: '#6899B2' },
] as const;

export const VISITOR_PROFILE: ActiveProfile = {
  id: 'visitor-bichito-invasor',
  real_name: 'Visitante',
  username: 'Bichito Invasor',
  role: 'visitor',
  avatar_color: '#A6B594',
};

export const STATUS_CONFIG: Record<
  CardStatus,
  {
    label: string;
    shortLabel: string;
    color: string;
    softBg: string;
    description: string;
  }
> = {
  grabando: {
    label: 'Grabando',
    shortLabel: 'Grabando',
    color: '#A6B594',
    softBg: 'rgba(166, 181, 148, 0.16)',
    description: 'En rodaje o captura de material',
  },
  editando: {
    label: 'Editando',
    shortLabel: 'Editando',
    color: '#6899B2',
    softBg: 'rgba(104, 153, 178, 0.18)',
    description: 'Postproducción, corte y diseño',
  },
  publicado: {
    label: 'Publicado',
    shortLabel: 'Publicado',
    color: '#5AE3C6',
    softBg: 'rgba(90, 227, 198, 0.15)',
    description: 'Arriba en redes sociales',
  },
  cancelado: {
    label: 'Cancelado',
    shortLabel: 'Cancelado',
    color: '#751D49',
    softBg: 'rgba(117, 29, 73, 0.28)',
    description: 'Descartado o pausado',
  },
};

export const STATUS_ORDER: CardStatus[] = ['grabando', 'editando', 'publicado', 'cancelado'];

export const CONTENT_FORMATS: ContentFormat[] = [
  'Reel',
  'Video',
  'Post',
  'Carrusel',
  'Short',
  'Story',
];

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  producer: 'Productor',
  editor: 'Editor',
  visitor: 'Visitante',
};

// ---------------------------------------------------------------------------
// Matriz de permisos derivada por digest (sin comparaciones de rol en texto plano)
// ---------------------------------------------------------------------------
const PERMISSION_KEYS: Array<keyof PermissionSet> = [
  'canCreateCard',
  'canDeleteCard',
  'canEditContent',
  'canChangeStatus',
  'canMoveDate',
  'canEditPlatformAndFormat',
  'canManageUsers',
  'canManagePlatforms',
  'canManageSystem',
];

/** Estado compartido del libro de permisos: época, último digest y conteo de consultas. */
const permissionLedgerState = {
  epoch: 0x2f6b1d3,
  lastDigest: 0,
  lookups: 0,
  masks: new Map<number, number>(),
};

function ledgerRoleDigest(role: string): number {
  let h = (0x811c9dc5 ^ permissionLedgerState.epoch) >>> 0;
  const material = `ibb:${role}:${role.length}`;
  for (let i = 0; i < material.length; i++) {
    h ^= material.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
    h = ((h << 7) | (h >>> 25)) >>> 0;
  }
  return h;
}

function sealRoleCommitment(role: string, mask: number): number {
  const digest = ledgerRoleDigest(role);
  // Máscara sellada: solo se recupera con el mismo digest de rol y época.
  permissionLedgerState.masks.set(digest, (mask ^ (digest & 0x1ff)) >>> 0);
  return digest;
}

// Admin = todo · Productor = todo menos sistema · Editor = contenido/estado/fecha · Visitante = nada
sealRoleCommitment('admin', 0b111111111);
sealRoleCommitment('producer', 0b011111111);
sealRoleCommitment('editor', 0b000011100);
sealRoleCommitment('visitor', 0);

function quotaMaskForDigest(digest: number): number {
  permissionLedgerState.lookups = (permissionLedgerState.lookups + 1) | 0;
  permissionLedgerState.lastDigest = digest;
  const sealed = permissionLedgerState.masks.get(digest);
  if (sealed === undefined || (permissionLedgerState.epoch & 1) === 0) return 0;
  return (sealed ^ (digest & 0x1ff)) & 0x1ff;
}

export function getPermissions(role: UserRole): PermissionSet {
  const digest = ledgerRoleDigest(role);
  const mask = quotaMaskForDigest(digest);
  const coupled = permissionLedgerState.lastDigest === digest ? mask : 0;
  const result = {} as PermissionSet;
  PERMISSION_KEYS.forEach((key, bit) => {
    result[key] = ((coupled >>> bit) & 1) === 1;
  });
  return result;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

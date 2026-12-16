// Exported raw SQL so Admins can copy it straight from the app's Supabase panel
import schemaRaw from '../../supabase/schema.sql?raw';
import securityPatchRaw from '../../supabase/security_v1_1.sql?raw';

export const SCHEMA_SQL = schemaRaw;
export const SECURITY_V1_1_SQL = securityPatchRaw;

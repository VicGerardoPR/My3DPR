import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { AdminRole } from './admin-permissions';

// ── Supabase client with service role (server-side only) ─────────────────────
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Public client for auth operations (uses anon key)
const getAuthClient = () => {
  if (!supabaseUrl || !anonKey || supabaseUrl.includes('your-project')) return null;
  return createClient(supabaseUrl, anonKey);
};

// Admin client for whitelist verification (uses service role)
const getAdminClient = () => {
  if (!supabaseUrl || !serviceRoleKey || supabaseUrl.includes('your-project')) return null;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
};

// ── Auth helpers ─────────────────────────────────────────────────────────────

/**
 * Validates admin credentials against Supabase Auth + admin_whitelist.
 * Fails closed when Supabase Auth is not configured.
 */
export async function validateAdminLogin(
  email: string,
  password: string,
): Promise<{
  success: boolean;
  name?: string;
  role?: AdminRole;
  userId?: string;
  sessionVersion?: number;
  error?: string;
}> {
  const authClient = getAuthClient();
  const adminClient = getAdminClient();

  if (authClient && adminClient) {
    try {
      // 1. Authenticate with Supabase Auth
      const { data, error } = await authClient.auth.signInWithPassword({
        email: email.toLowerCase().trim(),
        password,
      });

      if (error || !data.user) {
        return { success: false, error: 'Email o contraseña incorrectos.' };
      }

      // 2. Verify email is in admin_whitelist (using service role to bypass RLS)
      const { data: whitelist, error: wlError } = await adminClient
        .from('admin_whitelist')
        .select('role, full_name, active, user_id, session_version')
        .eq('email', email.toLowerCase().trim())
        .eq('active', true)
        .single();

      if (wlError || !whitelist || whitelist.user_id !== data.user.id) {
        await authClient.auth.signOut();
        return { success: false, error: 'No tienes acceso al panel administrativo. Contacta al administrador.' };
      }

      await adminClient
        .from('admin_whitelist')
        .update({ last_login_at: new Date().toISOString() })
        .eq('email', email.toLowerCase().trim());
      return {
        success: true,
        name: whitelist.full_name,
        role: whitelist.role as AdminRole,
        userId: data.user.id,
        sessionVersion: whitelist.session_version,
      };
    } catch (err) {
      console.error('Supabase auth error:', err);
      return { success: false, error: 'No fue posible validar la sesión administrativa.' };
    }
  }

  return { success: false, error: 'Autenticación administrativa no configurada.' };
}

// ── Financial Data ──────────────────────────────────────────────────────────

export interface FinancialKPIs {
  salesMonth: number;
  refunds: number;
  shipping: number;
  tax: number;
  ordersTotal: number;
  aov: number;
  ordersActive: number;
  ordersPending: number;
  ordersInProduction: number;
  ready: number;
  review: number;
  customQuotesPending: number;
}
export async function getFinancialKPIs(): Promise<FinancialKPIs> {
  const db = getAdminClient();
  if (!db) throw new Error('Database unavailable');
  const { data, error } = await db.rpc('admin_metrics');
  if (error || !data) throw new Error('Metrics unavailable');
  return data;
}

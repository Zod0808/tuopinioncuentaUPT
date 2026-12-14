import { createClient, User } from '@supabase/supabase-js';
import { EvaluacionData } from '../types';
import { normalizarCarreras, normalizarEvaluaciones } from '../config/universityStructure';
import { MatriculadosEntry } from './reportCalculations';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

if (!supabase && typeof window !== 'undefined') {
  console.warn('[Supabase] VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY no configuradas. La app funcionará solo con almacenamiento local.');
}

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Supabase no está configurado');
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signUp(email: string, password: string) {
  if (!supabase) throw new Error('Supabase no está configurado');
  return supabase.auth.signUp({ email, password });
}

export async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function sendPasswordResetEmail(email: string) {
  if (!supabase) throw new Error('Supabase no está configurado');
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });
}

export async function updatePassword(newPassword: string) {
  if (!supabase) throw new Error('Supabase no está configurado');
  return supabase.auth.updateUser({ password: newPassword });
}

export async function getCurrentUser(): Promise<User | null> {
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export function onAuthStateChange(callback: (user: User | null, event: string) => void) {
  if (!supabase) return () => {};
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    callback(session?.user ?? null, event);
  });
  return () => subscription.unsubscribe();
}

// ─── Data ────────────────────────────────────────────────────────────────────

export async function saveEvaluacionData(ciclo: string, datos: EvaluacionData[]): Promise<boolean> {
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase
    .from('evaluaciones_data')
    .upsert(
      { user_id: user.id, ciclo, datos, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,ciclo' }
    );

  if (error) {
    console.error('Error al guardar en Supabase:', error);
    return false;
  }
  return true;
}

export async function loadEvaluacionData(ciclo: string): Promise<EvaluacionData[] | null> {
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('evaluaciones_data')
    .select('datos')
    .eq('user_id', user.id)
    .eq('ciclo', ciclo)
    .maybeSingle();

  if (error || !data) return null;
  return normalizarEvaluaciones(normalizarCarreras(data.datos as EvaluacionData[]), ciclo);
}

export async function getCiclosDisponibles(): Promise<string[]> {
  if (!supabase) return [];
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('evaluaciones_data')
    .select('ciclo')
    .eq('user_id', user.id)
    .order('ciclo', { ascending: false });

  if (error || !data) return [];
  return data.map((row: { ciclo: string }) => row.ciclo);
}

export async function loadAllCyclesData(): Promise<Record<string, EvaluacionData[]>> {
  if (!supabase) return {};
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return {};

  const { data, error } = await supabase
    .from('evaluaciones_data')
    .select('ciclo, datos')
    .eq('user_id', user.id);

  if (error || !data) return {};

  const result: Record<string, EvaluacionData[]> = {};
  for (const row of data as { ciclo: string; datos: EvaluacionData[] }[]) {
    if (row.datos && row.datos.length > 0) {
      result[row.ciclo] = normalizarEvaluaciones(normalizarCarreras(row.datos), row.ciclo);
    }
  }
  return result;
}

// ─── Public reports (sin autenticación) ──────────────────────────────────────

export async function publishReport(ciclo: string, datos: EvaluacionData[], matriculados: MatriculadosEntry[]): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase
    .from('public_reports')
    .upsert({ ciclo, datos, matriculados, published_at: new Date().toISOString() }, { onConflict: 'ciclo' });
  if (error) { console.error('Error publicando reporte:', error); return false; }
  return true;
}

export async function loadPublicReport(ciclo: string): Promise<{ datos: EvaluacionData[]; matriculados: MatriculadosEntry[] } | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('public_reports')
    .select('datos, matriculados')
    .eq('ciclo', ciclo)
    .maybeSingle();
  if (error || !data) return null;
  return {
    datos: normalizarEvaluaciones(normalizarCarreras(data.datos as EvaluacionData[]), ciclo),
    matriculados: data.matriculados as MatriculadosEntry[],
  };
}

export async function getPublicCiclos(): Promise<string[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('public_reports')
    .select('ciclo')
    .order('ciclo', { ascending: false });
  if (error || !data) return [];
  return data.map((r: { ciclo: string }) => r.ciclo);
}

export async function deleteEvaluacionData(ciclo: string): Promise<boolean> {
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase
    .from('evaluaciones_data')
    .delete()
    .eq('user_id', user.id)
    .eq('ciclo', ciclo);

  if (error) { console.error('Error eliminando evaluaciones:', error); return false; }
  return true;
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Solo se usan las variables PÚBLICAS (URL y anon key). La seguridad real la
// aplican las políticas RLS de la base de datos. Nunca pongas aquí la service_role.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(url && anonKey)

/** Cliente de Supabase, o null si todavía no hay credenciales (modo demo). */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!)
  : null

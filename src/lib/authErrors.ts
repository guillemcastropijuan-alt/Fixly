/** Traduce los mensajes de error de Supabase Auth. */
export function translateAuthError(message: string) {
  if (/invalid login credentials/i.test(message)) return 'Correo o contraseña incorrectos.'
  if (/email not confirmed/i.test(message)) return 'Antes tienes que confirmar tu correo. Revisa tu bandeja de entrada.'
  if (/already registered|already been registered/i.test(message)) return 'Ya existe una cuenta con este correo. Entra con tu contraseña.'
  if (/password should be at least|weak/i.test(message)) return 'La contraseña es demasiado corta o débil. Usa al menos 8 caracteres.'
  if (/rate limit|too many/i.test(message)) return 'Demasiados intentos. Espera un momento y vuelve a probar.'
  if (/fetch|network/i.test(message)) return 'Sin conexión. Revisa internet.'
  return message
}

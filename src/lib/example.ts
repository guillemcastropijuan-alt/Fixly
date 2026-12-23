// Datos de ejemplo: ver Bolty por dentro sin crear una cuenta. Todo lo que se toca
// ahí se queda en este navegador y no se mezcla con los datos reales de nadie.

const FLAG = 'bolty-ejemplo'
const DATA = 'bolty-demo-v1'

/** Se llama una vez al arrancar. El enlace con ?ejemplo entra directamente. */
function start() {
  try {
    const q = new URLSearchParams(location.search)
    // Enlaces de los correos (activar cuenta, contraseña nueva): mandan sobre el ejemplo
    if (location.hash.includes('access_token') || q.has('code')) localStorage.removeItem(FLAG)
    else if (q.has('ejemplo')) {
      fresh()
      localStorage.setItem(FLAG, '1')
      history.replaceState(null, '', '/')
    }
    return localStorage.getItem(FLAG) === '1'
  } catch {
    return false
  }
}

/** Empezar de cero, para que las visitas "de hoy" sean de hoy. */
function fresh() {
  localStorage.removeItem(DATA)
  for (const k of Object.keys(localStorage)) if (/^bolty-sin-guardar-r\d+$/.test(k)) localStorage.removeItem(k)
}

export const isExample = start()

export function enterExample() {
  location.assign('/?ejemplo')
}

export function exitExample(signUp = false) {
  try {
    fresh()
    localStorage.removeItem(FLAG)
  } catch {
    /* sin almacenamiento no hay nada que quitar */
  }
  location.assign(signUp ? '/?registro' : '/')
}

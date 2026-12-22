// Copia en el móvil de lo escrito que aún no ha llegado al servidor. Si se va la
// cobertura o se cierra la app a medias, se recupera al volver a abrir la ficha.

const PREFIX = 'bolty-sin-guardar-'

export function keepUnsaved(id: string, patch: object) {
  try {
    localStorage.setItem(PREFIX + id, JSON.stringify(patch))
  } catch {
    /* sin almacenamiento local: solo queda el guardado normal */
  }
}

export function readUnsaved<T extends object>(id: string): Partial<T> {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + id) ?? '{}') as Partial<T>
  } catch {
    return {}
  }
}

export function dropUnsaved(id: string) {
  try {
    localStorage.removeItem(PREFIX + id)
  } catch {
    /* nada que borrar */
  }
}

/** Al cerrar sesión no deben quedar datos de clientes en el móvil. */
export function clearUnsaved() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k))
  } catch {
    /* nada que borrar */
  }
}

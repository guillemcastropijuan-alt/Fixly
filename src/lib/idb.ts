// Almacén local (IndexedDB) para trabajar sin cobertura: una copia de los datos
// y la cola de cambios que faltan por subir.

const DB_NAME = 'bolty'
let opening: Promise<IDBDatabase> | null = null

function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('snapshot')
      req.result.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true })
    }
    req.onsuccess = () => {
      req.result.onclose = () => (opening = null)
      resolve(req.result)
    }
    req.onerror = () => {
      opening = null
      reject(req.error)
    }
  })
  return opening
}

type Store = 'snapshot' | 'outbox'

export async function idb<T>(store: Store, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode)
    const req = fn(tx.objectStore(store))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = tx.onabort = () => reject(tx.error ?? req.error)
  })
}

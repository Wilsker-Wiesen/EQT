/**
 * Lernstand nur lokal auf dem Gerät (IndexedDB, Ersatz: Arbeitsspeicher). Kein Konto, kein Server.
 */
import type { Stufe } from '../daten/schema'

export interface Einstellungen {
  lernjahr: number
  einheit: string
  /** Schwierigkeit innerhalb des Lernjahrs; fehlt bei alten Einstellungen (dann difficile = alle) */
  stufe?: Stufe
  /** Stimmvariante aus inhalt/stimmen.json */
  stimme: string
}

export type Modus = 'ueben' | 'defi'

export interface Ergebnis {
  beste: number
  max: number
  datum: string
  modus: Modus
}

export type Ergebnisse = Record<string, Ergebnis>

/** Neues Ergebnis übernehmen, wenn es besser ist (bei Gleichstand zählt das Neueste). */
export function merkeErgebnis(alt: Ergebnisse, id: string, neu: Ergebnis): Ergebnisse {
  const bisher = alt[id]
  if (bisher && bisher.beste / bisher.max > neu.beste / neu.max) return alt
  return { ...alt, [id]: neu }
}

const DB = 'eqt'
const STORE = 'kv'
const speicher = new Map<string, unknown>()

function oeffne(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function lade<T>(schluessel: string): Promise<T | undefined> {
  const db = await oeffne()
  if (!db) return speicher.get(schluessel) as T | undefined
  return new Promise((resolve) => {
    const req = db.transaction(STORE).objectStore(STORE).get(schluessel)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => resolve(speicher.get(schluessel) as T | undefined)
  })
}

export async function speichere<T>(schluessel: string, wert: T): Promise<void> {
  speicher.set(schluessel, wert)
  const db = await oeffne()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(wert, schluessel)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

/**
 * Lädt alle Aufgabendateien beim Build (keine Codeänderung für neue Aufgaben nötig).
 */
import einheitenRoh from '../../inhalt/einheiten.json'
import stimmenRoh from '../../inhalt/stimmen.json'
import bilderRoh from '../../inhalt/bilder.json'
import { aufgabeSchema, bildNachweisSchema, einheitenSchema, stimmenSchema, type Aufgabe } from './schema'

const dateien = import.meta.glob('../../inhalt/aufgaben/**/*.json', { eager: true, import: 'default' })

export const einheiten = einheitenSchema.parse(einheitenRoh)
export const stimmen = stimmenSchema.parse(stimmenRoh)
export const bildNachweise = bildNachweisSchema.parse(bilderRoh)

export const alleAufgaben: Aufgabe[] = Object.entries(dateien).flatMap(([pfad, roh]) => {
  const r = aufgabeSchema.safeParse(roh)
  if (!r.success) {
    // Das Prüfskript lässt fehlerhafte Dateien nicht in den Build; im Entwicklungsmodus nur warnen.
    console.warn(`Aufgabe übersprungen: ${pfad}`, r.error.issues)
    return []
  }
  return [r.data]
})

/** Entwürfe nur in der lokalen Vorschau (npm run dev) zeigen. */
export const MIT_ENTWUERFEN = import.meta.env.DEV

export function audioUrl(pfad: string): string {
  return import.meta.env.BASE_URL + pfad
}

export function einheitName(lernjahr: number, id: string): string {
  return einheiten[String(lernjahr) as keyof typeof einheiten]?.find((e) => e.id === id)?.name ?? id
}

export const FORMAT_NAMEN: Record<Aufgabe['format'], string> = {
  qcm: 'Eine Antwort',
  qcm_multi: 'Mehrere Antworten',
  vrai_faux: 'Vrai ou faux',
  zuordnung: 'Zuordnen',
  luecke_auswahl: 'Lücke wählen',
  luecke_eingabe: 'Lücke schreiben',
  stichwort: 'Notieren',
  gemischt: 'Lange Aufgabe',
}

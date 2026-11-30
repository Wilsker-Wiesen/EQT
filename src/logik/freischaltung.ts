/**
 * Freischaltung nach Lernstand: frei ist alles bis einschließlich der eingestellten Einheit
 * und alles aus früheren Lernjahren. Späteres bleibt sichtbar, aber gesperrt («ab Unité …»).
 */
import { NIVEAUS, STUFEN, stufeVon, type Aufgabe, type Einheiten, type Niveau, type Stufe } from '../daten/schema'

export interface Lernstand {
  lernjahr: number
  einheit: string
}

function einheitenListe(einheiten: Einheiten, lernjahr: number) {
  return einheiten[String(lernjahr) as keyof Einheiten] ?? []
}

function position(einheiten: Einheiten, lernjahr: number, einheit: string): number {
  return einheitenListe(einheiten, lernjahr).findIndex((e) => e.id === einheit)
}

/** Unités (u1, u2 …) sind die Stufen, die man einstellt; Plateaus und Modules hängen an ihnen. */
export const istUnite = (id: string) => /^u\d/.test(id)

/**
 * Plateaus und Modules zählen zur vorangehenden Unité (Plateau 1 nach Unité 2 → Unité 2).
 * Unbekannte ids kommen unverändert zurück.
 */
export function hauptEinheit(einheiten: Einheiten, lernjahr: number, einheit: string): string {
  const liste = einheitenListe(einheiten, lernjahr)
  const k = position(einheiten, lernjahr, einheit)
  if (k < 0) return einheit
  for (let i = k; i >= 0; i--) if (istUnite(liste[i].id)) return liste[i].id
  return einheit
}

/** Nur die Unités eines Lernjahrs, zur Auswahl in den Einstellungen. */
export function unites(einheiten: Einheiten, lernjahr: number) {
  return einheitenListe(einheiten, lernjahr).filter((e) => istUnite(e.id))
}

export function istFreigeschaltet(
  aufgabe: Pick<Aufgabe, 'lernjahr' | 'einheit'>,
  stand: Lernstand,
  einheiten: Einheiten,
): boolean {
  if (aufgabe.lernjahr < stand.lernjahr) return true
  if (aufgabe.lernjahr > stand.lernjahr) return false
  const a = position(einheiten, aufgabe.lernjahr, hauptEinheit(einheiten, aufgabe.lernjahr, aufgabe.einheit))
  const s = position(einheiten, stand.lernjahr, hauptEinheit(einheiten, stand.lernjahr, stand.einheit))
  // Unbekannte Einheiten nie freischalten; das Prüfskript lässt sie gar nicht erst durch.
  if (a < 0 || s < 0) return false
  return a <= s
}

/** Text für gesperrte Aufgaben, z. B. «ab Unité 3» oder «ab Lernjahr 4, Unité 1». */
export function freischaltHinweis(
  aufgabe: Pick<Aufgabe, 'lernjahr' | 'einheit'>,
  stand: Lernstand,
  einheiten: Einheiten,
): string | null {
  if (istFreigeschaltet(aufgabe, stand, einheiten)) return null
  const haupt = hauptEinheit(einheiten, aufgabe.lernjahr, aufgabe.einheit)
  const name = einheitenListe(einheiten, aufgabe.lernjahr).find((e) => e.id === haupt)?.name ?? haupt
  return aufgabe.lernjahr === stand.lernjahr ? `ab ${name}` : `ab Lernjahr ${aufgabe.lernjahr}, ${name}`
}

/**
 * Was die App überhaupt zeigt: nie «gesperrt» (Datenstatus), «entwurf» nur in der
 * lokalen Vorschau für die Freigabe, sonst nur «freigegeben».
 */
export function sichtbareAufgaben<T extends Pick<Aufgabe, 'status'>>(
  aufgaben: T[],
  { mitEntwuerfen = false }: { mitEntwuerfen?: boolean } = {},
): T[] {
  return aufgaben.filter((a) => a.status === 'freigegeben' || (mitEntwuerfen && a.status === 'entwurf'))
}

export function niveauRang(n: Niveau): number {
  return NIVEAUS.indexOf(n)
}

/**
 * Auswahl der Lernenden: nur das eingestellte Lernjahr und dort nur Aufgaben bis zur gewählten Stufe
 * (facile: nur leichte, moyen: leichte und mittlere, difficile: alle).
 */
export function fuerLernjahr<T extends Pick<Aufgabe, 'lernjahr' | 'niveau'>>(aufgaben: T[], lernjahr: number, stufe: Stufe): T[] {
  return aufgaben.filter((a) => {
    if (a.lernjahr !== lernjahr) return false
    const s = stufeVon(a)
    return s !== undefined && STUFEN.indexOf(s) <= STUFEN.indexOf(stufe)
  })
}

/** Nur Aufgaben bis zu einem Höchstniveau. */
export function bisNiveau<T extends Pick<Aufgabe, 'niveau'>>(aufgaben: T[], hoechstens: Niveau): T[] {
  return aufgaben.filter((a) => niveauRang(a.niveau) <= niveauRang(hoechstens))
}

/** Buchreihenfolge: Lernjahr, dann Einheit wie in einheiten.json. */
export function sortiereNachBuch<T extends Pick<Aufgabe, 'lernjahr' | 'einheit' | 'id'>>(
  aufgaben: T[],
  einheiten: Einheiten,
): T[] {
  return [...aufgaben].sort(
    (x, y) =>
      x.lernjahr - y.lernjahr ||
      position(einheiten, x.lernjahr, x.einheit) - position(einheiten, y.lernjahr, y.einheit) ||
      x.id.localeCompare(y.id),
  )
}

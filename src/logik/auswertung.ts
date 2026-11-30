/**
 * Auswertung der Antworten je Item. Reine Funktionen, unabhängig von der Oberfläche.
 *
 * Ergebnis je Item: «richtig» (volle Punkte), «fast» (Akzent- oder Tippfehler, 0 Punkte,
 * aber als fast richtig markiert) oder «falsch». Halbe Punkte gibt es nicht.
 */
import { itemTyp, type Aufgabe, type Item } from '../daten/schema'

export type Antwort = number | number[] | string | null

export type Urteil = 'richtig' | 'fast' | 'falsch' | 'leer'

export interface ItemErgebnis {
  urteil: Urteil
  punkte: number
  max: number
}

/** Kleinschreibung, typografische Zeichen vereinheitlichen, Satzzeichen und Mehrfachleerzeichen weg. */
export function normalisiere(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[’`´ʼ]/g, "'")
    .replace(/[«»"“”„]/g, '')
    .replace(/\s*'\s*/g, "'")
    .replace(/[.,;:!?()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Ohne Akzente (é → e, œ → oe, ç → c). */
export function ohneAkzente(s: string): string {
  return s
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

const ZAHLWOERTER: Record<string, number> = {
  zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9,
  dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
  'dix-sept': 17, 'dix-huit': 18, 'dix-neuf': 19, vingt: 20, trente: 30, quarante: 40,
  cinquante: 50, soixante: 60, cent: 100,
}

/** Zahl als Ziffer oder französisches Zahlwort (bis 100 ohne Zusammensetzungen) → Zahl. */
export function alsZahl(s: string): number | null {
  const t = ohneAkzente(normalisiere(s)).replace(/\s*%$/, '').replace(/^(la |le )?(ligne |numero )/, '')
  if (/^\d+([.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'))
  return t in ZAHLWOERTER ? ZAHLWOERTER[t] : null
}

/** Uhrzeit «17h15», «17:15», «5 h 15», «17 heures 15» → Minuten seit Mitternacht (12-h-tolerant). */
export function alsUhrzeit(s: string): number[] | null {
  const t = ohneAkzente(s.toLowerCase()).replace(/heures?/g, 'h').replace(/[\s.]+/g, '')
  const m = /^(\d{1,2})(?:h|:)(\d{2})?$/.exec(t) ?? /^(\d{1,2})h?$/.exec(t)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2] ?? 0)
  if (h > 23 || min > 59) return null
  const werte = [h * 60 + min]
  if (h < 12) werte.push((h + 12) * 60 + min)
  if (h >= 12) werte.push((h - 12) * 60 + min)
  return werte
}

/** Levenshtein-Abstand, für «fast richtig» bei einem Tippfehler. */
function abstand(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

/** Vergleich einer Freitext-Antwort mit der Liste erlaubter Lösungen. */
export function vergleicheText(antwort: string, loesungen: string[], art = 'text'): Urteil {
  const a = normalisiere(antwort)
  if (!a) return 'leer'
  const ls = loesungen.map(normalisiere)
  if (ls.includes(a)) return 'richtig'

  if (art === 'zahl') {
    const z = alsZahl(a)
    if (z !== null && ls.some((l) => alsZahl(l) === z)) return 'richtig'
  }
  if (art === 'uhrzeit') {
    const z = alsUhrzeit(antwort)
    if (z && ls.some((l) => alsUhrzeit(l)?.some((x) => z.includes(x)))) return 'richtig'
  }
  // Artikel davor oder dahinter ist kein Fehler («l'office de tourisme» ↔ «office de tourisme»)
  const ohneArtikel = (s: string) => {
    let t = s
    for (let alt = ''; alt !== t; ) {
      alt = t
      t = t.replace(/^(le |la |les |l'|un |une |des |du |de la |devant |à |a |au |aux )/, '')
    }
    return t
  }
  if (ls.some((l) => ohneArtikel(l) === ohneArtikel(a))) return 'richtig'

  const aa = ohneAkzente(ohneArtikel(a))
  if (ls.some((l) => ohneAkzente(ohneArtikel(l)) === aa)) return 'fast'
  if (aa.length >= 5 && ls.some((l) => abstand(ohneAkzente(ohneArtikel(l)), aa) === 1)) return 'fast'
  return 'falsch'
}

function gleicheMenge(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x))
}

export function bewerteItem(aufgabe: Aufgabe, item: Item, antwort: Antwort): ItemErgebnis {
  const max = item.punkte
  const erg = (urteil: Urteil): ItemErgebnis => ({ urteil, punkte: urteil === 'richtig' ? max : 0, max })
  if (antwort === null || antwort === '' || (Array.isArray(antwort) && antwort.length === 0)) return erg('leer')

  switch (itemTyp(aufgabe, item)) {
    case 'qcm':
    case 'luecke_auswahl':
      return erg(antwort === (item as { loesung: number }).loesung ? 'richtig' : 'falsch')
    case 'qcm_multi': {
      const l = (item as { loesung: number[] }).loesung
      const a = antwort as number[]
      if (gleicheMenge(a, l)) return erg('richtig')
      // genau eine Option daneben: fast richtig (keine Teilpunkte)
      const daneben = a.filter((x) => !l.includes(x)).length + l.filter((x) => !a.includes(x)).length
      return erg(daneben === 1 ? 'fast' : 'falsch')
    }
    case 'vrai_faux':
    case 'zuordnung':
      return erg(antwort === (item as { loesung: string }).loesung ? 'richtig' : 'falsch')
    case 'luecke_eingabe':
      return erg(vergleicheText(String(antwort), (item as { loesungen: string[] }).loesungen))
    case 'stichwort': {
      const it = item as { loesungen: string[]; art: string }
      return erg(vergleicheText(String(antwort), it.loesungen, it.art))
    }
  }
}

export interface Gesamt {
  punkte: number
  max: number
  je: Record<string, ItemErgebnis>
}

export function bewerteAufgabe(aufgabe: Aufgabe, antworten: Record<string, Antwort>): Gesamt {
  const je: Record<string, ItemErgebnis> = {}
  let punkte = 0
  let max = 0
  for (const item of aufgabe.items) {
    const e = bewerteItem(aufgabe, item, antworten[item.id] ?? null)
    je[item.id] = e
    punkte += e.punkte
    max += e.max
  }
  return { punkte, max, je }
}

/** Fundstelle eines Items für eine Stimmvariante: aus `zeilen` und den Zeitmarken der Variante. */
export function stelleFuer(aufgabe: Aufgabe, item: Item, variante: string): { track: number; von: number; bis: number } | null {
  if (!item.zeilen?.length) return item.stelle ? { track: 0, von: item.stelle[0], bis: item.stelle[1] } : null
  const zeiten =
    variante !== 'standard' && aufgabe.varianten[variante]
      ? aufgabe.varianten[variante].zeiten
      : aufgabe.transkript.map((z) => [z.von ?? 0, z.bis ?? 0] as [number, number])
  const zs = item.zeilen.map((k) => ({ track: aufgabe.transkript[k].audio, t: zeiten[k] }))
  const track = zs[0].track
  const gleich = zs.filter((z) => z.track === track)
  return { track, von: Math.min(...gleich.map((z) => z.t[0])), bis: Math.max(...gleich.map((z) => z.t[1])) }
}

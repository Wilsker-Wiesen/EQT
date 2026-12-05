/**
 * Auswertung der Antworten je Item. Reine Funktionen, unabhängig von der Oberfläche.
 *
 * Ergebnis je Item: «richtig» (volle Punkte), «schreibweise» (verstanden, nur anders geschrieben:
 * Akzent, Bindestrich, Plural-s oder ein Tippfehler; volle Punkte, denn geprüft wird Hörverstehen,
 * nicht Rechtschreibung), «fast» (Mehrfachauswahl mit genau einer Option daneben, 0 Punkte)
 * oder «falsch». Halbe Punkte gibt es nicht.
 */
import { itemTyp, type Aufgabe, type Item } from '../daten/schema'

export type Antwort = number | number[] | string | null

export type Urteil = 'richtig' | 'schreibweise' | 'fast' | 'falsch' | 'leer'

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

const EINER: Record<string, number> = {
  zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9,
  dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
  vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60,
}

/** Französisches Zahlwort, auch zusammengesetzt («vingt-cinq», «quatre-vingt-dix», «mille neuf cent») → Zahl. */
export function zahlwort(s: string): number | null {
  const teile = ohneAkzente(s.toLowerCase()).split(/[\s-]+/).filter((t) => t && t !== 'et')
  if (!teile.length) return null
  let gesamt = 0
  let gruppe = 0
  for (const t of teile) {
    if (t in EINER) {
      const w = EINER[t]
      // quatre-vingt(s): 4 × 20
      if (w === 20 && gruppe % 100 === 4 && gruppe > 0) gruppe += 76
      else gruppe += w
    } else if (t === 'cent' || t === 'cents') gruppe = (gruppe || 1) * 100
    else if (t === 'mille') { gesamt += (gruppe || 1) * 1000; gruppe = 0 }
    else return null
  }
  return gesamt + gruppe
}

/** Wörter vor einer Zahl, die nichts an der Antwort ändern («vers 18 h», «environ 40», «il a 12 ans»). */
const VORSATZ = /^(?:(?:vers|environ|a peu pres|presque|plus de|pres de|il a|elle a|ils ont|elles ont|on a|j'ai|c'est|ca fait|ca coute|il fait|le|la|les|un|une|ligne|numero|pointure|taille|salle|chambre|page|bus|quai|voie|porte|groupe)\s+|l'|n°\s*)+(?=\S)/
/** Einheiten nach einer Zahl. */
const EINHEIT = /\s*(?:ans?|euros?|€|eur|minutes?|mins?|heures?|h|kilos?|kilogrammes?|kg|grammes?|g|degres?|°c|°|km|kilometres?|metres?|m|personnes?|pages?|jours?|fois|%|pour ?cent|dollars?|\$)$/

/** Zahl als Ziffer (auch 7,30 · 7.30 · −21) oder französisches Zahlwort, mit Einheit und Vorsatz → Zahl. */
export function alsZahl(s: string): number | null {
  let t = ohneAkzente(s.toLowerCase().normalize('NFC')).replace(/[’`´ʼ]/g, "'").replace(/[«»"“”„!?;]/g, ' ').trim()
  t = t.replace(/\s+/g, ' ').replace(VORSATZ, '')
  for (let alt = ''; alt !== t; ) { alt = t; t = t.replace(EINHEIT, '').trim() }
  let vorzeichen = 1
  const m = /^(?:moins\s+|[-−–]\s*)(.*)$/.exec(t)
  if (m) { vorzeichen = -1; t = m[1] }
  // 400 € · 4 000 · 7,30 · 7.30 (deutsche wie französische Schreibweise)
  if (/^\d{1,3}(?: \d{3})+$/.test(t)) return vorzeichen * Number(t.replace(/ /g, ''))
  if (/^\d+(?:[.,]\d+)?$/.test(t)) return vorzeichen * Number(t.replace(',', '.'))
  // «sept euros trente» → 7,30
  const preis = /^(.+?) (?:euros?|€) (.+)$/.exec(ohneAkzente(s.toLowerCase()).trim())
  if (preis) {
    const e = zahlwort(preis[1]) ?? (/^\d+$/.test(preis[1]) ? Number(preis[1]) : null)
    const c = zahlwort(preis[2]) ?? (/^\d+$/.test(preis[2]) ? Number(preis[2]) : null)
    if (e !== null && c !== null && c < 100) return vorzeichen * (e + c / 100)
  }
  const w = zahlwort(t.replace(/\.$/, ''))
  return w === null ? null : vorzeichen * w
}

/** Uhrzeit «17h15», «17:15», «17.15», «5 h 15», «dix-sept heures quinze», «cinq heures et quart» → Minuten (12-h-tolerant). */
export function alsUhrzeit(s: string): number[] | null {
  let t = ohneAkzente(s.toLowerCase()).replace(/[’']/g, "'").trim()
  t = t.replace(/^(?:vers|environ|a|il est|a partir de|des)\s+/g, '').replace(/^(?:vers|environ|a)\s+/g, '')
  let plus = 0
  if (/\s+et demie?$/.test(t)) { plus = 30; t = t.replace(/\s+et demie?$/, '') }
  else if (/\s+et quart$/.test(t)) { plus = 15; t = t.replace(/\s+et quart$/, '') }
  else if (/\s+moins (?:le )?quart$/.test(t)) { plus = -15; t = t.replace(/\s+moins (?:le )?quart$/, '') }
  t = t.replace(/\s+du (?:matin|soir)$|\s+de l'apres-midi$/, '')
  t = t.replace(/heures?/g, ' h ').replace(/minutes?|min/g, ' ')
  // Zahlwörter in Ziffern umwandeln, getrennt am «h»
  t = t
    .split(/\bh\b/)
    .map((teil) => {
      const w = teil.trim()
      if (!w || /^\d+$/.test(w)) return w
      const z = zahlwort(w)
      return z === null ? w : String(z)
    })
    .join('h')
  t = t.replace(/\s+/g, '')
  const m = /^(\d{1,2})(?:h|:|\.)(\d{1,2})?$/.exec(t) ?? /^(\d{1,2})h?$/.exec(t)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2] ?? 0) + plus
  const gesamt = h * 60 + min
  if (h > 24 || Number(m[2] ?? 0) > 59) return null
  const werte = [((gesamt % 1440) + 1440) % 1440]
  if (h < 12) werte.push(gesamt + 720)
  if (h >= 12) werte.push(gesamt - 720)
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

  // Zahlen und Uhrzeiten: auch wenn die Aufgabe sie nicht ausdrücklich als solche markiert
  const zahl = alsZahl(antwort)
  if (zahl !== null && loesungen.some((l) => alsZahl(l) === zahl)) return 'richtig'
  if (art === 'uhrzeit' || loesungen.some((l) => alsZahl(l) === null && alsUhrzeit(l))) {
    const z = alsUhrzeit(antwort)
    if (z && loesungen.some((l) => alsUhrzeit(l)?.some((x) => z.includes(x)))) return 'richtig'
  }
  // Artikel, Präposition oder Possessiv davor ist kein Fehler («l'office de tourisme» ↔ «office de tourisme»)
  const ohneArtikel = (s: string) => {
    let t = s
    for (let alt = ''; alt !== t; ) {
      alt = t
      t = t.replace(/^(le |la |les |l'|un |une |des |du |de la |de l'|d'|de |devant |à |a |au |aux |en |sa |son |ses |mon |ma |mes |c'est |ce sont |il y a )/, '')
    }
    return t
  }
  if (ls.some((l) => ohneArtikel(l) === ohneArtikel(a))) return 'richtig'

  // Nur die Schreibweise weicht ab: Akzente, Bindestriche, Plural-s, ein Tippfehler → verstanden
  const roh = (s: string) => ohneAkzente(ohneArtikel(s)).replace(/[-']/g, ' ').replace(/\s+/g, ' ').trim()
  const ohneS = (s: string) => s.split(' ').map((w) => (w.length > 3 ? w.replace(/[sx]$/, '') : w)).join(' ')
  const aa = roh(a)
  if (ls.some((l) => roh(l) === aa || ohneS(roh(l)) === ohneS(aa))) return 'schreibweise'
  // Tippfehler-Toleranz nur bei Wörtern: «17h15» statt «17h45» ist falsch, nicht vertippt
  if (aa.length >= 5 && !/\d/.test(aa) && ls.some((l) => abstand(roh(l), aa) === 1)) return 'schreibweise'
  return 'falsch'
}

function gleicheMenge(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x))
}

export function bewerteItem(aufgabe: Aufgabe, item: Item, antwort: Antwort): ItemErgebnis {
  const max = item.punkte
  const erg = (urteil: Urteil): ItemErgebnis => ({ urteil, punkte: urteil === 'richtig' || urteil === 'schreibweise' ? max : 0, max })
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

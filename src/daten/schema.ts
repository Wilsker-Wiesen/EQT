/**
 * Schema einer Höraufgabe. Eine Datei pro Aufgabe (inhalt/aufgaben/band-N/<id>.json).
 * App und Prüfskript nutzen dasselbe Schema, damit beide nie auseinanderlaufen.
 */
import { z } from 'zod'

export const FORMATE = [
  'qcm',
  'qcm_multi',
  'vrai_faux',
  'zuordnung',
  'luecke_auswahl',
  'luecke_eingabe',
  'stichwort',
] as const
export type Format = (typeof FORMATE)[number]

/** Aufgabenformate: die sieben Fragetypen plus «gemischt» (jede Frage hat ihren eigenen `typ`). */
export type AufgabenFormat = Format | 'gemischt'

/** Leichteste zuerst; die Reihenfolge wird für den Niveaufilter genutzt. */
export const NIVEAUS = ['A1', 'A1+', 'A2', 'A2+', 'B1', 'B1+'] as const
export type Niveau = (typeof NIVEAUS)[number]

/** Schwierigkeitsstufen, die Lernende innerhalb ihres Lernjahrs wählen. */
export const STUFEN = ['facile', 'moyen', 'difficile'] as const
export type Stufe = (typeof STUFEN)[number]

/** Welches Niveau eine Stufe im jeweiligen Lernjahr bedeutet. Andere Niveaus gibt es in dem Jahr nicht. */
export const NIVEAU_JE_LERNJAHR: Record<number, Record<Stufe, Niveau>> = {
  1: { facile: 'A1', moyen: 'A1+', difficile: 'A2' },
  2: { facile: 'A1+', moyen: 'A2', difficile: 'A2+' },
  3: { facile: 'A2', moyen: 'A2+', difficile: 'B1' },
  4: { facile: 'A2+', moyen: 'B1', difficile: 'B1+' },
}

/** Stufe einer Aufgabe in ihrem Lernjahr, undefined wenn das Niveau dort nicht vorgesehen ist. */
export function stufeVon(a: { lernjahr: number; niveau: Niveau }): Stufe | undefined {
  const band = NIVEAU_JE_LERNJAHR[a.lernjahr]
  return band && STUFEN.find((s) => band[s] === a.niveau)
}

export const STATUS = ['entwurf', 'freigegeben', 'gesperrt'] as const
export type Status = (typeof STATUS)[number]

const text = z.string().trim().min(1)
const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'nur a–z, 0–9 und Bindestrich')

/** Zeitmarke im Audio: [von, bis] in Sekunden. */
const stelle = z
  .tuple([z.number().nonnegative(), z.number().positive()])
  .refine(([von, bis]) => von < bis, 'stelle: von muss kleiner als bis sein')

const itemBasis = {
  id,
  /** ganze Punkte, keine halben */
  punkte: z.number().int().min(1).default(1),
  stelle: stelle.optional(),
  /** Transkriptzeilen (Indizes) mit der Information; daraus setzt tools/vertone.py `stelle` */
  zeilen: z.array(z.number().int().nonnegative()).min(1).optional(),
  /** Zwischenüberschrift vor dieser Frage, z. B. «Document 1 : À la gare» */
  abschnitt: text.optional(),
}

/** Bild in public/bilder/ (Nachweis in inhalt/bilder.json). */
export const bildPfad = z.string().regex(/^bilder\/[a-z0-9][a-z0-9_\-/]*\.(webp|jpg|png|svg)$/, 'Bildpfad: bilder/…, klein, .webp/.jpg/.png/.svg')
/** Je Option ein Bild (gleiche Reihenfolge wie `optionen`); der Optionstext bleibt Beschriftung und Alternativtext. */
const bilder = z.array(bildPfad).optional()

const optionen = z.array(text).min(3).max(4)

export const qcmItem = z.object({
  ...itemBasis,
  frage: text,
  optionen,
  bilder,
  /** Index der richtigen Option (0-basiert) */
  loesung: z.number().int().nonnegative(),
})

export const qcmMultiItem = z.object({
  ...itemBasis,
  frage: text,
  optionen: z.array(text).min(3).max(6),
  bilder,
  /** Indizes aller richtigen Optionen */
  loesung: z.array(z.number().int().nonnegative()).min(1),
})

export const vraiFauxItem = z.object({
  ...itemBasis,
  aussage: text,
  loesung: z.enum(['vrai', 'faux', 'on_ne_sait_pas']),
})

export const zuordnungItem = z.object({
  ...itemBasis,
  /** z. B. «Annonce 1» oder eine Person aus dem Dialog */
  frage: text,
  /** id eines Eintrags aus `ziele` */
  loesung: id,
})

/** Lückensatz: genau eine Lücke, markiert mit ___ */
const lueckenSatz = text.refine((s) => s.split('___').length === 2, 'satz braucht genau eine Lücke ___')

export const lueckeAuswahlItem = z.object({
  ...itemBasis,
  satz: lueckenSatz,
  optionen,
  bilder,
  loesung: z.number().int().nonnegative(),
})

export const lueckeEingabeItem = z.object({
  ...itemBasis,
  satz: lueckenSatz,
  /** alle erlaubten Lösungen; Auswertung tolerant bei Groß/klein, Apostroph, Akzenten */
  loesungen: z.array(text).min(1),
})

export const stichwortItem = z.object({
  ...itemBasis,
  frage: text,
  loesungen: z.array(text).min(1),
  art: z.enum(['text', 'zahl', 'uhrzeit', 'name', 'ort']).default('text'),
})

const audioDatei = z.object({
  /** relativ zu public/ (eigen) bzw. zum Paket (klett); ASCII, endet auf .mp3 */
  pfad: z.string().regex(/^[A-Za-z0-9_\-/.]+\.mp3$/, 'Audiopfad: ASCII, .mp3'),
  titel: text.optional(),
})

const transkriptZeile = z.object({
  /** Index in `audio` */
  audio: z.number().int().nonnegative().default(0),
  /** id eines Eintrags aus `sprecher` */
  sprecher: id,
  text,
  von: z.number().nonnegative().optional(),
  bis: z.number().positive().optional(),
})

const sprecher = z.object({
  id,
  name: text,
  /** TTS-Stimme, z. B. «fr_FR-siwis-medium» oder «fr_FR-mls-medium#<speaker>» */
  stimme: text.optional(),
})

const ablauf = z.object({
  durchgaenge: z.number().int().min(1).max(3).default(2),
  pause_s: z.number().int().min(0).max(120).default(30),
  lesezeit_s: z.number().int().min(0).max(300).default(60),
})

/** Pflichtangaben zur Qualitätssicherung (Freigabe durch Jan). */
const qualitaet = z.object({
  /** Strukturen, die für das Lernjahr neu oder grenzwertig sind */
  neue_strukturen: z.array(text).default([]),
  /** Formulierungen, bei denen Idiomatik oder Niveau unsicher ist */
  unsicher: z.array(text).default([]),
  /** Themen-/Wortschatzbezug zur Unité, in eigenen Worten */
  bezug: text.optional(),
  notiz: text.optional(),
})

const basis = {
  id,
  lernjahr: z.number().int().min(1).max(4),
  /** id einer Einheit aus inhalt/einheiten.json, z. B. «u1», «p1», «m2» */
  einheit: id,
  niveau: z.enum(NIVEAUS),
  status: z.enum(STATUS),
  /** Pflicht bei status «gesperrt» */
  sperrgrund: text.optional(),
  audioquelle: z.enum(['eigen', 'klett']),
  titel: text,
  /** Einleitungssatz; in Lernjahr 1 bis Unité 3 wie im Lehrwerk auch auf Deutsch */
  situation: text,
  /** Arbeitsanweisung auf Französisch */
  consigne: text,
  /** deutsche Zeile unter der Consigne, wie Découvertes sie bis Band 1, Unité 3 (danach bei neuen Formaten) setzt */
  consigne_de: text.optional(),
  /** Worthilfen wie die Fußnoten im Lehrwerk: unbekannte Wörter aus Consigne oder Fragen, nicht aus dem Hörtext */
  worthilfen: z.array(z.object({ fr: text, de: text })).optional(),
  audio: z.array(audioDatei).min(1),
  sprecher: z.array(sprecher).default([]),
  ablauf: ablauf.default({}),
  transkript: z.array(transkriptZeile).default([]),
  qualitaet: qualitaet.default({}),
  /** weitere Stimmvarianten (inhalt/stimmen.json): Zeitmarken je Transkriptzeile; Audio unter <pfad>--<id>.mp3 */
  varianten: z.record(id, z.object({ zeiten: z.array(z.tuple([z.number(), z.number()])) })).default({}),
}

const ziel = z.object({ id, text, bild: bildPfad.optional() })

/** Fragen einer gemischten Aufgabe: Fragetyp je Frage in `typ`. */
const gemischtesItem = z.discriminatedUnion('typ', [
  qcmItem.extend({ typ: z.literal('qcm') }),
  qcmMultiItem.extend({ typ: z.literal('qcm_multi') }),
  vraiFauxItem.extend({ typ: z.literal('vrai_faux') }),
  zuordnungItem.extend({ typ: z.literal('zuordnung') }),
  lueckeAuswahlItem.extend({ typ: z.literal('luecke_auswahl') }),
  lueckeEingabeItem.extend({ typ: z.literal('luecke_eingabe') }),
  stichwortItem.extend({ typ: z.literal('stichwort') }),
])

const aufgabeOhnePruefung = z.discriminatedUnion('format', [
  z.object({ ...basis, format: z.literal('qcm'), items: z.array(qcmItem).min(1) }),
  z.object({ ...basis, format: z.literal('qcm_multi'), items: z.array(qcmMultiItem).min(1) }),
  z.object({
    ...basis,
    format: z.literal('vrai_faux'),
    /** «on ne sait pas» als dritte Antwort anbieten */
    mit_on_ne_sait_pas: z.boolean().default(false),
    items: z.array(vraiFauxItem).min(1),
  }),
  z.object({
    ...basis,
    format: z.literal('zuordnung'),
    /** Bilder/Titel/Personen; es darf eines übrig bleiben */
    ziele: z.array(ziel).min(2),
    items: z.array(zuordnungItem).min(1),
  }),
  z.object({ ...basis, format: z.literal('luecke_auswahl'), items: z.array(lueckeAuswahlItem).min(1) }),
  z.object({ ...basis, format: z.literal('luecke_eingabe'), items: z.array(lueckeEingabeItem).min(1) }),
  z.object({ ...basis, format: z.literal('stichwort'), items: z.array(stichwortItem).min(1) }),
  z.object({
    ...basis,
    /** lange Aufgabe wie in Klassenarbeitsvorlagen: mehrere Fragetypen, meist zwei Dokumente */
    format: z.literal('gemischt'),
    mit_on_ne_sait_pas: z.boolean().default(false),
    /** für Fragen vom typ «zuordnung» */
    ziele: z.array(ziel).min(2).optional(),
    items: z.array(gemischtesItem).min(1),
  }),
])

/** Querbezüge, die ein reines Typschema nicht ausdrücken kann. */
export const aufgabeSchema = aufgabeOhnePruefung.superRefine((a, ctx) => {
  const fehler = (pfad: (string | number)[], message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: pfad, message })

  if (a.status === 'gesperrt' && !a.sperrgrund) fehler(['sperrgrund'], 'gesperrt braucht einen sperrgrund')

  const itemIds = new Set<string>()
  a.items.forEach((item, i) => {
    if (itemIds.has(item.id)) fehler(['items', i, 'id'], `doppelte Item-id «${item.id}»`)
    itemIds.add(item.id)
    for (const k of item.zeilen ?? []) {
      if (k >= a.transkript.length) fehler(['items', i, 'zeilen'], `Transkriptzeile ${k} gibt es nicht`)
    }
  })

  a.items.forEach((item, i) => {
    if ('optionen' in item) {
      const n = item.optionen.length
      const indizes = Array.isArray(item.loesung) ? item.loesung : [item.loesung as number]
      for (const k of indizes) {
        if (k >= n) fehler(['items', i, 'loesung'], `Lösungsindex ${k} gibt es nicht (nur ${n} Optionen)`)
      }
      if (new Set(indizes).size !== indizes.length) fehler(['items', i, 'loesung'], 'Lösungsindex doppelt')
      if (new Set(item.optionen).size !== n) fehler(['items', i, 'optionen'], 'Optionen doppelt')
    }
  })

  a.items.forEach((item, i) => {
    if ('bilder' in item && item.bilder && item.bilder.length !== item.optionen.length)
      fehler(['items', i, 'bilder'], `${item.bilder.length} Bilder für ${item.optionen.length} Optionen`)
  })

  const zielListe = 'ziele' in a ? a.ziele : undefined
  if (zielListe) {
    if (new Set(zielListe.map((z) => z.id)).size !== zielListe.length) fehler(['ziele'], 'doppelte Ziel-id')
  }
  const zielIds = new Set((zielListe ?? []).map((z) => z.id))
  const onNeSaitPas = 'mit_on_ne_sait_pas' in a && a.mit_on_ne_sait_pas

  a.items.forEach((item, i) => {
    const typ = itemTyp(a, item)
    if (typ === 'qcm_multi') {
      const it = item as { loesung: number[]; optionen: string[] }
      if (it.loesung.length >= it.optionen.length) fehler(['items', i, 'loesung'], 'mindestens eine Option muss falsch sein')
    }
    if (typ === 'vrai_faux' && !onNeSaitPas && (item as { loesung: string }).loesung === 'on_ne_sait_pas')
      fehler(['items', i, 'loesung'], '«on_ne_sait_pas» nur mit mit_on_ne_sait_pas: true')
    if (typ === 'zuordnung') {
      const l = (item as { loesung: string }).loesung
      if (!zielListe) fehler(['ziele'], 'Fragen vom Typ «zuordnung» brauchen ziele')
      else if (!zielIds.has(l)) fehler(['items', i, 'loesung'], `Ziel «${l}» gibt es nicht`)
    }
  })

  const sprecherIds = new Set(a.sprecher.map((s) => s.id))
  a.transkript.forEach((z, i) => {
    if (z.audio >= a.audio.length) fehler(['transkript', i, 'audio'], `Audio-Index ${z.audio} gibt es nicht`)
    if (!sprecherIds.has(z.sprecher)) fehler(['transkript', i, 'sprecher'], `Sprecher «${z.sprecher}» fehlt in sprecher`)
    if (z.von !== undefined && z.bis !== undefined && z.von >= z.bis)
      fehler(['transkript', i], 'von muss kleiner als bis sein')
  })

  for (const [vid, v] of Object.entries(a.varianten)) {
    if (v.zeiten.length !== a.transkript.length)
      fehler(['varianten', vid], `Variante ${vid}: ${v.zeiten.length} Zeitmarken für ${a.transkript.length} Zeilen`)
  }

  if (a.audioquelle === 'eigen') {
    if (a.transkript.length === 0) fehler(['transkript'], 'eigene Aufgaben brauchen ein Transkript')
    if (a.status !== 'gesperrt' && new Set(a.transkript.map((z) => z.sprecher)).size < 2)
      fehler(['sprecher'], 'eigene Hörtexte brauchen mindestens zwei Stimmen')
  }
})

export type Aufgabe = z.infer<typeof aufgabeSchema>
export type Item = Aufgabe['items'][number]

/** Fragetyp eines Items: bei «gemischt» aus dem Item, sonst das Format der Aufgabe. */
export function itemTyp(a: { format: AufgabenFormat }, item: object): Format {
  return a.format === 'gemischt' ? (item as { typ: Format }).typ : a.format
}

/** Alle Bildpfade einer Aufgabe (Optionen und Ziele). */
export function bilderVon(a: Aufgabe): string[] {
  const l: string[] = []
  for (const it of a.items) if ('bilder' in it && it.bilder) l.push(...it.bilder)
  if ('ziele' in a && a.ziele) for (const z of a.ziele) if (z.bild) l.push(z.bild)
  return [...new Set(l)]
}

/** Nachweis der Bilder (inhalt/bilder.json): Pfad → Quelle, Urheber, Lizenz. */
export const bildNachweisSchema = z.record(
  bildPfad,
  z.object({ quelle: z.string().url(), urheber: text, lizenz: text, titel: text.optional() }),
)
export type BildNachweise = z.infer<typeof bildNachweisSchema>

/** Reihenfolge der Einheiten je Lernjahr, wie im Buch. */
export const einheitenSchema = z
  .record(
    z.enum(['1', '2', '3', '4']),
    z.array(z.object({ id, name: text })).min(1),
  )
  .superRefine((e, ctx) => {
    for (const [lj, liste] of Object.entries(e)) {
      const ids = liste.map((x) => x.id)
      if (new Set(ids).size !== ids.length)
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [lj], message: 'doppelte Einheit-id' })
    }
  })
export type Einheiten = z.infer<typeof einheitenSchema>

/** Stimmvarianten der App (inhalt/stimmen.json). */
export const stimmenSchema = z.object({
  varianten: z
    .array(z.object({ id, name: text, ersetzt: text.optional(), durch: text.optional() }))
    .min(1)
    .refine((v) => v[0].id === 'standard', 'erste Variante muss «standard» sein'),
})
export type Stimmen = z.infer<typeof stimmenSchema>

/** Audiopfad einer Variante. */
export function variantenPfad(pfad: string, variante: string): string {
  return variante === 'standard' ? pfad : pfad.replace(/\.mp3$/, `--${variante}.mp3`)
}

// Gemischte Aufgaben (mehrere Fragetypen) und Bilder als Optionen.
import { describe, expect, it } from 'vitest'
import { aufgabeSchema, bilderVon, itemTyp } from '../src/daten/schema'
import { bewerteAufgabe } from '../src/logik/auswertung'
import { pruefeAufgabe } from '../src/daten/pruefen'
import { basisAufgabe, einheiten } from './hilfen'

const gemischt = (extra: Record<string, unknown> = {}) =>
  basisAufgabe({
    format: 'gemischt',
    ziele: [{ id: 'gare', text: 'à la gare', bild: 'bilder/test/gare.webp' }, { id: 'parc', text: 'au parc' }],
    items: [
      { id: 'i1', typ: 'qcm', abschnitt: 'Document 1 : Au marché', frage: 'Combien ?', optionen: ['un kilo', 'deux kilos', 'trois kilos'], bilder: ['bilder/test/a.webp', 'bilder/test/b.webp', 'bilder/test/c.webp'], loesung: 1 },
      { id: 'i2', typ: 'qcm_multi', frage: 'Quels fruits ?', optionen: ['pommes', 'poires', 'fraises'], loesung: [0, 2] },
      { id: 'i3', typ: 'vrai_faux', aussage: 'Paul aime les pommes.', loesung: 'vrai' },
      { id: 'i4', typ: 'zuordnung', abschnitt: 'Document 2 : Après', frage: 'Léa va', loesung: 'gare' },
      { id: 'i5', typ: 'luecke_eingabe', satz: 'Ils achètent des ___.', loesungen: ['pommes'] },
      { id: 'i6', typ: 'stichwort', frage: 'À quelle heure ?', loesungen: ['10h'], art: 'uhrzeit' },
    ],
    ...extra,
  })

const meldungen = (a: unknown) => {
  const r = aufgabeSchema.safeParse(a)
  return r.success ? [] : r.error.issues.map((i) => i.message)
}

describe('Schema: gemischt', () => {
  it('gültige gemischte Aufgabe', () => expect(meldungen(gemischt())).toEqual([]))
  it('Fragetyp je Item', () => {
    const a = aufgabeSchema.parse(gemischt())
    expect(a.items.map((i) => itemTyp(a, i))).toEqual(['qcm', 'qcm_multi', 'vrai_faux', 'zuordnung', 'luecke_eingabe', 'stichwort'])
  })
  it('Item ohne typ abgelehnt', () => {
    const g = gemischt()
    ;(g.items as Record<string, unknown>[])[2] = { id: 'i3', aussage: 'x', loesung: 'vrai' }
    expect(meldungen(g).length).toBeGreaterThan(0)
  })
  it('Zuordnung ohne ziele abgelehnt', () => expect(meldungen(gemischt({ ziele: undefined })).join()).toMatch(/brauchen ziele/))
  it('on_ne_sait_pas nur mit Freischaltung', () => {
    const g = gemischt()
    ;(g.items as Record<string, unknown>[])[2].loesung = 'on_ne_sait_pas'
    expect(meldungen(g).join()).toMatch(/mit_on_ne_sait_pas/)
    expect(meldungen({ ...g, mit_on_ne_sait_pas: true })).toEqual([])
  })
  it('qcm_multi: eine Option muss falsch sein', () => {
    const g = gemischt()
    ;(g.items as Record<string, unknown>[])[1].loesung = [0, 1, 2]
    expect(meldungen(g).join()).toMatch(/falsch sein/)
  })
})

describe('Bilder', () => {
  it('Anzahl Bilder = Anzahl Optionen', () => {
    const g = gemischt()
    ;(g.items as Record<string, unknown>[])[0].bilder = ['bilder/test/a.webp']
    expect(meldungen(g).join()).toMatch(/1 Bilder für 3 Optionen/)
  })
  it('Bildpfad nur unter bilder/', () => {
    const g = gemischt()
    ;(g.items as Record<string, unknown>[])[0].bilder = ['https://x.org/a.jpg', 'bilder/test/b.webp', 'bilder/test/c.webp']
    expect(meldungen(g).join()).toMatch(/Bildpfad/)
  })
  it('alle Bilder einer Aufgabe', () =>
    expect(bilderVon(aufgabeSchema.parse(gemischt())).sort()).toEqual(['bilder/test/a.webp', 'bilder/test/b.webp', 'bilder/test/c.webp', 'bilder/test/gare.webp']))

  const nachweis = { quelle: 'https://commons.wikimedia.org/wiki/File:X.jpg', urheber: 'X', lizenz: 'CC0' }
  const alleNachweise = Object.fromEntries(['a', 'b', 'c', 'gare'].map((n) => [`bilder/test/${n}.webp`, nachweis]))
  const opt = (o: Record<string, unknown> = {}) => ({
    dateiname: 'test-qcm.json', einheiten, klettErlaubt: false, audioVorhanden: () => true, bildNachweise: alleNachweise, ...o,
  })
  it('Bild ohne Nachweis abgelehnt', () =>
    expect(pruefeAufgabe(gemischt(), opt({ bildNachweise: {} })).fehler.join()).toMatch(/ohne Nachweis/))
  it('mit Nachweisen angenommen', () => expect(pruefeAufgabe(gemischt(), opt()).fehler).toEqual([]))
  it('fehlendes Bild: Entwurf Hinweis, freigegeben Fehler', () => {
    expect(pruefeAufgabe(gemischt(), opt({ bildVorhanden: () => false })).hinweise.join()).toMatch(/Bild noch nicht/)
    expect(pruefeAufgabe(gemischt({ status: 'freigegeben' }), opt({ bildVorhanden: () => false })).fehler.join()).toMatch(/Bild fehlt/)
  })
})

describe('Auswertung: gemischt', () => {
  it('bewertet jede Frage nach ihrem Typ', () => {
    const a = aufgabeSchema.parse(gemischt())
    const g = bewerteAufgabe(a, { i1: 1, i2: [0, 2], i3: 'faux', i4: 'gare', i5: 'Pommes', i6: '10:00' })
    expect(Object.fromEntries(Object.entries(g.je).map(([k, v]) => [k, v.urteil]))).toEqual({
      i1: 'richtig', i2: 'richtig', i3: 'falsch', i4: 'richtig', i5: 'richtig', i6: 'richtig',
    })
    expect(g.punkte).toBe(5)
    expect(g.max).toBe(6)
  })
})

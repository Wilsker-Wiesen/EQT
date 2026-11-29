import { describe, expect, it } from 'vitest'
import { alsUhrzeit, alsZahl, bewerteAufgabe, bewerteItem, stelleFuer, vergleicheText } from '../src/logik/auswertung'
import { aufgabeSchema, variantenPfad } from '../src/daten/schema'
import { basisAufgabe } from './hilfen'

const auf = (extra: Record<string, unknown>) => aufgabeSchema.parse(basisAufgabe(extra))

describe('Freitext', () => {
  it('Groß/klein, Apostroph, Satzzeichen egal', () => {
    expect(vergleicheText("  L’Office de Tourisme. ", ["l'office de tourisme"])).toBe('richtig')
  })
  it('Artikel ist kein Fehler', () => expect(vergleicheText('office de tourisme', ["devant l’office de tourisme"])).toBe('richtig'))
  it('Akzentfehler → fast', () => expect(vergleicheText('pates', ['pâtes'])).toBe('fast'))
  it('ein Tippfehler bei langem Wort → fast', () => expect(vergleicheText('fromge', ['fromage'])).toBe('fast'))
  it('falsches Wort', () => expect(vergleicheText('pain', ['pâtes'])).toBe('falsch'))
  it('leer', () => expect(vergleicheText('  ', ['x'])).toBe('leer'))
})

describe('Zahlen und Uhrzeiten', () => {
  it('Ziffer oder Wort', () => {
    expect(alsZahl('douze')).toBe(12)
    expect(alsZahl('12 %')).toBe(12)
    expect(vergleicheText('douze', ['12'], 'zahl')).toBe('richtig')
    expect(vergleicheText('la ligne 1', ['un'], 'zahl')).toBe('richtig')
  })
  it('Uhrzeit in verschiedenen Schreibweisen', () => {
    expect(alsUhrzeit('17h15')).toContain(17 * 60 + 15)
    expect(vergleicheText('5:15', ['17h15'], 'uhrzeit')).toBe('richtig')
    expect(vergleicheText('17 heures 45', ['17h45'], 'uhrzeit')).toBe('richtig')
    expect(vergleicheText('17h30', ['17h45'], 'uhrzeit')).toBe('falsch')
  })
})

describe('bewerteItem je Format', () => {
  it('qcm', () => {
    const a = auf({})
    expect(bewerteItem(a, a.items[0], 1)).toEqual({ urteil: 'richtig', punkte: 1, max: 1 })
    expect(bewerteItem(a, a.items[0], 0).urteil).toBe('falsch')
    expect(bewerteItem(a, a.items[0], null).urteil).toBe('leer')
  })
  it('qcm_multi: alles richtig, eine daneben = fast (0 Punkte)', () => {
    const a = auf({ format: 'qcm_multi', items: [{ id: 'i1', frage: 'x', optionen: ['a', 'b', 'c', 'd'], loesung: [0, 2] }] })
    expect(bewerteItem(a, a.items[0], [2, 0]).punkte).toBe(1)
    expect(bewerteItem(a, a.items[0], [0])).toEqual({ urteil: 'fast', punkte: 0, max: 1 })
    expect(bewerteItem(a, a.items[0], [1, 3]).urteil).toBe('falsch')
  })
  it('vrai_faux und zuordnung', () => {
    const v = auf({ format: 'vrai_faux', items: [{ id: 'i1', aussage: 'x', loesung: 'faux' }] })
    expect(bewerteItem(v, v.items[0], 'faux').urteil).toBe('richtig')
    const z = auf({ format: 'zuordnung', ziele: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], items: [{ id: 'i1', frage: 'x', loesung: 'b' }] })
    expect(bewerteItem(z, z.items[0], 'a').urteil).toBe('falsch')
  })
  it('Gesamtpunkte «x von y»', () => {
    const a = auf({ items: [
      { id: 'i1', frage: 'x', optionen: ['a', 'b', 'c'], loesung: 0, punkte: 2 },
      { id: 'i2', frage: 'y', optionen: ['a', 'b', 'c'], loesung: 1 },
    ] })
    const g = bewerteAufgabe(a, { i1: 0, i2: 2 })
    expect([g.punkte, g.max]).toEqual([2, 3])
  })
})

describe('Stimmvarianten', () => {
  it('Audiopfad', () => {
    expect(variantenPfad('audio/x.mp3', 'standard')).toBe('audio/x.mp3')
    expect(variantenPfad('audio/x.mp3', 'cml4937')).toBe('audio/x--cml4937.mp3')
  })
  it('Fundstelle je Variante aus den Zeitmarken', () => {
    const a = auf({
      transkript: [{ sprecher: 'lea', text: 'a', von: 1, bis: 2 }, { sprecher: 'paul', text: 'b', von: 2.5, bis: 4 }],
      varianten: { v2: { zeiten: [[1, 2.2], [2.7, 5]] } },
      items: [{ id: 'i1', frage: 'x', optionen: ['a', 'b', 'c'], loesung: 0, zeilen: [1] }],
    })
    expect(stelleFuer(a, a.items[0], 'standard')).toEqual({ track: 0, von: 2.5, bis: 4 })
    expect(stelleFuer(a, a.items[0], 'v2')).toEqual({ track: 0, von: 2.7, bis: 5 })
  })
  it('Variante mit falscher Zeilenzahl wird abgelehnt', () => {
    expect(aufgabeSchema.safeParse(basisAufgabe({ varianten: { v2: { zeiten: [[1, 2]] } } })).success).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { bisNiveau, freischaltHinweis, istFreigeschaltet, sichtbareAufgaben, sortiereNachBuch } from '../src/logik/freischaltung'
import { einheiten } from './hilfen'

const stand = { lernjahr: 3, einheit: 'u3' }
const a = (lernjahr: number, einheit: string) => ({ lernjahr, einheit })

describe('istFreigeschaltet', () => {
  it('frühere Lernjahre immer frei', () => expect(istFreigeschaltet(a(1, 'p3'), stand, einheiten)).toBe(true))
  it('frühere Einheit desselben Jahres frei', () => expect(istFreigeschaltet(a(3, 'u1'), stand, einheiten)).toBe(true))
  it('Plateau vor der Einheit frei', () => expect(istFreigeschaltet(a(3, 'p1'), stand, einheiten)).toBe(true))
  it('eingestellte Einheit selbst frei', () => expect(istFreigeschaltet(a(3, 'u3'), stand, einheiten)).toBe(true))
  it('spätere Einheit gesperrt', () => expect(istFreigeschaltet(a(3, 'u4'), stand, einheiten)).toBe(false))
  it('späteres Lernjahr gesperrt', () => expect(istFreigeschaltet(a(4, 'u1'), stand, einheiten)).toBe(false))
  it('unbekannte Einheit gesperrt', () => expect(istFreigeschaltet(a(3, 'zz'), stand, einheiten)).toBe(false))
})

describe('freischaltHinweis', () => {
  it('frei → null', () => expect(freischaltHinweis(a(3, 'u1'), stand, einheiten)).toBeNull())
  it('gleiches Jahr', () => expect(freischaltHinweis(a(3, 'u5'), stand, einheiten)).toBe('ab Unité 5'))
  it('späteres Jahr', () => expect(freischaltHinweis(a(4, 'u2'), stand, einheiten)).toBe('ab Lernjahr 4, Unité 2'))
})

describe('Sichtbarkeit und Niveau', () => {
  const liste = [
    { id: 'a', status: 'freigegeben' as const, niveau: 'A1' as const, lernjahr: 3, einheit: 'u2' },
    { id: 'b', status: 'entwurf' as const, niveau: 'A2' as const, lernjahr: 3, einheit: 'u1' },
    { id: 'c', status: 'gesperrt' as const, niveau: 'B1' as const, lernjahr: 2, einheit: 'u1' },
  ]
  it('Schülerversion: nur freigegeben', () => expect(sichtbareAufgaben(liste).map((x) => x.id)).toEqual(['a']))
  it('Vorschau: auch Entwürfe, nie gesperrt', () =>
    expect(sichtbareAufgaben(liste, { mitEntwuerfen: true }).map((x) => x.id)).toEqual(['a', 'b']))
  it('Selbstwahl bis A2', () => expect(bisNiveau(liste, 'A2').map((x) => x.id)).toEqual(['a', 'b']))
  it('Buchreihenfolge', () => expect(sortiereNachBuch(liste, einheiten).map((x) => x.id)).toEqual(['c', 'b', 'a']))
})

import { merkeErgebnis } from '../src/logik/lernstand'
describe('merkeErgebnis', () => {
  const e = (beste: number, max = 4) => ({ beste, max, datum: '2026-11-29', modus: 'ueben' as const })
  it('erstes Ergebnis', () => expect(merkeErgebnis({}, 'a', e(2)).a.beste).toBe(2))
  it('besseres ersetzt', () => expect(merkeErgebnis({ a: e(2) }, 'a', e(3)).a.beste).toBe(3))
  it('schlechteres bleibt draußen', () => expect(merkeErgebnis({ a: e(3) }, 'a', e(1)).a.beste).toBe(3))
})

import { fuerLernjahr } from '../src/logik/freischaltung'
import { stufeVon } from '../src/daten/schema'
describe('Lernjahr und Stufe', () => {
  const l = [
    { id: 'x', lernjahr: 3, niveau: 'A2' as const },
    { id: 'y', lernjahr: 3, niveau: 'A2+' as const },
    { id: 'z', lernjahr: 3, niveau: 'B1' as const },
    { id: 'w', lernjahr: 3, niveau: 'A1' as const },
    { id: 'v', lernjahr: 2, niveau: 'A2' as const },
  ]
  const ids = (s: 'facile' | 'moyen' | 'difficile') => fuerLernjahr(l, 3, s).map((x) => x.id)
  it('facile: nur leichte', () => expect(ids('facile')).toEqual(['x']))
  it('moyen: leichte und mittlere', () => expect(ids('moyen')).toEqual(['x', 'y']))
  it('difficile: alle des Lernjahrs, kein A1, kein anderes Jahr', () => expect(ids('difficile')).toEqual(['x', 'y', 'z']))
  it('Stufe hängt vom Lernjahr ab', () => {
    expect(stufeVon({ lernjahr: 2, niveau: 'A2' })).toBe('moyen')
    expect(stufeVon({ lernjahr: 3, niveau: 'A2' })).toBe('facile')
    expect(stufeVon({ lernjahr: 3, niveau: 'A1' })).toBeUndefined()
  })
})

import { hauptEinheit, unites } from '../src/logik/freischaltung'
describe('Plateaus und Modules zählen zur vorangehenden Unité', () => {
  it('Plateau 1 gehört zu Unité 2', () => expect(hauptEinheit(einheiten, 3, 'p1')).toBe('u2'))
  it('Module gehören zu Unité 5', () => {
    expect(hauptEinheit(einheiten, 3, 'm1')).toBe('u5')
    expect(hauptEinheit(einheiten, 3, 'm2')).toBe('u5')
  })
  it('Plateau 1 frei ab Unité 2', () => expect(istFreigeschaltet(a(3, 'p1'), { lernjahr: 3, einheit: 'u2' }, einheiten)).toBe(true))
  it('Module frei ab Unité 5, vorher gesperrt', () => {
    expect(istFreigeschaltet(a(3, 'm2'), { lernjahr: 3, einheit: 'u5' }, einheiten)).toBe(true)
    expect(istFreigeschaltet(a(3, 'm1'), { lernjahr: 3, einheit: 'u4' }, einheiten)).toBe(false)
  })
  it('Hinweis nennt die Unité', () => expect(freischaltHinweis(a(3, 'p2'), stand, einheiten)).toBe('ab Unité 5'))
  it('Auswahl nur Unités', () => expect(unites(einheiten, 3).map((e) => e.id)).toEqual(['u1', 'u2', 'u3', 'u4', 'u5']))
  it('alter Stand «Plateau» wird zur Unité', () => expect(istFreigeschaltet(a(3, 'u2'), { lernjahr: 3, einheit: 'p1' }, einheiten)).toBe(true))
})

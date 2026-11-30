/** Rahmen der App: Lernstand wählen, Übersicht, Aufgabe starten. */
import { useEffect, useMemo, useState } from 'react'
import { alleAufgaben, bildNachweise, einheiten, einheitName, FORMAT_NAMEN, MIT_ENTWUERFEN, stimmen } from '../daten/laden'
import { NIVEAU_JE_LERNJAHR, STUFEN, stufeVon, type Aufgabe, type Stufe } from '../daten/schema'
import type { Gesamt } from '../logik/auswertung'
import { freischaltHinweis, fuerLernjahr, hauptEinheit, istUnite, unites, sichtbareAufgaben, sortiereNachBuch } from '../logik/freischaltung'
import { lade, merkeErgebnis, speichere, type Einstellungen, type Ergebnisse, type Modus } from '../logik/lernstand'
import { MODUS_NAMEN, Spieler } from './Spieler'

const KLASSE = (lj: number) => `Klasse ${lj + 6}`
const STUFEN_HINWEIS: Record<Stufe, string> = {
  facile: 'Nur leichte Aufgaben',
  moyen: 'Leichte und mittlere Aufgaben',
  difficile: 'Alle Aufgaben',
}

function EinstellungenAnsicht({ start, speichern, abbrechen }: {
  start: Einstellungen | null
  speichern: (e: Einstellungen) => void
  abbrechen?: () => void
}) {
  // Beim ersten Start ist nichts vorausgewählt: Das Lernjahr muss man selbst anklicken.
  const [lj, setLj] = useState<number | null>(start?.lernjahr ?? null)
  // Zur Auswahl nur Unités; Plateaus und Modules zählen zur vorangehenden Unité.
  const liste = lj ? unites(einheiten, lj) : []
  const [einheit, setEinheit] = useState(start ? hauptEinheit(einheiten, start.lernjahr, start.einheit) : undefined)
  const [stufe, setStufe] = useState<Stufe>(start?.stufe ?? 'difficile')
  const [stimme, setStimme] = useState(start?.stimme ?? 'standard')
  const gueltig = liste.some((e) => e.id === einheit) ? einheit : liste[0]?.id

  return (
    <main className="einstellungen">
      <h1>{start ? 'Einstellungen' : 'Bienvenue dans EQT !'}</h1>
      {!start && <p>Hörverstehen Französisch. Sag uns zuerst, in welchem Lernjahr du bist und wo du im Buch stehst.</p>}
      <fieldset>
        <legend>In welchem Lernjahr bist du?</legend>
        <div className="optionen reihe">
          {[1, 2, 3, 4].map((n) => (
            <button key={n} type="button" aria-pressed={lj === n} className={lj === n ? 'wahl gewaehlt' : 'wahl'}
              onClick={() => setLj(n)}>
              {n}. Lernjahr<small>{KLASSE(n)}</small>
            </button>
          ))}
        </div>
      </fieldset>
      {lj && <>
      <fieldset>
        <legend>Wo stehst du gerade?</legend>
        <div className="optionen raster">
          {liste.map((e) => (
            <button key={e.id} type="button" aria-pressed={gueltig === e.id}
              className={gueltig === e.id ? 'wahl gewaehlt' : 'wahl'} onClick={() => setEinheit(e.id)}>
              {e.name}
            </button>
          ))}
        </div>
        <p className="hinweis">Frei sind alle Aufgaben bis hierhin. Plateaus und Modules gehören zur Unité davor.</p>
      </fieldset>
      <fieldset>
        <legend>Wie schwer?</legend>
        <div className="optionen reihe">
          {STUFEN.map((s) => (
            <button key={s} type="button" aria-pressed={stufe === s} className={stufe === s ? 'wahl gewaehlt' : 'wahl'} onClick={() => setStufe(s)}>
              {s}<small>{NIVEAU_JE_LERNJAHR[lj][s]}</small>
            </button>
          ))}
        </div>
        <p className="hinweis">{STUFEN_HINWEIS[stufe]} aus dem {lj}. Lernjahr</p>
      </fieldset>
      </>}
      {stimmen.varianten.length > 1 && (
        <fieldset>
          <legend>Männerstimme</legend>
          <div className="optionen reihe">
            {stimmen.varianten.map((s) => (
              <button key={s.id} type="button" className={stimme === s.id ? 'wahl gewaehlt' : 'wahl'} onClick={() => setStimme(s.id)}>
                {s.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="aktionen">
        <button type="button" className="primaer" disabled={!lj || !gueltig}
          onClick={() => lj && gueltig && speichern({ lernjahr: lj, einheit: gueltig, stufe, stimme })}>
          {start ? 'Speichern' : 'Los geht’s'}
        </button>
        {abbrechen && <button type="button" onClick={abbrechen}>Abbrechen</button>}
      </div>
      <footer className="nachweis">
        Alle Hörtexte sind selbst geschrieben. Voix : Piper / SIWIS (CC BY 4.0) · Kyutai Pocket TTS (CC BY 4.0) ·
        CML-TTS (CC BY 4.0). Kein Konto, keine Datenerhebung: Dein Lernstand bleibt auf diesem Gerät.
        {Object.keys(bildNachweise).length > 0 && (
          <details className="bildnachweis">
            <summary>Bildnachweise</summary>
            <ul>
              {Object.entries(bildNachweise).map(([pfad, b]) => (
                <li key={pfad}>
                  {b.titel ?? pfad.split('/').pop()}: <a href={b.quelle} target="_blank" rel="noreferrer">{b.urheber}</a>, {b.lizenz}
                </li>
              ))}
            </ul>
          </details>
        )}
      </footer>
    </main>
  )
}

function Uebersicht({ e, ergebnisse, oeffne, einstellen }: {
  e: Einstellungen
  ergebnisse: Ergebnisse
  oeffne: (a: Aufgabe, m: Modus) => void
  einstellen: () => void
}) {
  const liste = useMemo(() => {
    const l = sichtbareAufgaben(alleAufgaben, { mitEntwuerfen: MIT_ENTWUERFEN })
    return sortiereNachBuch(fuerLernjahr(l, e.lernjahr, e.stufe ?? 'difficile'), einheiten)
  }, [e.lernjahr, e.stufe])
  const gruppen = new Map<string, Aufgabe[]>()
  for (const a of liste) {
    const k = `${a.lernjahr}|${hauptEinheit(einheiten, a.lernjahr, a.einheit)}`
    gruppen.set(k, [...(gruppen.get(k) ?? []), a])
  }

  return (
    <main className="uebersicht">
      <header className="leiste">
        <span className="logo">EQT</span>
        <button type="button" className="stand" onClick={einstellen}>
          {e.lernjahr}. Lernjahr · {einheitName(e.lernjahr, hauptEinheit(einheiten, e.lernjahr, e.einheit))}{` · ${e.stufe ?? 'difficile'}`} ⚙︎
        </button>
      </header>
      {liste.length === 0 && <p className="leer">Für diese Auswahl gibt es noch keine Aufgaben.</p>}
      {[...gruppen.entries()].map(([k, as]) => {
        const [lj, ein] = k.split('|')
        return (
          <section key={k} className="gruppe">
            <h2>{lj}. Lernjahr · {einheitName(Number(lj), ein)}</h2>
            <ul>
              {as.map((a) => {
                const sperre = freischaltHinweis(a, e, einheiten)
                const erg = ergebnisse[a.id]
                return (
                  <li key={a.id} className={`karte ${sperre ? 'gesperrt' : ''}`}>
                    <div className="karte-text">
                      <b>{a.titel}</b>
                      <span className="meta">
                        {!istUnite(a.einheit) && `${einheitName(a.lernjahr, a.einheit)} · `}
                        {FORMAT_NAMEN[a.format]} · {stufeVon(a)} <small className="ger">{a.niveau}</small>
                        {a.status === 'entwurf' && ' · Entwurf'}
                        {erg && ` · beste: ${erg.beste}/${erg.max}`}
                      </span>
                    </div>
                    {sperre ? (
                      <span className="schloss">🔒 {sperre}</span>
                    ) : (
                      <div className="karte-knoepfe">
                        <button type="button" onClick={() => oeffne(a, 'ueben')}>{MODUS_NAMEN.ueben}</button>
                        <button type="button" className="defi" onClick={() => oeffne(a, 'defi')} title="zweimal hören, wie in der Klassenarbeit">
                          {MODUS_NAMEN.defi}
                        </button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      <p className="hinweis legende"><b>Üben:</b> so oft hören, wie du willst. <b>Défi:</b> zweimal hören, wie in der Klassenarbeit.</p>
    </main>
  )
}

export function App() {
  const [geladen, setGeladen] = useState(false)
  const [e, setE] = useState<Einstellungen | null>(null)
  const [ergebnisse, setErgebnisse] = useState<Ergebnisse>({})
  const [ansicht, setAnsicht] = useState<'liste' | 'einstellungen'>('liste')
  const [aktiv, setAktiv] = useState<{ a: Aufgabe; m: Modus } | null>(null)

  useEffect(() => {
    void Promise.all([lade<Einstellungen>('einstellungen'), lade<Ergebnisse>('ergebnisse')]).then(([es, er]) => {
      setE(es ?? null)
      setErgebnisse(er ?? {})
      setGeladen(true)
    })
  }, [])

  if (!geladen) return null
  if (!e || ansicht === 'einstellungen')
    return (
      <EinstellungenAnsicht start={e} abbrechen={e ? () => setAnsicht('liste') : undefined}
        speichern={(neu) => { setE(neu); void speichere('einstellungen', neu); setAnsicht('liste') }} />
    )
  if (aktiv)
    return (
      <Spieler key={aktiv.a.id + aktiv.m} aufgabe={aktiv.a} modus={aktiv.m} variante={e.stimme}
        zurueck={() => setAktiv(null)}
        fertig={(g: Gesamt, m: Modus) => {
          const neu = merkeErgebnis(ergebnisse, aktiv.a.id, { beste: g.punkte, max: g.max, datum: new Date().toISOString(), modus: m })
          setErgebnisse(neu)
          void speichere('ergebnisse', neu)
        }} />
    )
  return <Uebersicht e={e} ergebnisse={ergebnisse} oeffne={(a, m) => setAktiv({ a, m })} einstellen={() => setAnsicht('einstellungen')} />
}

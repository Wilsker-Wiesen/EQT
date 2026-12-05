/** Durchführung einer Aufgabe: Modus «Üben» und Modus «Défi» (zweimal hören wie in der Klassenarbeit). */
import { useEffect, useMemo, useReducer, useState } from 'react'
import { audioUrl } from '../daten/laden'
import { bilderVon, variantenPfad, type Aufgabe } from '../daten/schema'
import { bewerteAufgabe, stelleFuer, type Antwort, type Gesamt } from '../logik/auswertung'
import { audioDarfLaufen, audioGesperrt, KA_START, kaSchritt, lesezeitSekunden, type KaZustand } from '../logik/klassenarbeit'
import type { Modus } from '../logik/lernstand'
import { ItemAnsicht } from './ItemAnsicht'
import { TEMPO_JE_LERNJAHR, useAudio, type Audio } from './useAudio'

export const MODUS_NAMEN: Record<Modus, string> = { ueben: 'Üben', defi: 'Défi' }

function useBreit(): boolean {
  const q = '(min-width: 700px)'
  const [breit, setBreit] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setBreit(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return breit
}

function zeitText(s: number): string {
  const t = Math.max(0, Math.round(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

interface ItemsProps {
  aufgabe: Aufgabe
  ids: string[]
  antworten: Record<string, Antwort>
  setze: (id: string, a: Antwort) => void
  gesamt?: Gesamt
  gesperrt?: boolean
  zusatz?: (id: string) => React.ReactNode
}

/** Handy: eine Frage pro Bildschirm. iPad/Computer: alle Items als Liste. */
function Items({ aufgabe, ids, antworten, setze, gesamt, gesperrt, zusatz }: ItemsProps) {
  const breit = useBreit()
  const [pos, setPos] = useState(0)
  const items = aufgabe.items.filter((i) => ids.includes(i.id))
  const nr = (id: string) => aufgabe.items.findIndex((i) => i.id === id) + 1
  // Abschnitt einer Frage: die letzte Zwischenüberschrift bis zu ihr (z. B. «Document 2 : …»)
  const abschnittVon = (id: string) => {
    let a: string | undefined
    for (const i of aufgabe.items.slice(0, nr(id))) a = i.abschnitt ?? a
    return a
  }
  const zeige = (i: (typeof items)[number], k: number, alle: typeof items) => {
    const a = abschnittVon(i.id)
    // untereinander nur beim Wechsel zeigen, beim Blättern immer
    const zeigeAbschnitt = alle.length === 1 || k === 0 || abschnittVon(alle[k - 1].id) !== a
    return (
    <div key={i.id}>
      <ItemAnsicht aufgabe={aufgabe} item={i} nr={nr(i.id)} antwort={antworten[i.id] ?? null}
        setze={(a) => setze(i.id, a)} ergebnis={gesamt?.je[i.id]} gesperrt={gesperrt}
        abschnitt={zeigeAbschnitt ? a : undefined} />
      {zusatz?.(i.id)}
    </div>
    )
  }
  if (breit || items.length === 1) return <div className="items">{items.map(zeige)}</div>
  const p = Math.min(pos, items.length - 1)
  return (
    <div className="items einzeln">
      {zeige(items[p], 0, [items[p]])}
      <nav className="blaettern">
        <button type="button" disabled={p === 0} onClick={() => setPos(p - 1)}>‹ zurück</button>
        <span>{p + 1} / {items.length}</span>
        <button type="button" disabled={p === items.length - 1} onClick={() => setPos(p + 1)}>weiter ›</button>
      </nav>
    </div>
  )
}

function Steuerung({ audio, aufgabe }: { audio: Audio; aufgabe: Aufgabe }) {
  return (
    <div className="steuerung">
      {aufgabe.audio.length > 1 && (
        <div className="tracks">
          {aufgabe.audio.map((t, k) => (
            <button key={k} type="button" className={audio.track === k ? 'aktiv' : ''} onClick={() => audio.spiele(k)}>
              {t.titel ?? `Teil ${k + 1}`}
            </button>
          ))}
        </div>
      )}
      <div className="knoepfe">
        <button type="button" aria-label="5 Sekunden zurück" onClick={() => audio.springe(-5)}>↺ 5 s</button>
        <button type="button" className="haupt" aria-label={audio.laeuft ? 'Anhalten' : 'Abspielen'}
          onClick={() => (audio.laeuft ? audio.pause() : audio.zeit > 0 && audio.zeit < audio.dauer - 0.1 ? audio.weiter() : audio.spiele(audio.track))}>
          {audio.laeuft ? '❚❚' : '▶'}
        </button>
        <span className="zeit">{zeitText(audio.zeit)} / {zeitText(audio.dauer)}</span>
      </div>
      <progress max={audio.dauer || 1} value={audio.zeit} />
    </div>
  )
}

interface AuswertungProps {
  aufgabe: Aufgabe
  gesamt: Gesamt
  audio: Audio
  variante: string
}

function Transkript({ aufgabe, gesamt, audio, variante }: AuswertungProps) {
  const sp = Object.fromEntries(aufgabe.sprecher.map((s) => [s.id, s.name]))
  const falsch = new Set(
    aufgabe.items.filter((i) => gesamt.je[i.id]?.urteil !== 'richtig').flatMap((i) => i.zeilen ?? []),
  )
  const zeiten =
    variante !== 'standard' && aufgabe.varianten[variante]
      ? aufgabe.varianten[variante].zeiten
      : aufgabe.transkript.map((z) => [z.von ?? 0, z.bis ?? 0])
  return (
    <details className="transkript">
      <summary>Transkript</summary>
      {aufgabe.transkript.map((z, k) => {
        const aktiv = audio.track === z.audio && audio.laeuft && audio.zeit >= zeiten[k][0] && audio.zeit < zeiten[k][1]
        return (
          <p key={k} className={[falsch.has(k) && 'fundstelle', aktiv && 'spricht'].filter(Boolean).join(' ')}>
            <button type="button" className="mini" aria-label="Zeile anhören"
              onClick={() => audio.spiele(z.audio, zeiten[k][0], zeiten[k][1])}>▶</button>
            <b>{sp[z.sprecher] ?? z.sprecher}:</b> {z.text}
          </p>
        )
      })}
    </details>
  )
}

function StelleKnopf({ aufgabe, id, audio, variante }: { aufgabe: Aufgabe; id: string; audio: Audio; variante: string }) {
  const item = aufgabe.items.find((i) => i.id === id)!
  const s = stelleFuer(aufgabe, item, variante)
  if (!s) return null
  return (
    <button type="button" className="stelle" onClick={() => audio.spiele(s.track, Math.max(0, s.von - 0.2), s.bis + 0.2)}>
      ▶ Stelle anhören
    </button>
  )
}

interface Props {
  aufgabe: Aufgabe
  modus: Modus
  variante: string
  fertig: (g: Gesamt, modus: Modus) => void
  zurueck: () => void
}

export function Spieler({ aufgabe, modus, variante, fertig, zurueck }: Props) {
  const v = aufgabe.varianten[variante] ? variante : 'standard'
  const urls = useMemo(() => aufgabe.audio.map((t) => audioUrl(variantenPfad(t.pfad, v))), [aufgabe, v])
  const audio = useAudio(urls, TEMPO_JE_LERNJAHR[aufgabe.lernjahr] ?? 1)
  const [antworten, setAntworten] = useState<Record<string, Antwort>>({})
  const [gesamt, setGesamt] = useState<Gesamt | undefined>()
  const [runde, setRunde] = useState<string[]>(() => aufgabe.items.map((i) => i.id))
  const setze = (id: string, a: Antwort) => setAntworten((x) => ({ ...x, [id]: a }))

  const lesezeit = lesezeitSekunden(aufgabe.ablauf.lesezeit_s, aufgabe.items.length)
  const einst = { ...aufgabe.ablauf, lesezeit_s: lesezeit, anzahlTracks: aufgabe.audio.length }
  // Üben: erst Fragen und Bilder lesen, dann hören
  const [gelesen, setGelesen] = useState(false)
  const [ka, ka_] = useReducer((z: KaZustand, ev: Parameters<typeof kaSchritt>[1]) => kaSchritt(z, ev, einst), KA_START)

  // Défi: Zeit läuft in Lesezeit und Pause; Audio startet zu Beginn jedes Durchgangs bzw. Tracks
  useEffect(() => {
    if (modus !== 'defi' || (ka.phase !== 'lesezeit' && ka.phase !== 'pause')) return
    const t = setInterval(() => ka_({ typ: 'zeit', ms: 250 }), 250)
    return () => clearInterval(t)
  }, [modus, ka.phase])
  const hoerSchluessel = ka.phase === 'hoeren' ? `${ka.durchgang}-${ka.track}` : ''
  useEffect(() => {
    if (modus !== 'defi') return
    audio.beimEnde.current = () => ka_({ typ: 'trackEnde' })
    if (ka.phase === 'hoeren') audio.spiele(ka.track, 0)
    else audio.pause()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modus, hoerSchluessel])

  const pruefe = () => {
    const g = bewerteAufgabe(aufgabe, antworten)
    setGesamt(g)
    // nur der erste vollständige Durchgang zählt für den Lernstand, nicht die Fehlerrunde
    if (runde.length === aufgabe.items.length) fertig(g, modus)
  }
  const fehlerrunde = () => {
    if (!gesamt) return
    const falsch = aufgabe.items.filter((i) => gesamt.je[i.id].urteil !== 'richtig').map((i) => i.id)
    setAntworten((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !falsch.includes(k))))
    setRunde(falsch)
    setGesamt(undefined)
  }

  const kopf = (
    <header className="aufgabe-kopf">
      <button type="button" className="zurueck" onClick={() => { audio.pause(); zurueck() }}>‹ Übersicht</button>
      <span className={`modus ${modus}`}>{MODUS_NAMEN[modus]}</span>
    </header>
  )
  const einleitung = (
    <section className="einleitung">
      <h1>{aufgabe.titel}</h1>
      <p>{aufgabe.situation}</p>
      <p className="consigne">{aufgabe.consigne}</p>
      {aufgabe.consigne_de && <p className="consigne-de">{aufgabe.consigne_de}</p>}
      {aufgabe.worthilfen && aufgabe.worthilfen.length > 0 && (
        <ul className="worthilfen">
          {aufgabe.worthilfen.map((w) => <li key={w.fr}><span lang="fr">{w.fr}</span> – {w.de}</li>)}
        </ul>
      )}
    </section>
  )

  if (audio.fehler) return <main>{kopf}{einleitung}<p className="fehler">{audio.fehler}</p></main>
  if (!audio.bereit) return <main>{kopf}{einleitung}<p className="laedt">Audio wird geladen …</p></main>

  const ergebnisKopf = gesamt && (
    <section className="ergebnis">
      <p className="punkte"><b>{gesamt.punkte}</b> von {gesamt.max} Punkten</p>
      {runde.length < aufgabe.items.length && <p className="hinweis">Fehlerrunde</p>}
    </section>
  )

  if (modus === 'ueben') {
    const falschAnzahl = gesamt ? aufgabe.items.filter((i) => runde.includes(i.id) && gesamt.je[i.id].urteil !== 'richtig').length : 0
    return (
      <main>
        {kopf}
        {einleitung}
        {gelesen ? (
          <Steuerung audio={audio} aufgabe={aufgabe} />
        ) : (
          <section className="lesen">
            <p><b>Lis d’abord les questions.</b> Lies zuerst alle Fragen{bilderVon(aufgabe).length > 0 && ' und schau dir die Bilder an'}. Dann weißt du, worauf du achten musst.</p>
            <button type="button" className="primaer" onClick={() => { setGelesen(true); audio.spiele(0, 0) }}>▶ Fertig gelesen – hören</button>
          </section>
        )}
        {ergebnisKopf}
        <Items key={runde.join()} aufgabe={aufgabe} ids={runde} antworten={antworten} setze={setze} gesamt={gesamt}
          zusatz={gesamt ? (id) => <StelleKnopf aufgabe={aufgabe} id={id} audio={audio} variante={v} /> : undefined} />
        <div className="aktionen">
          {!gesamt && <button type="button" className="primaer" onClick={pruefe}>Prüfen</button>}
          {gesamt && falschAnzahl > 0 && <button type="button" className="primaer" onClick={fehlerrunde}>Fehlerrunde ({falschAnzahl})</button>}
          {gesamt && <button type="button" onClick={zurueck}>Fertig</button>}
        </div>
        {gesamt && <Transkript aufgabe={aufgabe} gesamt={gesamt} audio={audio} variante={v} />}
      </main>
    )
  }

  // Défi
  const status =
    ka.phase === 'bereit' ? null
      : ka.phase === 'lesezeit' ? `Lesezeit: noch ${Math.ceil(ka.restMs / 1000)} s`
        : ka.phase === 'hoeren' ? `${ka.durchgang}. Hören${aufgabe.audio.length > 1 ? ` · ${aufgabe.audio[ka.track].titel ?? `Teil ${ka.track + 1}`}` : ''}`
          : ka.phase === 'pause' ? `Pause: noch ${Math.ceil(ka.restMs / 1000)} s bis zum ${ka.durchgang}. Hören${aufgabe.audio.length > 1 ? ` · ${aufgabe.audio[ka.track].titel ?? `Teil ${ka.track + 1}`}` : ''}`
            : 'Hören beendet. Prüfe deine Antworten und gib ab.'
  return (
    <main>
      {kopf}
      {einleitung}
      {ka.phase === 'bereit' ? (
        <section className="defi-start">
          <p>Du hast <b>{lesezeit} s</b> Zeit, die Fragen zu lesen{bilderVon(aufgabe).length > 0 && ' und die Bilder anzuschauen'}. Dann hörst du den Text
            <b> {aufgabe.ablauf.durchgaenge}-mal</b>{aufgabe.ablauf.pause_s > 0 && <> mit {aufgabe.ablauf.pause_s} s Pause</>}.
            Anhalten und Zurückspulen gehen nicht – wie in der Klassenarbeit.</p>
          <button type="button" className="primaer" onClick={() => ka_({ typ: 'start' })}>Los geht’s</button>
        </section>
      ) : (
        <div className={`defi-status ${ka.phase}`} role="status" aria-live="polite">
          {audioDarfLaufen(ka) && <span className="welle" aria-hidden>●</span>} {status}
          {ka.phase === 'lesezeit' && (
            <button type="button" className="mini-knopf" onClick={() => ka_({ typ: 'lesenFertig' })}>Fertig gelesen – hören</button>
          )}
        </div>
      )}
      {ergebnisKopf}
      {ka.phase !== 'bereit' && (
        <Items key={runde.join()} aufgabe={aufgabe} ids={runde} antworten={antworten} setze={setze} gesamt={gesamt}
          zusatz={gesamt ? (id) => <StelleKnopf aufgabe={aufgabe} id={id} audio={audio} variante={v} /> : undefined} />
      )}
      <div className="aktionen">
        {ka.phase !== 'bereit' && !gesamt && (
          <button type="button" className="primaer" disabled={!audioGesperrt(ka)} onClick={pruefe}>Abgeben</button>
        )}
        {gesamt && <button type="button" onClick={zurueck}>Fertig</button>}
      </div>
      {gesamt && <Transkript aufgabe={aufgabe} gesamt={gesamt} audio={audio} variante={v} />}
    </main>
  )
}

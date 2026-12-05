/** Darstellung eines Items in allen sieben Formaten, mit optionaler Rückmeldung nach dem Prüfen. */
import { itemTyp, type Aufgabe, type Item } from '../daten/schema'
import { audioUrl } from '../daten/laden'
import type { Antwort, ItemErgebnis } from '../logik/auswertung'

interface Props {
  aufgabe: Aufgabe
  item: Item
  nr: number
  antwort: Antwort
  setze: (a: Antwort) => void
  ergebnis?: ItemErgebnis
  gesperrt?: boolean
  /** Zwischenüberschrift über der Frage (vom Aufrufer bestimmt) */
  abschnitt?: string
}

const URTEIL_TEXT = {
  richtig: 'Richtig',
  schreibweise: 'Richtig verstanden – achte auf die Schreibweise',
  fast: 'Fast richtig',
  falsch: 'Leider falsch',
  leer: 'Keine Antwort',
}

/** Stabile Mischung je Item (gleiche Reihenfolge bei jedem Öffnen), damit die Lösung nicht an ihrer Position erkennbar ist. */
export function reihenfolge(schluessel: string, n: number): number[] {
  let h = 2166136261
  for (let i = 0; i < schluessel.length; i++) h = Math.imul(h ^ schluessel.charCodeAt(i), 16777619)
  const r = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0
    const j = h % (i + 1)
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

function Luecke({ satz, fuellung }: { satz: string; fuellung: React.ReactNode }) {
  const [vor, nach] = satz.split('___')
  return (
    <p className="satz">
      {vor}
      <span className="luecke">{fuellung}</span>
      {nach}
    </p>
  )
}

/** Option mit Bild (Text als Beschriftung und Alternativtext) oder nur Text. */
function OptionInhalt({ text, bild }: { text: string; bild?: string }) {
  if (!bild) return <>{text}</>
  return (
    <span className="bildoption">
      <img src={audioUrl(bild)} alt={text} loading="lazy" />
      <span>{text}</span>
    </span>
  )
}

export function ItemAnsicht({ aufgabe, item, nr, antwort, setze, ergebnis, gesperrt, abschnitt }: Props) {
  const fertig = !!ergebnis
  const aus = gesperrt || fertig
  const klasse = (richtig: boolean, gewaehlt: boolean) =>
    ['wahl', gewaehlt && 'gewaehlt', fertig && richtig && 'loesung', fertig && gewaehlt && !richtig && 'irrtum']
      .filter(Boolean)
      .join(' ')

  let inhalt: React.ReactNode = null
  let loesungText: string | null = null

  const typ = itemTyp(aufgabe, item)
  switch (typ) {
    case 'qcm':
    case 'qcm_multi': {
      const it = item as Extract<Item, { optionen: string[]; frage: string }> & { bilder?: string[] }
      const l = Array.isArray(it.loesung) ? it.loesung : [it.loesung]
      const gew = Array.isArray(antwort) ? antwort : typeof antwort === 'number' ? [antwort] : []
      const multi = typ === 'qcm_multi'
      inhalt = (
        <>
          <p className="frage">{it.frage}</p>
          {multi && <p className="hinweis">Plusieurs réponses possibles</p>}
          <div className={it.bilder ? 'optionen bilder' : 'optionen'} role={multi ? 'group' : 'radiogroup'}>
            {reihenfolge(aufgabe.id + item.id, it.optionen.length).map((k, pos) => [it.optionen[k], k, pos] as const).map(([o, k, pos]) => (
              <button
                key={k}
                type="button"
                disabled={aus}
                aria-pressed={gew.includes(k)}
                className={klasse(l.includes(k), gew.includes(k))}
                onClick={() =>
                  setze(multi ? (gew.includes(k) ? gew.filter((x) => x !== k) : [...gew, k].sort()) : k)
                }
              >
                <span className="marke">{multi ? (gew.includes(k) ? '☑' : '☐') : String.fromCharCode(65 + pos)}</span>
                <OptionInhalt text={o} bild={it.bilder?.[k]} />
              </button>
            ))}
          </div>
        </>
      )
      break
    }
    case 'vrai_faux': {
      const it = item as Extract<Item, { aussage: string }>
      const ons = 'mit_on_ne_sait_pas' in aufgabe && aufgabe.mit_on_ne_sait_pas
      const wahl = ['vrai', 'faux', ...(ons ? ['on_ne_sait_pas'] : [])]
      inhalt = (
        <>
          <p className="frage">{it.aussage}</p>
          <div className="optionen reihe" role="radiogroup">
            {wahl.map((w) => (
              <button key={w} type="button" disabled={aus} aria-pressed={antwort === w}
                className={klasse(it.loesung === w, antwort === w)} onClick={() => setze(w)}>
                {w === 'on_ne_sait_pas' ? 'on ne sait pas' : w}
              </button>
            ))}
          </div>
        </>
      )
      break
    }
    case 'zuordnung': {
      const it = item as Extract<Item, { loesung: string; frage: string }>
      const ziele = ('ziele' in aufgabe && aufgabe.ziele) || []
      inhalt = (
        <>
          <p className="frage">{it.frage}</p>
          <div className={ziele.some((z) => z.bild) ? 'optionen bilder' : 'optionen'}>
            {ziele.map((z) => (
              <button key={z.id} type="button" disabled={aus} aria-pressed={antwort === z.id}
                className={klasse(it.loesung === z.id, antwort === z.id)} onClick={() => setze(z.id)}>
                <OptionInhalt text={z.text} bild={z.bild} />
              </button>
            ))}
          </div>
        </>
      )
      break
    }
    case 'luecke_auswahl': {
      const it = item as Extract<Item, { satz: string; optionen: string[] }> & { bilder?: string[] }
      const gew = typeof antwort === 'number' ? it.optionen[antwort] : null
      inhalt = (
        <>
          <Luecke satz={it.satz} fuellung={gew ?? '…'} />
          <div className={it.bilder ? 'optionen bilder' : 'optionen reihe'}>
            {reihenfolge(aufgabe.id + item.id, it.optionen.length).map((k) => [it.optionen[k], k] as const).map(([o, k]) => (
              <button key={k} type="button" disabled={aus} aria-pressed={antwort === k}
                className={klasse(it.loesung === k, antwort === k)} onClick={() => setze(k)}>
                <OptionInhalt text={o} bild={it.bilder?.[k]} />
              </button>
            ))}
          </div>
        </>
      )
      break
    }
    case 'luecke_eingabe': {
      const it = item as Extract<Item, { satz: string; loesungen: string[] }>
      loesungText = it.loesungen[0]
      inhalt = (
        <Luecke
          satz={it.satz}
          fuellung={
            <input
              aria-label={`Lücke ${nr}`}
              value={typeof antwort === 'string' ? antwort : ''}
              disabled={aus}
              autoCapitalize="off" autoCorrect="off" spellCheck={false}
              onChange={(e) => setze(e.target.value)}
            />
          }
        />
      )
      break
    }
    case 'stichwort': {
      const it = item as Extract<Item, { frage: string; loesungen: string[] }>
      loesungText = it.loesungen[0]
      inhalt = (
        <>
          <p className="frage">{it.frage}</p>
          <input
            className="stichwort"
            aria-label={it.frage}
            value={typeof antwort === 'string' ? antwort : ''}
            disabled={aus}
            autoCapitalize="off" autoCorrect="off" spellCheck={false}
            onChange={(e) => setze(e.target.value)}
          />
        </>
      )
      break
    }
  }

  return (
    <>
    {abschnitt && <h3 className="abschnitt">{abschnitt}</h3>}
    <div className={`item ${ergebnis ? 'u-' + ergebnis.urteil : ''}`}>
      <div className="item-kopf">
        <span className="nr">{nr}</span>
        {ergebnis && <span className={`urteil ${ergebnis.urteil}`}>{URTEIL_TEXT[ergebnis.urteil]}</span>}
      </div>
      {inhalt}
      {ergebnis && ergebnis.urteil !== 'richtig' && loesungText && (
        <p className="richtige">Lösung: <b>{loesungText}</b></p>
      )}
    </div>
    </>
  )
}

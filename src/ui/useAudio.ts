/**
 * Audio für eine Aufgabe: lädt alle Tracks vorab vollständig (kein Nachladen im Défi),
 * spielt einzelne Tracks oder Ausschnitte (Fundstellen) ab.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

export interface Audio {
  bereit: boolean
  fehler: string | null
  laeuft: boolean
  track: number
  zeit: number
  dauer: number
  spiele: (track: number, ab?: number, bis?: number) => void
  pause: () => void
  weiter: () => void
  springe: (sekunden: number) => void
  /** wird beim natürlichen Ende eines Tracks aufgerufen (nicht bei Ausschnitten) */
  beimEnde: React.MutableRefObject<(() => void) | null>
}

/**
 * Abspieltempo je Lernjahr: Die Sprachausgabe spricht schneller als die Lehrwerks-Audios
 * (gemessen: Découvertes 1/2 etwa 100–130, Découvertes 3/4 etwa 150 Wörter pro Minute).
 * Langsamer abspielen bei gleicher Tonhöhe; die Zeitmarken bleiben gültig.
 */
export const TEMPO_JE_LERNJAHR: Record<number, number> = { 1: 0.85, 2: 0.8, 3: 0.92, 4: 0.88 }

export function useAudio(urls: string[], tempo = 1): Audio {
  const el = useRef<HTMLAudioElement | null>(null)
  const quellen = useRef<string[]>([])
  const stopBei = useRef<number | null>(null)
  const beimEnde = useRef<(() => void) | null>(null)
  const [bereit, setBereit] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [laeuft, setLaeuft] = useState(false)
  const [track, setTrack] = useState(0)
  const [zeit, setZeit] = useState(0)
  const [dauer, setDauer] = useState(0)
  const schluessel = urls.join('|')

  useEffect(() => {
    let abgebrochen = false
    const a = new window.Audio()
    a.preload = 'auto'
    el.current = a
    a.ontimeupdate = () => {
      setZeit(a.currentTime)
      if (stopBei.current !== null && a.currentTime >= stopBei.current) {
        a.pause()
        stopBei.current = null
      }
    }
    a.onloadedmetadata = () => setDauer(a.duration)
    a.onplay = () => setLaeuft(true)
    a.onpause = () => setLaeuft(false)
    a.onended = () => {
      setLaeuft(false)
      if (stopBei.current === null) beimEnde.current?.()
      stopBei.current = null
    }
    setBereit(false)
    setFehler(null)
    Promise.all(
      schluessel.split('|').map(async (u) => {
        const r = await fetch(u)
        if (!r.ok) throw new Error(`${r.status} ${u}`)
        return URL.createObjectURL(await r.blob())
      }),
    )
      .then((blobs) => {
        if (abgebrochen) return blobs.forEach((b) => URL.revokeObjectURL(b))
        quellen.current = blobs
        a.src = blobs[0]
        setTrack(0)
        setBereit(true)
      })
      .catch((e: Error) => !abgebrochen && setFehler(`Audio konnte nicht geladen werden (${e.message}).`))
    return () => {
      abgebrochen = true
      a.pause()
      quellen.current.forEach((b) => URL.revokeObjectURL(b))
      quellen.current = []
    }
  }, [schluessel])

  const spiele = useCallback((t: number, ab = 0, bis?: number) => {
    const a = el.current
    if (!a || !quellen.current[t]) return
    if (a.src !== quellen.current[t]) {
      a.src = quellen.current[t]
      setTrack(t)
    }
    // nach jedem Quellwechsel neu setzen (manche Browser setzen das Tempo zurück)
    a.preservesPitch = true
    a.defaultPlaybackRate = tempo
    a.playbackRate = tempo
    stopBei.current = bis ?? null
    a.currentTime = ab
    void a.play()
  }, [tempo])

  const pause = useCallback(() => el.current?.pause(), [])
  const weiter = useCallback(() => void el.current?.play(), [])
  const springe = useCallback((s: number) => {
    const a = el.current
    if (a) a.currentTime = Math.max(0, Math.min(a.duration || 0, a.currentTime + s))
  }, [])

  return { bereit, fehler, laeuft, track, zeit, dauer, spiele, pause, weiter, springe, beimEnde }
}

import { useEffect, useRef, useState } from 'react'
import { Experience } from './engine/Experience'
import type { ExperienceState } from './engine/types'
import './styles.css'

const initialState: ExperienceState = { world: 'cosmos', transitioning: false, paused: false, reducedMotion: false, sound: false, hint: 'Drag to look · Shift-drag to pan · Q/E to drift · seek the amber relic', selectedBot: null, followingBot: null, discovery: null, proximityHint: '', arrivalId: 0, daylight: 1, interactables: [], construction: 0, botCount: 10 }
const worldCopy = {
  cosmos: { number: '01', title: 'A world, held in light.', description: 'The universe is not empty. It is waiting to be opened.' },
  botopia: { number: '02', title: 'Small hands. Shared purpose.', description: 'A settlement quietly making room for tomorrow.' },
  morph: { number: '03', title: 'Matter remembers movement.', description: 'Folded surfaces, suspended between gesture and form.' },
  abyss: { number: '04', title: 'Look closer. There is more.', description: 'A finite window into an apparently endless interior.' },
} as const

type BotDetails = { name: string; role: string; state: string; energy: number; cargo: number; context: string }

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const experienceRef = useRef<Experience | null>(null)
  const [state, setState] = useState(initialState)
  const [bot, setBot] = useState<BotDetails | null>(null)
  const [error, setError] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const [hintVisible, setHintVisible] = useState(true)
  const [captionVisible, setCaptionVisible] = useState(true)

  useEffect(() => {
    if (!canvasRef.current) return
    let experience: Experience
    try {
      experience = new Experience(canvasRef.current, {
        onState: (next) => { setState(next); if (next.transitioning) setHintVisible(false) },
        onBot: (id) => { if (id === null) setBot(null) },
        onAnnouncement: (message) => setAnnouncement(message),
        onError: (message) => setError(message),
      })
      experienceRef.current = experience
      ;(window as typeof window & { __INFINITE__?: Experience }).__INFINITE__ = experience
    } catch (cause) {
      setError(cause instanceof Error ? `This installation needs WebGL to render its worlds. ${cause.message}` : 'This installation needs WebGL to render its worlds.')
    }
    return () => { experience?.dispose(); experienceRef.current = null }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const hideHint = () => setHintVisible(false)
    canvas.addEventListener('pointerdown', hideHint, { once: true })
    const timer = window.setTimeout(() => setHintVisible(false), 9000)
    return () => { canvas.removeEventListener('pointerdown', hideHint); window.clearTimeout(timer) }
  }, [])

  useEffect(() => {
    if (state.transitioning) {
      setCaptionVisible(false)
      return
    }
    setCaptionVisible(true)
    const timer = window.setTimeout(() => setCaptionVisible(false), 5200)
    return () => window.clearTimeout(timer)
  }, [state.arrivalId, state.transitioning])

  useEffect(() => {
    if (state.selectedBot === null || !experienceRef.current) return
    const update = () => setBot(experienceRef.current?.getBotDetails(state.selectedBot ?? -1) ?? null)
    update()
    const interval = window.setInterval(update, 450)
    return () => window.clearInterval(interval)
  }, [state.selectedBot, state.world])

  const activate = (id: string) => {
    setHintVisible(false)
    experienceRef.current?.activateInteractable(id)
  }
  const copy = worldCopy[state.world]
  const isFollowing = state.followingBot !== null && state.followingBot === state.selectedBot

  return (
    <main className={`installation world-${state.world} ${state.paused ? 'is-paused' : ''} ${state.transitioning ? 'is-transitioning' : ''}`}>
      <canvas ref={canvasRef} className="world-canvas" aria-label="Infinite interactive 3D artwork" data-testid="world-canvas" />
      <div className="vignette" aria-hidden="true" />
      <header className="topbar">
        <div className="brand"><span className="brand-name">Infinite</span><span className="brand-tagline">There is always more within.</span></div>
        <div className="controls" aria-label="Installation controls">
          <button type="button" onClick={() => experienceRef.current?.goBack()} disabled={state.transitioning} aria-label="Go back">Back</button>
          <button type="button" onClick={() => experienceRef.current?.restart()} disabled={state.transitioning}>Restart</button>
          <button type="button" onClick={() => void experienceRef.current?.toggleSound()} aria-pressed={state.sound}>{state.sound ? 'Sound on' : 'Sound off'}</button>
          <button type="button" onClick={() => experienceRef.current?.togglePause()} aria-pressed={state.paused}>{state.paused ? 'Resume' : 'Pause'}</button>
          <button type="button" onClick={() => experienceRef.current?.setReducedMotion(!state.reducedMotion)} aria-pressed={state.reducedMotion}>{state.reducedMotion ? 'Motion reduced' : 'Reduce motion'}</button>
          {state.world === 'botopia' && <button type="button" data-testid="daylight-toggle" onClick={() => experienceRef.current?.toggleDaylight()}>{state.daylight < 0.5 ? 'Return daylight' : 'Preview night'}</button>}
        </div>
      </header>
      <section className={`world-caption ${captionVisible && !state.transitioning ? 'is-visible' : 'is-hidden'}`} aria-live="polite">
        <p className="world-index">{copy.number} <span>/</span> {state.world}</p>
        <h1>{copy.title}</h1>
        <p className="world-description">{copy.description}</p>
        {state.world === 'botopia' && <div className="construction-meter"><span>Construction</span><span>{Math.round(state.construction * 100)}%</span><div className="meter-track"><i style={{ width: `${state.construction * 100}%` }} /></div></div>}
      </section>
      <nav className="interactables" aria-label="Within reach">
        <p className="interactables-heading">Within reach <span>{state.interactables.length}</span></p>
        <div className="interactable-list">
          {state.interactables.map((item) => <button type="button" key={item.id} data-testid={`interactable-${item.id}`} onClick={() => activate(item.id)} disabled={state.transitioning}>{item.label}<span aria-hidden="true">↗</span></button>)}
        </div>
      </nav>
      {hintVisible && !state.proximityHint && <p className="exploration-hint"><span className="hint-dot" />{state.hint}</p>}
      {!state.transitioning && state.proximityHint && <p className="contextual-hint" role="status"><span className="hint-dot" />{state.proximityHint}</p>}
      {bot && <aside className="bot-card" aria-label={`${bot.name} details`}>
        <button className="dismiss" type="button" onClick={() => experienceRef.current?.dismissBot()} aria-label="Close bot details">×</button>
        <p className="bot-eyebrow">Resident {String((state.selectedBot ?? 0) + 1).padStart(2, '0')}</p>
        <h2>{bot.name}</h2>
        <p className="bot-role">{bot.role} · {bot.state}</p>
        <div className="bot-stat"><span>Energy</span><strong>{Math.round(bot.energy)}%</strong></div>
        <div className="energy-track"><i style={{ width: `${bot.energy}%` }} /></div>
        <p className="bot-cargo">Carrying {bot.cargo} {bot.cargo === 1 ? 'resource' : 'resources'}</p>
        <p className="bot-context">{bot.context}</p>
        <button className="follow-button" type="button" aria-pressed={isFollowing} onClick={() => {
          if (state.selectedBot === null) return
          if (isFollowing) experienceRef.current?.stopFollowing()
          else experienceRef.current?.followBot(state.selectedBot)
        }}>{isFollowing ? 'Stop following' : `Follow ${bot.name}`}</button>
        {isFollowing && <p className="follow-status">Following live · Esc to release</p>}
      </aside>}
      {state.discovery && <aside className="bot-card context-card" aria-label={`${state.discovery.title} details`}>
        <button className="dismiss" type="button" onClick={() => experienceRef.current?.dismissDiscovery()} aria-label="Close discovery details">×</button>
        <p className="bot-eyebrow">Discovery</p>
        <h2>{state.discovery.title}</h2>
        <p className="context-body">{state.discovery.body}</p>
      </aside>}
      <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
      {state.transitioning && <div className="transition-label" role="status">Following the thread within…</div>}
      {error && <div className="fallback" role="alert"><div><p className="world-index">Infinite / graphics notice</p><h1>A little more light is needed.</h1><p>{error}</p><button type="button" onClick={() => window.location.reload()}>Retry the installation</button></div></div>}
    </main>
  )
}

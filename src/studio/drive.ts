import { newScene, sceneInfo, scenes } from '../data/scenes'
import { type Environment, type Project, type Weather, type Finish, clamp, weathers } from './types'
import { coastKeys, circuit, type DriveMode, type DriveKeys } from '../engine/roads/simulation'

export const angles = ['quarter', 'chase', 'side', 'hood', 'high', 'orbit'] as const
export const angleLabel = {
  quarter: '前侧',
  chase: '跟车',
  side: '正侧',
  hood: '引擎盖',
  high: '航拍',
  orbit: '环绕',
}
export const daylight = ['day', 'dawn', 'night'] as const
export type Time = (typeof daylight)[number]
export type Angle = (typeof angles)[number]
export type RoadOptions = {
  route: string
  camera: Angle
  mode: DriveMode
  speed: number
  paused: boolean
  time: Time
  weather: Weather
  wetness: number
  exposure: number
  lights: boolean
  intensity: number
  quality: 'adaptive' | 'high' | 'low'
  traffic: boolean
  backgroundBlur: number
  finish: Finish | 'project'
}
export type Telemetry = {
  speed: number
  travelled: number
  lane: number
  steering: number
  edge: boolean
  braking: boolean
  frames: number
  fps: number
  quality: number
  renderer?: 'webgl' | 'cpu'
  position?: number
}
function routeDefaults(route: string) {
  if (!scenes.some((s) => s.id === route)) throw new Error('请选择内置的三维场景')
  const { weather, wetness, exposure, lights, intensity } = newScene(route)
  const time = sceneInfo(route).time
  return {
    route,
    time: time === 'studio' ? ('day' as const) : time,
    weather,
    wetness,
    exposure,
    lights,
    intensity,
  }
}
const defaults = (): RoadOptions => ({
  ...routeDefaults('neon'),
  paused: false,
  mode: 'cruise',
  speed: 50,
  camera: 'quarter',
  quality: 'adaptive',
  traffic: true,
  backgroundBlur: 0.32,
  finish: 'project',
})
export function parkedOptions(s: Environment): RoadOptions {
  const init = routeDefaults(s.scene)
  return {
    ...defaults(),
    ...init,
    paused: true,
    traffic: false,
    time: s.time ?? init.time,
    weather: s.weather,
    wetness: s.wetness,
    lights: s.lights,
    exposure: s.exposure,
    intensity: s.intensity,
    backgroundBlur: s.backgroundBlur ?? 0.32,
  }
}
export function roadPosition(metres: number) {
  return ((metres % circuit) + circuit) % circuit
}
// Links may only select built-in routes and non-destructive viewing options.
// They never load an arbitrary URL, import a design or change the saved project.
export function roadFromURL(search: string): Partial<RoadOptions> | undefined {
  const params = new URLSearchParams(search)
  const route = scenes.find((s) => s.id === params.get('drive'))?.id
  if (!route) return
  const options: Partial<RoadOptions> = { route }
  const camera = angles.find((id) => id === params.get('camera'))
  const time = daylight.find((id) => id === params.get('time'))
  const weather = weathers.find((id) => id === params.get('weather'))
  const speed = params.get('speed')
  if (camera) options.camera = camera
  if (time) options.time = time
  if (weather) options.weather = weather
  if (speed && /^\d{1,3}$/.test(speed)) options.speed = clamp(Number(speed), 10, 150)
  return options
}
export type DriveState = RoadOptions & {
  active: boolean
  status: 'idle' | 'loading' | 'ready' | 'failed'
  error?: string
}
function initialTelemetry(): Telemetry {
  return {
    speed: 0,
    travelled: 0,
    lane: -1.59,
    steering: 0,
    braking: false,
    edge: false,
    frames: 0,
    fps: 0,
    quality: 1,
  }
}

// Separate from the serialised design. Entering a test drive, braking or
// orbiting never dirty the editor's undo stack, exported project or autosave.
export class DriveSession {
  generation = 0
  state: DriveState = { ...defaults(), active: false, status: 'idle' }
  keys: DriveKeys = coastKeys()
  telemetry = initialTelemetry()
  private listeners = new Set<() => void>()
  private send = (patch: Partial<DriveState>) => {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((fn) => fn())
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  snapshot = () => this.state
  start(p: Project, options: Partial<RoadOptions> = {}) {
    const scene = p.scene
    const route = scenes.find((s) => s.id === scene.scene)?.id ?? 'neon'
    const init = { ...defaults(), ...routeDefaults(route) }
    if (route === scene.scene)
      Object.assign(init, {
        weather: scene.weather,
        wetness: scene.wetness,
        lights: scene.lights,
        exposure: scene.exposure,
        intensity: scene.intensity,
      })
    if (route === scene.scene && scene.setting === 'model' && scene.time) init.time = scene.time
    if (route === scene.scene && scene.setting === 'model')
      init.backgroundBlur = scene.backgroundBlur ?? 0.32
    const next = this.calculate(init, options)
    this.keys = coastKeys()
    this.telemetry = initialTelemetry()
    this.generation++
    this.send({ ...next, active: true, status: 'loading', error: undefined })
  }
  stop = () => {
    this.keys = coastKeys()
    this.send({ active: false, status: 'idle', error: undefined })
  }
  clear = () => {
    this.keys = coastKeys()
  }
  ready = () => {
    if (this.state.active) this.send({ status: 'ready', error: undefined })
  }
  fail = (error: string) => {
    if (this.state.active) this.send({ status: 'failed', error })
  }
  parking(): Partial<Environment> {
    const p = this.state
    if (!p.active || p.status !== 'ready') throw Error('请先等待路试场景加载完成')
    return {
      setting: 'model',
      scene: p.route,
      weather: p.weather,
      wetness: p.wetness,
      time: p.time,
      lights: p.lights,
      intensity: p.intensity,
      exposure: p.exposure,
      roadPosition: roadPosition(this.telemetry.position ?? 0),
      roadLane: clamp(this.telemetry.lane, -5.5, 5.5),
      backgroundBlur: p.backgroundBlur,
    }
  }
  private calculate(old: RoadOptions, patch: Partial<RoadOptions>): RoadOptions {
    const route = patch.route ?? old.route
    const changed = route !== old.route
    const settings = { ...old, ...(changed ? routeDefaults(route) : {}) }
    if (changed && old.route === 'studio') settings.paused = false
    const next = { ...settings, ...patch }
    if (patch.weather && patch.wetness === undefined) {
      if (patch.weather === 'rain') next.wetness = Math.max(next.wetness, 0.82)
      else if (patch.weather !== old.weather) next.wetness = patch.weather === 'sun' ? 0.02 : 0.14
    }
    if (patch.time && patch.lights === undefined) next.lights = patch.time !== 'day'
    if (route === 'studio') {
      next.weather = 'cloud'
      next.paused = true
      next.wetness = 0
      if (next.camera === 'hood' || next.camera === 'chase') next.camera = 'quarter'
    }
    next.speed = clamp(next.speed, 10, 150)
    next.wetness = clamp(next.wetness)
    next.backgroundBlur = clamp(next.backgroundBlur)
    next.exposure = clamp(next.exposure, -2, 2)
    next.intensity = clamp(next.intensity, 0.1, 2)
    return next
  }
  change = (patch: Partial<RoadOptions>) => {
    if (!this.state.active) throw new Error('请先开启三维路试')
    const next = this.calculate(this.state, patch)
    const load =
      next.route !== this.state.route || (next.time === 'night') !== (this.state.time === 'night')
    if (next.paused || next.mode !== this.state.mode || load) this.clear()
    this.send(load ? { ...next, status: 'loading', error: undefined } : next)
  }
  summary() {
    const t = this.telemetry
    const trafficAvailable = t.renderer === 'webgl' && !['studio', 'shop'].includes(this.state.route)
    return this.state.active
      ? {
          ...this.state,
          renderer: t.renderer,
          trafficAvailable,
          speedKmh: Math.round(t.speed * 3.6),
          metres: +t.travelled.toFixed(2),
          roadPosition: +roadPosition(t.position ?? 0).toFixed(2),
          lateralMetres: +t.lane.toFixed(3),
          steerDegrees: Math.round((t.steering * 180) / Math.PI),
          frames: t.frames,
          fps: t.fps,
          pixelRatio: +t.quality.toFixed(2),
          braking: t.braking,
          atRoadEdge: t.edge,
        }
      : { active: false }
  }
}
export const drive = new DriveSession()

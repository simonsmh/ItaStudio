import { clamp } from '../../studio/types'

// The centres of the four wheels live in the road frame. This is motion of
// the suspended mass relative to that frame. Positive pitch raises the nose,
// positive bank transfers weight to the outside of a left turn.
export type RideMotion = { pitch: number; bank: number; heave: number }

// Semi-implicit with the same bounded substeps as the bicycle model. With
// rates below 2.2 Hz and steps <= 1/120 s, the fastest mode has w*dt < .12.
class Spring {
  value = 0
  private velocity = 0
  private readonly omega: number
  constructor(
    hz: number,
    private damping: number,
  ) {
    this.omega = hz * 2 * Math.PI
  }
  clear() {
    this.value = this.velocity = 0
  }
  settle(target: number, dt: number) {
    const acceleration =
      this.omega * (this.omega * (target - this.value) - 2 * this.damping * this.velocity)
    this.velocity += acceleration * dt
    this.value += this.velocity * dt
    return this.value
  }
}

// A spatial ripple, not frame noise. The front and rear bump inputs have the
// correct delay in either direction. Suppress wavelengths the suspension and
// keyboard time step cannot resolve at the current speed.
function surface(s: number, v: number, frequency: number, phase: number) {
  const rate = v * frequency * 0.046
  return Math.sin(s * frequency + phase) / (1 + rate * rate)
}
function ripple(s: number, v: number) {
  return (
    0.0046 * surface(s, v, 0.49, 0.16) +
    0.0027 * surface(s, v, 1.47, 1.28) +
    0.0012 * surface(s, v, 2.8, -0.37)
  )
}

export class Suspension implements RideMotion {
  pitch = 0
  bank = 0
  heave = 0
  private longitudinal = new Spring(1.62, 0.64)
  private transverse = new Spring(1.43, 0.58)
  private vertical = new Spring(2.1, 0.76)
  clear() {
    this.pitch = this.bank = this.heave = 0
    this.longitudinal.clear()
    this.transverse.clear()
    this.vertical.clear()
  }
  update(
    dt: number,
    metres: number,
    v: number,
    a: number,
    lateralG: number,
    wheelbase: number,
    halfWidth: number,
    roughness: number,
  ) {
    // Solve in metres of jounce first. Long cars have less angular travel
    // than short ones for the same spring compression at the wheels.
    const axle = Math.max(0.7, wheelbase * 0.5)
    const track = Math.max(0.55, halfWidth * 0.83)
    const amplitude = roughness * clamp(Math.abs(v) * 0.24)
    const front = ripple(metres + axle, v) * amplitude
    const rear = ripple(metres - axle, v) * amplitude
    const nod = this.longitudinal.settle(clamp(a / 9.81, -1.12, 0.83) * 0.031 + (front - rear) * 0.5, dt)
    const lean = this.transverse.settle(clamp(lateralG, -1, 1) * 0.028, dt)
    const lift = this.vertical.settle((front + rear) * 0.5, dt)
    // Share the bump-stop clearance when braking and turning at once.
    const stroke = Math.abs(nod) + Math.abs(lean) + Math.abs(lift)
    const load = stroke > 0.043 ? 0.043 / stroke : 1
    this.pitch = (nod * load) / axle
    this.bank = (lean * load) / track
    this.heave = lift * load
  }
}

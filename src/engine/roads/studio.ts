import * as T from 'three'
import { disposeObject } from '../surfaces'

// A stationary cyclorama for inspecting vinyl under known, stable sources.
export function createStudio(night: boolean) {
  const g = new T.Group()
  const flat = new T.BoxGeometry()
  const grey = new T.MeshStandardMaterial({
    color: night ? 0x252435 : 0xaaaab3,
    roughness: 0.79,
    side: T.DoubleSide,
  })
  const black = new T.MeshStandardMaterial({ color: 0x1b1727, metalness: 0.64, roughness: 0.36 })
  const strip = new T.MeshBasicMaterial({ color: new T.Color(0xecf6ff).multiplyScalar(3.9) })
  const violet = new T.MeshBasicMaterial({ color: new T.Color(0xad71ff).multiplyScalar(2.1) })
  function box(
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    const o = new T.Mesh(flat, material)
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.rotation.x = tilt
    g.add(o)
    return o
  }
  const cove = new T.Mesh(
    new T.LatheGeometry(
      [
        new T.Vector2(9, -0.004),
        new T.Vector2(9.75, 0.13),
        new T.Vector2(10.43, 0.56),
        new T.Vector2(10.88, 1.2),
        new T.Vector2(11, 2),
        new T.Vector2(11, 7.8),
        new T.Vector2(10, 8),
        new T.Vector2(0.001, 8),
      ],
      124,
    ),
    grey,
  )
  g.add(cove)
  for (const s of [-1, 1]) {
    for (const x of [-5.2, -2.6, 0, 2.6, 5.2]) {
      box(black, x, 6.87, s * 3.15, 2.52, 0.32, 2.25, s * 0.38)
      box(strip, x, 6.69, s * 3.08, 2.47, 0.045, 2.18, s * 0.38)
      box(black, x, 7.3, s * 3.15, 0.09, 1.28, 0.09)
    }
    for (const z of [-4.87, 0, 4.87]) {
      box(black, s * 7.38, 2.29, z, 0.13, 4.41, 1.35)
      box(strip, s * 7.27, 2.29, z, 0.075, 4.28, 1.26)
    }
    for (let i = -4; i < 5; i++) {
      box(
        i === 0 ? strip : violet,
        i * 1.57,
        1.27,
        s * (Math.sqrt(10.3 ** 2 - (i * 1.57) ** 2) - 0.11),
        1.37,
        0.034,
        0.05,
      ).rotation.y = s * i * 0.16
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 512
  const c = canvas.getContext('2d')!
  c.fillStyle = night ? '#eae5ff' : '#362d41'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'italic 900 292px Inter, sans-serif'
  c.fillText('ItaStudio', 1024, 201)
  c.font = '600 45px Inter, sans-serif'
  c.fillText('L  I  V  E  R  Y      D  E  S  I  G  N        /        S  T  A  G  E     0  1', 1024, 426)
  const logo = new T.CanvasTexture(canvas)
  logo.colorSpace = T.SRGBColorSpace
  const sign = new T.MeshBasicMaterial({ map: logo, transparent: true, depthWrite: false })
  for (const side of [-1, 1]) {
    const board = new T.Mesh(new T.PlaneGeometry(6.5, 1.625), sign)
    board.position.set(0, 2.94, side * 10.41)
    if (side > 0) board.rotation.y = Math.PI
    g.add(board)
  }
  return {
    tile: () => ({
      group: g,
      lights: [
        { x: -2, y: 4.7, z: 2.7, power: 36, radius: 9, color: 0xf4edff },
        { x: 3.1, y: 5, z: -2, power: 24, radius: 10, color: 0xffffff },
        { x: 2.3, y: 2, z: 4.51, power: 21, radius: 8, color: 0xcdb1ff },
        { x: -3.5, y: 3, z: -4, power: 23, radius: 8, color: 0xb5e8ff },
      ],
    }),
    dispose() {
      disposeObject(g)
    },
  }
}

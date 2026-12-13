import * as T from 'three'

// Small, depth-tested light pools sit at the actual bezels. No screen-space coordinates.
export function headlights(group: T.Group) {
  const lights = new T.Group()
  const emit = new T.MeshBasicMaterial({ color: 0xf7fcff, toneMapped: false })
  function aura(size: number, color: number, opacity: number) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')!,
      g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [x, v] of [
      [0, 1],
      [0.14, 0.66],
      [0.42, 0.19],
      [0.69, 0.047],
      [1, 0],
    ])
      g.addColorStop(x, 'rgba(255,255,255,' + v + ')')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: new T.CanvasTexture(c),
        color,
        blending: T.AdditiveBlending,
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    sprite.scale.setScalar(size)
    sprite.renderOrder = 4
    return sprite
  }
  const glow = aura(0.23, 0x70b9ff, 0.18)
  const lens = aura(0.53, 0x87aeff, 0.31)
  for (const sign of [-1, 1]) {
    const curves = [
      [
        [-1.975, 0.699, 0.635],
        [-1.933, 0.719, 0.699],
        [-1.865, 0.744, 0.731],
        [-1.803, 0.767, 0.749],
        [-1.766, 0.781, 0.751],
      ],
      [
        [-2.157, 0.609, 0.48],
        [-2.131, 0.603, 0.565],
        [-2.098, 0.606, 0.622],
        [-2.044, 0.618, 0.703],
        [-1.966, 0.64, 0.78],
      ],
    ]
    for (const [n, line] of curves.entries()) {
      const curve = new T.CatmullRomCurve3(line.map(([x, y, z]) => new T.Vector3(x, y, z * sign)))
      const tube = new T.Mesh(new T.TubeGeometry(curve, 34, n === 0 ? 0.0058 : 0.0039, 8, false), emit)
      lights.add(tube)
      for (let i = 0; i <= 7; i++) {
        const sprite = glow.clone()
        sprite.position.copy(curve.getPointAt(i / 7))
        sprite.position.x -= 0.022
        sprite.position.y += 0.018
        sprite.position.z += 0.023 * sign
        lights.add(sprite)
      }
      if (n === 0) {
        const sp = lens.clone()
        sp.position.copy(curve.getPointAt(0.29))
        sp.position.y += 0.038
        sp.position.z += 0.037 * sign
        sp.position.x -= 0.027
        lights.add(sp)
      }
    }
  }
  group.add(lights)
  return lights
}

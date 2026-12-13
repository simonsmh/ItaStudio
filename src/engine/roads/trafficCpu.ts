import * as T from 'three'
import type { TrafficCar, TrafficDriver } from './trafficMotion'

// The software renderer already batches world parts, transforms and emissive
// materials. Partition the traffic index buffer once, keeping all vertices,
// colours and real wheel hubs. No per-frame buffer upload or WASM extension.
export function softwareTraffic(car: TrafficCar, g: T.BufferGeometry) {
  const body = new T.Group()
  const { position, axle, finish } = g.attributes
  const index = g.index!.array
  const groups = Array.from({ length: 9 }, () => [] as number[])
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t]
    let target = axle.getX(a)
    if (!target && finish.getZ(a) > 0 && Math.abs(position.getZ(a)) > 0.24) {
      target = 5 + +(position.getZ(a) < 0) + 2 * +(position.getX(a) > 0)
    }
    groups[target].push(a, index[t + 1], index[t + 2])
  }
  // Bake a soft lens, strip and projector profile into the rasterizer's
  // existing irradiance channel. Material gain remains dynamic at runtime.
  const radiance = new Float32Array(position.count)
  for (let i = 0; i < radiance.length; i++) {
    const front = position.getX(i) < 0
    const lens = front ? car.front : car.rear
    if (!finish.getZ(i)) continue
    const z = Math.abs(position.getZ(i)) - lens[2],
      y = position.getY(i) - lens[1]
    const strip = y - 0.16 * z + 0.032
    radiance[i] =
      0.12 + 1.24 * Math.exp(-940 * strip * strip) + (front ? 3.1 : 0.65) * Math.exp(-130 * (z * z + y * y))
  }
  const profile = new T.BufferAttribute(radiance, 1)
  const pieces = groups.map((triangles, j) => {
    const geometry = new T.BufferGeometry()
    for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, g.attributes[name])
    if (j >= 5) geometry.setAttribute('lightLevel', profile)
    geometry.setIndex(triangles)
    const material = new T.MeshStandardMaterial({ vertexColors: true })
    const mesh = new T.Mesh(geometry, material)
    if (j >= 1 && j <= 4) {
      const [x, y, z] = car.hubs[j - 1]
      const hub = new T.Group()
      hub.position.set(x, y, z)
      mesh.position.set(-x, -y, -z)
      hub.add(mesh)
      body.add(hub)
    } else body.add(mesh)
    return mesh
  })
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 18),
    new T.MeshBasicMaterial({ color: 0x05070b, transparent: true, opacity: 0.62 }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.scale.set(car.bounds[0] * 0.92, car.bounds[2] * 0.98, 1)
  shadow.position.y = 0.009
  body.add(shadow)

  // A low tapered wake. The rasterizer has a single translucent layer, so
  // leave the tall, illuminated volume and fine droplets to WebGL.
  const spray = new T.BufferGeometry()
  const vertices: number[] = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const t = i / 10
      const z = side * (0.08 + 0.33 * t),
        h = 0.115 + 0.12 * (1 - t)
      vertices.push(
        0,
        0.012,
        0,
        1 + 0.43 * Math.sin(i * 7.65),
        h,
        z,
        1.16 + 0.55 * Math.cos(i * 5.96),
        0.012,
        z + 0.055 * side,
      )
    }
  }
  spray.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const mist = new T.MeshBasicMaterial({ transparent: true, opacity: 0.07, side: T.DoubleSide })
  const wakes = [2, 3].map((i) => {
    const plume = new T.Mesh(spray, mist)
    const hub = car.hubs[i]
    plume.position.set(hub[0] + 0.16, 0.012, hub[2])
    body.add(plume)
    return plume
  })
  return {
    body,
    update(d: TrafficDriver, light: number, wet: number, haze: number) {
      for (let i = 0; i < 4; i++) {
        const wheel = pieces[i + 1].parent!
        wheel.rotation.set(0, i < 2 ? d.steer : 0, d.roll / car.hubs[i][3], 'YXZ')
        const m = pieces[i + 5].material
        const front = i < 2
        if (d.signal === (i % 2 ? 1 : -1)) {
          m.color.setRGB(0.83, 0.19, 0.01)
          m.emissive.setRGB(1, 0.24, 0.014)
          m.emissiveIntensity = 0.93 + light
        } else {
          const gain = front ? light : light + 1.84 * d.brake
          m.color.setScalar(0.21 + 1.5 * gain)
          if (front) m.emissive.setRGB(0.69, 0.85, 1)
          else m.emissive.setRGB(1, 0.025, 0.013)
          m.emissiveIntensity = gain * (front ? 0.33 : 0.185)
        }
      }
      const amount = (wet * Math.max(0, d.speed - 4)) / 13
      mist.visible = amount > 0.025
      if (mist.visible) {
        mist.opacity = Math.min(0.112, amount * (0.081 + 0.031 * haze))
        mist.color.setRGB(0.65 - 0.49 * light, 0.73 - 0.55 * light, 0.82 - 0.6 * light)
        for (let i = 0; i < 2; i++) {
          const pulse = Math.sin(d.roll * 2.3 + 2 * i)
          wakes[i].scale.set(
            0.5 + amount + 0.17 * pulse,
            0.61 + amount - 0.14 * pulse,
            0.78 + amount * 0.54,
          )
        }
      }
    },
    dispose() {
      for (const m of pieces) {
        m.geometry.dispose()
        m.material.dispose()
      }
      spray.dispose()
      mist.dispose()
      shadow.geometry.dispose()
      shadow.material.dispose()
      g.dispose()
    },
  }
}

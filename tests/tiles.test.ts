import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { cropCamera, tilesFor } from '../src/engine/tiles'

test('tiles preserve focal length, asymmetric lens offsets, and a gutter across the entire photo', () => {
  for (const [width, height, limit] of [
    [7680, 4320, 8192],
    [7680, 7680, 4096],
    [4320, 7680, 2048],
    [4001, 1703, 1024],
    [2112, 839, 1024],
  ]) {
    const camera = new PerspectiveCamera(27, width / height, 0.05, 150)
    camera.position.set(-7, 2.1, 4)
    camera.lookAt(0, 0.7, 0)
    camera.updateMatrixWorld()
    camera.projectionMatrix.elements[8] = -0.275
    camera.projectionMatrix.elements[9] = 0.076
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const project = (p: Vector3, cam: PerspectiveCamera, w: number, h: number) => {
      const v = p.clone().project(cam)
      return [(v.x + 1) * 0.5 * w, (1 - v.y) * 0.5 * h]
    }
    const grid = tilesFor(width, height, limit)
    let total = 0
    for (const tile of grid) {
      const { width: w, height: h, x, y, bleed: b } = tile
      assert.ok(w <= limit && h <= limit)
      assert.equal((x + b) % 2, 0)
      assert.equal((y + b) % 2, 0)
      total += Math.min(width - x - b, w - 2 * b) * Math.min(height - y - b, h - 2 * b)
      const cam = cropCamera(camera, tile)
      for (const p of [new Vector3(), new Vector3(-2, 1.2, 0.8), new Vector3(2, 0.3, -0.73)]) {
        const [ax, ay] = project(p, camera, width, height)
        const [bx, by] = project(p, cam, w, h)
        assert.ok(Math.abs(ax - bx - x) < 1e-8)
        assert.ok(Math.abs(ay - by - y) < 1e-8)
      }
    }
    assert.equal(total, width * height)
  }
})

// This module is loaded only by the local Vite cover generator. All images
// use the actual six-face project and studio lighting, including wheel edits.
import * as T from 'three'
import { Parked } from '../src/engine/roads/parked'
import { Vehicle, loader } from '../src/engine/surfaces'
import { Prints, loadPrintAssets, clearUnused } from '../src/engine/print'
import { loadGuide } from '../src/engine/guides'
import { projectTemplate } from '../src/studio/layout'
import { parseProject } from '../src/studio/files'
import { carById } from '../src/data/library'
import { getShowcase, showcases, workCamera } from '../src/studio/showcase'

const width = 2560,
  height = 1440
function lens(vehicle: Vehicle, angle: number, pitch: number) {
  const camera = new T.PerspectiveCamera(38, width / height, 0.045, 48)
  const length = vehicle.car.length
  const aim = new T.Vector3(0, Math.min(0.155 * length, 0.52 * vehicle.car.height), 0)
  camera.position
    .set(-Math.sin(angle) * Math.cos(pitch), Math.sin(pitch), Math.cos(angle) * Math.cos(pitch))
    .multiplyScalar(Math.min(9.55, length * 1.49))
    .add(aim)
  camera.lookAt(aim)
  camera.updateMatrixWorld()
  // Fit the projected outline, leaving enough space for the shadow.
  let left = 1,
    right = -1,
    top = -1,
    bottom = 1
  const v = new T.Vector3()
  for (const point of vehicle.points) {
    v.copy(point).applyMatrix4(camera.matrixWorldInverse)
    const x = v.x / -v.z,
      y = v.y / -v.z
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.max(top, y)
    bottom = Math.min(bottom, y)
  }
  const f = Math.min((width * 0.917) / (right - left), (height * 0.806) / (top - bottom))
  camera.fov = (2 * Math.atan(height / (2 * f)) * 180) / Math.PI
  camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[8] = ((right + left) * f) / width
  camera.projectionMatrix.elements[9] = ((top + bottom) * f) / height + 0.018
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  return camera
}

export async function shoot(id: string) {
  const card = showcases.find((c) => c.id === id)
  if (!card) throw Error('Unknown exhibit ' + id)
  const { angle, pitch } = workCamera(card)
  const project = parseProject(JSON.parse(JSON.stringify(await getShowcase(id))))
  const model = carById(project)
  if (!(await loadGuide(model))) throw Error('Missing guide for ' + id)
  const canvas = document.createElement('canvas')
  const prints = new Prints(5120, 8, true)
  const studio = new Parked(canvas, undefined, project.scene)
  let car: Vehicle | undefined
  try {
    const [glb] = await Promise.all([
      loader().loadAsync('./vehicles/' + project.carId + '.glb'),
      studio.ready,
      loadPrintAssets(project),
      document.fonts.ready,
    ])
    car = new Vehicle(glb.scene, model, prints)
    await car.prepareWheels(project.wheels)
    studio.attach(car, prints, project.scene)
    prints.update(project, false, 5120)
    car.update(project)
    studio.draw(project, prints, lens(car, angle, pitch), width, height, false, false)
    if (canvas.width !== width || canvas.height !== height) throw Error('Unexpected render size')
    return canvas.toDataURL('image/png').split(',')[1]
  } finally {
    car?.dispose()
    studio.dispose()
    prints.dispose()
    clearUnused(projectTemplate(true))
  }
}

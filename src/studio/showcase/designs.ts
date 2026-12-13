import type { Showcase } from '../showcase'
import { Drawing } from './drawing'
import { apex72, crane, fm86, ridge, tide } from './graphic'
import { dew, wolf, orbit, soda, fan } from './character'

const designs: Readonly<Record<string, (d: Drawing) => void>> = {
  apex72,
  crane,
  fm86,
  ridge,
  tide,
  dew,
  wolf,
  orbit,
  soda,
  fan,
}
export function compose(entry: Showcase) {
  const design = new Drawing(entry)
  designs[entry.id](design)
  return design.project
}

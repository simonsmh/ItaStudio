/**
 * Nominal values transcribed from the linked manufacturer's manuals.
 * All lengths in mm. Width always includes the mirrors. Use the normal
 * ride height (medium suspension where adjustable). These are comparison
 * points only; region, revision, options and number plate mounts can vary.
 */
export interface VehicleReference {
  source: string
  market: 'CN' | 'US'
  dimensionsMm: [number, number, number]
  wheelbaseMm: number
}
function tesla(
  market: VehicleReference['market'],
  manual: string,
  section: string,
  length: number,
  width: number,
  height: number,
  wheelbaseMm: number,
): VehicleReference {
  const host = market === 'CN' ? 'www.tesla.cn' : 'www.tesla.com'
  const language = market === 'CN' ? 'zh_cn' : 'en_us'
  const source = `https://${host}/ownersmanual/${manual}/${language}/GUID-${section}.html`
  return { source, market, dimensionsMm: [length, width, height], wheelbaseMm }
}
const three = '56562137-FC31-4110-A13C-9A9FC6657BF0'
const oldY = 'E47C4A6D-528E-419C-8C57-FD3864644C34'
const newY = '1E76B638-7B12-4D9A-8767-94B7F1E92A0E'
const oldSX = '5FB8FC1E-0B1D-4ECC-99D6-4EEE2B8FB725'
const newSX = '91E5877F-3CD2-4B3B-B2B8-B5DB4A6C0A05'
export const vehicleReferences: Readonly<Record<string, VehicleReference>> = {
  model3: tesla('CN', '2017_2023_model3', three, 4694, 2088, 1443, 2875),
  'model3-2024-base': tesla('CN', 'model3', three, 4720, 2089, 1442, 2875),
  'model3-highland': tesla('CN', 'model3', three, 4720, 2089, 1442, 2875),
  'model3-2024-performance': tesla('CN', 'model3', three, 4724, 2089, 1430, 2875),
  modely: tesla('CN', '2020_2024_modely', oldY, 4750, 2129, 1624, 2890),
  'modely-2025-base': tesla('US', 'modely', newY, 4794, 2129, 1621, 2890),
  'modely-2025-premium': tesla('CN', 'modely', newY, 4797, 2129, 1624, 2890),
  'modely-2025-performance': tesla('CN', 'modely', newY, 4796, 2129, 1611, 2890),
  'modely-l': tesla('CN', 'modely', newY, 4976, 2129, 1668, 3040),
  models: tesla('US', '2012_2020_models', oldSX, 4970, 2189, 1445, 2960),
  'models-2021': tesla('US', 'models', newSX, 5021, 2189, 1430, 2960),
  'models-2025-plaid': tesla('US', 'models', newSX, 5046, 2189, 1430, 2960),
  modelx: tesla('US', '2015_2020_modelx', oldSX, 5052, 2271, 1684, 2965),
  'modelx-2021': tesla('US', 'modelx', newSX, 5057, 2271, 1680, 2965),
}

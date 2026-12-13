import { ExternalLink } from 'lucide-react'
import { t as tr } from '../i18n'
import { faceNames, faces, type Car } from '../studio/types'
import { readinessLimits, type ModelGrade, type ModelReadiness } from '../studio/modelReadiness'

const gradeNames: Record<ModelGrade, string> = {
  S: '精细预览',
  A: '标准预览',
  B: '参考预览',
  C: '待核验',
}
const label = (grade: ModelGrade) => tr('模型准备度 {0}', grade) + ' · ' + tr(gradeNames[grade])
export function Grade({ grade }: { grade: ModelGrade }) {
  return (
    <b className="fleet-grade" data-grade={grade} title={label(grade)} aria-label={label(grade)}>
      {grade}
    </b>
  )
}

export function ModelCredit({ car }: { car: Car }) {
  if (car.source) return <small>{tr('本地模型')}</small>
  const { author, source, license, title } = car.credit
  return (
    <small className="fleet-credit">
      <a href={source} target="_blank" rel="noreferrer" title={title}>
        {author.replace(/\s*\(https?:\/\/[^)]*\)/g, '')} <ExternalLink size={12} />
      </a>{' '}
      · {license.split(' (')[0]}
    </small>
  )
}

const signed = (n: number) => (n > 0 ? '+' + n : String(n))
const percent = (n: number) => (n * 100).toFixed(2).replace(/\.00$/, '') + '%'

function Dimensions({ report: r }: { report: ModelReadiness }) {
  const reference = r.reference
  const expected = reference && [...reference.dimensionsMm, reference.wheelbaseMm]
  const dimensions = [...r.dimensionsMm, r.wheelbaseMm]
  const labels = ['车长', '车宽', '车高', '轴距']
  return (
    <section>
      <h4>
        {tr('尺寸核对')} <small>mm</small>
      </h4>
      <table>
        <thead>
          <tr>
            <th scope="col">{tr('尺寸项')}</th>
            <th scope="col">{tr('模型值')}</th>
            {reference && (
              <>
                <th scope="col">{tr('手册值')}</th>
                <th scope="col">{tr('差值')}</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {labels.map((key, i) => (
            <tr key={key}>
              <th scope="row">{tr(key)}</th>
              <td>{dimensions[i] ?? '—'}</td>
              {reference && expected && (
                <>
                  <td>{expected[i]}</td>
                  <td
                    className={
                      Math.abs(reference.deltaMm[i] / expected[i]) > readinessLimits.S.referenceError
                        ? 'fleet-warning'
                        : ''
                    }
                  >
                    {signed(reference.deltaMm[i])}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {reference ? (
        <p>
          <a href={reference.source} target="_blank" rel="noreferrer">
            {tr('车主手册')} · {reference.market} <ExternalLink size={11} />
          </a>{' '}
          {tr('手册宽度含后视镜，尺寸随配置而异。')}
        </p>
      ) : (
        <p>{tr('尚无标称尺寸对照。')}</p>
      )}
    </section>
  )
}

const notes: Record<ModelReadiness['reasons'][number], string> = {
  geometry: '车身可绘材质或几何信息不足。',
  guides: '六面投影尚未通过核验。',
  wheels: '尚未确认四轮位置与接地状态。',
  unverified: '尚未离线核验网格和六面遮罩。',
  variant: '外观经过改动，请核对原车细节。',
  concept: '概念或原型车，量产外观可能不同。',
  'low-density': '可绘网格密度低于标准预览要求。',
  density: '可绘网格密度低于精细预览要求。',
  glass: '尚未确认独立玻璃材质。',
  contact: '轮胎接地误差超出上一级范围。',
  mask: '遮罩偏差超出上一级范围。',
  dimensions: '尺寸偏差超出上一级范围。',
  'native-uv': '推荐使用独立 UV。',
  'partial-uv': '部分原车 UV 退化，建议使用独立 UV。',
}
export function VehicleReadiness({
  car,
  report: r,
  sourceUV,
  previewNote,
}: {
  car: Car
  report: ModelReadiness
  sourceUV: boolean
  previewNote: string
}) {
  const { S, A, maximum } = readinessLimits
  const reason = r.reasons.find((key) => !previewNote || (key !== 'variant' && key !== 'concept'))
  const available = tr('未测')
  const partial = r.nativeUV && r.uvRatio !== null && r.uvRatio < readinessLimits.S.uvRatio
  return (
    <div className="fleet-report">
      <section>
        <h4>
          {tr(car.make)} {tr(car.model)} <small>{tr(car.series)}</small>
        </h4>
        <ModelCredit car={car} />
        {car.derivedFrom && (
          <p>
            {tr('基础模型')} · {car.derivedFrom}
          </p>
        )}
        <strong className="fleet-note">
          <Grade grade={r.grade} />
          {tr(gradeNames[r.grade])}
        </strong>
        {previewNote && <p className="variant-note">{tr(previewNote)}</p>}
        {reason && <p>{tr(notes[reason])}</p>}
        <p>{tr('评级只评估涂装预览。模型尺寸非 CAD 数据，请勿直接裁膜。')}</p>
      </section>
      <Dimensions report={r} />
      <section>
        <h4>{tr('网格与轮轴')}</h4>
        <dl>
          <div>
            <dt>{tr('三角面总数')}</dt>
            <dd>{r.triangles.toLocaleString()}</dd>
          </div>
          <div>
            <dt>{tr('可绘三角面')}</dt>
            <dd>{r.paintTriangles?.toLocaleString() ?? available}</dd>
          </div>
          <div>
            <dt>{tr('可绘网格密度')}</dt>
            <dd>{r.density !== null ? r.density.toLocaleString() + ' / m²' : available}</dd>
          </div>
          <div>
            <dt>{tr('独立玻璃三角面')}</dt>
            <dd>{r.glassTriangles?.toLocaleString() ?? available}</dd>
          </div>
          <div>
            <dt>{tr('最大接地误差')}</dt>
            <dd>{r.contactErrorMm === null ? available : r.contactErrorMm + ' mm'}</dd>
          </div>
        </dl>
        {r.glassTriangles !== null && r.glassTriangles > 0 && (
          <p>{tr('按独立玻璃材质计数，实车透光率未测。')}</p>
        )}
        {car.source && <p>{tr('车身材质由导入时指定，尺寸按输入的车长缩放。')}</p>}
      </section>
      <section>
        <h4>{tr('投影与贴图')}</h4>
        {r.guides && (
          <>
            <dl className="fleet-coverage">
              {faces.map((face) => (
                <div key={face}>
                  <dt>{tr(faceNames[face])}</dt>
                  <dd>{percent(r.guides![face])}</dd>
                </div>
              ))}
            </dl>
            <p>{tr('各视图中可绘像素所占比例，含车身周围留白。')}</p>
          </>
        )}
        <dl>
          <div>
            <dt>{tr('最大遮罩偏差')}</dt>
            <dd>{r.maxMismatch === null ? available : percent(r.maxMismatch)}</dd>
          </div>
          <div>
            <dt>{tr('原车 UV')}</dt>
            <dd>{tr(r.nativeUV ? '可直接导入' : sourceUV ? '源 UV 重排' : '使用独立 UV')}</dd>
          </div>
          <div>
            <dt>{tr('非退化 UV 面积占比')}</dt>
            <dd>{r.uvRatio === null ? available : percent(r.uvRatio)}</dd>
          </div>
        </dl>
        {partial && reason !== 'partial-uv' && <p className="fleet-warning">{tr(notes['partial-uv'])}</p>}
        {r.uvRatio !== null && <p>{tr('按可绘网格面积统计首组 UV。镜像或重叠区域也可能有效。')}</p>}
      </section>
      <section>
        <h4>{tr('分级依据')}</h4>
        <p>
          <b>S</b>{' '}
          {tr(
            '满足 A，密度 ≥ {0}，原车 UV 可用且有效面积 ≥ {1}，接地误差 ≤ {2}，遮罩偏差 ≤ {3}。',
            S.density,
            percent(S.uvRatio),
            S.contactMm + ' mm',
            percent(S.mismatch),
          )}
        </p>
        <p>
          <b>A</b>{' '}
          {tr(
            '六面与轮轴通过核验，玻璃分离，密度 ≥ {0}，接地误差 ≤ {1}，遮罩偏差 ≤ {2}。',
            A.density,
            A.contactMm + ' mm',
            percent(A.mismatch),
          )}
        </p>
        <p>
          <b>B</b>{' '}
          {tr(
            '可绘车身，接地误差 ≤ {0}，内置车型须通过六面检查且遮罩偏差 ≤ {1}。改型、概念车和本地模型最高为 B。',
            maximum.contactMm + ' mm',
            percent(maximum.mismatch),
          )}
        </p>
        <p>
          <b>C</b> {tr('基础信息不完整或需校准，仍可试用。')}
        </p>
        <p>
          {tr(
            '密度按可绘三角面数每平方米计算。有手册时，S 与 A 的最大尺寸偏差分别为 {0} 与 {1}。',
            percent(S.referenceError),
            percent(A.referenceError),
          )}
        </p>
      </section>
    </div>
  )
}

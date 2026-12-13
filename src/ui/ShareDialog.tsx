import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, ExternalLink, Eye, FileImage, Link, ShieldCheck } from 'lucide-react'
import { t } from '../i18n'
import { carById } from '../data/library'
import { sceneInfo } from '../data/scenes'
import { saveBlob } from '../studio/files'
import {
  createShareLink,
  createShareFile,
  shareLimits,
  type ShareReport,
  type ShareMeta,
} from '../studio/shareLink'
import { studio } from '../studio/store'
import { useStudio, viewport } from './session'
import { Toggle } from './Common'
import './shareDialog.css'

type Result = { project: typeof studio.project; meta: ShareMeta; report?: ShareReport; error?: string }
export function ShareDialog() {
  const { project } = useStudio()
  const car = carById(project)
  const [title, name] = useState('')
  const [author, credit] = useState('')
  const [description, describe] = useState('')
  const [shot, include] = useState(true)
  const [result, ready] = useState<Result>()
  const [response, say] = useState<{ report: ShareReport; text: string; error?: boolean }>()
  const field = useRef<HTMLInputElement>(null)
  const preview = useMemo(() => {
    const camera = viewport.stage?.cameraState
    try {
      return { camera, image: studio.previewProvider?.(project)?.image }
    } catch {
      return { camera }
    }
  }, [project])
  const meta = useMemo<ShareMeta>(
    () => ({ title, author, description, ...(shot && preview.camera ? { camera: preview.camera } : {}) }),
    [title, author, description, shot, preview],
  )
  useEffect(() => {
    const handle = window.setTimeout(() => {
      try {
        ready({ project, meta, report: createShareLink(project, meta) })
      } catch (e) {
        ready({ project, meta, error: e instanceof Error ? e.message : '无法生成分享链接' })
      }
    }, 125)
    return () => clearTimeout(handle)
  }, [project, meta])
  const current = result?.meta === meta && result.project === project ? result : undefined
  const report = current?.report
  const info = report && response?.report === report ? response : undefined
  const url = report?.url
  const copy = async () => {
    if (!url || !report) return
    try {
      await navigator.clipboard.writeText(url)
      say({ report, text: '只读链接已复制' })
    } catch {
      if (field.current?.value === url) {
        field.current.focus()
        field.current.select()
      }
      say({ report, text: '复制受限，请手动复制上方链接', error: true })
    }
  }
  const pack = () => {
    if (!report) return
    try {
      const blob = createShareFile(project, meta)
      saveBlob(blob, (title.trim() || 'ItaStudio') + '.ita')
      say({ report, text: '已下载精简工程' })
    } catch (e) {
      say({ report, text: e instanceof Error ? e.message : '无法打包分享文件', error: true })
    }
  }
  const local = report && (report.cars || report.uploads || report.fonts)
  const colors = [project.paint.base, project.paint.primary, project.paint.accent, project.paint.line]
  return (
    <div className="share-form">
      <div className="share-setup">
        <section>
          <div
            className="share-postcard"
            style={{ background: 'linear-gradient(125deg,' + colors.join(',') + ')' }}
          >
            {preview.image ? (
              <img src={preview.image} alt={t('当前取景')} />
            ) : (
              <FileImage size={32} aria-hidden />
            )}
            <div>
              <Eye size={14} /> {t('只读预览')}
            </div>
          </div>
          <div className="share-caption">
            <strong>
              {t(car.make)} {t(car.model)}
            </strong>
            <div aria-hidden>
              {colors.map((c, i) => (
                <i key={i} style={{ background: c }} />
              ))}
            </div>
          </div>
          <p>
            {t(sceneInfo(project.scene.scene).name)}
            {report ? ' · ' + t('{0} 个可见图层', report.layers) : ''}
          </p>
          <Toggle checked={shot && !!preview.camera} label="保留相机取景" onChange={include} />
        </section>
        <section className="share-metadata">
          <label>
            {t('公开标题')}
            <input
              type="text"
              value={title}
              maxLength={shareLimits.title}
              autoComplete="off"
              onChange={(e) => name(e.currentTarget.value)}
              placeholder="ItaStudio"
            />
          </label>
          <label>
            {t('署名')}
            <input
              type="text"
              value={author}
              maxLength={shareLimits.author}
              autoComplete="off"
              onChange={(e) => credit(e.currentTarget.value)}
              placeholder={t('选填')}
            />
          </label>
          <label>
            {t('设计说明')}
            <textarea
              rows={3}
              value={description}
              maxLength={shareLimits.description}
              onChange={(e) => describe(e.currentTarget.value)}
              placeholder={t('介绍配色、灵感或值得放大的细节')}
            />
          </label>
        </section>
      </div>
      <div className="share-audit">
        <ShieldCheck size={19} />
        <div>
          <strong>
            {report ? t('已排除 {0} 个隐藏图层和未使用的素材', report.hidden) : t('检查分享内容')}
          </strong>
          <p>{t('工程名和本机记录不会带出。持有链接的人可以查看、转发或创建副本。')}</p>
          {!!local && report && (
            <p>
              {t(
                '文件包含用到的原始素材。图片 {0}，字体 {1}，车型 {2}。原文件可能带有元数据。',
                report.uploads,
                report.fonts,
                report.cars,
              )}
            </p>
          )}
          {report?.message && <p className="share-reason">{t(report.message)}</p>}
        </div>
      </div>
      {url && report && (
        <div className="share-link">
          <Link size={16} />
          <input
            ref={field}
            aria-label={t('只读链接')}
            readOnly
            spellCheck={false}
            value={url}
            onFocus={(e) => e.currentTarget.select()}
          />
          <small>
            {report.chars} / {shareLimits.url}
          </small>
        </div>
      )}
      <div className="share-buttons">
        <button
          type="button"
          disabled={!report}
          className={report && !url ? 'primary' : 'subtle'}
          onClick={pack}
        >
          <Download />
          {t('下载精简工程')}
        </button>
        <div />
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className="subtle">
            <ExternalLink />
            {t('查看预览')}
          </a>
        )}
        {url && (
          <button type="button" className="primary" onClick={() => void copy()}>
            {info?.text === '只读链接已复制' ? <Check /> : <Copy />}
            {t('复制只读链接')}
          </button>
        )}
      </div>
      <div
        className="share-feedback"
        data-error={!!(current?.error || info?.error)}
        role="status"
        aria-live="polite"
      >
        {current?.error
          ? t(current.error)
          : info
            ? t(info.text)
            : !current
              ? t('正在生成…')
              : t('在浏览器内生成，不会上传设计')}
      </div>
    </div>
  )
}

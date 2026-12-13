import { useEffect, useRef, useState } from 'react'
import { CopyPlus, Download, ShieldCheck, X } from 'lucide-react'
import { t } from '../i18n'
import type { SharedDesign } from '../studio/shareLink'
import type { PublicActions } from '../studio/publicRoute'
import { saveBlob } from '../studio/files'
import { studio, type Poster } from '../studio/store'
import { versionPictures } from '../studio/versionPreview'
import { home } from '../engine/stage'
import {
  versionTitle,
  versionFailure,
  versionTitleLimit,
  copySharedVersion,
  type VersionInput,
} from '../studio/versions'
import { Spinner } from './Common'

export function CopyShared({
  item,
  actions,
  close,
  image,
}: {
  item: SharedDesign
  actions: PublicActions
  close: () => void
  image?: () => Poster | undefined
}) {
  const [title, name] = useState(() => versionTitle(t('{0} · 副本', item.title)))
  const [busy, setBusy] = useState(false)
  const [error, note] = useState('')
  const modal = useRef<HTMLDialogElement>(null)
  const task = useRef<AbortController | null>(null)
  useEffect(() => {
    const el = modal.current!
    el.showModal()
    return () => {
      task.current?.abort()
      el.close()
    }
  }, [])
  async function copy() {
    if (task.current || !versionTitle(title)) return
    const ctl = new AbortController()
    task.current = ctl
    setBusy(true)
    note('')
    try {
      // First and only entry to the private repository from a public work.
      // Do not read storage just to render this prompt.
      const editingHere = studio.state.ready
      await actions.prepare()
      ctl.signal.throwIfAborted()
      const prior = studio.project
      const isCurrent = () => studio.project === prior && !studio.drafting
      const outgoing: VersionInput | undefined =
        editingHere || studio.resumed ? { project: prior, camera: studio.restoreView ?? home } : undefined
      const src: VersionInput = { project: item.project, camera: item.camera ?? home }
      let poster: Poster | undefined
      try {
        poster = image?.()
      } catch {
        /* A failed capture can still use an artwork proof. */
      }
      const [copyPictures, backupPictures] = await Promise.all([
        versionPictures(item.project, poster),
        outgoing ? versionPictures(prior, studio.firstFrame) : undefined,
      ])
      ctl.signal.throwIfAborted()
      Object.assign(src, copyPictures)
      if (outgoing) Object.assign(outgoing, backupPictures)
      const { branch } = await copySharedVersion(src, { title, note: '' }, outgoing, {
        signal: ctl.signal,
        isCurrent,
      })
      ctl.signal.throwIfAborted()
      if (!isCurrent()) throw Error('changed')
      studio.replace(branch.project)
      studio.resumed = true
      studio.firstFrame = poster
      studio.restoreView = branch.camera ?? home
      await studio.persist(poster)
      ctl.signal.throwIfAborted()
      if (studio.state.save === 'unsaved') studio.notify('副本已写入版本库，当前草稿无法自动保存', true)
      else studio.notify(outgoing ? '已建立副本，原稿已存入版本库' : '已建立可编辑副本')
      actions.editor()
    } catch (err) {
      if (ctl.signal.aborted) return
      const code = versionFailure(err, 'write').code
      note(
        t(
          code === 'quota'
            ? '本机空间不足，原稿未更改。可下载工程。'
            : code === 'changed'
              ? '原稿已更改，请重新创建副本'
              : '无法写入本地版本库，原稿未更改。可下载工程。',
        ),
      )
    } finally {
      task.current = null
      if (!ctl.signal.aborted) setBusy(false)
    }
  }
  function download() {
    const file = { ...item.project, name: versionTitle(title) || item.title, camera: item.camera }
    saveBlob(new Blob([JSON.stringify(file)], { type: 'application/json' }), file.name + '.ita')
  }
  return (
    <dialog
      className="modal read-confirm"
      ref={modal}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      aria-label={t('创建可编辑副本')}
    >
      <form
        className="modal-inner"
        onSubmit={(e) => {
          e.preventDefault()
          void copy()
        }}
      >
        <div className="modal-head">
          <h2>{t('创建可编辑副本')}</h2>
          <button type="button" onClick={close} disabled={busy} aria-label={t('关闭对话框')}>
            <X size={18} />
          </button>
        </div>
        <label>
          {t('副本名称')}
          <input
            maxLength={versionTitleLimit}
            autoFocus
            type="text"
            value={title}
            onChange={(e) => name(e.currentTarget.value)}
            disabled={busy}
          />
        </label>
        <p>
          <ShieldCheck size={17} />
          {t('确认后将在本机打开新版本。已有草稿会先存入工程版本库，原分享保持不变。')}
        </p>
        {error && <div role="alert">{error}</div>}
        <div className="read-confirm-actions">
          <button className="subtle" type="button" onClick={download} disabled={busy}>
            <Download size={16} />
            {t('下载工程')}
          </button>
          <button className="primary" type="submit" disabled={busy || !versionTitle(title)}>
            {busy ? <Spinner /> : <CopyPlus size={16} />}
            {t('创建并编辑')}
          </button>
        </div>
      </form>
    </dialog>
  )
}

import { t as tr } from './i18n'
import '@fontsource/playfair-display/latin-900-italic.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource-variable/inter'
import './ui/base.css'
import './ui/panels.css'
import './ui/responsive.css'
import './ui/road-controls.css'
import './ui/graphics.css'
import './ui/language.css'
import { initLanguage, locale } from './i18n'
import { publicRoute, workHash, type PublicActions } from './studio/publicRoute'
import { createRoot } from 'react-dom/client'
import { useCallback, useState, useSyncExternalStore, useEffect, lazy, Suspense } from 'react'
import { drive, roadFromURL } from './studio/drive'
import { teslaTemplates } from './engine/tesla'
import { editionFromURL } from './editions'
import { paletteFromURL } from './studio/paletteLink'
import { Header, Selectors, Rail, ViewTools, PreviewExit, useShortcuts } from './ui/Chrome'
import { Notice, SelectionTools, Viewport } from './ui/Viewport'
import { Floating } from './ui/Floating'
import { Gizmo } from './ui/Gizmo'
import { Dialogs } from './ui/Dialogs'
import { studio } from './studio/store'
import { connectMCP } from './studio/webmcp'
import { useStudio, viewport } from './ui/session'
import { home } from './engine/stage'
import type { CameraState } from './studio/types'
const FlatDesk = lazy(() => import('./ui/FlatDesk').then(({ FlatDesk }) => ({ default: FlatDesk })))
const Concepts = lazy(() => import('./ui/Concepts').then(({ Concepts }) => ({ default: Concepts })))
const Drive = lazy(() => import('./ui/Drive'))

const PublicView = lazy(() => import('./ui/PublicView').then(({ PublicView }) => ({ default: PublicView })))
const Gallery = lazy(() => import('./ui/Gallery').then(({ Gallery }) => ({ default: Gallery })))

function App({ actions }: { actions: PublicActions }) {
  // Re-render existing components in place. In particular, do not unmount
  // the WebGL context or reset a user's selection when changing language.
  useSyncExternalStore(locale.subscribe, locale.current)
  const { preview, panel, flat, dialog, galleryEntry } = useStudio()
  const driving = useSyncExternalStore(drive.subscribe, drive.snapshot).active
  const [editorLoaded, initEditor] = useState(!driving)
  useEffect(() => {
    if (!driving) initEditor(true)
  }, [driving])
  const [camera, set] = useState<CameraState>(home)
  const onCamera = useCallback(
    (next: CameraState) =>
      set((prev) => (prev.view === next.view && prev.zoom === next.zoom ? prev : next)),
    [],
  )
  useShortcuts()
  return (
    <>
      {(editorLoaded || !driving) && (
        <div
          inert={driving}
          aria-hidden={driving || undefined}
          className={
            'app' +
            (preview ? ' preview' : '') +
            (panel && dialog !== 'concepts' ? ' panel-open' : '') +
            (!preview && flat && dialog !== 'concepts' ? ' flat-open' : '')
          }
        >
          {!preview && <Header />}
          <main className="workspace" aria-label={tr('痛车设计工作区')}>
            <Viewport onCamera={onCamera} />
            {preview ? (
              <PreviewExit />
            ) : (
              <>
                <Gizmo />
                <Selectors />
                <Rail />
                <ViewTools camera={camera} />
                <SelectionTools />
                {flat && (
                  <Suspense fallback={null}>
                    <FlatDesk />
                  </Suspense>
                )}
                <Floating />
              </>
            )}
          </main>
          <Dialogs />
          {dialog === 'gallery' && (
            <Suspense fallback={null}>
              <Gallery
                initialId={galleryEntry}
                onView={actions.view}
                onClose={() => studio.ui({ dialog: null, galleryEntry: undefined })}
              />
            </Suspense>
          )}
          {dialog === 'concepts' && (
            <Suspense fallback={null}>
              <Concepts />
            </Suspense>
          )}
          <Notice />
        </div>
      )}
      {driving && (
        <Suspense
          fallback={
            <div className="opening-road">
              {tr('正在载入三维路试…')} <button onClick={drive.stop}>{tr('取消')}</button>
            </div>
          }
        >
          <Drive />
        </Suspense>
      )}
    </>
  )
}
function applyStartupOptions() {
  const road = roadFromURL(location.search)
  if (road) drive.start(studio.project, road)
  else {
    const paletteEntry = paletteFromURL(location.search)
    const wrap = new URLSearchParams(location.search).get('wrap')
    const presetEntry = editionFromURL(location.search)?.id
    if (presetEntry) studio.ui({ dialog: 'presets', presetEntry })
    else if (paletteEntry) studio.ui({ dialog: 'palette', paletteEntry })
    else if (wrap && teslaTemplates.some((t) => t.id === wrap))
      studio.ui({ dialog: 'export', exportTemplate: wrap })
  }
}

async function start() {
  const root = createRoot(document.querySelector('#root')!)
  const language = initLanguage()
  // A public link is a separate document state. Never start the personal
  // repository, access saved fonts, honour query actions or advertise editing
  // tools until the visitor explicitly enters the editor or creates a copy.
  let projectReady: Promise<void> | undefined
  const prepare = () => (projectReady ??= studio.start())
  let editing = false,
    nonce = 0
  let disconnect: (() => void) | undefined
  let pending = Promise.resolve()
  let mounted = true
  let active = publicRoute(location.hash)
  let lastHash = location.hash
  const navigate = (hash: string) => {
    const url = new URL('.', location.href)
    url.hash = hash
    history.pushState(null, '', url)
    void render()
  }
  const actions: PublicActions = {
    view: (id, tip) => navigate(workHash(id, tip)),
    gallery: (id) => {
      if (!editing && projectReady && id) {
        studio.ui({ dialog: 'gallery', galleryEntry: id })
        navigate('')
      } else navigate(id ? '#gallery=' + encodeURIComponent(id) : '#gallery')
    },
    editor: () => navigate(''),
    prepare,
  }
  async function render(initial = false) {
    const hash = location.hash
    lastHash = hash
    const route = publicRoute(hash)
    if (!route && !active && !initial && editing) return
    const ticket = ++nonce
    const current = () => mounted && ticket === nonce
    active = route
    if (route) {
      if (editing) {
        editing = false
        disconnect?.()
        disconnect = undefined
        drive.stop()
        viewport.cancel?.()
        studio.allowAgentPreviews(false)
        studio.finish()
        studio.restoreView = studio.cameraProvider?.()
        studio.rememberFrame()
        if (studio.state.save === 'saving') void studio.persist(studio.firstFrame)
        studio.ui({ dialog: null, galleryEntry: undefined })
      }
      await language
      if (!current()) return
      root.render(
        <Suspense
          fallback={
            <div role="status" className="opening-road">
              {tr('正在载入…')}
            </div>
          }
        >
          {route.kind === 'gallery' ? (
            <Gallery key={ticket} onView={actions.view} onClose={actions.editor} initialId={route.id} />
          ) : (
            <PublicView route={route} key={ticket} actions={actions} />
          )}
        </Suspense>,
      )
      return
    }
    await Promise.all([prepare(), language])
    if (!current()) return
    if (initial) applyStartupOptions()
    editing = true
    root.render(<App actions={actions} />)
    // Serialize registration across rapid Back/Forward traversals, including
    // legacy WebMCP contexts with asynchronous registration.
    pending = pending
      .then(async () => {
        if (!current() || !editing) return
        const close = await connectMCP(
          studio,
          () => viewport.stage,
          () => editing && !publicRoute(location.hash),
        )
        if (!current() || !editing) close()
        else disconnect = close
      })
      .catch(() => {
        if (current()) studio.ui({ mcp: '不可用，请检查浏览器设置' })
      })
  }
  const follow = () => {
    if (location.hash !== lastHash) void render()
  }
  window.addEventListener('hashchange', follow)
  window.addEventListener('popstate', follow)
  if (import.meta.hot)
    import.meta.hot.dispose(() => {
      mounted = false
      window.removeEventListener('hashchange', follow)
      window.removeEventListener('popstate', follow)
      disconnect?.()
      root.unmount()
    })
  await render(true)
}
void start()

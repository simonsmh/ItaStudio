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

function App() {
  // Re-render existing components in place. In particular, do not unmount
  // the WebGL context or reset a user's selection when changing language.
  useSyncExternalStore(locale.subscribe, locale.current)
  const { preview, panel, flat, dialog } = useStudio()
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
async function start() {
  await Promise.all([studio.start(), initLanguage()])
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
  const root = createRoot(document.querySelector('#root')!)
  root.render(<App />)
  const close = await connectMCP(studio, () => viewport.stage).catch(() =>
    studio.ui({ mcp: '不可用，请检查浏览器设置' }),
  )
  if (import.meta.hot)
    import.meta.hot.dispose(() => {
      close?.()
      root.unmount()
    })
}
void start()

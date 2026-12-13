import '@fontsource/playfair-display/latin-900-italic.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource-variable/inter'
import './ui/base.css'
import './ui/panels.css'
import './ui/responsive.css'
import { createRoot } from 'react-dom/client'
import { useCallback, useState } from 'react'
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

function App() {
  const { preview, panel } = useStudio()
  const [camera, set] = useState<CameraState>(home)
  const onCamera = useCallback(
    (next: CameraState) =>
      set((prev) => (prev.view === next.view && prev.zoom === next.zoom ? prev : next)),
    [],
  )
  useShortcuts()
  return (
    <div className={'app' + (preview ? ' preview' : '') + (panel ? ' panel-open' : '')}>
      {!preview && <Header />}
      <main className="workspace" aria-label="痛车设计工作区">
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
            <Floating />
          </>
        )}
      </main>
      <Dialogs />
      <Notice />
    </div>
  )
}
async function start() {
  await studio.start()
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

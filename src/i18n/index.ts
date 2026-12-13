import type { Asset } from '../studio/types'

export const languageNames = {
  'zh-CN': '简体中文',
  'zh-Hant': '繁體中文',
  en: 'English',
  ja: '日本語',
  ko: '한국어',
} as const
export type Language = keyof typeof languageNames
export type Preference = Language | 'auto'
export const languageKey = 'itastudio:language:v1'
export const supported = Object.keys(languageNames) as Language[]
export function matchLanguage(input: string | null | undefined): Language | undefined {
  if (!input) return
  const [primary, ...tags] = input.toLowerCase().replaceAll('_', '-').split('-')
  if (primary === 'zh') {
    if (tags.includes('hans')) return 'zh-CN'
    return tags.some((tag) => ['hant', 'tw', 'hk', 'mo'].includes(tag)) ? 'zh-Hant' : 'zh-CN'
  }
  if (primary === 'en' || primary === 'ja' || primary === 'ko') return primary
}
export function browserLanguage(languages: readonly string[], fallback?: string): Language {
  for (const tag of [...languages, fallback]) {
    const match = matchLanguage(tag)
    if (match) return match
  }
  return 'en'
}

interface Messages {
  ui: Record<string, string>
  names: Record<string, string>
  suffixes: Record<string, string>
}
const loaders = {
  en: () => import('./en.json'),
  ja: () => import('./ja.json'),
  ko: () => import('./ko.json'),
  'zh-Hant': () => import('./zh-Hant.json'),
}
let strings: Messages = { ui: {}, names: {}, suffixes: {} }
let state: { pref: Preference; language: Language } = { pref: 'auto', language: 'zh-CN' }
let version = 0
const listeners = new Set<() => void>()
const own = (data: Record<string, string>, key: string) =>
  Object.hasOwn(data, key) ? data[key] : undefined
const han = /[\u3400-\u9fff]/
export const locale = {
  current: () => state,
  subscribe: (fn: () => void) => {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
}
function browser() {
  return browserLanguage(navigator.languages ?? [], navigator.language)
}
export async function selectLanguage(pref: Preference, persist = true) {
  const token = ++version
  const language = pref === 'auto' ? browser() : pref
  const data =
    language === 'zh-CN' ? { ui: {}, names: {}, suffixes: {} } : (await loaders[language]()).default
  if (token !== version) return
  strings = data
  state = { language, pref }
  document.documentElement.lang = language
  document.title = t('ItaStudio · 3D 痛车设计工作室')
  if (persist) {
    try {
      if (pref === 'auto') localStorage.removeItem(languageKey)
      else localStorage.setItem(languageKey, pref)
    } catch {
      /* The choice still works in this tab. */
    }
    try {
      const url = new URL(location.href)
      if (url.searchParams.has('lang')) {
        url.searchParams.delete('lang')
        history.replaceState(history.state, '', url)
      }
    } catch {
      /* Some embedded views disallow URL changes. */
    }
  }
  for (const fn of listeners) fn()
}
export async function initLanguage() {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(languageKey)
  } catch {
    /* blocked storage */
  }
  const link = new URLSearchParams(location.search).get('lang')
  const pref = link === 'auto' ? 'auto' : (matchLanguage(link) ?? matchLanguage(saved) ?? 'auto')
  const change = () => {
    if (state.pref === 'auto') void selectLanguage('auto', false).catch(() => {})
  }
  try {
    await selectLanguage(pref, false)
  } catch {
    await selectLanguage('zh-CN', false)
  }
  addEventListener('languagechange', change)
  if (import.meta.hot) import.meta.hot.dispose(() => removeEventListener('languagechange', change))
}

function lookup(key: string, game?: string): string | undefined {
  return (game && own(strings.names, game + '/' + key)) || own(strings.ui, key) || own(strings.names, key)
}

export function assetName(a: Pick<Asset, 'name' | 'game' | 'type'>) {
  if (state.language === 'zh-CN' || a.type === 'custom' || a.type === 'skin') return a.name
  const [base, ...suffix] = a.name.split(' · ')
  const s = suffix.join(' · ')
  return (
    own(strings.ui, a.name) ??
    [
      own(strings.names, a.game + '/' + base) ?? own(strings.names, base) ?? t(base),
      s ? (own(strings.suffixes, s) ?? t(s)) : '',
    ]
      .filter(Boolean)
      .join(' · ')
  )
}

// Static messages and named fields are translated at the display boundary.
// Never change project data, font samples, input values or command arguments.
export function t(text: string, ...args: (string | number)[]): string {
  let result = text
  if (state.language !== 'zh-CN' && (han.test(text) || text === '。')) {
    const key = text.trim()
    const translation =
      lookup(key) ?? (key.includes('\n') ? lookup(key.replace(/\s*\n\s*/g, ' ')) : undefined)
    if (translation !== undefined) result = text.replace(key, () => translation)
    else result = composed(text)
  }
  return args.length ? result.replace(/\{(\d+)\}/g, (token, i) => String(args[Number(i)] ?? token)) : result
}

// Some legacy notification producers supply a complete string. Split their
// known separators and match only full catalog terms at the edges.
function composed(text: string): string {
  // Unrecognised strings can include user-supplied project or file names.
  if (text.length > 1024) return text
  const parts = text.split(/(\s+·\s+|\s+\/\s+|\n|「|」)/)
  if (parts.length > 1) return parts.map((x) => (han.test(x) ? t(x) : x)).join('')
  const core = text.trim()
  for (let i = Math.min(core.length - 1, 96); i > 0; i--) {
    const head = core.slice(0, i),
      tail = core.slice(i)
    const value = own(strings.ui, head)
    if (value === undefined) continue
    if (
      !/^[\d\s(（#「【「“:：·\\/\-+×…，,。]/.test(tail) &&
      !/^(取消收藏|收藏|预览|删除|放置|复制|已贴到|加载|重命名|移至|选择|镜像|显示|隐藏|导入|导出|锁定|解锁|查看|打开|关闭|已切换到|移除|编辑|重置|调整|切换|替换|向上移动|向下移动|移到|正在|当前|更换|添加|切换到|工程菜单，)$/.test(
        head,
      )
    )
      continue
    const gap = state.language === 'en' || state.language === 'ko'
    return text.replace(
      core,
      () => value + (gap && !/\s$/.test(value) && !/^[\s,.]/.test(tail) ? ' ' : '') + t(tail),
    )
  }
  return text
}

export function display<T>(value: T): T {
  return (typeof value === 'string' ? t(value) : value) as T
}

// Project titles written by the user are literal. A generated starter title
// is displayed in the chosen language without rewriting the saved file.
export function projectTitle(name: string) {
  if (state.language === 'zh-CN') return name
  if (name === '未命名设计') return t(name)
  const parts = name.split(' · ')
  if (parts.length < 2 || !own(strings.names, parts[0]) || !own(strings.ui, parts[parts.length - 1]))
    return name
  return parts.map((key) => t(key)).join(' · ')
}

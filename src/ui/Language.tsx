import { useState, useSyncExternalStore } from 'react'
import { Check, Globe2 } from 'lucide-react'
import { locale, languageNames, supported, selectLanguage, t, type Preference } from '../i18n'
import { studio } from '../studio/store'
import { useOutside } from './session'

export function LanguageButton() {
  const { pref } = useSyncExternalStore(locale.subscribe, locale.current)
  const [open, setOpen] = useState(false)
  const el = useOutside<HTMLDivElement>(open, () => setOpen(false))
  const choose = async (value: Preference) => {
    try {
      await selectLanguage(value)
      setOpen(false)
      el.current?.querySelector('button')?.focus()
    } catch {
      studio.notify(t('请重试切换语言'))
    }
  }
  return (
    <div className="language-select" ref={el}>
      <button
        type="button"
        aria-label={t('界面语言')}
        title={t('界面语言')}
        className="icon-button"
        aria-expanded={open}
        aria-controls={open ? 'language-options' : undefined}
        onClick={() => setOpen(!open)}
      >
        <Globe2 size={22} />
      </button>
      {open && (
        <div
          className="menu glass language-menu"
          id="language-options"
          role="group"
          aria-label={t('界面语言')}
        >
          {(['auto', ...supported] as const).map((value) => (
            <button
              key={value}
              type="button"
              data-locale={value}
              lang={value === 'auto' ? undefined : value}
              aria-pressed={value === pref}
              onClick={() => void choose(value)}
            >
              <span>{value === 'auto' ? t('跟随浏览器') : languageNames[value]}</span>
              {value === pref && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

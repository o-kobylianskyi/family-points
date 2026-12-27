import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { applyTheme } from '../utils/theme'

const KEY = 'familypoints.theme.preference'
const MODES = ['system', 'light', 'dark']

function savedMode() {
  try {
    const value = localStorage.getItem(KEY)
    return MODES.includes(value) ? value : 'system'
  } catch { return 'system' }
}

export function ThemeInitializer() {
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const refresh = () => applyTheme(savedMode())
    refresh()
    media.addEventListener?.('change', refresh)
    return () => media.removeEventListener?.('change', refresh)
  }, [])
  return null
}

export default function ThemePreference() {
  const { i18n } = useTranslation()
  const words = ({ uk:['Оформлення','Виберіть тему FamilyPoints. Налаштування зберігається в цьому браузері.','Як у системі','Світла','Темна'], ru:['Оформление','Выберите тему FamilyPoints. Настройка сохраняется в этом браузере.','Как в системе','Светлая','Тёмная'], de:['Darstellung','Wählen Sie das FamilyPoints-Design. Die Einstellung wird in diesem Browser gespeichert.','System','Hell','Dunkel'], en:['Appearance','Choose the FamilyPoints theme. Your preference is saved in this browser.','System','Light','Dark'] })[i18n.language.split('-')[0]] || ['Appearance','Choose the FamilyPoints theme. Your preference is saved in this browser.','System','Light','Dark']
  const [mode, setMode] = useState(savedMode)
  const choose = (next) => {
    setMode(next)
    try { localStorage.setItem(KEY, next) } catch { /* private storage */ }
    applyTheme(next)
  }
  return <section className="settings-section">
    <h2>{words[0]}</h2>
    <p>{words[1]}</p>
    <div className="fp-theme-options" role="group" aria-label={words[0]}>
      {[
        ['system', words[2]],
        ['light', words[3]],
        ['dark', words[4]],
      ].map(([value, label]) => <label key={value}>
        <input type="radio" name="fp-theme" value={value}
          checked={mode === value} onChange={() => choose(value)} />
        <span>{label}</span>
      </label>)}
    </div>
  </section>
}

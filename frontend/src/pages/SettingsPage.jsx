import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/authContextValue'
import { getWorkspaceMembers } from '../api/workspaceApi'
import { changeOwnPassword, createMemberAccount, getWorkspaceAccounts, resetMemberPassword, updateMemberAccount } from '../api/accountApi'
import RoleCatalogSettings from '../components/RoleCatalogSettings'
import CreateFamilyButton from '../components/CreateFamilyButton'
import './SettingsPage.css'
import CurrencyFormsSettings from '../components/CurrencyFormsSettings'
import GoogleAccountLink from '../components/GoogleAccountLink'
import GooglePasswordSetup from '../components/GooglePasswordSetup'
import ThemePreference from '../components/ThemePreference'
import FamilyCoverSettings from '../components/FamilyCoverSettings'
import FamilyDataSafetyPlan from '../components/FamilyDataSafetyPlan'
import InitialFamilySetupReview from '../components/InitialFamilySetupReview'
import { workspaceRoleLabel } from '../utils/workspaceRoleLabel'


const settingsErrorMessages = {
  uk: { 400:'Перевірте введені дані.',401:'Сеанс завершився. Увійдіть знову.',403:'Недостатньо прав для цієї дії.',404:'Запис не знайдено. Оновіть сторінку.',409:'Конфлікт даних. Оновіть сторінку й спробуйте знову.',422:'Введені дані не відповідають вимогам.',network:'Немає зв’язку із сервером. Перевірте мережу.',general:'Не вдалося виконати дію. Спробуйте ще раз.' },
  ru: { 400:'Проверьте введённые данные.',401:'Сеанс завершён. Войдите снова.',403:'Недостаточно прав для этого действия.',404:'Запись не найдена. Обновите страницу.',409:'Конфликт данных. Обновите страницу и повторите попытку.',422:'Введённые данные не соответствуют требованиям.',network:'Нет связи с сервером. Проверьте сеть.',general:'Не удалось выполнить действие. Попробуйте ещё раз.' },
  de: { 400:'Bitte Eingaben überprüfen.',401:'Die Sitzung ist abgelaufen. Bitte erneut anmelden.',403:'Keine Berechtigung für diese Aktion.',404:'Eintrag nicht gefunden. Bitte Seite aktualisieren.',409:'Datenkonflikt. Bitte Seite aktualisieren und erneut versuchen.',422:'Die Eingaben erfüllen nicht die Anforderungen.',network:'Keine Verbindung zum Server. Bitte Netzwerk prüfen.',general:'Aktion fehlgeschlagen. Bitte erneut versuchen.' },
  en: { 400:'Check the entered data.',401:'Session expired. Please sign in again.',403:'You do not have permission for this action.',404:'Record not found. Refresh the page.',409:'Data conflict. Refresh and try again.',422:'The entered data does not meet the requirements.',network:'Cannot connect to server. Check your network.',general:'Action failed. Please try again.' },
}
function localizedSettingsError(error, language) {
  if (typeof error === 'string') return error
  const messages = settingsErrorMessages[language] || settingsErrorMessages.en
  if (typeof error?.status === 'number') return messages[error.status] || messages.general
  if (error instanceof TypeError || error?.name === 'NetworkError') return messages.network
  return messages.general
}

// Vite injects this constant at build time. Older/dev bundles must not crash Settings if injection is absent.
const buildInfo = typeof __FP_BUILD_INFO__ !== 'undefined' && __FP_BUILD_INFO__ && typeof __FP_BUILD_INFO__ === 'object'
  ? __FP_BUILD_INFO__
  : { channel: 'DEV', version: 'unknown', commit: 'unknown', builtAt: null }

function SettingsPage() {
  const { t, i18n } = useTranslation()
  const { currentUser, getAccessToken } = useAuth()
  const [members, setMembers] = useState([])
  const [accounts, setAccounts] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState(null)
  const [editingError, setEditingError] = useState('')
  const [own, setOwn] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [googleAction, setGoogleAction] = useState('password')
  const [settingsTab, setSettingsTab] = useState('general')
  const tabLabels = ({ uk:['Загальні','Сім’я','Облікові записи','Економіка','Ролі'], ru:['Общие','Семья','Учётные записи','Экономика','Роли'], de:['Allgemein','Familie','Konten','Wirtschaft','Rollen'], en:['General','Family','Accounts','Economy','Roles'] })[i18n.language.split('-')[0]] || ['General','Family','Accounts','Economy','Roles']

  const workspaceId = currentUser?.workspaceId
  const canManage = currentUser?.permissions?.includes('MANAGE_MEMBERS')
  const canManageRoles = currentUser?.permissions?.includes('MANAGE_ROLES')
    || currentUser?.permissions?.includes('ADMIN_OVERRIDE')
  const accountByMember = useMemo(() => new Map(accounts.map(a => [a.workspaceMemberId, a])), [accounts])

  const load = useCallback(async () => {
    if (!workspaceId) return
    setError('')
    try {
      const token = getAccessToken()
      const memberData = await getWorkspaceMembers(token, workspaceId)
      setMembers(memberData)
      if (canManage) setAccounts(await getWorkspaceAccounts(token, workspaceId))
    } catch (e) { setError(e) }
  }, [workspaceId, getAccessToken, canManage])
  useEffect(() => { void Promise.resolve().then(load) }, [load])

  function startCreate(member) {
    setEditingError('')
    setEditing({
      mode: 'create',
      member,
      username: '',
      password: '',
      confirm: '',
      enabled: true
    })
  }

  function startEdit(member, account) {
    setEditingError('')
    setEditing({
      mode: 'edit',
      member,
      account,
      username: account.username,
      password: '',
      confirm: '',
      enabled: account.enabled
    })
  }

  async function saveAccount(e) {
    e.preventDefault()
    setEditingError('')
    setNotice('')

    if (!editing.username.trim()) {
      return setEditingError(t('settings.accounts.usernameRequired'))
    }

    if (editing.mode === 'create' && editing.password.length < 8) {
      return setEditingError(t('settings.accounts.passwordMin'))
    }

    if (editing.mode === 'create' && editing.password !== editing.confirm) {
      return setEditingError(t('settings.accounts.passwordMismatch'))
    }

    if (editing.mode === 'edit' && editing.password) {
      if (editing.password.length < 8) {
        return setEditingError(t('settings.accounts.passwordMin'))
      }

      if (editing.password !== editing.confirm) {
        return setEditingError(t('settings.accounts.passwordMismatch'))
      }
    }

    setBusy(true)

    try {
      const token = getAccessToken()

      if (editing.mode === 'create') {
        await createMemberAccount(
          token,
          currentUser.workspaceId,
          editing.member.id,
          {
            username: editing.username.trim(),
            password: editing.password
          }
        )
      } else {
        await updateMemberAccount(
          token,
          currentUser.workspaceId,
          editing.member.id,
          {
            username: editing.username.trim(),
            enabled: editing.enabled
          }
        )

        if (editing.password) {
          await resetMemberPassword(
            token,
            currentUser.workspaceId,
            editing.member.id,
            editing.password
          )
        }
      }

      setEditing(null)
      setEditingError('')
      setNotice(t('settings.accounts.saved'))
      await load()

    } catch (e2) {
      setEditingError(e2)
    } finally {
      setBusy(false)
    }
  }

  async function saveOwnPassword(e) {
    e.preventDefault(); setError(''); setNotice('')
    if (own.newPassword.length < 8) return setError(t('settings.accounts.passwordMin'))
    if (own.newPassword !== own.confirm) return setError(t('settings.accounts.passwordMismatch'))
    setBusy(true)
    try {
      await changeOwnPassword(getAccessToken(), own.currentPassword, own.newPassword)
      setOwn({ currentPassword: '', newPassword: '', confirm: '' }); setNotice(t('settings.password.changed'))
    } catch (e2) { setError(e2) } finally { setBusy(false) }
  }

  // Authentication context may briefly be empty during session refresh.
  // Do not dereference it while rendering SettingsPage.
  if (!currentUser?.workspaceId) {
    return <div className="page-loading" role="status">{t('common.loading')}</div>
  }

  return <div className="settings-page">
    <div className="family-settings-heading">
      <div>
        <h1>{t('settings.title')}</h1>
        <p>{t('settings.description')}</p>
      </div>
      <CreateFamilyButton />
    </div>
    <nav className="settings-nav" aria-label={t('settings.title')}>
      {['general','family','account','economy','roles'].map((tab,index) =>
        <button key={tab} type="button" className="settings-nav-button"
          aria-pressed={settingsTab === tab} onClick={() => setSettingsTab(tab)}>
          {tabLabels[index]}
        </button>)}
    </nav>
    {error && <div className="error-message settings-message">{localizedSettingsError(error, i18n.language.split('-')[0])}</div>}
    {notice && <div className="settings-success settings-message">{notice}</div>}
    <div className="settings-panel" hidden={settingsTab !== 'general'}>
    <ThemePreference />
    <section className="settings-section" aria-label="Build information">
      <h2>{({uk:'Версія застосунку',ru:'Версия приложения',de:'App-Version',en:'Application version'})[i18n.language.split('-')[0]] || 'Application version'}</h2>
      <p>{({uk:'Дані поточної Web-збірки для перевірки оновлень і повідомлень про помилки.',ru:'Данные текущей Web-сборки для проверки обновлений и сообщений об ошибках.',de:'Informationen zum aktuellen Web-Build für Updates und Fehlermeldungen.',en:'Current Web build details for update checks and bug reports.'})[i18n.language.split('-')[0]] || 'Current Web build information'}</p>
      <dl className="settings-build-info">
        <dt>{({uk:'Канал',ru:'Канал',de:'Kanal',en:'Channel'})[i18n.language.split('-')[0]] || 'Channel'}</dt><dd>{buildInfo.channel}</dd>
        <dt>{({uk:'Версія',ru:'Версия',de:'Version',en:'Version'})[i18n.language.split('-')[0]] || 'Version'}</dt><dd>{buildInfo.version}</dd>
        <dt>Git SHA</dt><dd><code>{buildInfo.commit}</code></dd>
        <dt>{({uk:'Зібрано',ru:'Собрано',de:'Erstellt',en:'Built'})[i18n.language.split('-')[0]] || 'Built'}</dt><dd>{buildInfo.builtAt && !Number.isNaN(Date.parse(buildInfo.builtAt)) ? new Date(buildInfo.builtAt).toLocaleString(i18n.language) : '—'}</dd>
      </dl>
      <button type="button" className="secondary-button" onClick={() => navigator.clipboard?.writeText(`FamilyPoints Web | ${buildInfo.channel} | ${buildInfo.version} | ${buildInfo.commit} | ${buildInfo.builtAt}`)}>
        {({uk:'Скопіювати дані збірки',ru:'Скопировать данные сборки',de:'Build-Informationen kopieren',en:'Copy build information'})[i18n.language.split('-')[0]] || 'Copy build information'}
      </button>
    </section>
    </div>
    <div className="settings-panel" hidden={settingsTab !== 'family'}>
    <FamilyCoverSettings />
    {(currentUser.permissions?.includes('MANAGE_WORKSPACE') || currentUser.permissions?.includes('ADMIN_OVERRIDE')) &&
      <section className="settings-section settings-template-library">
        <h2>{({uk:'Бібліотека шаблонів',de:'Vorlagenbibliothek',en:'Template library',ru:'Библиотека шаблонов'})[i18n.language.split('-')[0]] || 'Template library'}</h2>
        <Link to="/templates" className="secondary-button settings-template-library-link">{({uk:'Відкрити шаблони',de:'Vorlagen öffnen',en:'Open templates',ru:'Открыть шаблоны'})[i18n.language.split('-')[0]] || 'Open templates'}</Link>
      </section>}
    {(currentUser.permissions?.includes('MANAGE_WORKSPACE') || currentUser.permissions?.includes('ADMIN_OVERRIDE')) && <InitialFamilySetupReview />}
    {(currentUser.permissions?.includes('MANAGE_WORKSPACE') || currentUser.permissions?.includes('ADMIN_OVERRIDE')) && <FamilyDataSafetyPlan key={`${currentUser?.accountId ?? currentUser?.userId ?? currentUser?.id ?? currentUser?.username ?? "anon"}:${currentUser?.workspaceId ?? "none"}`} />}

    </div>
    <div className="settings-panel" hidden={settingsTab !== 'account'}>
    <section className="settings-section settings-password-section">
      <h2>{t('settings.password.title')}</h2>
      <p>{t('settings.password.description')}</p>
      <form className="settings-form settings-password-form" onSubmit={saveOwnPassword}>
        <label>{t('settings.password.current')}<input type="password" value={own.currentPassword} onChange={e => setOwn({ ...own, currentPassword: e.target.value })} required /></label>
        <label>{t('settings.password.new')}<input type="password" value={own.newPassword} onChange={e => setOwn({ ...own, newPassword: e.target.value })} required /></label>
        <label>{t('settings.password.confirm')}<input type="password" value={own.confirm} onChange={e => setOwn({ ...own, confirm: e.target.value })} required /></label>
        <button className="primary-button" disabled={busy}>{t('settings.password.change')}</button>
      </form>
    </section>

    <div className="settings-google-group">
    <div className="settings-google-mode settings-subtabs" role="group" aria-label={t('googlePassword.options')}>
      <button type="button" className={googleAction === 'password' ? 'primary-button' : 'secondary-button'}
        aria-pressed={googleAction === 'password'} onClick={() => setGoogleAction('password')}>{t('googlePassword.title')}</button>
      <button type="button" className={googleAction === 'link' ? 'primary-button' : 'secondary-button'}
        aria-pressed={googleAction === 'link'} onClick={() => setGoogleAction('link')}>{t('googleLinkUi.title')}</button>
    </div>
    {googleAction === 'password' ? <GooglePasswordSetup /> : <GoogleAccountLink />}
    </div>

    {canManage && <section className="settings-section">
      <h2>{t('settings.accounts.title')}</h2><p>{t('settings.accounts.description')}</p>
      <div className="account-grid">
        {members.map(member => { const account = accountByMember.get(member.id); return <article className="account-card" key={member.id}>
          <div>
            <h3>{member.name}</h3>
            <div className="account-meta">
              {workspaceRoleLabel(t, member.workspaceRoleCode, member.workspaceRoleName)}
              {member.workspaceRoleCode !== member.memberType && <> · {t(`memberType.${member.memberType}`, { defaultValue: member.memberType })}</>}
            </div>
          </div>
          {account ? <><div className="account-login">@{account.username}</div><span className={`account-status ${account.enabled ? 'enabled' : 'disabled'}`}>{account.enabled ? t('settings.accounts.enabled') : t('settings.accounts.disabled')}</span><button onClick={() => startEdit(member, account)}>{t('settings.accounts.manage')}</button></>
          : <><div className="account-missing">{t('settings.accounts.missing')}</div><button className="primary-button" onClick={() => startCreate(member)}>{t('settings.accounts.create')}</button></>}
        </article> })}
      </div>
    </section>}

    </div>
    <div className="settings-panel" hidden={settingsTab !== 'economy'}>
    <CurrencyFormsSettings token={getAccessToken()} workspaceId={currentUser.workspaceId}
      canManage={currentUser.permissions?.includes('MANAGE_ECONOMY') || currentUser.permissions?.includes('ADMIN_OVERRIDE')} />

    </div>
    <div className="settings-panel" hidden={settingsTab !== 'roles'}>
    <RoleCatalogSettings token={getAccessToken()} workspaceId={currentUser.workspaceId} canManage={canManageRoles} />

    </div>
    {editing && <div className="modal-backdrop"><div className="modal-card account-modal" role="dialog" aria-modal="true">
      <div className="modal-header"><div><h2>{editing.mode === 'create' ? t('settings.accounts.createTitle') : t('settings.accounts.editTitle')}</h2><p>{editing.member.name}</p></div><button className="modal-close" type="button" onClick={() => setEditing(null)}>×</button></div>
      <form onSubmit={saveAccount}>
          {editingError && (
            <div className="error-message">
              {localizedSettingsError(editingError, i18n.language.split('-')[0])}
            </div>
          )}
        <label>{t('settings.accounts.username')}<input value={editing.username} onChange={e => setEditing({ ...editing, username: e.target.value })} autoComplete="off" /></label>
        <label>{editing.mode === 'create' ? t('settings.accounts.initialPassword') : t('settings.accounts.newPasswordOptional')}<input type="password" value={editing.password} onChange={e => setEditing({ ...editing, password: e.target.value })} /></label>
        <label>{t('settings.password.confirm')}<input type="password" value={editing.confirm} onChange={e => setEditing({ ...editing, confirm: e.target.value })} /></label>
        {editing.mode === 'edit' && <label className="form-checkbox"><input type="checkbox" checked={editing.enabled} disabled={editing.account.workspaceMemberId === currentUser.memberId} onChange={e => setEditing({ ...editing, enabled: e.target.checked })} /><span>{t('settings.accounts.allowLogin')}</span></label>}
        <div className="modal-actions"><button className="secondary-button" type="button" onClick={() => setEditing(null)}>{t('common.cancel')}</button><button className="primary-button" disabled={busy}>{busy ? t('common.saving') : t('settings.accounts.save')}</button></div>
      </form>
    </div></div>}
  </div>
}
export default SettingsPage

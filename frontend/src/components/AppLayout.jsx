import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import Sidebar from './Sidebar'
import LanguageSwitcher from './LanguageSwitcher'
import { useAuth } from '../context/authContextValue'
import { workspaceRoleLabel } from '../utils/workspaceRoleLabel'
import SoftFamilyIcon from './SoftFamilyIcon'
import MemberAvatar from './MemberAvatar'

function AppLayout() {
  const { t } = useTranslation()
  const { currentUser, logout, getAvailableWorkspaces, switchWorkspace, createAdditionalFamily } = useAuth()
  const [workspaceChoices, setWorkspaceChoices] = useState([])
  const [switching, setSwitching] = useState(false)
  const [switchError, setSwitchError] = useState('')
  const [showCreateFamily, setShowCreateFamily] = useState(false)
  const [createError, setCreateError] = useState('')
  const createLock = useRef(false)
  const createTrigger = useRef(null)
  const [newFamilyName, setNewFamilyName] = useState('')
  const [newOwnerName, setNewOwnerName] = useState('')
  const canCreateFamily = currentUser?.permissions?.includes('MANAGE_MEMBERS') ||
    currentUser?.permissions?.includes('ADMIN_OVERRIDE')
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileState, setMobileState] = useState({path:location.pathname, open:false})
  const mobileMenuOpen = mobileState.path === location.pathname && mobileState.open
  const setMobileMenuOpen = update => setMobileState(previous => ({
    path:location.pathname,
    open: typeof update === 'function' ? update(previous.path === location.pathname && previous.open) : update,
  }))
  const profileMenuRef = useRef(null)
  const [profileState, setProfileState] = useState({path:location.pathname, workspaceId:currentUser?.workspaceId, open:false})
  const profileOpen = profileState.open && profileState.path===location.pathname && profileState.workspaceId===currentUser?.workspaceId
  const setProfileOpen = update => setProfileState(previous => ({
    path:location.pathname, workspaceId:currentUser?.workspaceId,
    open:typeof update==='function' ? update(previous.open && previous.path===location.pathname && previous.workspaceId===currentUser?.workspaceId) : update,
  }))

  useEffect(() => {
    if (!profileOpen) return
    const closeOutside = event => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) setProfileState(previous => ({ ...previous, open:false }))
    }
    const closeEscape = event => { if (event.key === 'Escape') setProfileState(previous => ({ ...previous, open:false })) }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeEscape)
    }
  }, [profileOpen])


  useEffect(() => {
    let cancelled = false
    getAvailableWorkspaces().then((choices) => {
      if (!cancelled) setWorkspaceChoices(choices)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [currentUser?.workspaceId, getAvailableWorkspaces])


  useEffect(() => {
    document.body.classList.toggle('mobile-menu-open', mobileMenuOpen)
    return () => document.body.classList.remove('mobile-menu-open')
  }, [mobileMenuOpen])

  const openCreateFamily = event => {
    if (!canCreateFamily || switching || createLock.current) return
    createTrigger.current = event.currentTarget
    setCreateError('')
    setNewFamilyName('')
    setNewOwnerName('')
    setShowCreateFamily(true)
  }

  const closeCreateFamily = () => {
    if (switching || createLock.current) return
    setShowCreateFamily(false)
    setCreateError('')
    requestAnimationFrame(() => createTrigger.current?.focus())
  }

  const submitCreateFamily = async event => {
    event.preventDefault()
    if (!canCreateFamily || switching || createLock.current || !newFamilyName.trim() || !newOwnerName.trim()) return
    createLock.current = true
    setSwitching(true)
    setCreateError('')
    try {
      await createAdditionalFamily(newFamilyName.trim(), newOwnerName.trim())
      // Workspace activation reloads the application; do not unlock another submit.
    } catch (error) {
      setCreateError(error.message || t('workspaceUi.creationError'))
      createLock.current = false
      setSwitching(false)
    }
  }

  const handleCreateDialogKey = event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeCreateFamily()
    }
    if (event.key === 'Tab') {
      const focusable = Array.from(event.currentTarget.querySelectorAll('button:not(:disabled), input:not(:disabled)'))
      const first = focusable[0]
      const last = focusable.at(-1)
      if (!first) { event.preventDefault(); return }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className={`app-layout${mobileMenuOpen ? ' mobile-nav-open' : ''}`}>
      <div className="mobile-sidebar-shell" aria-hidden={!mobileMenuOpen}>
        <Sidebar />
      </div>

      {mobileMenuOpen && (
        <button
          type="button"
          className="mobile-sidebar-backdrop"
          aria-label={t('common.close')}
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="app-main">
        <header className="app-header">
          <button
            type="button"
            className="mobile-menu-button"
            aria-label={t('workspaceUi.menu')}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((value) => !value)}
          >
            <span />
            <span />
            <span />
          </button>

          <div className="header-workspace">
            {workspaceChoices.length > 1 && (
              <select
                className="language-switcher workspace-switcher"
                aria-label={t('workspaceUi.activeFamily')}
                title={t('workspaceUi.activeFamily')}
                value={currentUser.workspaceId}
                disabled={switching}
                onChange={async (event) => {
                  setSwitching(true)
                  setSwitchError('')
                  try {
                    await switchWorkspace(Number(event.target.value))
                  } catch {
                    setSwitchError(t('workspaceUi.switchError'))
                    setSwitching(false)
                  }
                }}
              >
                {workspaceChoices.map((choice) => (
                  <option key={choice.workspaceId} value={choice.workspaceId}>
                    {choice.workspaceName}
                  </option>
                ))}
              </select>
            )}
            {switchError && <span role="alert">{switchError}</span>}
          </div>
          <div className="header-user">
            <LanguageSwitcher />
            <details className="fp-profile-menu" ref={profileMenuRef} open={profileOpen} onToggle={event => setProfileOpen(event.currentTarget.open)}>
              <summary aria-label={currentUser.memberName} onClick={event => { event.preventDefault(); setProfileOpen(value => !value) }}>
                <MemberAvatar memberId={currentUser.memberId} name={currentUser.memberName} className="fp-profile-avatar" />
                <span className="fp-profile-summary">
                  <strong>{currentUser.memberName}</strong>
                  <small>{currentUser.workspaceRoleCode === 'PARENT'
                    ? t('workspaceRoles.PARENT_INDIVIDUAL', { defaultValue: 'Батько / мати' })
                    : workspaceRoleLabel(t, currentUser.workspaceRoleCode, currentUser.workspaceRoleName)}</small>
                </span>
                <span className="fp-profile-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="fp-profile-dropdown">
                <Link to="/settings" onClick={() => setProfileOpen(false)}><SoftFamilyIcon name="settings" size={20} />{t('navigation.settings')}</Link>
                <button type="button" onClick={handleLogout}>{t('common.logout')}</button>
              </div>
            </details>
          </div>
        </header>

        {showCreateFamily && canCreateFamily && (
          <div className="modal-backdrop" role="presentation"
            onClick={event => { if (event.target === event.currentTarget) closeCreateFamily() }}>
            <section className="modal-card create-family-modal" role="dialog" aria-modal="true"
              aria-labelledby="new-family-title" aria-busy={switching} onKeyDown={handleCreateDialogKey}>
              <div className="modal-header">
                <h2 id="new-family-title">{t('workspaceUi.createFamilyTitle')}</h2>
                <button className="modal-close" type="button" aria-label={t('common.close')}
                  disabled={switching} onClick={closeCreateFamily}>×</button>
              </div>
              <form onSubmit={submitCreateFamily}>
                <label>
                  {t('workspaceUi.familyName')}
                  <input autoFocus required maxLength={100} value={newFamilyName}
                    disabled={switching} onChange={event => setNewFamilyName(event.target.value)} />
                </label>
                <label>
                  {t('workspaceUi.ownerName')}
                  <input required maxLength={100} value={newOwnerName}
                    disabled={switching} onChange={event => setNewOwnerName(event.target.value)} />
                </label>
                {createError && <p role="alert" className="error-message">{createError}</p>}
                <div className="modal-actions">
                  <button className="secondary-button" type="button" disabled={switching}
                    onClick={closeCreateFamily}>{t('workspaceUi.cancel')}</button>
                  <button className="primary-button" type="submit"
                    disabled={switching || !newFamilyName.trim() || !newOwnerName.trim()}>
                    {switching ? t('workspaceUi.creating') : t('workspaceUi.create')}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        <main className="page-content">
          <Outlet context={{ canCreateFamily, switching, openCreateFamily }} />
        </main>
      </div>
    </div>
  )
}

export default AppLayout

import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

// Only management pages render this action; permission and pending state live in AppLayout.
export default function CreateFamilyButton() {
  const { t } = useTranslation()
  const context = useOutletContext()
  if (!context?.canCreateFamily) return null
  return <button type="button" className="secondary-button family-create-button"
    disabled={context.switching} onClick={context.openCreateFamily}>
    {t('workspaceUi.createFamily')}
  </button>
}

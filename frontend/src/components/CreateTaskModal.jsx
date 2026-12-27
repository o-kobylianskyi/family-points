import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { templateCategoryLabel } from '../utils/templateCategoryLabels'

import { useAuth } from '../context/authContextValue'
import { getPointTypes } from '../api/economyApi'
import { getPrivateTemplates, getTemplateCreationDraft, activateTaskTemplateIdempotent, getTemplateActivationReceipt } from '../api/templateApi'
import { observeWorkspaceEpoch } from '../api/client'
import { activationStorageKey, readActivation, makeActivation, saveActivation, verifyActivationReceipt } from '../utils/templateActivationOperation'
import { createTaskDefinition, updateTaskDefinition, getNextDefaultTaskNumber } from '../api/taskApi'
import { getMemberGroups } from '../api/memberGroupApi'
import TaskScheduleEditor from './TaskScheduleEditor'

function getTodayLocalDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function centerTimeWheel(ref, count, value) {
  const container = ref.current
  const index = count + Number(value)
  const option = container?.querySelector?.('[data-wheel-index="' + index + '"]')
  if (container && option) {
    const optionTop = option.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop
    container.scrollTop = optionTop - (container.clientHeight - option.offsetHeight) / 2
  }
}

function normalizeTime(value) {
  const raw = value.trim()

  if (!raw) {
    return ''
  }

  let hours
  let minutes

  if (/^\d{1,2}$/.test(raw)) {
    hours = Number(raw)
    minutes = 0
  } else if (/^\d{3,4}$/.test(raw)) {
    const padded = raw.padStart(4, '0')
    hours = Number(padded.slice(0, 2))
    minutes = Number(padded.slice(2, 4))
  } else {
    const match = raw.match(/^(\d{1,2})[:.](\d{1,2})$/)

    if (!match) {
      return null
    }

    hours = Number(match[1])
    minutes = Number(match[2])
  }

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

const TASK_ECONOMY_PRESETS = {
  SIMPLE: {
    rewardAmount: 10,
    penaltyAmount: 5,
    rewardReputationAmount: 1,
    penaltyReputationAmount: 1,
  },
  NORMAL: {
    rewardAmount: 20,
    penaltyAmount: 10,
    rewardReputationAmount: 2,
    penaltyReputationAmount: 1,
  },
  HARD: {
    rewardAmount: 40,
    penaltyAmount: 20,
    rewardReputationAmount: 4,
    penaltyReputationAmount: 2,
  },
}

const POINT_AMOUNT_OPTIONS = [0, 5, 10, 20, 40, 60, 80, 100]
const REPUTATION_AMOUNT_OPTIONS = [0, 1, 2, 3, 4, 5, 10]

const TIME_PICKER_LABELS = {
  uk: { choose: 'Оберіть час', none: 'не вибрано', hours: 'Години', minutes: 'Хвилини', clear: 'Без часу', done: 'Готово', dialog: 'Вибір часу', hint: 'Оберіть годину та хвилину дедлайну.' },
  de: { choose: 'Zeit auswählen', none: 'nicht ausgewählt', hours: 'Stunden', minutes: 'Minuten', clear: 'Keine Zeit', done: 'Fertig', dialog: 'Zeitauswahl', hint: 'Stunde und Minute der Frist auswählen.' },
  en: { choose: 'Choose time', none: 'not selected', hours: 'Hours', minutes: 'Minutes', clear: 'No time', done: 'Done', dialog: 'Time picker', hint: 'Choose the deadline hour and minute.' },
  ru: { choose: 'Выберите время', none: 'не выбрано', hours: 'Часы', minutes: 'Минуты', clear: 'Без времени', done: 'Готово', dialog: 'Выбор времени', hint: 'Выберите час и минуту дедлайна.' },
}

function detectEconomyPreset(task) {
  if (!task) return 'SIMPLE'

  const reward = Number(task.rewardAmount || 0)
  const penalty = Number(task.penaltyAmount || 0)
  const rewardReputation = Number(task.rewardReputationAmount || 0)
  const penaltyReputation = Number(task.penaltyReputationAmount || 0)

  for (const [preset, values] of Object.entries(TASK_ECONOMY_PRESETS)) {
    if (
      reward === values.rewardAmount &&
      penalty === values.penaltyAmount &&
      rewardReputation === values.rewardReputationAmount &&
      penaltyReputation === values.penaltyReputationAmount
    ) {
      return preset
    }
  }

  return 'CUSTOM'
}

function CreateTaskModal(props) {
  const { currentUser } = useAuth()
  const identityKey = [currentUser?.accountId ?? currentUser?.userId ?? currentUser?.id,
    currentUser?.workspaceId, currentUser?.memberId, props.initialTask?.id ?? 'new', props.initialDate ?? '', props.initialDueTime ?? ''].join(':')
  return <CreateTaskModalContent key={identityKey} {...props} />
}

function CreateTaskModalContent({
  members,
  existingTaskDefinitions = [],
  defaultMemberId,
  onClose,
  onCreated,
  initialTask = null,
  initialParticipants = [],
  parentTaskDefinitionId = null,
  parentTaskTitle = null,
  initialTemplateId = null,
  initialDate = null,
  initialDueTime = null,
  initialScheduledStartTime = null,
  initialScheduledEndTime = null,
  onScheduleChanged,
}) {
  const { t, i18n } = useTranslation()
  const { currentUser, getAccessToken } = useAuth()

  const editing = Boolean(initialTask)
  const activationAccount = currentUser?.accountId ?? currentUser?.userId ?? currentUser?.id
  const activationKey = activationAccount != null
    ? activationStorageKey(activationAccount, currentUser.workspaceId, 'TASK')
    : null
  const [pendingActivation, setPendingActivation] = useState(() =>
    activationKey ? readActivation(sessionStorage, activationKey, currentUser.workspaceId, 'TASK') : null
  )

  const firstFreeTaskTitle = () => {
    // A provisional family-local name while the authoritative count loads.
    const number = existingTaskDefinitions.length + 1
    return `${t('tasks.create.defaultTitleBase')} №${number}`
  }
  const [memberGroups, setMemberGroups] = useState([])
  const [taskTemplates, setTaskTemplates] = useState([])
  const [templateLoadError, setTemplateLoadError] = useState(false)
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [taskTemplateCategory, setTaskTemplateCategory] = useState('ALL')
  const [templateLoading, setTemplateLoading] = useState(initialTemplateId != null)
  const templateRequestGeneration = useRef(0)
  const templateWorkspaceRef = useRef(currentUser?.workspaceId)
  useEffect(() => {
    templateWorkspaceRef.current = currentUser?.workspaceId
    return () => { templateRequestGeneration.current += 1 }
  }, [currentUser?.workspaceId])
  const participantKeys = (role) => initialParticipants
    .filter((p) => p.role === role)
    .map((p) => `${p.actorType}:${p.actorId}`)
  const [administrators, setAdministrators] = useState(() => participantKeys('ADMIN').filter(key => key.startsWith('MEMBER:')))
  const [observers, setObservers] = useState(() => participantKeys('OBSERVER').filter(key => key.startsWith('MEMBER:')))
  const [executors, setExecutors] = useState(() => {
    const existing = participantKeys('EXECUTOR')
    if (existing.length || editing) return existing
    const initialMemberId = defaultMemberId ?? currentUser?.memberId ?? members[0]?.id
    return initialMemberId ? [`MEMBER:${initialMemberId}`] : []
  })

  const [title, setTitle] = useState(() => initialTask?.title ?? firstFreeTaskTitle())
  const [titleTouched, setTitleTouched] = useState(Boolean(initialTask))
  useEffect(() => {
    if (editing) return
    let active = true
    getNextDefaultTaskNumber(getAccessToken(), currentUser.workspaceId)
      .then(({ number }) => {
        if (!active || !Number.isSafeInteger(number) || number < 1) return
        setTitle(current => titleTouched ? current : `${t('tasks.create.defaultTitleBase')} №${number}`)
      })
      .catch(() => { /* Provisional name is retained if numbering endpoint is unavailable. */ })
    return () => { active = false }
  }, [currentUser.workspaceId, editing, getAccessToken, t, titleTouched])

  const [description, setDescription] = useState(initialTask?.description ?? '')
  const [mandatory, setMandatory] = useState(initialTask?.mandatory ?? false)
  const [delegationAllowed, setDelegationAllowed] = useState(initialTask?.delegationAllowed ?? false)

  const [recurrenceType, setRecurrenceType] =
    useState(initialTask?.recurrenceType ?? 'ONCE')

  const [startDate, setStartDate] =
    useState(initialTask?.startDate ?? initialDate ?? getTodayLocalDate())

  const [endDate, setEndDate] = useState(initialTask?.endDate ?? '')
  const [recurrenceDayOfWeek, setRecurrenceDayOfWeek] =
    useState(String(initialTask?.recurrenceDayOfWeek ?? 1))
  const [recurrenceDayOfMonth, setRecurrenceDayOfMonth] =
    useState(String(initialTask?.recurrenceDayOfMonth ?? 1))
  const [dueTime, setDueTime] = useState(initialTask?.dueTime?.slice?.(0, 5) ?? '')
  const [scheduledStartTime, setScheduledStartTime] = useState(initialTask?.scheduledStartTime?.slice?.(0, 5) ?? initialScheduledStartTime ?? '09:00')
  const [scheduledEndTime, setScheduledEndTime] = useState(initialTask?.scheduledEndTime?.slice?.(0, 5) ?? initialScheduledEndTime ?? '10:00')
  const [timePickerOpen, setTimePickerOpen] = useState(false)
  const [pickerHour, setPickerHour] = useState('18')
  const [pickerMinute, setPickerMinute] = useState('00')
  const hourScrollRef = useRef(null)
  const minuteScrollRef = useRef(null)
  const wheelReadyRef = useRef(false)
  const timePickerUi = TIME_PICKER_LABELS[i18n.language.split('-')[0]] || TIME_PICKER_LABELS.en

  const openDueTimePicker = () => {
    wheelReadyRef.current = false
    const normalized = normalizeTime(dueTime)
    setPickerHour(normalized ? normalized.slice(0, 2) : '18')
    setPickerMinute(normalized ? normalized.slice(3, 5) : '00')
    setTimePickerOpen(true)
  }
  const confirmDueTime = () => {
    setDueTime(pickerHour + ':' + pickerMinute)
    setTimePickerOpen(false)
  }
  const [dailyTimes, setDailyTimes] = useState(['09:00', '15:00'])
  const [useDailySlots, setUseDailySlots] = useState(false)

  const selectWheelValue = (ref, count, value, setter) => {
    setter(value)
    requestAnimationFrame(() => centerTimeWheel(ref, count, value))
  }
  const handleWheelScroll = (event, count, setter, ref) => {
    if (!wheelReadyRef.current) return
    const container = event.currentTarget
    const options = Array.from(container.querySelectorAll('[data-wheel-index]'))
    const center = container.getBoundingClientRect().top + container.clientHeight / 2
    const option = options.reduce((nearest, current) => {
      const currentDistance = Math.abs(current.getBoundingClientRect().top + current.offsetHeight / 2 - center)
      const nearestDistance = Math.abs(nearest.getBoundingClientRect().top + nearest.offsetHeight / 2 - center)
      return currentDistance < nearestDistance ? current : nearest
    }, options[0])
    if (!option) return
    const index = Number(option.dataset.wheelIndex)
    const value = String(index % count).padStart(2, '0')
    setter(current => current === value ? current : value)
    if (index < count || index >= count * 2) {
      requestAnimationFrame(() => centerTimeWheel(ref, count, value))
    }
  }

  useEffect(() => {
    if (!timePickerOpen) {
      wheelReadyRef.current = false
      return
    }
    wheelReadyRef.current = false
    const frame = requestAnimationFrame(() => {
      centerTimeWheel(hourScrollRef, 24, pickerHour)
      centerTimeWheel(minuteScrollRef, 60, pickerMinute)
      wheelReadyRef.current = true
    })
    return () => cancelAnimationFrame(frame)
  }, [timePickerOpen])

  useEffect(() => {
    if (!timePickerOpen) return
    const closeOnOutsidePointer = (event) => {
      if (!event.target.closest?.('.task-time-picker')) setTimePickerOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [timePickerOpen])

  const [pointTypes, setPointTypes] = useState([])

  const [rewardPointTypeId, setRewardPointTypeId] =
    useState(initialTask?.rewardPointTypeId ?? '')
  const [economyPreset, setEconomyPreset] =
    useState(() => detectEconomyPreset(initialTask))

  const [rewardAmount, setRewardAmount] =
    useState(initialTask?.rewardAmount ?? TASK_ECONOMY_PRESETS.SIMPLE.rewardAmount)

  const [penaltyPointTypeId, setPenaltyPointTypeId] =
    useState(initialTask?.penaltyPointTypeId ?? '')
  const [penaltyAmount, setPenaltyAmount] =
    useState(initialTask?.penaltyAmount ?? TASK_ECONOMY_PRESETS.SIMPLE.penaltyAmount)
  const [rewardReputationAmount, setRewardReputationAmount] =
    useState(initialTask?.rewardReputationAmount ?? TASK_ECONOMY_PRESETS.SIMPLE.rewardReputationAmount)
  const [penaltyReputationAmount, setPenaltyReputationAmount] =
    useState(initialTask?.penaltyReputationAmount ?? TASK_ECONOMY_PRESETS.SIMPLE.penaltyReputationAmount)

  const [loading, setLoading] = useState(false)
  const submitLock = useRef(false)
  const [recoveryNeedsAuth, setRecoveryNeedsAuth] = useState(false)
  const [receiptConfirmedMissing, setReceiptConfirmedMissing] = useState(false)
  const activationAuthMessage = () => ({
    uk:'Не вдалося перевірити операцію: потрібна повторна авторизація. Закрийте форму, увійдіть у цей самий обліковий запис і перевірте квитанцію ще раз. Запис операції збережено; не створюйте дублікат.',
    ru:'Не удалось проверить операцию: требуется повторная авторизация. Закройте форму, войдите в ту же учётную запись и проверьте квитанцию снова. Операция сохранена; не создавайте дубликат.',
    de:'Die Prüfung erfordert eine erneute Anmeldung. Schließen Sie das Formular, melden Sie sich mit demselben Konto an und prüfen Sie den Beleg erneut. Der Vorgang bleibt gespeichert; keinen Duplikat erstellen.',
    en:'Sign in again to verify the operation. Close this form, sign in with the same account, then check the receipt again. The pending operation is preserved; do not create a duplicate.'
  })[i18n.language.split('-')[0]] || 'Sign in again with the same account and check the receipt.'
  const recoverActivation = async (retry = false) => {
    if (submitLock.current || !pendingActivation || !activationKey || (retry && (recoveryNeedsAuth || !receiptConfirmedMissing))) return
    submitLock.current = true
    setLoading(true); setError('')
    if (retry) setReceiptConfirmedMissing(false)
    const operation = pendingActivation, origin = currentUser.workspaceId
    try {
      const epoch = await observeWorkspaceEpoch(getAccessToken(), origin)
      if (epoch !== operation.epoch) throw new Error('WORKSPACE_DATA_EPOCH_CHANGED')
      const receipt = retry
        ? await activateTaskTemplateIdempotent(getAccessToken(), origin, operation.templateId, operation.request, operation.operationId)
        : await getTemplateActivationReceipt(getAccessToken(), origin, operation.operationId)
      verifyActivationReceipt(receipt, operation)
      if (String(templateWorkspaceRef.current) !== String(origin)) return
      sessionStorage.removeItem(activationKey)
      setPendingActivation(null); setUnknownWrite(false)
      try { await onCreated?.({ id: receipt.createdDefinitionId }) } catch { /* Write already confirmed. */ }
      onClose()
    } catch (error) {
      if (String(templateWorkspaceRef.current) === String(origin)) {
        // Authentication errors cannot authorize a receipt lookup or replay.
        // Preserve the original UUID and immutable request for the next login.
        const authDenied = error.status === 401 || error.status === 403 ||
          /authentication is required|not authenticated|unauthorized/i.test(error.message || '')
        if (authDenied) { setRecoveryNeedsAuth(true); setReceiptConfirmedMissing(false) }
        else if (!retry && error.status === 404) { setRecoveryNeedsAuth(false); setReceiptConfirmedMissing(true) }
        else setReceiptConfirmedMissing(false)
        setError(authDenied ? activationAuthMessage()
          : error.status === 404
            ? ({uk:'Квитанції поки немає. Доступне лише явне повторення тієї самої операції.',ru:'Квитанции пока нет. Можно повторить только ту же операцию.',de:'Noch kein Beleg. Nur denselben Vorgang explizit wiederholen.',en:'No receipt yet. Only the original operation may be retried explicitly.'})[i18n.language.split('-')[0]]
            : (error.message || 'Activation outcome is unknown'))
      }
    } finally {
      submitLock.current = false
      setLoading(false)
    }
  }

  const [unknownWrite, setUnknownWrite] = useState(false)

  // Escape is safe while editing, but must not dismiss a save in progress.
  useEffect(() => {
    if (loading) return
    const handleEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      if (timePickerOpen) setTimePickerOpen(false)
      else onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose, loading, timePickerOpen])

  const [loadingPointTypes, setLoadingPointTypes] =
    useState(true)
  const [error, setError] = useState('')
  const [openAmountMenu, setOpenAmountMenu] = useState(null)

  useEffect(() => {
    if (openAmountMenu === null) return

    const closeOnOutsidePointer = (event) => {
      if (!event.target.closest?.('.task-amount-combobox')) {
        setOpenAmountMenu(null)
      }
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [openAmountMenu])

  useEffect(() => {
    const loadPointTypes = async () => {
      try {
        setLoadingPointTypes(true)

        const token = getAccessToken()

        const data = await getPointTypes(
          token,
          currentUser.workspaceId
        )

        setPointTypes(data)

        if (!editing && data.length > 0) {
          setRewardPointTypeId(data[0].id)
          setPenaltyPointTypeId(data[0].id)
        }
      } catch (error) {
        setError(error.message)
      } finally {
        setLoadingPointTypes(false)
      }
    }

    loadPointTypes()
  }, [currentUser.workspaceId, getAccessToken, editing])

  useEffect(() => {
    const loadGroups = async () => {
      try {
        const token = getAccessToken()
        const data = await getMemberGroups(token, currentUser.workspaceId)
        setMemberGroups(data)
      } catch (error) {
        setError(error.message)
      }
    }
    loadGroups()
  }, [currentUser.workspaceId, getAccessToken])

  const applyTaskTemplate = useCallback(async (templateId) => {
    const generation = ++templateRequestGeneration.current
    const origin = currentUser.workspaceId
    setSelectedTemplateId(templateId)
    if (!templateId) { setTemplateLoading(false); return }
    setTemplateLoading(true)
    setError('')
    try {
      const draft = await getTemplateCreationDraft(getAccessToken(), origin, templateId)
      if (templateRequestGeneration.current !== generation || templateWorkspaceRef.current !== origin) return
      if (!draft || draft.kind !== 'TASK' || String(draft.templateId) !== String(templateId) || !draft.request) throw new Error('Invalid task template')
      const d = draft.request
      if (d.title) { setTitle(d.title); setTitleTouched(true) }
      if (typeof d.description === 'string') setDescription(d.description)
      if (typeof d.mandatory === 'boolean') setMandatory(d.mandatory)
      if (d.recurrenceType) setRecurrenceType(d.recurrenceType)
      if (Number.isInteger(d.recurrenceDayOfWeek)) setRecurrenceDayOfWeek(String(d.recurrenceDayOfWeek))
      if (Number.isInteger(d.recurrenceDayOfMonth)) setRecurrenceDayOfMonth(String(d.recurrenceDayOfMonth))
      if (d.dueTime) setDueTime(d.dueTime.slice(0,5))
      if (d.scheduledStartTime) setScheduledStartTime(d.scheduledStartTime.slice(0,5))
      if (d.scheduledEndTime) setScheduledEndTime(d.scheduledEndTime.slice(0,5))
      if (d.rewardAmount != null) setRewardAmount(d.rewardAmount)
      if (d.penaltyAmount != null) setPenaltyAmount(d.penaltyAmount)
      if (d.rewardPointTypeId != null) setRewardPointTypeId(d.rewardPointTypeId)
      if (d.penaltyPointTypeId != null) setPenaltyPointTypeId(d.penaltyPointTypeId)
      // Family-specific assignment and scheduled date remain explicitly chosen by the user.
    } catch {
      if (templateRequestGeneration.current !== generation || templateWorkspaceRef.current !== origin) return
      setError(({uk:'Не вдалося завантажити шаблон завдання.',ru:'Не удалось загрузить шаблон задачи.',de:'Aufgabenvorlage konnte nicht geladen werden.',en:'Could not load task template.'})[i18n.language.split('-')[0]] || 'Could not load task template.')
    } finally {
      if (templateRequestGeneration.current === generation && templateWorkspaceRef.current === origin) setTemplateLoading(false)
    }
  }, [currentUser.workspaceId, getAccessToken, i18n.language])

  useEffect(() => {
    if (editing) return
    let alive = true
    const workspace = currentUser.workspaceId
    getPrivateTemplates(getAccessToken(), workspace)
      .then(items => {
        if (!alive || String(templateWorkspaceRef.current) !== String(workspace)) return
        const ownTasks = (Array.isArray(items) ? items : []).filter(item => item.kind === 'TASK')
        setTaskTemplates(ownTasks)
        // A foreign, deleted, or stale template ID cannot prefill a task.
        if (initialTemplateId != null && ownTasks.some(item => String(item.id) === String(initialTemplateId))) {
          applyTaskTemplate(String(initialTemplateId))
        } else if (initialTemplateId != null) {
          setTemplateLoading(false)
          setError(({uk:'Шаблон недоступний у цій сім’ї.',ru:'Шаблон недоступен в этой семье.',de:'Vorlage in dieser Familie nicht verfügbar.',en:'Template is unavailable in this family.'})[i18n.language.split('-')[0]])
        }
      })
      .catch(() => { if (alive) { setTaskTemplates([]); setTemplateLoadError(true); setTemplateLoading(false) } })
    return () => { alive = false; templateRequestGeneration.current += 1 }
  }, [currentUser.workspaceId, editing, initialTemplateId, getAccessToken, i18n.language, applyTaskTemplate])

  const templateCategory = item => { try { return JSON.parse(item.definitionJson || '{}')?.category || 'other' } catch { return 'other' } }
  const taskCategories = [...new Set(taskTemplates.map(templateCategory))].sort((a,b)=>a.localeCompare(b))
  const filteredTaskTemplates = taskTemplates.filter(item => taskTemplateCategory === 'ALL' || templateCategory(item) === taskTemplateCategory)



  const actorKey = (actorType, actorId) => `${actorType}:${actorId}`
  const toggleActor = (setter, actorType, actorId) => {
    const key = actorKey(actorType, actorId)
    setter((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key])
  }
  const actorRefs = (keys) => keys.map((key) => {
    const [actorType, rawId] = key.split(':')
    return { actorType, actorId: Number(rawId) }
  })

  const applyEconomyPreset = (preset) => {
    setEconomyPreset(preset)

    if (preset === 'CUSTOM') return

    const values = TASK_ECONOMY_PRESETS[preset]
    setRewardAmount(values.rewardAmount)
    setPenaltyAmount(values.penaltyAmount)
    setRewardReputationAmount(values.rewardReputationAmount)
    setPenaltyReputationAmount(values.penaltyReputationAmount)
  }

  const updateEconomyValue = (setter, value) => {
    setter(value)
    setEconomyPreset('CUSTOM')
  }

  const renderAmountSelector = ({
    value,
    setter,
    options,
    ariaLabel,
    controlId,
  }) => {
    const isOpen = openAmountMenu === controlId

    return (
      <div className="task-amount-control">
        <div className="task-amount-combobox fp-amount-combobox">
          <input
            type="number"
            min="0"
            step="1"
            aria-label={ariaLabel}
            value={value}
            onChange={(event) =>
              updateEconomyValue(setter, event.target.value)
            }
          />
          <div className="task-amount-stepper">
            <button type="button" aria-label={ariaLabel + ' +1'}
              onClick={() => updateEconomyValue(setter, Math.max(0, Number(value) || 0) + 1)}>▲</button>
            <button type="button" aria-label={ariaLabel + ' -1'}
              disabled={!(Number(value) > 0)}
              onClick={() => updateEconomyValue(setter, Math.max(0, (Number(value) || 0) - 1))}>▼</button>
          </div>
          <button
            type="button"
            className="task-amount-dropdown-button"
            aria-label={t('tasks.create.economy.openSuggestions')}
            aria-expanded={isOpen}
            onClick={() =>
              setOpenAmountMenu(isOpen ? null : controlId)
            }
          >
            ▾
          </button>

          {isOpen && (
            <div className="task-amount-dropdown-menu">
              {options.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={Number(value) === option ? 'active' : ''}
                  onClick={() => {
                    updateEconomyValue(setter, option)
                    setOpenAmountMenu(null)
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitLock.current || loading || templateLoading || unknownWrite || pendingActivation) return

    const trimmedTitle = title.trim()

    if (!trimmedTitle) {
      setError(t('tasks.create.titleRequired'))
      return
    }

    const duplicateTitle = existingTaskDefinitions.some(task =>
      task.id !== initialTask?.id &&
      (task.title || '').trim().toLocaleLowerCase() === trimmedTitle.toLocaleLowerCase()
    )
    if (duplicateTitle) {
      setError(t('tasks.create.duplicateTitle', { title: trimmedTitle }))
      return
    }

    if (executors.length === 0) {
      setError(t('tasks.create.executorRequired'))
      return
    }

    if (!startDate) {
      setError(t('tasks.create.startDateRequired'))
      return
    }

    if (endDate && endDate < startDate) {
      setError(t('tasks.create.endDateInvalid'))
      return
    }

    const normalizedStartTime = normalizeTime(scheduledStartTime)
    const normalizedEndTime = normalizeTime(scheduledEndTime)
    if (!normalizedStartTime || !normalizedEndTime || normalizedEndTime <= normalizedStartTime) {
      setError(t('tasks.create.scheduledIntervalInvalid', 'Час завершення має бути пізніше за час початку'))
      return
    }
    const normalizedDueTime = mandatory ? normalizeTime(dueTime) : null

    if (mandatory && normalizedDueTime === null) {
      setError(t('tasks.create.dueTimeInvalid'))
      return
    }

    if (useDailySlots && dailyTimes.some(time => !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(time))) {
      setError(t('multiTime.invalid'))
      return
    }
    if (useDailySlots && new Set(dailyTimes).size !== dailyTimes.length) {
      setError(t('multiTime.duplicate'))
      return
    }

    const monthlyDay = Number(recurrenceDayOfMonth)

    if (
      recurrenceType === 'MONTHLY' &&
      (
        !Number.isInteger(monthlyDay) ||
        monthlyDay < 1 ||
        monthlyDay > 31
      )
    ) {
      setError(t('tasks.create.monthDayInvalid'))
      return
    }

    submitLock.current = true
    try {
      setLoading(true)
      setError('')

      const reward =
        Number(rewardAmount) > 0
          ? Number(rewardAmount)
          : null

      const penalty =
        Number(penaltyAmount) > 0
          ? Number(penaltyAmount)
          : null

      const executorRefs = actorRefs(executors)
      const singleMemberExecutor =
        executorRefs.length === 1 && executorRefs[0].actorType === 'MEMBER'
          ? executorRefs[0]
          : null

      const request = {
        assignmentPolicy: singleMemberExecutor ? 'SINGLE_MEMBER' : 'PARTICIPANTS',
        assignedMemberId: singleMemberExecutor ? singleMemberExecutor.actorId : null,
        targetGroupId: null,
        preferredMemberId: null,
        responsibleMemberId: null,
        parentTaskDefinitionId: editing ? null : parentTaskDefinitionId,
        roleMatchMode: 'ANY',
        requiredGroupRoleIds: [],
        administrators: actorRefs(administrators),
        observers: actorRefs(observers),
        executors: executorRefs,
        title: trimmedTitle,
        description: description.trim() || null,
        mandatory,
        delegationAllowed,
        recurrenceType,

        startDate,
        endDate: endDate || null,

        recurrenceDayOfWeek:
          recurrenceType === 'WEEKLY'
            ? Number(recurrenceDayOfWeek)
            : null,

        recurrenceDayOfMonth:
          recurrenceType === 'MONTHLY'
            ? monthlyDay
            : null,

        scheduledStartTime: normalizedStartTime,
        scheduledEndTime: normalizedEndTime,
        dueTime: normalizedDueTime || null,
        initialSlotTimes: !editing && useDailySlots ? dailyTimes : [],

        rewardPointTypeId:
          reward !== null
            ? Number(rewardPointTypeId)
            : null,

        rewardAmount: reward,

        penaltyPointTypeId:
          penalty !== null
            ? Number(penaltyPointTypeId)
            : null,

        penaltyAmount: penalty,
        rewardReputationAmount:
          Number(rewardReputationAmount) > 0
            ? Number(rewardReputationAmount)
            : null,
        penaltyReputationAmount:
          Number(penaltyReputationAmount) > 0
            ? Number(penaltyReputationAmount)
            : null,
      }

      const token = getAccessToken()

      const originWorkspace = currentUser.workspaceId
      // Explicit creation from a verified private template uses V48 replayable
      // receipts. Ordinary task creation and editing preserve their legacy APIs.
      if (!editing && selectedTemplateId && activationKey) {
        const existing = readActivation(sessionStorage, activationKey, originWorkspace, 'TASK')
        if (existing) { setPendingActivation(existing); throw new Error('PENDING_ACTIVATION_RECOVERY_REQUIRED') }
        const epoch = await observeWorkspaceEpoch(token, originWorkspace)
        const operation = makeActivation(originWorkspace, 'TASK', epoch, selectedTemplateId, request, crypto.randomUUID())
        saveActivation(sessionStorage, activationKey, operation)
        setPendingActivation(operation)
        setUnknownWrite(true)
        const receipt = await activateTaskTemplateIdempotent(token, originWorkspace, operation.templateId, operation.request, operation.operationId)
        verifyActivationReceipt(receipt, operation)
        sessionStorage.removeItem(activationKey)
        setPendingActivation(null)
        setUnknownWrite(false)
        try { await onCreated?.({ id: receipt.createdDefinitionId }) } catch { /* Already saved. */ }
        onClose()
        return
      }
      // Legacy direct creation has no V48 receipt without a private template.
      setUnknownWrite(true)
      const saved = editing
        ? await updateTaskDefinition(token, originWorkspace, initialTask.id, request)
        : await createTaskDefinition(token, originWorkspace, request)

      setUnknownWrite(false)
      // POST/PUT succeeded. A subsequent list refresh failure must not invite
      // another submit of the same non-idempotent create operation.
      submitLock.current = true
      try { await onCreated?.(saved) } catch { /* Server write was already confirmed. */ }
      onClose()
    } catch (error) {
      // A network error after sending a POST has an unknown commit outcome.
      // Do not automatically retry a potentially successful create.
      setError(`${error.message || 'Request failed'} — ${({uk:'Стан запису невідомий. Закрийте форму й перевірте список перед новою спробою.',ru:'Статус записи неизвестен. Закройте форму и проверьте список перед повтором.',de:'Speicherstatus unklar. Formular schließen und Liste vor einem neuen Versuch prüfen.',en:'Save outcome unknown. Close this form and check the list before trying again.'})[i18n.language.split('-')[0]]}`)
    } finally {
      submitLock.current = false
      setLoading(false)
    }
  }

  const isOnce = recurrenceType === 'ONCE'
  const isWeekly = recurrenceType === 'WEEKLY'
  const isMonthly = recurrenceType === 'MONTHLY'

  return (
    <div className="modal-backdrop">
      <div className="modal-card create-task-modal">
        <div className="modal-header">
          <div>
            <h2>{editing ? t('tasks.edit.title') : t('tasks.create.title')}</h2>
            <p>{editing ? t('tasks.edit.description') : t('tasks.create.description')}</p>
          </div>

          <button
            type="button"
            className="modal-close-button"
            onClick={onClose}
            disabled={loading}
            aria-label={t('common.close')}
          >
            ×
          </button>
        </div>

        <form
          className="create-task-form"
          onSubmit={handleSubmit}
        >
          {pendingActivation && <div className="page-error" role="alert">
            <p>{({uk:'Є незавершена активація TASK. Перевірте квитанцію перш ніж створювати інше завдання.',ru:'Есть незавершённая активация TASK. Сначала проверьте квитанцию.',de:'Offene Aufgabenaktivierung. Zuerst Beleg prüfen.',en:'Pending task activation. Check the receipt before creating another task.'})[i18n.language.split('-')[0]]}</p>
            <button type="button" disabled={loading} onClick={() => recoverActivation(false)}>{({uk:'Перевірити квитанцію',ru:'Проверить квитанцию',de:'Beleg prüfen',en:'Check receipt'})[i18n.language.split('-')[0]] || 'Check receipt'}</button>
            <button type="button" disabled={loading || recoveryNeedsAuth || !receiptConfirmedMissing} onClick={() => recoverActivation(true)}>{({uk:'Повторити ту саму операцію',ru:'Повторить ту же операцию',de:'Denselben Vorgang wiederholen',en:'Retry original UUID'})[i18n.language.split('-')[0]] || 'Retry original UUID'}</button>
          </div>}
          {error && (
            <div className="page-error">
              {error}
            </div>
          )}

          {!editing && parentTaskDefinitionId && (
            <div className="task-parent-context">
              <strong>{t('multiTime.subtask', { id: parentTaskDefinitionId })}</strong>
              {parentTaskTitle && <span>{parentTaskTitle}</span>}
            </div>
          )}

          {!editing && !parentTaskDefinitionId && <label className="form-field">
            <span>{({uk:'На основі шаблону',ru:'На основе шаблона',de:'Aus Vorlage',en:'From template'})[i18n.language.split('-')[0]] || 'From template'}</span>
            <select value={taskTemplateCategory} disabled={templateLoading || loading} onChange={event => {setTaskTemplateCategory(event.target.value);setSelectedTemplateId('')}} aria-label={({uk:'Категорія шаблону',ru:'Категория шаблона',de:'Vorlagenkategorie',en:'Template category'})[i18n.language.split('-')[0]]}>
              <option value="ALL">{({uk:'Усі категорії',ru:'Все категории',de:'Alle Kategorien',en:'All categories'})[i18n.language.split('-')[0]]}</option>
              {taskCategories.map(category => <option key={category} value={category}>{templateCategoryLabel(category, i18n.language)}</option>)}
            </select>
            <select value={selectedTemplateId} disabled={templateLoading || loading} onChange={event => applyTaskTemplate(event.target.value)}>
              <option value="">{({uk:'Без шаблону',ru:'Без шаблона',de:'Ohne Vorlage',en:'Without template'})[i18n.language.split('-')[0]] || 'Without template'}</option>
              {filteredTaskTemplates.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
            <small>{({uk:'Параметри шаблону заповнять форму; перевірте їх перед створенням.',ru:'Параметры шаблона заполнят форму; проверьте перед созданием.',de:'Vorlagenfelder werden übernommen; vor dem Erstellen prüfen.',en:'Template fields prefill this form; review before creating.'})[i18n.language.split('-')[0]] || 'Review before creating'}</small>
            {!templateLoading && !templateLoadError && taskTemplates.length === 0 && <small role="status">{({uk:'У сім’ї ще немає імпортованих шаблонів завдань. Відкрийте бібліотеку, виберіть потрібні шаблони й імпортуйте їх; після цього вони з’являться тут.',ru:'В семье пока нет импортированных шаблонов задач. Откройте библиотеку, выберите и импортируйте нужные шаблоны; после этого они появятся здесь.',de:'In dieser Familie sind noch keine Aufgabenvorlagen importiert. In der Bibliothek Vorlagen auswählen und importieren; danach erscheinen sie hier.',en:'No task templates have been imported into this family yet. Select and import templates in the library; they will then appear here.'})[i18n.language.split('-')[0]]}</small>}
            {templateLoadError && <small role="alert">{({uk:'Не вдалося завантажити шаблони сім’ї. Перевірте з’єднання та відкрийте форму повторно.',ru:'Не удалось загрузить шаблоны семьи. Проверьте подключение и откройте форму снова.',de:'Familienvorlagen konnten nicht geladen werden. Verbindung prüfen und Formular erneut öffnen.',en:'Could not load family templates. Check your connection and reopen the form.'})[i18n.language.split('-')[0]]}</small>}
            <a href="/templates" onClick={event => event.stopPropagation()}>{({uk:'Відкрити бібліотеку шаблонів',ru:'Открыть библиотеку шаблонов',de:'Vorlagenbibliothek öffnen',en:'Open template library'})[i18n.language.split('-')[0]]}</a>
          </label>}

          <label className="form-field">
            <span>{t('tasks.create.taskTitle')}</span>

            <input
              type="text"
              value={title}
              maxLength={150}
              onChange={(event) => {
                setTitleTouched(true)
                setTitleTouched(true)
                setTitle(event.target.value)
              }}
              required
            />
          </label>

          <label className="form-field">
            <span>{t('tasks.create.taskDescription')}</span>

            <textarea
              value={description}
              maxLength={1000}
              rows={3}
              onChange={(event) =>
                setDescription(event.target.value)
              }
            />
          </label>

          <label className="form-field">
            <span>{t('tasks.create.recurrence')}</span>

            <select
              value={recurrenceType}
              onChange={(event) =>
                setRecurrenceType(event.target.value)
              }
            >
              <option value="ONCE">
                {t('taskRecurrence.ONCE')}
              </option>
              <option value="DAILY">
                {t('taskRecurrence.DAILY')}
              </option>
              <option value="WEEKLY">
                {t('taskRecurrence.WEEKLY')}
              </option>
              <option value="MONTHLY">
                {t('taskRecurrence.MONTHLY')}
              </option>
            </select>
          </label>

          {!editing && (
            <section className="task-value-section task-multi-slots-section">
              <label className="form-checkbox task-multi-slots-toggle">
                <input type="checkbox" checked={useDailySlots} onChange={e => setUseDailySlots(e.target.checked)} />
                <span>{t('multiTime.multiple')}</span>
              </label>
              {useDailySlots && (
                <div className="task-multi-slots-options">
                  <p>{t('multiTime.description')}</p>
                  {dailyTimes.map((time, index) => (
                    <div key={index} className="task-multi-slots-row">
                      <label className="form-field">{t('multiTime.occurrence', { count: index + 1 })}
                        <input type="time" value={time} required onChange={e => setDailyTimes(items => items.map((value, i) => i === index ? e.target.value : value))} />
                      </label>
                      <button type="button" className="secondary-button" disabled={dailyTimes.length <= 2}
                        onClick={() => setDailyTimes(items => items.filter((_, i) => i !== index))}>{t('multiTime.remove')}</button>
                    </div>
                  ))}
                  <button type="button" className="secondary-button" disabled={dailyTimes.length >= 12}
                    onClick={() => setDailyTimes(items => [...items, ''])}>{t('multiTime.add')}</button>
                </div>
              )}
            </section>
          )}

          <div className="form-row">
            <label className="form-field">
              <span>
                {isOnce
                  ? t('tasks.create.executionDate')
                  : t('tasks.create.startDate')}
              </span>

              <input
                type="date"
                value={startDate}
                onChange={(event) =>
                  setStartDate(event.target.value)
                }
                required
              />
            </label>

            {!isOnce && (
              <label className="form-field">
                <span>{t('tasks.create.endDate')}</span>

                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(event) =>
                    setEndDate(event.target.value)
                  }
                />
              </label>
            )}
          </div>

          {isWeekly && (
            <label className="form-field">
              <span>{t('tasks.create.dayOfWeek')}</span>

              <select
                value={recurrenceDayOfWeek}
                onChange={(event) =>
                  setRecurrenceDayOfWeek(event.target.value)
                }
              >
                <option value="1">{t('weekdays.monday')}</option>
                <option value="2">{t('weekdays.tuesday')}</option>
                <option value="3">{t('weekdays.wednesday')}</option>
                <option value="4">{t('weekdays.thursday')}</option>
                <option value="5">{t('weekdays.friday')}</option>
                <option value="6">{t('weekdays.saturday')}</option>
                <option value="7">{t('weekdays.sunday')}</option>
              </select>
            </label>
          )}

          {isMonthly && (
            <label className="form-field">
              <span>{t('tasks.create.dayOfMonth')}</span>

              <input
                type="number"
                min="1"
                max="31"
                step="1"
                value={recurrenceDayOfMonth}
                onChange={(event) =>
                  setRecurrenceDayOfMonth(event.target.value)
                }
                required
              />
            </label>
          )}

          <div className="form-field task-due-time-field">
            <label>{t('tasks.create.scheduledStart', 'Час завдання — від')}
              <input type="time" value={scheduledStartTime} onChange={event => setScheduledStartTime(event.target.value)} />
            </label>
            <label>{t('tasks.create.scheduledEnd', 'Час завдання — до')}
              <input type="time" value={scheduledEndTime} onChange={event => setScheduledEndTime(event.target.value)} />
            </label>
          </div>
          {mandatory && <div className="form-field task-due-time-field">
            <span>{t('tasks.create.dueTime')}</span>
            <div className="task-time-picker">
              <button
                type="button"
                className="task-time-trigger"
                aria-label={timePickerUi.choose + ': ' + (dueTime || timePickerUi.none)}
                aria-haspopup="dialog"
                aria-expanded={timePickerOpen}
                aria-controls="task-due-time-picker"
                onClick={openDueTimePicker}
              >
                <span>{dueTime || timePickerUi.choose}</span>
                <span className="task-time-trigger-icon" aria-hidden="true">◷</span>
              </button>
              {timePickerOpen && (
                <div className="task-time-popover" id="task-due-time-picker" role="dialog" aria-label={timePickerUi.dialog}>
                  <div className="task-time-scroll-columns">
                    <div className="task-time-scroll-field">
                      <strong>{timePickerUi.hours}</strong>
                      <div className="task-time-scroll" ref={hourScrollRef} role="group" aria-label={timePickerUi.hours} onScroll={event => handleWheelScroll(event, 24, setPickerHour, hourScrollRef)}>
                        {Array.from({ length: 72 }, (_, index) => {
                          const value = String(index % 24).padStart(2, '0')
                          const selected = index === 24 + Number(pickerHour)
                          return <button key={index} data-wheel-index={index} type="button" aria-pressed={selected} className={selected ? 'selected' : ''} onClick={() => selectWheelValue(hourScrollRef, 24, value, setPickerHour)}>{value}</button>
                        })}
                      </div>
                    </div>
                    <div className="task-time-scroll-field">
                      <strong>{timePickerUi.minutes}</strong>
                      <div className="task-time-scroll" ref={minuteScrollRef} role="group" aria-label={timePickerUi.minutes} onScroll={event => handleWheelScroll(event, 60, setPickerMinute, minuteScrollRef)}>
                        {Array.from({ length: 180 }, (_, index) => {
                          const value = String(index % 60).padStart(2, '0')
                          const selected = index === 60 + Number(pickerMinute)
                          return <button key={index} data-wheel-index={index} type="button" aria-pressed={selected} className={selected ? 'selected' : ''} onClick={() => selectWheelValue(minuteScrollRef, 60, value, setPickerMinute)}>{value}</button>
                        })}
                      </div>
                    </div>
                  </div>
                  <small className="task-time-hint">{timePickerUi.hint}</small>
                  <div className="task-time-picker-actions">
                    <button type="button" className="secondary-button" onClick={() => { setDueTime(''); setTimePickerOpen(false) }}>{timePickerUi.clear}</button>
                    <button type="button" className="primary-button" onClick={confirmDueTime}>{timePickerUi.done}</button>
                  </div>
                </div>
              )}
            </div>
          </div>}

          <label className="form-checkbox">
            <input
              type="checkbox"
              checked={mandatory}
              onChange={(event) =>
                setMandatory(event.target.checked)
              }
            />

            <span>
              {t('tasks.create.mandatory')}
            </span>
          </label>

          {editing && initialTask?.id != null && <TaskScheduleEditor definitionId={initialTask.id} onChanged={onScheduleChanged} />}

          <label className="form-checkbox">
            <input
              type="checkbox"
              checked={delegationAllowed}
              onChange={(event) =>
                setDelegationAllowed(event.target.checked)
              }
            />

            <span>
              {t('tasks.create.delegationAllowed')}
            </span>
          </label>

          <div className="task-participants-editor">
            <h3>{t('tasks.create.participants')}</h3>
            <p className="role-muted">{t('tasks.create.participantsHint')}</p>
            {[
              ['administrators', administrators, setAdministrators],
              ['observers', observers, setObservers],
              ['executors', executors, setExecutors],
            ].map(([role, selected, setter]) => (
              <div className="participant-role-block" key={role}>
                <strong>{t(`tasks.create.${role}`)}</strong>
                <div className="participant-choice-grid">
                  {members.map((member) => {
                    const key = actorKey('MEMBER', member.id)
                    return (
                      <label className="form-checkbox" key={`${role}-${key}`}>
                        <input
                          type="checkbox"
                          checked={selected.includes(key)}
                          onChange={() => toggleActor(setter, 'MEMBER', member.id)}
                        />
                        <span>{member.name}</span>
                      </label>
                    )
                  })}
                  {role === 'executors' && memberGroups.map((group) => {
                    const key = actorKey('GROUP', group.id)
                    return (
                      <label className="form-checkbox" key={`${role}-${key}`}>
                        <input
                          type="checkbox"
                          checked={selected.includes(key)}
                          onChange={() => toggleActor(setter, 'GROUP', group.id)}
                        />
                        <span>👥 {group.name}</span>
                      </label>
                    )
                  })}
                </div>
                {(role === 'administrators' || role === 'observers') && (
                  <small>{t('tasks.create.memberOnlyParticipants')}</small>
                )}
              </div>
            ))}
            <small>{t('tasks.create.authorHint')}</small>
          </div>

          <div className="task-economy-presets">
            <div>
              <strong>{t('tasks.create.economy.title')}</strong>
              <small>{t('tasks.create.economy.hint')}</small>
            </div>
            <div className="task-economy-preset-buttons">
              {['SIMPLE', 'NORMAL', 'HARD', 'CUSTOM'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={economyPreset === preset ? 'active' : ''}
                  onClick={() => applyEconomyPreset(preset)}
                >
                  {t(`tasks.create.economy.presets.${preset}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="task-economy-grid">
            <section className="task-value-section">
              <h3>{t('tasks.create.reward')}</h3>

              <div className="form-row">
                <label className="form-field">
                  <span>{t('tasks.create.pointType')}</span>

                  <select
                    value={rewardPointTypeId}
                    disabled={
                      loadingPointTypes ||
                      pointTypes.length === 0
                    }
                    onChange={(event) =>
                      setRewardPointTypeId(event.target.value)
                    }
                  >
                    {pointTypes.map((pointType) => (
                      <option
                        key={pointType.id}
                        value={pointType.id}
                      >
                        {t(`pointType.${pointType.code}`, { defaultValue: pointType.name })}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  <span>{t('tasks.create.amount')}</span>
                  {renderAmountSelector({
                    value: rewardAmount,
                    setter: setRewardAmount,
                    options: POINT_AMOUNT_OPTIONS,
                    step: 10,
                    ariaLabel: t('tasks.create.reward'),
                    controlId: 'reward-points',
                  })}
                </label>
              </div>

              <label className="form-field task-reputation-field">
                <span>{t('tasks.create.reputation')}</span>
                {renderAmountSelector({
                  value: rewardReputationAmount,
                  setter: setRewardReputationAmount,
                  options: REPUTATION_AMOUNT_OPTIONS,
                  step: 1,
                  ariaLabel: t('tasks.create.reputation'),
                  controlId: 'reward-reputation',
                })}
              </label>
            </section>

            <section className="task-value-section">
              <h3>{t('tasks.create.penalty')}</h3>

              <div className="form-row">
                <label className="form-field">
                  <span>{t('tasks.create.pointType')}</span>

                  <select
                    value={penaltyPointTypeId}
                    disabled={
                      loadingPointTypes ||
                      pointTypes.length === 0
                    }
                    onChange={(event) =>
                      setPenaltyPointTypeId(event.target.value)
                    }
                  >
                    {pointTypes.map((pointType) => (
                      <option
                        key={pointType.id}
                        value={pointType.id}
                      >
                        {t(`pointType.${pointType.code}`, { defaultValue: pointType.name })}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  <span>{t('tasks.create.amount')}</span>
                  {renderAmountSelector({
                    value: penaltyAmount,
                    setter: setPenaltyAmount,
                    options: POINT_AMOUNT_OPTIONS,
                    step: 10,
                    ariaLabel: t('tasks.create.penalty'),
                    controlId: 'penalty-points',
                  })}
                </label>
              </div>

              <label className="form-field task-reputation-field">
                <span>{t('tasks.create.reputation')}</span>
                {renderAmountSelector({
                  value: penaltyReputationAmount,
                  setter: setPenaltyReputationAmount,
                  options: REPUTATION_AMOUNT_OPTIONS,
                  step: 1,
                  ariaLabel: t('tasks.create.reputation'),
                  controlId: 'penalty-reputation',
                })}
              </label>
            </section>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
              disabled={loading}
            >
              {t('common.cancel')}
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={
                loading ||
                loadingPointTypes ||
                templateLoading ||
                unknownWrite ||
                !!pendingActivation ||
                executors.length === 0
              }
            >
              {loading
                ? t('common.saving')
                : editing ? t('tasks.edit.save') : t('tasks.create.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CreateTaskModal

import RewardAvailabilityEditor from '../components/RewardAvailabilityEditor'
import RewardPurchaseHistory from '../components/RewardPurchaseHistory'
import { templateCategoryLabel } from '../utils/templateCategoryLabels'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import NumberInput from '../components/NumberInput'
import MemberAvatar from '../components/MemberAvatar'
import { getWorkspaceMembers } from '../api/workspaceApi'
import { rewardMemberTarget, rewardMemberRows, rewardMemberChoices, rewardMemberViewKey, rewardMemberSnapshot, validateRewardMemberBalances } from '../utils/rewardMemberScope'

import { useAuth } from '../context/authContextValue'
import { getPointTypes, getPointNameForms } from '../api/economyApi'
import { getMemberBalances } from '../api/pointsApi'
import { getMyReputation } from '../api/reputationApi'
import { currencyQuantity } from '../utils/formatCurrencyAmount'
import { useTranslation } from 'react-i18next'
import { getTaskDefinitions } from '../api/taskApi'
import { getPrivateTemplates, getTemplateCreationDraft, getTemplateCatalog, activateRewardTemplateIdempotent, getTemplateActivationReceipt } from '../api/templateApi'
import { observeWorkspaceEpoch } from '../api/client'
import { activationStorageKey, readActivation, makeActivation, saveActivation, verifyActivationReceipt } from '../utils/templateActivationOperation'
import {
  approveRewardRequest,
  createReward,
  updateReward,
  createRewardCategory,
  createRewardRequest,
  getRewardCategories,
  getOpenRewardObligations,
  getRewardPurchases,
  getRewardRequests,
  getRewards,
  purchaseReward,
  purchaseRewardRequest,
  refreshRewardRequest,
  rejectRewardRequest,
} from '../api/rewardApi'

const emptyRewardForm = {
  title: '',
  description: '',
  pointTypeId: '',
  priceAmount: 20,
  cooldownSeconds: 30,
  memberTotalLimit: '',
  memberDailyLimit: '',
  memberWeeklyLimit: '',
  workspaceTotalLimit: '',
  workspaceDailyLimit: '',
  workspaceWeeklyLimit: '',
  extraRequestAllowed: false,
  minimumReputation: '',
  acquisitionMode: 'DIRECT',
  rewardKind: 'STANDARD',
  defaultDurationMinutes: '',
  requiresApproval: false,
  categoryIds: [],
  beforeTaskIds: [],
  afterTaskIds: [],
  blockingMode: 'NONE',
  blockedCategoryIds: [],
  blockedRewardDefinitionIds: [],
}

const emptyReviewForm = {
  pointTypeId: '',
  priceAmount: 20,
  minimumReputation: '',
  durationMinutes: '',
  beforeTaskIds: [],
  afterTaskIds: [],
  blockingMode: 'NONE',
  blockedCategoryIds: [],
  blockedRewardDefinitionIds: [],
}

function toggleId(items, id) {
  return items.includes(id)
    ? items.filter((item) => item !== id)
    : [...items, id]
}

function taskRequirements(form) {
  const before = form.beforeTaskIds.map((taskDefinitionId) => ({
    phase: 'BEFORE_REWARD',
    requirementType: 'TASK_COMPLETED',
    taskDefinitionId,
    timeScope: 'TODAY',
    required: true,
    blockingMode: 'NONE',
    blockedCategoryIds: [],
    blockedRewardDefinitionIds: [],
  }))

  const after = form.afterTaskIds.map((taskDefinitionId) => ({
    phase: 'AFTER_REWARD',
    requirementType: 'TASK_COMPLETED',
    taskDefinitionId,
    timeScope: 'SINCE_REWARD',
    required: true,
    blockingMode: form.blockingMode,
    blockedCategoryIds:
      form.blockingMode === 'CATEGORIES'
        ? form.blockedCategoryIds
        : [],
    blockedRewardDefinitionIds:
      form.blockingMode === 'SPECIFIC_REWARDS'
        ? form.blockedRewardDefinitionIds
        : [],
  }))

  return [...before, ...after]
}

function RewardsPage() {
  const { currentUser } = useAuth()
  const identityKey = [currentUser.accountId ?? currentUser.userId ?? currentUser.id,
    currentUser.workspaceId, currentUser.memberId].join(':')
  return <RewardsPageContent key={identityKey} />
}

function RewardsPageContent() {
  const { currentUser, getAccessToken } = useAuth()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const workspaceRef = useRef(currentUser.workspaceId)
  const identityRef = useRef('')
  const identity = [currentUser.accountId ?? currentUser.userId ?? currentUser.id, currentUser.workspaceId, currentUser.memberId].join(':')
  const [currencyForms, setCurrencyForms] = useState({})

  const [members, setMembers] = useState([])
  const [memberError, setMemberError] = useState('')
  const [selectedMemberId, setSelectedMemberId] = useState(null)
  const [memberView, setMemberView] = useState(null)
  const [memberRevision, setMemberRevision] = useState(0)
  const [notice, setNotice] = useState('')
  const actionLock = useRef(false)
  const purchaseLocks = useRef(new Set())
  const [pendingPurchases, setPendingPurchases] = useState([])
  const [rewards, setRewards] = useState([])
  const [categories, setCategories] = useState([])
  const [requests, setRequests] = useState([])
  const [purchases, setPurchases] = useState([])
  const [obligations, setObligations] = useState([])
  const [pointTypes, setPointTypes] = useState([])
  const [tasks, setTasks] = useState([])

  const [pageTab, setPageTab] = useState('catalog')
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')

  const [categoryName, setCategoryName] = useState('')
  const [rewardForm, setRewardForm] = useState(emptyRewardForm)
  const [rewardTemplates, setRewardTemplates] = useState([])
  const [privateTemplatesLoaded, setPrivateTemplatesLoaded] = useState(false)
  const [globalRewardTemplates, setGlobalRewardTemplates] = useState([])
  const [rewardTemplateCategory, setRewardTemplateCategory] = useState('ALL')
  const [selectedRewardTemplateId, setSelectedRewardTemplateId] = useState('')
  const [templateBusy, setTemplateBusy] = useState(false)
  const [rewardWriteUnknown, setRewardWriteUnknown] = useState(false)
  const activationAccount = currentUser?.accountId ?? currentUser?.userId ?? currentUser?.id
  const rewardActivationKey = activationAccount != null
    ? activationStorageKey(activationAccount, currentUser.workspaceId, 'REWARD') : null
  const [pendingRewardActivation, setPendingRewardActivation] = useState(() =>
    rewardActivationKey ? readActivation(sessionStorage, rewardActivationKey, currentUser.workspaceId, 'REWARD') : null)

  const [editingRewardId, setEditingRewardId] = useState(null)
  const [customRequestTitle, setCustomRequestTitle] = useState('')
  const [customRequestDescription, setCustomRequestDescription] = useState('')
  const [requestTemplateCategory, setRequestTemplateCategory] = useState('ALL')
  const [selectedRequestTemplateId, setSelectedRequestTemplateId] = useState('')
  const rewardDraftGeneration = useRef(0)

  const [reviewingRequestId, setReviewingRequestId] = useState(null)
  const [reviewForm, setReviewForm] = useState(emptyReviewForm)

  const targetRequestForReward = (rewardId) => visibleRequests.filter((request) =>
    request.rewardDefinitionId === rewardId &&
    ['REQUESTED', 'APPROVED', 'WAITING_REQUIREMENTS', 'READY_TO_PURCHASE'].includes(request.status)
  ).sort((a, b) => b.id - a.id)[0]

  const canManage = currentUser.permissions?.includes('MANAGE_REWARDS')
    || currentUser.permissions?.includes('ADMIN_OVERRIDE')
  const choices = rewardMemberChoices(members, currentUser.workspaceId)
  const targetMemberId = rewardMemberTarget(currentUser.memberId, selectedMemberId, canManage, choices)
  const viewingSelf = String(targetMemberId) === String(currentUser.memberId)
  const viewKey = rewardMemberViewKey(identity, targetMemberId, memberRevision)
  const snapshot = rewardMemberSnapshot(memberView, viewKey)
  const balances = snapshot?.balances || []
  const reputation = snapshot?.reputation ?? null
  const visibleRequests = rewardMemberRows(requests, targetMemberId, 'requestedByMemberId')
  const visiblePurchases = rewardMemberRows(purchases, targetMemberId)
  const visibleObligations = rewardMemberRows(obligations, targetMemberId)

  useEffect(() => {
    if (!canManage) return
    let active = true
    getWorkspaceMembers(getAccessToken(), currentUser.workspaceId)
      .then(data => { if (active) { setMembers(rewardMemberChoices(data, currentUser.workspaceId)); setMemberError('') } })
      .catch(failure => { if (active) { setMembers([]); setMemberError(failure.message) } })
    return () => { active = false }
  }, [canManage, currentUser.workspaceId, getAccessToken])

  useEffect(() => {
    let active = true
    const token = getAccessToken()
    const workspaceId = currentUser.workspaceId
    Promise.allSettled([
      getMemberBalances(token, workspaceId, targetMemberId).then(result => validateRewardMemberBalances(result, targetMemberId)),
      viewingSelf ? getMyReputation(token) : Promise.resolve(null),
    ]).then(([balanceResult, reputationResult]) => {
      if (!active) return
      setMemberView({ key: viewKey,
        balances: balanceResult.status === 'fulfilled' ? balanceResult.value.balances || [] : [],
        reputation: reputationResult.status === 'fulfilled' ? reputationResult.value?.balance ?? null : null,
        error: balanceResult.status === 'rejected' ? balanceResult.reason?.message :
          reputationResult.status === 'rejected' ? reputationResult.reason?.message : '' })
    })
    return () => { active = false }
  }, [viewKey, targetMemberId, viewingSelf, getAccessToken, currentUser.workspaceId])

  const templateCategory = item => { try { return JSON.parse(item.definitionJson || '{}')?.category || 'other' } catch { return 'other' } }
  const templateCategories = [...new Set(rewardTemplates.map(templateCategory))].sort()
  const templateOptions = category => rewardTemplates.filter(item => category === 'ALL' || templateCategory(item) === category)
  const requestTemplates = [...rewardTemplates, ...globalRewardTemplates.filter(item => !rewardTemplates.some(local => local.catalogCode === item.code))]
  const requestCategoryOf = item => item.definition?.category || templateCategory(item)
  const requestTemplateCategories = [...new Set(requestTemplates.map(requestCategoryOf))].sort()
  const requestTemplateOptions = requestTemplates.filter(item => requestTemplateCategory === 'ALL' || requestCategoryOf(item) === requestTemplateCategory)
  const language = i18n.language.split('-')[0]
  const memberWords = ({
    uk: ['Член сім’ї', 'Репутація іншого учасника поки недоступна', 'Каталог сім’ї. Перегляд іншого учасника не дозволяє отримувати нагороди від його імені.', 'Баланс учасника'],
    ru: ['Член семьи', 'Репутация другого участника пока недоступна', 'Каталог семьи. Просмотр другого участника не позволяет получать награды от его имени.', 'Баланс участника'],
    de: ['Familienmitglied', 'Reputation anderer Mitglieder derzeit nicht verfügbar', 'Familienkatalog. In dieser Ansicht können keine Belohnungen im Namen anderer Mitglieder eingelöst werden.', 'Guthaben des Mitglieds'],
    en: ['Family member', 'Reputation of another member is not available yet', 'Family catalog. Viewing another member does not allow claiming rewards on their behalf.', 'Member balance'],
  }[language] || ['Family member', 'Reputation of another member is not available yet', 'Family catalog. Viewing another member does not allow claiming rewards on their behalf.', 'Member balance'])
  const labels = useMemo(() => ({
    uk: ['На основі шаблону', 'Без шаблону', 'Категорія шаблону', 'Усі категорії', 'Шаблон нагороди не завантажено', 'Значення необхідно перевірити перед створенням або надсиланням запиту'],
    ru: ['На основе шаблона', 'Без шаблона', 'Категория шаблона', 'Все категории', 'Не удалось загрузить шаблон награды', 'Проверьте значения перед созданием или отправкой запроса'],
    de: ['Aus Vorlage', 'Ohne Vorlage', 'Vorlagenkategorie', 'Alle Kategorien', 'Belohnungsvorlage konnte nicht geladen werden', 'Angaben vor dem Erstellen oder Anfragen prüfen'],
    en: ['From template', 'Without template', 'Template category', 'All categories', 'Could not load reward template', 'Review values before creating or requesting'],
  }[language] || ['From template', 'Without template', 'Template category', 'All categories', 'Could not load reward template', 'Review values']), [language])
  const chooseRewardTemplate = useCallback(async id => {
    const generation = ++rewardDraftGeneration.current
    setSelectedRewardTemplateId(id)
    if (!id) { setTemplateBusy(false); return }
    const origin = currentUser.workspaceId
    setTemplateBusy(true)
    try {
      const draft = await getTemplateCreationDraft(getAccessToken(), origin, id)
      if (String(workspaceRef.current) !== String(origin) || rewardDraftGeneration.current !== generation) return
      if (draft?.kind !== 'REWARD' || String(draft?.templateId) !== String(id) || !draft.request) throw new Error('INVALID_REWARD_DRAFT')
      const d = draft.request
      setRewardForm(current => ({ ...current, title: d.title ?? current.title, description: d.description ?? '', rewardKind: d.rewardKind ?? current.rewardKind,
        defaultDurationMinutes: d.defaultDurationMinutes ?? '', cooldownSeconds: d.cooldownSeconds ?? current.cooldownSeconds,
        priceAmount: d.priceAmount ?? '', pointTypeId: d.pointTypeId ?? current.pointTypeId,
        acquisitionMode: d.acquisitionMode ?? current.acquisitionMode, requiresApproval: d.requiresApproval ?? current.requiresApproval }))
    } catch { if (String(workspaceRef.current) === String(origin) && rewardDraftGeneration.current === generation) setError(labels[4]) } finally { if (String(workspaceRef.current) === String(origin) && rewardDraftGeneration.current === generation) setTemplateBusy(false) }
  }, [currentUser.workspaceId, getAccessToken, labels])
  // A deep link only selects a server-returned private template. It never
  // purchases, persists, or activates a reward on navigation.
  useEffect(() => {
    const requested = searchParams.get('createFromTemplate')
    if (!requested || !/^[0-9]+$/.test(requested) || !canManage || loading || !privateTemplatesLoaded) return
    let active = true
    void Promise.resolve().then(() => {
      if (!active) return
      const item = rewardTemplates.find(entry => String(entry.id) === requested)
      if (item) {
        setPageTab('manage')
        setEditingRewardId(null)
        setRewardTemplateCategory('ALL')
        void chooseRewardTemplate(String(item.id))
      }
      setSearchParams(previous => {
        const next = new URLSearchParams(previous)
        next.delete('createFromTemplate')
        return next
      }, { replace: true })
    })
    return () => { active = false }
  }, [searchParams, setSearchParams, rewardTemplates, canManage, loading, privateTemplatesLoaded, chooseRewardTemplate])
  const chooseRequestTemplate = id => {
    const item = requestTemplates.find(x => String(x.id ?? x.code) === id)
    setSelectedRequestTemplateId(id)
    if (!item) return
    let d = item.definition && typeof item.definition === 'object' ? item.definition : {};
    if (item.definitionJson) { try { d = JSON.parse(item.definitionJson) } catch { /* Ignore malformed optional fields. */ } }
    setCustomRequestTitle(typeof item.title === 'string' ? item.title : item.title?.[language] || item.title?.en || '')
    setCustomRequestDescription(typeof d.description === 'string' ? d.description : typeof d.description?.[language] === 'string' ? d.description[language] : '')
  }
  const loadAll = useCallback(async () => {
    const identityAtStart = identity
    try {
      setLoading(true)
      setError('')

      const token = getAccessToken()
      const workspaceId = currentUser.workspaceId

      const [
        rewardData,
        categoryData,
        requestData,
        purchaseData,
        obligationData,
        pointTypeData,
        taskData,
      ] = await Promise.all([
        getRewards(token, workspaceId),
        getRewardCategories(token, workspaceId),
        getRewardRequests(token, workspaceId),
        getRewardPurchases(token, workspaceId),
        getOpenRewardObligations(token, workspaceId),
        getPointTypes(token, workspaceId),
        getTaskDefinitions(token, workspaceId),
      ])

      if (identityRef.current !== identityAtStart) return
      setMemberRevision(value => value + 1)
      setRewards(rewardData)
      setCategories(categoryData)
      setRequests(requestData)
      setPurchases(purchaseData)
      setObligations(obligationData)
      setPointTypes(pointTypeData)
      const forms = await Promise.all(pointTypeData.map(async type => {
        try { return [type.id, await getPointNameForms(token, workspaceId, type.id)] }
        catch { return [type.id, []] }
      }))
      if (identityRef.current !== identityAtStart) return
      setCurrencyForms(Object.fromEntries(forms))
      setTasks(taskData.filter((task) => task.active !== false && String(task.workspaceId ?? workspaceId) === String(workspaceId)))
      getTemplateCatalog(token).then(data => { if (identityRef.current === identityAtStart) setGlobalRewardTemplates((data?.templates || []).filter(item => item.kind === 'REWARD')) }).catch(() => {})
      if (canManage) getPrivateTemplates(token, workspaceId).then(items => {
        if (identityRef.current === identityAtStart) { setRewardTemplates((Array.isArray(items) ? items : []).filter(item => item.kind === 'REWARD')); setPrivateTemplatesLoaded(true) }
      }).catch(() => { if (identityRef.current === identityAtStart) { setRewardTemplates([]); setPrivateTemplatesLoaded(true) } })

      const defaultPointTypeId = pointTypeData[0]?.id ?? ''
      setRewardForm((current) => ({
        ...current,
        pointTypeId: current.pointTypeId || defaultPointTypeId,
      }))
      setReviewForm((current) => ({
        ...current,
        pointTypeId: current.pointTypeId || defaultPointTypeId,
      }))
    } catch (loadError) {
      if (identityRef.current === identityAtStart) setError(loadError.message)
    } finally {
      if (identityRef.current === identityAtStart) setLoading(false)
    }
  }, [identity, getAccessToken, currentUser.workspaceId, currentUser.memberId, canManage])

  useEffect(() => {
    // Refs are for effect/event lifecycles, not render. Keyed remount resets
    // all account/workspace/member state; cleanup invalidates late responses.
    workspaceRef.current = currentUser.workspaceId
    identityRef.current = identity
    void Promise.resolve().then(() => loadAll())
    return () => { identityRef.current = '' }
  }, [identity, loadAll, currentUser.workspaceId])

  const run = async (action, successMessage = '') => {
    // Synchronous guard: React state updates alone cannot stop rapid double taps.
    if (actionLock.current) return
    actionLock.current = true
    try {
      setProcessing(true)
      setError('')
      setNotice('')
      await action()
      if (successMessage) setNotice(successMessage)
      await loadAll()
    } catch (actionError) {
      setError(actionError.message)
    } finally {
      actionLock.current = false
      setProcessing(false)
    }
  }

  const purchaseOnce = async (rewardKey, action, rewardTitle) => {
    // Lock only this reward, allowing another distinct reward to be obtained.
    if (purchaseLocks.current.has(rewardKey)) return
    purchaseLocks.current.add(rewardKey)
    setPendingPurchases(Array.from(purchaseLocks.current))
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(t('rewardsUi.received', { title: rewardTitle }))
      await loadAll()
    } catch (actionError) {
      setError(actionError.message)
    } finally {
      purchaseLocks.current.delete(rewardKey)
      setPendingPurchases(Array.from(purchaseLocks.current))
    }
  }

  const createCategory = async (event) => {
    event.preventDefault()
    const name = categoryName.trim()
    if (!name) return

    await run(async () => {
      await createRewardCategory(
        getAccessToken(),
        currentUser.workspaceId,
        { name, sortOrder: categories.length }
      )
      setCategoryName('')
    })
  }

  const beginEditReward = (reward) => {
    const before = (reward.requirements || []).filter(r =>
      r.phase === 'BEFORE_REWARD' && r.requirementType === 'TASK_COMPLETED' && r.taskDefinitionId != null)
    const after = (reward.requirements || []).filter(r =>
      r.phase === 'AFTER_REWARD' && r.requirementType === 'TASK_COMPLETED' && r.taskDefinitionId != null)
    const blocking = after.find(r => r.blockingMode && r.blockingMode !== 'NONE')
    setEditingRewardId(reward.id)
    setRewardForm({
      ...emptyRewardForm,
      title: reward.title,
      description: reward.description || '',
      pointTypeId: reward.pointTypeId,
      priceAmount: reward.priceAmount,
      cooldownSeconds: reward.cooldownSeconds ?? 30,
      memberTotalLimit: reward.memberTotalLimit ?? '',
      memberDailyLimit: reward.memberDailyLimit ?? '',
      memberWeeklyLimit: reward.memberWeeklyLimit ?? '',
      workspaceTotalLimit: reward.workspaceTotalLimit ?? '',
      workspaceDailyLimit: reward.workspaceDailyLimit ?? '',
      workspaceWeeklyLimit: reward.workspaceWeeklyLimit ?? '',
      extraRequestAllowed: reward.extraRequestAllowed ?? false,
      minimumReputation: reward.minimumReputation ?? '',
      requiresApproval: reward.requiresApproval,
      acquisitionMode: reward.acquisitionMode,
      rewardKind: reward.rewardKind,
      defaultDurationMinutes: reward.defaultDurationMinutes ?? '',
      categoryIds: (reward.categories || []).map(c => c.id),
      beforeTaskIds: before.map(r => r.taskDefinitionId),
      afterTaskIds: after.map(r => r.taskDefinitionId),
      blockingMode: blocking?.blockingMode || 'NONE',
      blockedCategoryIds: blocking?.blockedCategoryIds || [],
      blockedRewardDefinitionIds: blocking?.blockedRewardDefinitionIds || [],
    })
    setPageTab('manage')
  }

  const cancelEditReward = () => {
    rewardDraftGeneration.current += 1
    setSelectedRewardTemplateId('')
    setEditingRewardId(null)
    setRewardForm({ ...emptyRewardForm, pointTypeId: pointTypes[0]?.id ?? '' })
  }

  const recoverRewardActivation = async (retry = false) => {
    if (actionLock.current || !pendingRewardActivation || !rewardActivationKey) return
    actionLock.current = true
    const origin = currentUser.workspaceId, operation = pendingRewardActivation
    setProcessing(true); setError('')
    try {
      const epoch = await observeWorkspaceEpoch(getAccessToken(), origin)
      if (epoch !== operation.epoch) throw new Error('WORKSPACE_DATA_EPOCH_CHANGED')
      const receipt = retry
        ? await activateRewardTemplateIdempotent(getAccessToken(), origin, operation.templateId, operation.request, operation.operationId)
        : await getTemplateActivationReceipt(getAccessToken(), origin, operation.operationId)
      verifyActivationReceipt(receipt, operation)
      if (String(workspaceRef.current) !== String(origin)) return
      sessionStorage.removeItem(rewardActivationKey)
      setPendingRewardActivation(null); setRewardWriteUnknown(false)
      setSelectedRewardTemplateId('')
      setRewardForm({ ...emptyRewardForm, pointTypeId: pointTypes[0]?.id ?? '' })
      try { await loadAll() } catch { /* Receipt proves activation even if reload fails. */ }
    } catch (error) {
      if (String(workspaceRef.current) === String(origin)) setError(error.status === 404
        ? ({uk:'Квитанції немає. Можна явно повторити тільки оригінальний UUID.',ru:'Квитанции нет. Можно повторить только исходный UUID.',de:'Noch kein Beleg. Nur ursprüngliche UUID erneut senden.',en:'No receipt yet. Only the original UUID can be explicitly retried.'})[language]
        : (error.message || 'Reward activation is unresolved'))
    } finally {
      actionLock.current = false
      setProcessing(false)
    }
  }

  const createCatalogReward = async (event) => {
    event.preventDefault()
    if (rewardWriteUnknown || pendingRewardActivation || templateBusy || !rewardForm.title.trim() || !rewardForm.pointTypeId || rewardForm.priceAmount === '' || !Number.isSafeInteger(Number(rewardForm.priceAmount)) || Number(rewardForm.priceAmount) < 0 || (rewardForm.rewardKind === 'TIME_BASED' && (!Number.isSafeInteger(Number(rewardForm.defaultDurationMinutes)) || Number(rewardForm.defaultDurationMinutes) <= 0))) return

    await run(async () => {
      const payload = {
          title: rewardForm.title.trim(),
          description: rewardForm.description.trim() || null,
          pointTypeId: Number(rewardForm.pointTypeId),
          priceAmount: Number(rewardForm.priceAmount || 0),
          cooldownSeconds: Number(rewardForm.cooldownSeconds ?? 30),
          memberTotalLimit: rewardForm.memberTotalLimit === '' ? null : Number(rewardForm.memberTotalLimit),
          memberDailyLimit: rewardForm.memberDailyLimit === '' ? null : Number(rewardForm.memberDailyLimit),
          memberWeeklyLimit: rewardForm.memberWeeklyLimit === '' ? null : Number(rewardForm.memberWeeklyLimit),
          workspaceTotalLimit: rewardForm.workspaceTotalLimit === '' ? null : Number(rewardForm.workspaceTotalLimit),
          workspaceDailyLimit: rewardForm.workspaceDailyLimit === '' ? null : Number(rewardForm.workspaceDailyLimit),
          workspaceWeeklyLimit: rewardForm.workspaceWeeklyLimit === '' ? null : Number(rewardForm.workspaceWeeklyLimit),
          extraRequestAllowed: rewardForm.extraRequestAllowed,
          minimumReputation:
            rewardForm.minimumReputation === ''
              ? null
              : Number(rewardForm.minimumReputation),
          requiresApproval: rewardForm.requiresApproval,
          acquisitionMode: rewardForm.acquisitionMode,
          rewardKind: rewardForm.rewardKind,
          defaultDurationMinutes:
            rewardForm.rewardKind === 'TIME_BASED' && rewardForm.defaultDurationMinutes !== ''
              ? Number(rewardForm.defaultDurationMinutes)
              : null,
          categoryIds: rewardForm.categoryIds,
          requirements: taskRequirements(rewardForm),
        }
      // Existing definitions still use PUT. Private template activations use
      // the V48 receipt API with one immutable request fingerprint and UUID.
      if (editingRewardId == null && selectedRewardTemplateId && rewardActivationKey) {
        const origin = currentUser.workspaceId
        const existing = readActivation(sessionStorage, rewardActivationKey, origin, 'REWARD')
        if (existing) { setPendingRewardActivation(existing); throw new Error('PENDING_ACTIVATION_RECOVERY_REQUIRED') }
        const epoch = await observeWorkspaceEpoch(getAccessToken(), origin)
        const operation = makeActivation(origin, 'REWARD', epoch, selectedRewardTemplateId, payload, crypto.randomUUID())
        saveActivation(sessionStorage, rewardActivationKey, operation)
        setPendingRewardActivation(operation)
        setRewardWriteUnknown(true)
        const receipt = await activateRewardTemplateIdempotent(getAccessToken(), origin, operation.templateId, operation.request, operation.operationId)
        verifyActivationReceipt(receipt, operation)
        if (String(workspaceRef.current) !== String(origin)) return
        sessionStorage.removeItem(rewardActivationKey)
        setPendingRewardActivation(null); setRewardWriteUnknown(false)
      } else {
        setRewardWriteUnknown(true)
        if (editingRewardId != null) {
          await updateReward(getAccessToken(), currentUser.workspaceId, editingRewardId, payload)
        } else {
          await createReward(getAccessToken(), currentUser.workspaceId, payload)
        }
        setRewardWriteUnknown(false)
      }
      setEditingRewardId(null)

      setRewardForm((current) => ({
        ...emptyRewardForm,
        pointTypeId: current.pointTypeId,
      }))
    })
  }

  const requestCatalogReward = (reward) => run(async () => {
    await createRewardRequest(
      getAccessToken(),
      currentUser.workspaceId,
      { rewardDefinitionId: reward.id }
    )
    setPageTab('requests')
  })

  const createCustomRequest = async (event) => {
    event.preventDefault()
    if (!customRequestTitle.trim()) return

    await run(async () => {
      await createRewardRequest(
        getAccessToken(),
        currentUser.workspaceId,
        {
          rewardDefinitionId: null,
          title: customRequestTitle.trim(),
          description: customRequestDescription.trim() || null,
        }
      )
      setCustomRequestTitle('')
      setCustomRequestDescription('')
      setPageTab('requests')
    })
  }

  const beginReview = (request) => {
    const reward = rewards.find((item) => item.id === request.rewardDefinitionId)
    setReviewingRequestId(request.id)
    setReviewForm({
      ...emptyReviewForm,
      pointTypeId:
        request.pointTypeId
        || reward?.pointTypeId
        || pointTypes[0]?.id
        || '',
      priceAmount:
        request.priceAmount
        ?? reward?.priceAmount
        ?? 20,
      minimumReputation:
        request.minimumReputation
        ?? reward?.minimumReputation
        ?? '',
      durationMinutes:
        request.durationMinutes
        ?? reward?.defaultDurationMinutes
        ?? '',
    })
  }

  const approveRequest = (requestId) => run(async () => {
    await approveRewardRequest(
      getAccessToken(),
      currentUser.workspaceId,
      requestId,
      {
        pointTypeId: Number(reviewForm.pointTypeId),
        priceAmount: Number(reviewForm.priceAmount || 0),
        minimumReputation:
          reviewForm.minimumReputation === ''
            ? null
            : Number(reviewForm.minimumReputation),
        durationMinutes:
          reviewForm.durationMinutes === ''
            ? null
            : Number(reviewForm.durationMinutes),
        requirements: taskRequirements(reviewForm),
      }
    )

    setReviewingRequestId(null)
  })

  const pointAmountLabel = (amount, id, code) => {
    const type = pointTypes.find(item => item.id === id || item.code === code)
    return currencyQuantity(amount, {
      code: type?.code || code,
      name: pointLabel(id, code),
      forms: currencyForms[type?.id || id] || [],
      language: i18n.language,
    })
  }

  const pointLabel = (pointTypeId, code) => {
    const type = pointTypes.find((item) => item.id === pointTypeId)
    return type?.name || code || ''
  }

  const requestStatusLabel = (status) => ({
    REQUESTED: t('rewardsUi.statusRequested'),
    APPROVED: t('rewardsUi.statusApproved'),
    WAITING_REQUIREMENTS: t('rewardsUi.statusWait'),
    READY_TO_PURCHASE: t('rewardsUi.statusReady'),
    PURCHASED: t('rewardsUi.statusPurchased'),
    REJECTED: t('rewardsUi.statusRejected'),
    CANCELLED: t('rewardsUi.statusCancelled'),
  }[status] || status)

  const acquisitionLabel = (mode) => ({
    DIRECT: t('rewardsUi.acquisitionDirect'),
    REQUEST: t('rewardsUi.acquisitionRequest'),
    DIRECT_OR_REQUEST: t('rewardsUi.acquisitionEither'),
  }[mode] || mode)

  if (loading) {
    return <div className="page-loading">{t('common.loading')}</div>
  }

  return (
    <div className="rewards-page">
      <div className="page-title">
        <div>
          <h1>{t('rewardsUi.title')}</h1>
          <p>{t('rewardsUi.description')}</p>
        </div>
      </div>

      {canManage && choices.length > 0 && <div className="member-selector" role="group" aria-label={memberWords[0]}>
        {choices.map(member => <button key={member.id} type="button"
          className={`member-selector-button${String(member.id) === String(targetMemberId) ? ' active' : ''}`}
          aria-pressed={String(member.id) === String(targetMemberId)}
          disabled={processing || templateBusy || pendingPurchases.length > 0}
          onClick={() => { setSelectedMemberId(member.id); setMemberRevision(value => value + 1); setReviewingRequestId(null); setCustomRequestTitle(''); setCustomRequestDescription(''); setSelectedRequestTemplateId(''); setNotice('') }}>
          <MemberAvatar memberId={member.id} name={member.name} className="selector-avatar" />
          <span><strong>{member.name}</strong><small>{t(`memberType.${member.memberType}`)}</small></span>
        </button>)}
      </div>}
      {memberError && canManage && <div className="page-error" role="alert">{memberError}</div>}
      {snapshot?.error && <div className="page-error" role="alert">{snapshot.error}</div>}
      {error && <div className="page-error" role="alert">{error}</div>}
      {notice && <div className="reward-obligation-banner" role="status">✓ {notice}</div>}
      <section className="reward-obligation-banner" aria-label={viewingSelf ? t("rewardsUi.yourBalance") : memberWords[3]}>
        <strong>{viewingSelf ? t('rewardsUi.yourPoints') : memberWords[3]}</strong>
        <div className="reward-tags">
          {!snapshot ? <span role="status">{t('common.loading')}</span> : balances.length ? balances.map((item) => (
            <span key={item.pointTypeId}>{pointAmountLabel(item.balance, item.pointTypeId, item.code)}</span>
          )) : <span>{t('rewardsUi.balanceNotLoaded')}</span>}
          {reputation !== null && <span>{t('rewardsUi.reputation')}: {reputation}</span>}
          {!viewingSelf && <span>{memberWords[1]}</span>}
        </div>
      </section>

      {visibleObligations.length > 0 && (
        <section className="reward-obligation-banner">
          <strong>{t('rewardsUi.outstanding')}</strong>
          {visibleObligations.map((obligation) => (
            <div key={obligation.id} className="reward-obligation-row">
              <span>
                {obligation.memberName}: {obligation.title}
                {' · '}
                {t('rewardsUi.afterReward', { title: obligation.rewardTitle })}
              </span>
              <span>{obligation.blockingMode}</span>
            </div>
          ))}
        </section>
      )}

      <div className="page-tabs">
        <button
          type="button"
          className={pageTab === 'catalog' ? 'page-tab active' : 'page-tab'}
          onClick={() => setPageTab('catalog')}
        >
          {t('rewardsUi.catalog')}
        </button>
        <button
          type="button"
          className={pageTab === 'requests' ? 'page-tab active' : 'page-tab'}
          onClick={() => setPageTab('requests')}
        >
          {t('rewardsUi.requests', { count: visibleRequests.length })}
        </button>
        <button type="button" className={pageTab === 'history' ? 'page-tab active' : 'page-tab'} onClick={() => setPageTab('history')}>
          {({uk:'Історія нагород',ru:'История наград',de:'Belohnungsverlauf',en:'Reward history'})[language]}
        </button>
        {canManage && (
          <button
            type="button"
            className={pageTab === 'manage' ? 'page-tab active' : 'page-tab'}
            onClick={() => setPageTab('manage')}
          >
            {t('rewardsUi.settings')}
          </button>
        )}
      </div>

      {pageTab === 'history' && <RewardPurchaseHistory
        key={`${identity}:${targetMemberId}:${Boolean(canManage)}`}
        selectedMemberId={targetMemberId}
        accountId={currentUser.accountId ?? currentUser.userId ?? currentUser.id}
        workspaceId={currentUser.workspaceId}
        memberId={currentUser.memberId}
        canManage={canManage}
        getAccessToken={getAccessToken}
        language={language}
      />}

      {pageTab === 'catalog' && (
        <>
          {!viewingSelf && <p>{memberWords[2]}</p>}
          <section className="rewards-grid">
            {rewards.length === 0 ? (
              <div className="empty-state">
                <strong>{t('rewardsUi.emptyRewards')}</strong>
                <p>{t('rewardsUi.emptyRewardsHelp')}</p>
              </div>
            ) : rewards.map((reward) => (
              <article className="reward-card" key={reward.id}>
                <div className="reward-card-top">
                  <div>
                    <h3>{reward.title}</h3>
                    {reward.description && <p>{reward.description}</p>}
                  </div>
                  <strong className="reward-price">
                    {pointAmountLabel(reward.priceAmount, reward.pointTypeId, reward.pointTypeCode)}
                  </strong>
                </div>

                {reward.requirements?.length > 0 && (
                  <div className="reward-requirements-summary">
                    <strong>{t('rewardsUi.conditions')}</strong>
                    {reward.requirements.map((requirement) => (
                      <div key={requirement.id}>
                        {requirement.phase === 'AFTER_REWARD' ? t('rewardsUi.after') : t('rewardsUi.before')}
                        {requirement.taskTitle || requirement.description || requirement.requirementType}
                      </div>
                    ))}
                  </div>
                )}

                <div className="reward-tags">
                  {reward.categories?.map((category) => (
                    <span key={category.id}>{category.name}</span>
                  ))}
                  <span>{acquisitionLabel(reward.acquisitionMode)}</span>
                  {reward.cooldownSeconds > 0 && (
                    <span>{t('rewardsUi.cooldown', { seconds: reward.cooldownSeconds })}</span>
                  )}
                  {reward.minimumReputation != null && (
                    <span>{t('rewardsUi.reputationMin', { value: reward.minimumReputation })}</span>
                  )}
                  {reward.rewardKind === 'TIME_BASED' && (
                    <span>
                      {t('rewardsUi.timeBased')}
                      {reward.defaultDurationMinutes
                        ? ` · ${t('rewardsUi.minuteSuffix', { value: reward.defaultDurationMinutes })}`
                        : ` · ${t('rewardsUi.byAgreement')}`}
                    </span>
                  )}
                </div>

                <div className="reward-actions reward-card-actions">
                  {canManage && (
                    <button type="button" className="secondary-button" disabled={processing}
                      onClick={() => beginEditReward(reward)}>
                      {t('rewardsUi.edit')}
                    </button>
                  )}
                  {viewingSelf && targetRequestForReward(reward.id)?.status === 'READY_TO_PURCHASE' && (
                    <button type="button" className="primary-button" disabled={pendingPurchases.includes(`reward:${reward.id}`)}
                      onClick={() => purchaseOnce(`reward:${reward.id}`, () => purchaseRewardRequest(
                        getAccessToken(), currentUser.workspaceId, targetRequestForReward(reward.id).id
                      ), reward.title)}>
                      {t('rewardsUi.receive')}
                    </button>
                  )}
                  {targetRequestForReward(reward.id) &&
                    (!viewingSelf || targetRequestForReward(reward.id).status !== 'READY_TO_PURCHASE') && (
                    <span className="reward-status">{requestStatusLabel(targetRequestForReward(reward.id).status)}</span>
                  )}
                  {viewingSelf && !targetRequestForReward(reward.id) && reward.acquisitionMode !== 'REQUEST' && !reward.requiresApproval && (
                    <button
                      type="button"
                      className="primary-button"
                      disabled={pendingPurchases.includes(`reward:${reward.id}`)}
                      onClick={() => purchaseOnce(`reward:${reward.id}`, () =>
                        purchaseReward(
                          getAccessToken(),
                          currentUser.workspaceId,
                          reward.id
                        ), reward.title
                      )}
                    >
                      {t('rewardsUi.receive')}
                    </button>
                  )}

                  {viewingSelf && !targetRequestForReward(reward.id) && (reward.acquisitionMode !== 'DIRECT' || reward.requiresApproval) && (
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={processing}
                      onClick={() => requestCatalogReward(reward)}
                    >
                      {t('rewardsUi.ask')}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </section>

          {viewingSelf && <section className="reward-request-box">
            <h2>{t('rewardsUi.customTitle')}</h2>
            <p>{t('rewardsUi.customExample')}</p>
            <form onSubmit={createCustomRequest} className="reward-request-form">
              <label>{labels[2]} <select value={requestTemplateCategory} onChange={e=>{setRequestTemplateCategory(e.target.value);setSelectedRequestTemplateId('')}}><option value="ALL">{labels[3]}</option>{requestTemplateCategories.map(c=><option key={c} value={c}>{templateCategoryLabel(c, language)}</option>)}</select></label>
              <label>{labels[0]} <select value={selectedRequestTemplateId} onChange={e=>chooseRequestTemplate(e.target.value)}><option value="">{labels[1]}</option>{requestTemplateOptions.map(item=><option key={item.id ?? item.code} value={item.id ?? item.code}>{typeof item.title === 'string' ? item.title : item.title?.[language] || item.title?.en}</option>)}</select></label>
              <small>{labels[5]}</small>
              <input
                value={customRequestTitle}
                maxLength={150}
                placeholder={t("rewardsUi.whatWant")}
                onChange={(event) => setCustomRequestTitle(event.target.value)}
              />
              <textarea
                value={customRequestDescription}
                rows={2}
                maxLength={1000}
                placeholder={t("rewardsUi.commentOptional")}
                onChange={(event) => setCustomRequestDescription(event.target.value)}
              />
              <button type="submit" className="primary-button" disabled={processing}>
                {t('rewardsUi.send')}
              </button>
            </form>
          </section>}
        </>
      )}

      {pageTab === 'requests' && (
        <section className="reward-request-list">
          {visibleRequests.length === 0 ? (
            <div className="empty-state">{t('rewardsUi.requestsEmpty')}</div>
          ) : visibleRequests.map((request) => (
            <article className="reward-request-card" key={request.id}>
              <div className="reward-request-head">
                <div>
                  <h3>{request.title}</h3>
                  <p>{request.requestedByMemberName}</p>
                </div>
                <span className="reward-status">{requestStatusLabel(request.status)}</span>
              </div>

              {request.description && <p>{request.description}</p>}

              {request.priceAmount != null && (
                <div className="reward-request-price">
                  {t('rewardsUi.price')} <strong>{pointAmountLabel(request.priceAmount, request.pointTypeId, request.pointTypeCode)}</strong>
                  {request.durationMinutes
                    ? <span> · {t('rewardsUi.minuteSuffix', { value: request.durationMinutes })}</span>
                    : ''}
                </div>
              )}

              {request.requirements?.length > 0 && (
                <div className="reward-requirements-summary">
                  <strong>{t('rewardsUi.conditions')}</strong>
                  {request.requirements.map((requirement) => (
                    <div key={requirement.id}>
                      {requirement.phase === 'AFTER_REWARD' ? t('rewardsUi.after') : t('rewardsUi.before')}
                      {requirement.taskTitle || requirement.description || requirement.requirementType}
                      {requirement.phase === 'AFTER_REWARD' && requirement.blockingMode !== 'NONE'
                        ? ` · ${t('rewardsUi.blocking', { mode: requirement.blockingMode })}`
                        : ''}
                    </div>
                  ))}
                </div>
              )}

              {canManage && request.status === 'REQUESTED' && reviewingRequestId !== request.id && (
                <div className="reward-actions">
                  <button type="button" className="primary-button" onClick={() => beginReview(request)}>
                    {t('rewardsUi.reviewApprove')}
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={processing}
                    onClick={() => run(() =>
                      rejectRewardRequest(
                        getAccessToken(),
                        currentUser.workspaceId,
                        request.id
                      )
                    )}
                  >
                    {t('rewardsUi.reject')}
                  </button>
                </div>
              )}

              {canManage && reviewingRequestId === request.id && (
                <div className="reward-review-panel">
                  <div className="reward-form-grid">
                    <label>
                      <span>{t('rewardsUi.pointType')}</span>
                      <select
                        value={reviewForm.pointTypeId}
                        onChange={(event) => setReviewForm({
                          ...reviewForm,
                          pointTypeId: event.target.value,
                        })}
                      >
                        {pointTypes.map((pointType) => (
                          <option key={pointType.id} value={pointType.id}>{pointType.name}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>{t('rewardsUi.priceLabel')}</span>
                      <NumberInput
                        
                        min="0"
                        value={reviewForm.priceAmount}
                        onChange={(event) => setReviewForm({
                          ...reviewForm,
                          priceAmount: event.target.value,
                        })}
                      />
                    </label>
                    <label>
                      <span>{t('rewardsUi.minimumReputation')}</span>
                      <NumberInput
                        
                        min="0"
                        value={reviewForm.minimumReputation}
                        placeholder={t("rewardsUi.unrestricted")}
                        onChange={(event) => setReviewForm({
                          ...reviewForm,
                          minimumReputation: event.target.value,
                        })}
                      />
                    </label>
                    {rewards.find((item) => item.id === request.rewardDefinitionId)?.rewardKind === 'TIME_BASED' && (
                      <label>
                        <span>{t('rewardsUi.durationMinutes')}</span>
                        <NumberInput
                          
                          min="1"
                          value={reviewForm.durationMinutes}
                          placeholder={t("rewardsUi.any")}
                          onChange={(event) => setReviewForm({
                            ...reviewForm,
                            durationMinutes: event.target.value,
                          })}
                        />
                      </label>
                    )}
                  </div>

                  <TaskConditionPicker
                    title={t("rewardsUi.beforeTask")}
                    tasks={tasks}
                    onCreateTask={() => navigate('/tasks?create=1')}
                    selected={reviewForm.beforeTaskIds}
                    onToggle={(id) => setReviewForm({
                      ...reviewForm,
                      beforeTaskIds: toggleId(reviewForm.beforeTaskIds, id),
                    })}
                  />

                  <TaskConditionPicker
                    title={t("rewardsUi.afterTask")}
                    tasks={tasks}
                    onCreateTask={() => navigate('/tasks?create=1')}
                    selected={reviewForm.afterTaskIds}
                    onToggle={(id) => setReviewForm({
                      ...reviewForm,
                      afterTaskIds: toggleId(reviewForm.afterTaskIds, id),
                    })}
                  />

                  {reviewForm.afterTaskIds.length > 0 && (
                    <BlockingEditor
                      categories={categories}
                      rewards={rewards}
                      form={reviewForm}
                      setForm={setReviewForm}
                    />
                  )}

                  <div className="reward-actions">
                    <button type="button" className="primary-button" disabled={processing} onClick={() => approveRequest(request.id)}>
                      {t('rewardsUi.approve')}
                    </button>
                    <button type="button" className="secondary-button" onClick={() => setReviewingRequestId(null)}>
                      {t('rewardsUi.cancel')}
                    </button>
                  </div>
                </div>
              )}

              {request.requestedByMemberId === currentUser.memberId && request.status === 'WAITING_REQUIREMENTS' && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={processing}
                  onClick={() => run(() =>
                    refreshRewardRequest(
                      getAccessToken(),
                      currentUser.workspaceId,
                      request.id
                    )
                  )}
                >
                  {t('rewardsUi.checkConditions')}
                </button>
              )}

              {request.requestedByMemberId === currentUser.memberId && request.status === 'READY_TO_PURCHASE' && (
                <button
                  type="button"
                  className="primary-button reward-request-claim"
                  disabled={pendingPurchases.includes(`reward:${request.rewardDefinitionId ?? 'request:' + request.id}`)}
                  onClick={() => purchaseOnce(`reward:${request.rewardDefinitionId ?? 'request:' + request.id}`, () =>
                    purchaseRewardRequest(
                      getAccessToken(),
                      currentUser.workspaceId,
                      request.id
                    ), request.title
                  )}
                >
                  {t('rewardsUi.claim')}
                </button>
              )}
            </article>
          ))}
        </section>
      )}

      {pageTab === 'manage' && canManage && (
        <div className="reward-manage-layout">
          <section className="reward-admin-panel">
            {pendingRewardActivation && <div className="page-error" role="alert">
              <p>{({uk:'Незавершена активація нагороди: спочатку перевірте квитанцію.',ru:'Активация награды не завершена: сначала проверьте квитанцию.',de:'Offene Belohnungsaktivierung: zuerst Beleg prüfen.',en:'Pending reward activation: check the receipt first.'})[language]}</p>
              <button type="button" disabled={processing} onClick={() => recoverRewardActivation(false)}>{({uk:'Перевірити квитанцію',ru:'Проверить квитанцию',de:'Beleg prüfen',en:'Check receipt'})[language] || 'Check receipt'}</button>
              <button type="button" disabled={processing} onClick={() => recoverRewardActivation(true)}>{({uk:'Повторити ту саму операцію',ru:'Повторить ту же операцию',de:'Denselben Vorgang wiederholen',en:'Retry original UUID'})[language] || 'Retry original UUID'}</button>
            </div>}
            {rewardWriteUnknown && <p role="alert" className="page-error">{({uk:'Результат запису невідомий. Перевірте список нагород перед новою спробою; повторна відправка заблокована.',ru:'Результат записи неизвестен. Проверьте список наград перед новой попыткой; повторная отправка заблокирована.',de:'Speicherergebnis unklar. Vor erneutem Versuch die Belohnungsliste prüfen; erneutes Senden ist gesperrt.',en:'Save outcome unknown. Check the rewards list before trying again; resubmission is blocked.'})[language]}</p>}
            <h2>{t('rewardsUi.categories')}</h2>
            <div className="reward-tags">
              {categories.map((category) => (
                <span key={category.id}>{category.name}</span>
              ))}
            </div>
            <form onSubmit={createCategory} className="reward-inline-form">
              <input
                value={categoryName}
                placeholder={t("rewardsUi.newCategory")}
                maxLength={100}
                onChange={(event) => setCategoryName(event.target.value)}
              />
              <button type="submit" className="secondary-button" disabled={processing}>
                {t('rewardsUi.add')}
              </button>
            </form>
          </section>

          <section className="reward-admin-panel">
            <h2>{editingRewardId != null ? t('rewardsUi.editReward') : t('rewardsUi.newReward')}</h2>
            <form onSubmit={createCatalogReward} className="reward-editor">
              {editingRewardId == null && <>
                <label>{labels[2]} <select value={rewardTemplateCategory} onChange={e=>{rewardDraftGeneration.current += 1;setTemplateBusy(false);setRewardTemplateCategory(e.target.value);setSelectedRewardTemplateId('')}}><option value="ALL">{labels[3]}</option>{templateCategories.map(c=><option key={c} value={c}>{templateCategoryLabel(c, language)}</option>)}</select></label>
                <label>{labels[0]} <select value={selectedRewardTemplateId} disabled={templateBusy} onChange={e=>chooseRewardTemplate(e.target.value)}><option value="">{labels[1]}</option>{templateOptions(rewardTemplateCategory).map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
                <small>{labels[5]}</small>
              </>}
              <label>
                <span>{t('rewardsUi.name')}</span>
                <input
                  required
                  maxLength={150}
                  value={rewardForm.title}
                  onChange={(event) => setRewardForm({
                    ...rewardForm,
                    title: event.target.value,
                  })}
                />
              </label>

              <label>
                <span>{t('rewardsUi.descriptionLabel')}</span>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={rewardForm.description}
                  onChange={(event) => setRewardForm({
                    ...rewardForm,
                    description: event.target.value,
                  })}
                />
              </label>

              <div className="reward-form-grid">
                <label>
                  <span>{t('rewardsUi.pointType')}</span>
                  <select
                    value={rewardForm.pointTypeId}
                    onChange={(event) => setRewardForm({
                      ...rewardForm,
                      pointTypeId: event.target.value,
                    })}
                  >
                    {pointTypes.map((pointType) => (
                      <option key={pointType.id} value={pointType.id}>{pointType.name}</option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>{t('rewardsUi.priceLabel')}</span>
                  <NumberInput
                    
                    min="0"
                    value={rewardForm.priceAmount}
                    onChange={(event) => setRewardForm({
                      ...rewardForm,
                      priceAmount: event.target.value,
                    })}
                  />
                </label>

                <label>
                  <span>{t('rewardsUi.cooldownLabel')}</span>
                  <NumberInput  min="0" value={rewardForm.cooldownSeconds}
                    onChange={(event) => setRewardForm({
                      ...rewardForm, cooldownSeconds: event.target.value
                    })} />
                  <small>{t('rewardsUi.cooldownHelp')}</small>
                </label>

                <div className="reward-form-grid">
                  <label>
                    <span>{t('rewardsUi.memberTotal')}</span>
                    <NumberInput  min="1" placeholder={t("rewardsUi.noLimits")}
                      value={rewardForm.memberTotalLimit}
                      onChange={(event) => setRewardForm({ ...rewardForm, memberTotalLimit: event.target.value })} />
                  </label>
                  <label>
                    <span>{t('rewardsUi.memberDaily')}</span>
                    <NumberInput  min="1" placeholder={t("rewardsUi.noLimits")}
                      value={rewardForm.memberDailyLimit}
                      onChange={(event) => setRewardForm({ ...rewardForm, memberDailyLimit: event.target.value })} />
                  </label>
                  <label>
                    <span>{t('rewardsUi.memberWeekly')}</span>
                    <NumberInput  min="1" placeholder={t("rewardsUi.noLimits")}
                      value={rewardForm.memberWeeklyLimit}
                      onChange={(event) => setRewardForm({ ...rewardForm, memberWeeklyLimit: event.target.value })} />
                  </label>
                  <label>
                    <span>{t('rewardsUi.workspaceTotal')}</span>
                    <NumberInput  min="1" placeholder={t("rewardsUi.noLimits")}
                      value={rewardForm.workspaceTotalLimit}
                      onChange={(event) => setRewardForm({ ...rewardForm, workspaceTotalLimit: event.target.value })} />
                  </label>
                  <label>
                    <span>{t('rewardsUi.workspaceDaily')}</span>
                    <NumberInput  min="1" placeholder={t("rewardsUi.noLimits")}
                      value={rewardForm.workspaceDailyLimit}
                      onChange={(event) => setRewardForm({ ...rewardForm, workspaceDailyLimit: event.target.value })} />
                  </label>
                  <label>
                    <span>{t('rewardsUi.workspaceWeekly')}</span>
                    <NumberInput  min="1" placeholder={t("rewardsUi.noLimits")}
                      value={rewardForm.workspaceWeeklyLimit}
                      onChange={(event) => setRewardForm({ ...rewardForm, workspaceWeeklyLimit: event.target.value })} />
                  </label>
                </div>
                <label className="form-checkbox">
                  <input type="checkbox" checked={rewardForm.extraRequestAllowed}
                    onChange={event => setRewardForm({ ...rewardForm, extraRequestAllowed: event.target.checked })} />
                  <span>{t('rewardsUi.extraRequests')}</span>
                </label>

                <label>
                  <span>{t('rewardsUi.minimumReputation')}</span>
                  <NumberInput
                    
                    min="0"
                    value={rewardForm.minimumReputation}
                    placeholder={t("rewardsUi.unrestricted")}
                    onChange={(event) => setRewardForm({
                      ...rewardForm,
                      minimumReputation: event.target.value,
                    })}
                  />
                </label>

                <label>
                  <span>{t('rewardsUi.acquisition')}</span>
                  <select
                    value={rewardForm.acquisitionMode}
                    onChange={(event) => setRewardForm({
                      ...rewardForm,
                      acquisitionMode: event.target.value,
                    })}
                  >
                    <option value="DIRECT">{t('rewardsUi.acquisitionDirect')}</option>
                    <option value="REQUEST">{t('rewardsUi.acquisitionRequest')}</option>
                    <option value="DIRECT_OR_REQUEST">{t('rewardsUi.acquisitionEither')}</option>
                  </select>
                </label>

                <label>
                  <span>{t('rewardsUi.rewardKind')}</span>
                  <select
                    value={rewardForm.rewardKind}
                    onChange={(event) => setRewardForm({
                      ...rewardForm,
                      rewardKind: event.target.value,
                      defaultDurationMinutes:
                        event.target.value === 'TIME_BASED'
                          ? rewardForm.defaultDurationMinutes
                          : '',
                    })}
                  >
                    <option value="STANDARD">{t("rewardsUi.standard")}</option>
                    <option value="TIME_BASED">{t("rewardsUi.timeBased")}</option>
                  </select>
                </label>

                {rewardForm.rewardKind === 'TIME_BASED' && (
                  <label>
                    <span>{t('rewardsUi.defaultDuration')}</span>
                    <NumberInput
                      
                      min="1"
                      value={rewardForm.defaultDurationMinutes}
                      placeholder={t("rewardsUi.byAgreement")}
                      onChange={(event) => setRewardForm({
                        ...rewardForm,
                        defaultDurationMinutes: event.target.value,
                      })}
                    />
                  </label>
                )}
              </div>

              <label className="form-checkbox">
                <input
                  type="checkbox"
                  checked={rewardForm.requiresApproval}
                  onChange={(event) => setRewardForm({
                    ...rewardForm,
                    requiresApproval: event.target.checked,
                  })}
                />
                <span>{t('rewardsUi.requiresApproval')}</span>
              </label>

              <div>
                <strong>{t('rewardsUi.categories')}</strong>
                <div className="reward-checkbox-grid">
                  {categories.map((category) => (
                    <label className="form-checkbox" key={category.id}>
                      <input
                        type="checkbox"
                        checked={rewardForm.categoryIds.includes(category.id)}
                        onChange={() => setRewardForm({
                          ...rewardForm,
                          categoryIds: toggleId(rewardForm.categoryIds, category.id),
                        })}
                      />
                      <span>{category.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <TaskConditionPicker
                title={t("rewardsUi.beforeTask")}
                tasks={tasks}
                onCreateTask={() => navigate('/tasks?create=1')}
                selected={rewardForm.beforeTaskIds}
                onToggle={(id) => setRewardForm({
                  ...rewardForm,
                  beforeTaskIds: toggleId(rewardForm.beforeTaskIds, id),
                })}
              />

              <TaskConditionPicker
                title={t("rewardsUi.afterTask")}
                tasks={tasks}
                onCreateTask={() => navigate('/tasks?create=1')}
                selected={rewardForm.afterTaskIds}
                onToggle={(id) => setRewardForm({
                  ...rewardForm,
                  afterTaskIds: toggleId(rewardForm.afterTaskIds, id),
                })}
              />

              {rewardForm.afterTaskIds.length > 0 && (
                <BlockingEditor
                  categories={categories}
                  rewards={rewards}
                  form={rewardForm}
                  setForm={setRewardForm}
                />
              )}

              <button type="submit" className="primary-button" disabled={processing || templateBusy || rewardWriteUnknown || !!pendingRewardActivation}>
                {editingRewardId != null ? t('rewardsUi.saveChanges') : t('rewardsUi.createReward')}
              </button>
              {editingRewardId != null && (
                <button type="button" className="secondary-button" onClick={cancelEditReward} disabled={processing}>
                  {t('rewardsUi.cancelEditing')}
                </button>
              )}
            </form>
          </section>

          {editingRewardId != null && <RewardAvailabilityEditor key={editingRewardId} rewardId={editingRewardId} />}

          <section className="reward-admin-panel">
            <h2>{t('rewardsUi.recentPurchases')}</h2>
            {visiblePurchases.length === 0 ? (
              <p>{t('rewardsUi.noneYet')}</p>
            ) : visiblePurchases.slice(0, 10).map((purchase) => (
              <div className="reward-purchase-row" key={purchase.id}>
                <strong>{purchase.rewardTitle}</strong>
                <span>{purchase.memberName}</span>
                <span>{purchase.priceAmount} {pointLabel(purchase.pointTypeId, purchase.pointTypeCode)}</span>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  )
}

function TaskConditionPicker({ title, tasks, selected, onToggle, onCreateTask }) {
  const { t } = useTranslation()
  const [choice, setChoice] = useState('')
  const available = tasks.filter(task => !selected.includes(task.id))
  return (
    <div className="reward-condition-picker reward-task-selector">
      <strong>{title}</strong>
      <small>{t('rewardsUi.taskTodayNote')}</small>
      {selected.map(id => {
        const task = tasks.find(item => item.id === id)
        return <div className="reward-selected-task" key={id}>
          <span>{task ? task.title : t('rewardTaskUi.unavailable', { id })}</span>
          <button type="button" className="secondary-button" onClick={() => onToggle(id)}
            aria-label={t('rewardTaskUi.remove')}>×</button>
        </div>
      })}
      <div className="reward-task-selector-row">
        <select value={choice} aria-label={t('rewardTaskUi.choose')}
          onChange={e => setChoice(e.target.value)}>
          <option value="">{available.length ? t('rewardTaskUi.choose') : t('rewardTaskUi.noTasks')}</option>
          {available.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
        </select>
        <button type="button" className="secondary-button" disabled={!choice}
          onClick={() => { onToggle(Number(choice)); setChoice('') }}>{t('rewardTaskUi.add')}</button>
      </div>
      <button type="button" className="secondary-button reward-task-create" onClick={onCreateTask}>
        {t('rewardTaskUi.create')}
      </button>
    </div>
  )
}

function BlockingEditor({ categories, rewards, form, setForm }) {
  const { t } = useTranslation()
  return (
    <div className="reward-blocking-editor">
      <strong>{t('rewardsUi.blockingQuestion')}</strong>
      <select
        value={form.blockingMode}
        onChange={(event) => setForm({
          ...form,
          blockingMode: event.target.value,
        })}
      >
        <option value="NONE">{t('rewardsUi.blockNone')}</option>
        <option value="WARN_ONLY">{t('rewardsUi.blockWarn')}</option>
        <option value="ALL_REWARDS">{t('rewardsUi.blockAll')}</option>
        <option value="CATEGORIES">{t('rewardsUi.blockCategories')}</option>
        <option value="SPECIFIC_REWARDS">{t('rewardsUi.blockSpecific')}</option>
      </select>

      {form.blockingMode === 'CATEGORIES' && (
        <div className="reward-checkbox-grid">
          {categories.map((category) => (
            <label className="form-checkbox" key={category.id}>
              <input
                type="checkbox"
                checked={form.blockedCategoryIds.includes(category.id)}
                onChange={() => setForm({
                  ...form,
                  blockedCategoryIds: toggleId(form.blockedCategoryIds, category.id),
                })}
              />
              <span>{category.name}</span>
            </label>
          ))}
        </div>
      )}

      {form.blockingMode === 'SPECIFIC_REWARDS' && (
        <div className="reward-checkbox-grid">
          {rewards.map((reward) => (
            <label className="form-checkbox" key={reward.id}>
              <input
                type="checkbox"
                checked={form.blockedRewardDefinitionIds.includes(reward.id)}
                onChange={() => setForm({
                  ...form,
                  blockedRewardDefinitionIds: toggleId(
                    form.blockedRewardDefinitionIds,
                    reward.id
                  ),
                })}
              />
              <span>{reward.title}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

export default RewardsPage

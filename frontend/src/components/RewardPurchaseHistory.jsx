import { useEffect, useRef, useState } from 'react'
import { getRewardPurchaseHistory } from '../api/rewardApi'
import { getWorkspaceMembers } from '../api/workspaceApi'
import { PURCHASE_STATUSES, validateRewardHistoryPage, verifyRewardHistoryMemberScope, appendRewardHistory } from '../utils/rewardHistoryPage'
import './RewardPurchaseHistory.css'

const wording = {
  uk: {heading:'Історія покупок нагород', scope:'Показано покупки, а не підтвердження вручення чи використання.',all:'Усі учасники',member:'Учасник',status:'Статус',any:'Усі статуси',from:'Від',to:'До',apply:'Застосувати',reset:'Скинути',loading:'Завантаження історії…',empty:'Покупок за вибраними умовами немає.',more:'Показати ще',retry:'Повторити завантаження',error:'Не вдалося завантажити історію. Перевірте з’єднання.',purchased:'Куплено',resolved:'Оновлено',duration:'Тривалість',minutes:'хв',pending:'Очікує схвалення',ready:'Готова',redeemed:'Погашена',cancelled:'Скасована',unknown:'Статус сервера'},
  ru: {heading:'История покупок наград',scope:'Показаны покупки, а не подтверждение вручения или использования.',all:'Все участники',member:'Участник',status:'Статус',any:'Все статусы',from:'От',to:'До',apply:'Применить',reset:'Сбросить',loading:'Загрузка истории…',empty:'Покупок по заданным условиям нет.',more:'Показать ещё',retry:'Повторить загрузку',error:'Не удалось загрузить историю. Проверьте соединение.',purchased:'Куплено',resolved:'Обновлено',duration:'Длительность',minutes:'мин',pending:'Ожидает одобрения',ready:'Готова',redeemed:'Погашена',cancelled:'Отменена',unknown:'Статус сервера'},
  de: {heading:'Belohnungskäufe',scope:'Käufe sind kein Nachweis für Übergabe oder Nutzung.',all:'Alle Mitglieder',member:'Mitglied',status:'Status',any:'Alle Status',from:'Von',to:'Bis',apply:'Anwenden',reset:'Zurücksetzen',loading:'Verlauf wird geladen…',empty:'Keine Käufe für diese Filter.',more:'Mehr laden',retry:'Erneut laden',error:'Verlauf konnte nicht geladen werden. Verbindung prüfen.',purchased:'Gekauft',resolved:'Aktualisiert',duration:'Dauer',minutes:'Min.',pending:'Genehmigung ausstehend',ready:'Bereit',redeemed:'Eingelöst',cancelled:'Storniert',unknown:'Serverstatus'},
  en: {heading:'Reward purchase history',scope:'Purchase records do not confirm delivery or use.',all:'All members',member:'Member',status:'Status',any:'All statuses',from:'From',to:'To',apply:'Apply',reset:'Reset',loading:'Loading history…',empty:'No purchases match these filters.',more:'Load more',retry:'Retry',error:'Could not load history. Check the connection.',purchased:'Purchased',resolved:'Updated',duration:'Duration',minutes:'min',pending:'Pending approval',ready:'Ready',redeemed:'Redeemed',cancelled:'Cancelled',unknown:'Server status'}
}
const historyErrorMessage = (error, language) => {
  const locale = ['uk', 'ru', 'de', 'en'].includes(language) ? language : 'en'
  const messages = {
    uk: { auth:'Сеанс недійсний або завершився. Увійдіть повторно.', denied:'Немає доступу до історії нагород.', missing:'Історію нагород не знайдено на сервері.', server:'Помилка сервера. Спробуйте пізніше.', network:'Немає з’єднання із сервером.' },
    ru: { auth:'Сеанс недействителен или завершился. Войдите снова.', denied:'Нет доступа к истории наград.', missing:'История наград не найдена на сервере.', server:'Ошибка сервера. Попробуйте позже.', network:'Нет соединения с сервером.' },
    de: { auth:'Die Sitzung ist ungültig oder abgelaufen. Bitte erneut anmelden.', denied:'Kein Zugriff auf den Belohnungsverlauf.', missing:'Belohnungsverlauf auf dem Server nicht gefunden.', server:'Serverfehler. Bitte später erneut versuchen.', network:'Keine Verbindung zum Server.' },
    en: { auth:'Your session is invalid or expired. Please sign in again.', denied:'Access to reward history is denied.', missing:'Reward history was not found on the server.', server:'Server error. Please try again later.', network:'Could not connect to the server.' }
  }
  const text = messages[locale]
  if (error?.status === 401) return text.auth
  if (error?.status === 403) return text.denied
  if (error?.status === 404) return text.missing
  if (error?.status >= 500) return text.server
  if (!error?.status && (error instanceof TypeError || /network|fetch failed/i.test(error?.message || ''))) return text.network
  return typeof error?.message === 'string' && error.message ? error.message : text.server
}

const statuses = PURCHASE_STATUSES
const statusLabels = {PENDING_APPROVAL:'pending', READY:'ready', REDEEMED:'redeemed', CANCELLED:'cancelled'}
const dateTime = (value, language) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat(language, {dateStyle:'medium',timeStyle:'short'}).format(date)
}

export default function RewardPurchaseHistory({workspaceId, memberId, accountId, canManage, selectedMemberId = null, getAccessToken, language = 'en'}) {
  const words = wording[language] || wording.en
  const fixedMember = canManage && selectedMemberId != null ? String(selectedMemberId) : null
  const session = [accountId, workspaceId, memberId, canManage, fixedMember].join(':')
  const sessionRef = useRef(session)
  const requestId = useRef(0)
  const [filters, setFilters] = useState({memberId:'',status:'',from:'',to:''})
  const [applied, setApplied] = useState({memberId:'',status:'',from:'',to:''})
  const [members, setMembers] = useState([])
  const [items, setItems] = useState([])
  const [cursor, setCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [generation, setGeneration] = useState(0)
  // Reset pagination after a family data generation change; never render an old cursor.
  useEffect(() => {
    const invalidate = event => {
      if (String(event.detail?.workspaceId) !== String(workspaceId)) return
      requestId.current += 1
      setItems([]); setCursor(null); setHasMore(false); setLoading(true); setGeneration(value => value + 1)
    }
    window.addEventListener('workspace:data-epoch-changed', invalidate)
    return () => window.removeEventListener('workspace:data-epoch-changed', invalidate)
  }, [workspaceId])
  const busy = useRef(false)
  const identityKey = [session, applied.memberId, applied.status, applied.from, applied.to].join('|')
  const identityRef = useRef(identityKey)

  useEffect(() => {
    sessionRef.current = session
    requestId.current += 1
    busy.current = false
    if (!canManage || fixedMember != null) return
    const observedSession = session
    getWorkspaceMembers(getAccessToken(), workspaceId)
      .then(data => {
        if (sessionRef.current === observedSession && Array.isArray(data)) setMembers(data)
      })
      .catch(() => { if (sessionRef.current === observedSession) setMembers([]) })
  }, [session, canManage, fixedMember, getAccessToken, workspaceId])

  useEffect(() => {
    identityRef.current = identityKey
    requestId.current += 1
    busy.current = false
    const observedKey = identityKey
    const id = ++requestId.current
    setError(''); setItems([]); setCursor(null); setHasMore(false); setLoading(true)
    busy.current = true
    const options = { limit:25 }
    if (canManage && (fixedMember || applied.memberId)) options.memberId = fixedMember || applied.memberId
    if (applied.status) options.status = applied.status
    if (applied.from) options.from = applied.from + 'T00:00:00'
    if (applied.to) options.to = applied.to + 'T23:59:59'
    if (!/^\d+$/.test(String(workspaceId))) {
      setError(historyErrorMessage({ status: 404 }, language))
      setLoading(false); busy.current = false
      return
    }
    getRewardPurchaseHistory(getAccessToken(), workspaceId, options)
      .then(result => {
        if (id !== requestId.current || identityRef.current !== observedKey) return
        verifyRewardHistoryMemberScope(validateRewardHistoryPage(result), {canManage, currentMemberId:memberId, selectedMemberId:fixedMember || applied.memberId})
        setItems(result.items); setCursor(result.nextCursor); setHasMore(result.hasMore)
      })
      .catch(failure => { if (id === requestId.current && identityRef.current === observedKey) setError(historyErrorMessage(failure, language)) })
      .finally(() => {
        if (id === requestId.current && identityRef.current === observedKey) { setLoading(false); busy.current = false }
      })
  }, [identityKey, generation, canManage, applied.memberId, applied.status, applied.from, applied.to, fixedMember, getAccessToken, workspaceId, memberId, language])

  const loadMore = async () => {
    if (busy.current || !hasMore || !cursor) return
    busy.current = true; setLoading(true); setError('')
    const observedKey = identityKey, id = ++requestId.current
    const options = {limit:25,cursor}
    if (canManage && (fixedMember || applied.memberId)) options.memberId = fixedMember || applied.memberId
    if (applied.status) options.status = applied.status
    if (applied.from) options.from = applied.from + 'T00:00:00'
    if (applied.to) options.to = applied.to + 'T23:59:59'
    try {
      const result = await getRewardPurchaseHistory(getAccessToken(), workspaceId, options)
      if (id !== requestId.current || identityRef.current !== observedKey) return
      verifyRewardHistoryMemberScope(validateRewardHistoryPage(result), {canManage, currentMemberId:memberId, selectedMemberId:fixedMember || applied.memberId})
      setItems(current => appendRewardHistory(current, result.items))
      setCursor(result.nextCursor); setHasMore(result.hasMore)
    } catch (failure) {
      if (id === requestId.current && identityRef.current === observedKey) setError(historyErrorMessage(failure, language))
    } finally {
      if (id === requestId.current && identityRef.current === observedKey) {busy.current = false;setLoading(false)}
    }
  }
  const apply = event => {
    event.preventDefault()
    if (filters.from && filters.to && filters.from > filters.to) return
    requestId.current += 1
    setItems([]); setCursor(null); setHasMore(false); setError(''); setLoading(true)
    setApplied({...filters, memberId:canManage ? filters.memberId : ''})
    setGeneration(value => value + 1)
  }
  const reset = () => {
    const fresh = {memberId:'',status:'',from:'',to:''}
    requestId.current += 1
    setItems([]); setCursor(null); setHasMore(false); setError(''); setLoading(true)
    setFilters(fresh);setApplied(fresh);setGeneration(value=>value+1)
  }
  return <section className="reward-history-panel">
    <h2>{words.heading}</h2>
    <p>{words.scope}</p>
    <form className="reward-history-filters" onSubmit={apply}>
      {canManage && fixedMember == null && <label>{words.member}
        <select value={filters.memberId} onChange={event=>setFilters(previous=>({...previous,memberId:event.target.value}))}>
          <option value="">{words.all}</option>
          {members.map(member=><option key={member.id} value={member.id}>{member.name || member.displayName || member.id}</option>)}
        </select>
      </label>}
      <label>{words.status}
        <select value={filters.status} onChange={event=>setFilters(previous=>({...previous,status:event.target.value}))}>
          <option value="">{words.any}</option>
          {statuses.map(status=><option key={status} value={status}>{words[statusLabels[status]]}</option>)}
        </select>
      </label>
      <label>{words.from}<input type="date" value={filters.from} onChange={event=>setFilters(previous=>({...previous,from:event.target.value}))}/></label>
      <label>{words.to}<input type="date" min={filters.from||undefined} value={filters.to} onChange={event=>setFilters(previous=>({...previous,to:event.target.value}))}/></label>
      <button type="submit" disabled={loading || !!(filters.from && filters.to && filters.from>filters.to)}>{words.apply}</button>
      <button type="button" disabled={loading} onClick={reset}>{words.reset}</button>
    </form>
    {error && <p className="page-error" role="alert">{error} <button type="button" onClick={()=>{setLoading(true);setError('');setGeneration(value=>value+1)}}>{words.retry}</button></p>}
    {loading && <p role="status">{words.loading}</p>}
    {!loading && !error && items.length===0 && <p className="empty-state">{words.empty}</p>}
    <div className="reward-history-list">
      {items.map(purchase=><article className="reward-history-item" key={purchase.id}>
        <div><strong>{purchase.rewardTitle}</strong><span>{words[statusLabels[purchase.status]] || `${words.unknown}: ${purchase.status || '—'}`}</span></div>
        <div><span>{purchase.memberName || ''}</span><span>{purchase.priceAmount ?? '—'} {purchase.pointTypeCode || ''}</span></div>
        <div><span>{words.purchased}: {dateTime(purchase.purchasedAt,language)}</span>
          {purchase.resolvedAt && <span>{words.resolved}: {dateTime(purchase.resolvedAt,language)}</span>}
          {purchase.durationMinutes != null && <span>{words.duration}: {purchase.durationMinutes} {words.minutes}</span>}
        </div>
      </article>)}
    </div>
    {hasMore && <button type="button" className="secondary-button" disabled={loading} onClick={loadMore}>{words.more}</button>}
  </section>
}

import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/authContextValue'
import { getWorkspaceMembers } from '../api/workspaceApi'
import { getTaskDefinitions } from '../api/taskApi'
import CreateTaskModal from '../components/CreateTaskModal'
import { getCalendar, getCalendarTimeZone, setCalendarTimeZone } from '../api/calendarApi'
import './CalendarPage.css'

const translations={
 uk:{title:'Календар',today:'Сьогодні',day:'День',week:'Тиждень',month:'Місяць',tasks:'Завдання',rewards:'Винагороди',all:'Усі',noEvents:'На цей день подій немає',timezone:'Часовий пояс',save:'Зберегти',deadline:'Дедлайн',window:'Вікно отримання',planned:'Заплановано',loading:'Оновлення',untimed:'Без точного часу',notStart:'Час завдання — це інтервал; дедлайн задається окремо',settings:'Налаштування часу',retry:'Повторити',addTask:'Завдання',addEvent:'Подію',addAtHour:'Додати запис на',eventNotReady:'Створення подій стане доступне після підключення API календарних подій',expandAll:'Розгорнути все',collapseAll:'Згорнути все',expandGap:'Розгорнути порожні години',collapseGap:'Згорнути порожні години'},
 de:{title:'Kalender',today:'Heute',day:'Tag',week:'Woche',month:'Monat',tasks:'Aufgaben',rewards:'Belohnungen',all:'Alle',noEvents:'Keine Ereignisse an diesem Tag',timezone:'Zeitzone',save:'Speichern',deadline:'Frist',window:'Belohnungsfenster',planned:'Geplant',loading:'Aktualisieren',untimed:'Ohne Uhrzeit',notStart:'Aufgabenzeit ist ein Zeitraum; die Frist wird getrennt festgelegt',settings:'Zeiteinstellungen',retry:'Erneut laden',addTask:'Aufgabe',addEvent:'Ereignis',addAtHour:'Eintrag hinzufügen um',eventNotReady:'Ereignisse sind nach Anbindung der Kalender-API verfügbar',expandAll:'Alle ausklappen',collapseAll:'Alle einklappen',expandGap:'Leere Stunden ausklappen',collapseGap:'Leere Stunden einklappen'},
 en:{title:'Calendar',today:'Today',day:'Day',week:'Week',month:'Month',tasks:'Tasks',rewards:'Rewards',all:'All',noEvents:'No events for this day',timezone:'Time zone',save:'Save',deadline:'Deadline',window:'Reward window',planned:'Planned',loading:'Updating',untimed:'No exact time',notStart:'Task time is a scheduled interval; the deadline is separate',settings:'Time settings',retry:'Retry',addTask:'Task',addEvent:'Event',addAtHour:'Add entry at',eventNotReady:'Event creation will be available after the calendar API is connected',expandAll:'Expand all',collapseAll:'Collapse all',expandGap:'Expand empty hours',collapseGap:'Collapse empty hours'},
 ru:{title:'Календарь',today:'Сегодня',day:'День',week:'Неделя',month:'Месяц',tasks:'Задания',rewards:'Награды',all:'Все',noEvents:'На этот день событий нет',timezone:'Часовой пояс',save:'Сохранить',deadline:'Срок',window:'Окно получения',planned:'Запланировано',loading:'Обновление',untimed:'Без точного времени',notStart:'Время задания — интервал; срок выполнения указывается отдельно',settings:'Настройки времени',retry:'Повторить',addTask:'Задание',addEvent:'Событие',addAtHour:'Добавить запись на',eventNotReady:'Создание событий станет доступно после подключения API календарных событий',expandAll:'Развернуть все',collapseAll:'Свернуть все',expandGap:'Развернуть пустые часы',collapseGap:'Свернуть пустые часы'},
}
const timezoneChoices = [
  ['Europe/Berlin','Berlin / Deutschland'],
  ['Europe/Kyiv','Київ / Україна'],
  ['Europe/Warsaw','Warszawa / Polska'],
  ['Europe/Prague','Praha / Česko'],
  ['Europe/Vienna','Wien / Österreich'],
  ['Europe/Paris','Paris / France'],
  ['Europe/London','London / United Kingdom'],
  ['Europe/Rome','Roma / Italia'],
  ['Europe/Madrid','Madrid / España'],
  ['Europe/Amsterdam','Amsterdam / Nederland'],
  ['Europe/Zurich','Zürich / Schweiz'],
  ['Europe/Helsinki','Helsinki / Suomi'],
  ['Europe/Bucharest','București / România'],
  ['Europe/Istanbul','İstanbul / Türkiye'],
  ['America/New_York','New York / USA'],
  ['America/Chicago','Chicago / USA'],
  ['America/Los_Angeles','Los Angeles / USA'],
  ['Asia/Tokyo','Tokyo / 日本'],
  ['UTC','UTC'],
]
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const fromISO=s=>new Date(s+'T12:00:00')
const validDateKey=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&iso(fromISO(s))===s
const add=(s,n)=>{const d=fromISO(s);d.setDate(d.getDate()+n);return iso(d)}
const monday=s=>{const d=fromISO(s);d.setDate(d.getDate()-(d.getDay()+6)%7);return iso(d)}
const firstMonth=s=>s.slice(0,7)+'-01'
const lastMonth=s=>{const d=fromISO(firstMonth(s));d.setMonth(d.getMonth()+1);d.setDate(0);return iso(d)}
const daysBetween=(start,end)=>Math.round((fromISO(end)-fromISO(start))/86400000)+1
const dateLabel=(value,lang,options)=>new Intl.DateTimeFormat(lang,options).format(fromISO(value))
const clock=value=>{if(!value)return null;const m=String(value).match(/(?:T|^)(\d{2}):(\d{2})/);return m?m[1]+':'+m[2]:null}
function eventTime(e){
  if(e.kind==='REWARD_WINDOW')return clock(e.startsAt)
  return clock(e.scheduledTime)||clock(e.dueAt)
}
const minutesOf=value=>{const time=clock(value);return time?Number(time.slice(0,2))*60+Number(time.slice(3)):null}
function EventCard({event,t,returnTo,layout}){
  const reward=event.kind==='REWARD_WINDOW'
  const time=eventTime(event)
  const endTime=!reward?clock(event.scheduledEndTime):null
  const style=layout?{position:'absolute',top:layout.top+'px',height:layout.height+'px',left:`calc(${layout.lane*100}% / ${layout.lanes} + 4px)`,width:`calc(100% / ${layout.lanes} - 8px)`,zIndex:3}:undefined
  const content=<><span className="fp-cal-event-dot" aria-hidden="true"/><span className="fp-cal-event-text"><strong>{event.title}</strong><small>{reward?t.window:(event.deadlineTime?t.deadline:'')}{event.status?' · '+event.status:''}</small></span>{time&&<time>{time}{endTime?'–'+endTime:''}</time>}</>
  const taskDestination=!reward&&event.taskDefinitionId?'/tasks/'+event.taskDefinitionId+'?date='+encodeURIComponent(event.date||'')+'&returnTo='+encodeURIComponent(returnTo||'/calendar'):null
  const destination=reward&&event.rewardId?'/rewards':taskDestination
  return destination?<Link style={style} className={'fp-cal-event '+(reward?'reward':'task')} to={destination}>{content}</Link>:<div style={style} className={'fp-cal-event '+(reward?'reward':'task')}>{content}</div>
}
export default function CalendarPage(){
  const {i18n}=useTranslation()
  const [searchParams,setSearchParams]=useSearchParams()
  const lang=i18n.language.split('-')[0]
  const t=translations[lang]||translations.en
  const {currentUser,getAccessToken}=useAuth()
  const workspaceId=currentUser.workspaceId
  const canManage=currentUser.permissions?.some(p=>['MANAGE_WORKSPACE','ADMIN_OVERRIDE'].includes(p))
  const canCreateTasks=currentUser.memberType!=='CHILD'&&(currentUser.permissions?.includes('CREATE_TASKS')||currentUser.permissions?.includes('ADMIN_OVERRIDE'))
  const initialDate=searchParams.get('date')
  const initialView=searchParams.get('view')
  const [today,setToday]=useState(()=>iso(new Date()))
  const [focus,setFocus]=useState(()=>validDateKey(initialDate)?initialDate:iso(new Date()))
  const [view,setView]=useState(()=>['day','week','month'].includes(initialView)?initialView:'week')
  const [type,setType]=useState('ALL')
  useEffect(()=>{
    const dateParam=searchParams.get('date')
    const viewParam=searchParams.get('view')
    if(dateParam===focus&&viewParam===view)return
    const next=new URLSearchParams(searchParams)
    next.set('date',focus)
    next.set('view',view)
    setSearchParams(next,{replace:true})
  },[focus,view,searchParams,setSearchParams])
  const [events,setEvents]=useState([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [zone,setZone]=useState('')
  const [zoneBusy,setZoneBusy]=useState(false)
  const [showSettings,setShowSettings]=useState(false)
  const [expandedGaps,setExpandedGaps]=useState([])
  const [selectedHour,setSelectedHour]=useState(null)
  const [actionMenuHour,setActionMenuHour]=useState(null)
  const [taskCreateTarget,setTaskCreateTarget]=useState(null)
  const [taskCreateMembers,setTaskCreateMembers]=useState([])
  const [taskDefinitions,setTaskDefinitions]=useState([])
  const [taskCreateBusy,setTaskCreateBusy]=useState(false)
  const [taskCreateError,setTaskCreateError]=useState('')
  const [refresh,setRefresh]=useState(0)
  const interval=useMemo(()=>{
    if(view==='day')return {from:focus,to:focus}
    if(view==='week'){const from=monday(focus);return {from,to:add(from,6)}}
    const from=monday(firstMonth(focus))
    const end=lastMonth(focus)
    return {from,to:add(end,6-(fromISO(end).getDay()+6)%7)}
  },[focus,view])
  useEffect(()=>{let active=true;Promise.resolve().then(()=>{if(active)setZone('')})
    getCalendarTimeZone(getAccessToken(),workspaceId).then(r=>{if(active)setZone(typeof r==='string'?r:r.timeZone||r.workspaceTimeZone||'UTC')}).catch(()=>{})
    return()=>{active=false}
  },[workspaceId,getAccessToken])
  useEffect(()=>{
    let active=true;Promise.resolve().then(()=>{if(active){setLoading(true);setError('')}})
    if(daysBetween(interval.from,interval.to)>62){Promise.resolve().then(()=>{if(active){setError('Range exceeds 62 days');setLoading(false)}});return()=>{active=false}}
    getCalendar(getAccessToken(),workspaceId,{...interval,type}).then(data=>{
      if(active){setEvents(Array.isArray(data)?data:[]);setLoading(false)}
    }).catch(e=>{if(active){setError(e.message);setLoading(false)}})
    return()=>{active=false}
  },[workspaceId,interval,type,getAccessToken,refresh])
  const grouped=useMemo(()=>{
    const map=new Map()
    for(const e of events){if(!map.has(e.date))map.set(e.date,[]);map.get(e.date).push(e)}
    return map
  },[events])
  const onDay=day=>{setFocus(day);setView('day')}
  const go=delta=>{
    if(view==='day')setFocus(add(focus,delta))
    if(view==='week')setFocus(add(focus,delta*7))
    if(view==='month'){const d=fromISO(focus);d.setDate(1);d.setMonth(d.getMonth()+delta);setFocus(iso(d))}
  }
  const periodLabel=view==='day'?dateLabel(focus,lang,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):
    view==='week'?dateLabel(interval.from,lang,{day:'numeric',month:'short'})+' — '+dateLabel(interval.to,lang,{day:'numeric',month:'short',year:'numeric'}):
    dateLabel(focus,lang,{month:'long',year:'numeric'})
  const dates=Array.from({length:daysBetween(interval.from,interval.to)},(_,i)=>add(interval.from,i))
  const calendarReturnTo='/calendar?date='+encodeURIComponent(focus)+'&view='+view
  const saveZone=async e=>{e.preventDefault();setZoneBusy(true);setError('')
    try{await setCalendarTimeZone(getAccessToken(),workspaceId,zone);setRefresh(x=>x+1)}
    catch(err){setError(err.message)}finally{setZoneBusy(false)}
  }
  const dayEvents=grouped.get(focus)||[]
  useEffect(()=>{setExpandedGaps([]);setSelectedHour(null);setActionMenuHour(null)},[focus])
  const timelineSegments=useMemo(()=>{
    const byHour=new Map()
    const timed=dayEvents.map(event=>{
      const start=minutesOf(event.scheduledTime)
      if(start==null)return null
      const end=minutesOf(event.scheduledEndTime)
      return {event,start,end:end!=null&&end>start?end:Math.min(start+60,1440)}
    }).filter(Boolean).sort((a,b)=>a.start-b.start||a.end-b.end)
    const layouts=new Map()
    const clusters=[]
    for(const item of timed){
      let cluster=clusters.at(-1)
      if(!cluster||item.start>=cluster.end){cluster={items:[],end:item.end};clusters.push(cluster)}
      cluster.items.push(item)
      cluster.end=Math.max(cluster.end,item.end)
    }
    for(const cluster of clusters){
      const active=[]
      for(const item of cluster.items){
        for(let i=active.length-1;i>=0;i--)if(active[i].end<=item.start)active.splice(i,1)
        const used=new Set(active.map(x=>x.lane));let lane=0;while(used.has(lane))lane++
        active.push({end:item.end,lane})
        layouts.set(item.event.key,{top:(item.start%60)*52/60,height:Math.max(28,(item.end-item.start)*52/60-4),lane})
      }
      const lanes=Math.max(1,...cluster.items.map(item=>layouts.get(item.event.key).lane+1))
      for(const item of cluster.items)layouts.get(item.event.key).lanes=lanes
    }
    for(const item of timed){
      const startHour=Math.floor(item.start/60),endHour=Math.min(23,Math.ceil(item.end/60)-1)
      for(let hour=startHour;hour<=endHour;hour++){
        if(!byHour.has(hour))byHour.set(hour,[])
        if(hour===startHour)byHour.get(hour).push({event:item.event,layout:{...layouts.get(item.event.key),lanes:maxLanes}})
      }
    }
    const segments=[]
    for(let hour=0;hour<24;){
      const hourly=byHour.get(hour)
      if(hourly){segments.push({type:'hour',hour,events:hourly});hour++;continue}
      const start=hour
      while(hour<24&&!byHour.has(hour))hour++
      segments.push({type:'gap',start,end:hour-1})
    }
    return segments
  },[dayEvents])
  const gapKeys=timelineSegments.filter(segment=>segment.type==='gap').map(({start,end})=>String(start)+'-'+end)
  const allGapsExpanded=gapKeys.length>0&&gapKeys.every(key=>expandedGaps.includes(key))
  const toggleGap=key=>setExpandedGaps(current=>current.includes(key)?current.filter(item=>item!==key):[...current,key])
  const toggleAllGaps=()=>setExpandedGaps(allGapsExpanded?[]:gapKeys)
  const hourLabel=hour=>String(hour).padStart(2,'0')+':00'
  const createTaskForHour=async hour=>{
    setTaskCreateBusy(true)
    setTaskCreateError('')
    try{
      const token=getAccessToken()
      const [members,definitions]=await Promise.all([
        getWorkspaceMembers(token,workspaceId),
        getTaskDefinitions(token,workspaceId),
      ])
      setTaskCreateMembers(Array.isArray(members)?members:[])
      setTaskDefinitions(Array.isArray(definitions)?definitions:[])
      setActionMenuHour(null)
      setTaskCreateTarget({date:focus,scheduledStartTime:hourLabel(hour),scheduledEndTime:hour===23?'23:59':hourLabel(hour+1)})
    }catch(error){
      setTaskCreateError(error.message||t.eventNotReady)
    }finally{
      setTaskCreateBusy(false)
    }
  }
  const renderHourRow=(hour,hourlyEvents=[],collapseGapKey=null,showCollapseControl=true)=>{
    const selected=selectedHour===hour
    const actionOpen=actionMenuHour===hour
    return <div
      className={'fp-cal-hour'+(selected?' is-selected':'')}
      key={(collapseGapKey?'gap-'+collapseGapKey+'-hour-':'hour-')+hour}
      onClick={event=>{if(event.target.closest?.('a,button'))return;setSelectedHour(hour);setActionMenuHour(null)}}
    >
      <div className="fp-cal-hour-label">
        {collapseGapKey&&showCollapseControl&&<button type="button" className="fp-cal-hour-toggle" aria-label={t.collapseGap+': '+hourLabel(hour)} aria-expanded="true" onClick={()=>toggleGap(collapseGapKey)}>−</button>}
        <button type="button" className="fp-cal-hour-select" aria-pressed={selected} onClick={()=>{setSelectedHour(hour);setActionMenuHour(null)}}>{hourLabel(hour)}</button>
      </div>
      <div className="fp-cal-hour-content">
        <div className="fp-cal-hour-events">{hourlyEvents.map((item,index)=><EventCard key={item.event?.key||index} event={item.event||item} layout={item.layout} t={t} returnTo={calendarReturnTo}/>)}</div>
        {canCreateTasks&&selected&&<button type="button" className="fp-cal-add-hour" aria-label={t.addAtHour+' '+hourLabel(hour)} aria-expanded={actionOpen} onClick={event=>{event.stopPropagation();setTaskCreateError('');setActionMenuHour(current=>current===hour?null:hour)}}>＋</button>}
        {canCreateTasks&&actionOpen&&<div className="fp-cal-hour-actions" onClick={event=>event.stopPropagation()}>
          <button type="button" disabled={taskCreateBusy} onClick={()=>void createTaskForHour(hour)}>{taskCreateBusy?t.loading:t.addTask}</button>
          <button type="button" disabled title={t.eventNotReady}>{t.addEvent}</button>
          <small>{t.eventNotReady}</small>
          {taskCreateError&&<span role="alert">{taskCreateError}</span>}
        </div>}
      </div>
    </div>
  }
  return <main className="fp-calendar">
    <header className="fp-cal-heading"><div><h1>{t.title}</h1><p>{t.notStart}</p></div>
      <button className="secondary-button" type="button" onClick={()=>setShowSettings(s=>!s)} aria-expanded={showSettings}>{t.settings}</button>
    </header>
    {showSettings&&<form className="fp-cal-settings" onSubmit={saveZone}>
      <label>{t.timezone}
        <select value={zone} disabled={!canManage||zoneBusy||!zone} onChange={e=>setZone(e.target.value)}>
          {zone&&!timezoneChoices.some(([id])=>id===zone)&&<option value={zone}>{zone}</option>}
          {!zone&&<option value="">—</option>}
          {timezoneChoices.map(([id,label])=><option key={id} value={id}>{label} ({id})</option>)}
        </select>
      </label>
      {canManage&&<button type="submit" disabled={zoneBusy||!zone.trim()} className="secondary-button">{t.save}</button>}
    </form>}
    <section className="fp-cal-surface">
      <div className="fp-cal-toolbar">
        <div className="fp-cal-controls"><button type="button" className="secondary-button" onClick={()=>{const now=iso(new Date());setToday(now);setFocus(now)}}>{t.today}</button><button type="button" className="fp-cal-arrow" aria-label="Previous" onClick={()=>go(-1)}>‹</button><button type="button" className="fp-cal-arrow" aria-label="Next" onClick={()=>go(1)}>›</button><strong className="fp-cal-period">{periodLabel}</strong></div>
        <div className="fp-cal-controls"><select aria-label={t.all} value={type} onChange={e=>setType(e.target.value)}><option value="ALL">{t.all}</option><option value="TASK">{t.tasks}</option><option value="REWARD">{t.rewards}</option></select><div className="fp-cal-segments">{['day','week','month'].map(x=><button type="button" key={x} className={view===x?'selected':''} onClick={()=>setView(x)}>{t[x]}</button>)}</div></div>
      </div>
      {error&&<div role="alert" className="fp-cal-error">{error}<button className="secondary-button" onClick={()=>setRefresh(x=>x+1)}>{t.retry}</button></div>}
      <div className={'fp-cal-content'+(loading?' is-loading':'')} aria-busy={loading}>
        {view==='month'&&<div className="fp-cal-month">
          {Array.from({length:7},(_,i)=><div key={i} className="fp-cal-weekday">{dateLabel(add(monday(focus),i),lang,{weekday:'short'})}</div>)}
          {dates.map(day=><button type="button" key={day} className={'fp-cal-cell'+(day===today?' today':'')+(day.slice(0,7)!==focus.slice(0,7)?' outside':'')} onClick={()=>onDay(day)}>
            <span className="fp-cal-date">{Number(day.slice(-2))}</span><span className="fp-cal-cell-events">{(grouped.get(day)||[]).slice(0,3).map((e,i)=><span className={'fp-cal-mini '+(e.kind==='REWARD_WINDOW'?'reward':'task')} key={e.key||i}>{eventTime(e)||'•'} {e.title}</span>)}{(grouped.get(day)||[]).length>3&&<small>+{grouped.get(day).length-3}</small>}</span>
          </button>)}
        </div>}
        {view==='week'&&<div className="fp-cal-week">
          {dates.map(day=><section key={day} className={'fp-cal-day-column'+(day===today?' today':'')}>
            <button className="fp-cal-day-title" onClick={()=>onDay(day)}><small>{dateLabel(day,lang,{weekday:'short'})}</small><strong>{Number(day.slice(-2))}</strong></button>
            <div className="fp-cal-day-items">{(grouped.get(day)||[]).map((e,i)=><EventCard key={e.key||i} event={e} t={t} returnTo={calendarReturnTo}/>)}</div>
          </section>)}
        </div>}
        {view==='day'&&<div className="fp-cal-timeline">
          <div className="fp-cal-timeline-header">
            <div className="fp-cal-timeline-title">{dateLabel(focus,lang,{weekday:'long',day:'numeric',month:'long'})}</div>
            {gapKeys.length>0&&<button type="button" className="fp-cal-expand-all" onClick={toggleAllGaps} aria-expanded={allGapsExpanded}>
              <span aria-hidden="true">{allGapsExpanded?'−':'＋'}</span>{allGapsExpanded?t.collapseAll:t.expandAll}
            </button>}
          </div>
          {timelineSegments.map(segment=>{
            if(segment.type==='hour')return renderHourRow(segment.hour,segment.events)
            const key=String(segment.start)+'-'+segment.end
            const expanded=expandedGaps.includes(key)
            const range=hourLabel(segment.start)+'–'+hourLabel(segment.end+1)
            if(!expanded)return <div className="fp-cal-gap" key={'gap-'+key}>
              <button type="button" className="fp-cal-gap-toggle" aria-label={t.expandGap+': '+range} aria-expanded="false" onClick={()=>toggleGap(key)}>＋</button>
              <span className="fp-cal-gap-line" aria-hidden="true"/>
            </div>
            return Array.from({length:segment.end-segment.start+1},(_,index)=>renderHourRow(segment.start+index,[],key,index===0))
          })}
          {dayEvents.some(e=>!eventTime(e))&&<div className="fp-cal-untimed"><strong>{t.untimed}</strong>{dayEvents.filter(e=>!eventTime(e)).map((e,i)=><EventCard key={e.key||i} event={e} t={t} returnTo={calendarReturnTo}/>)}</div>}
        </div>}
        {!loading&&!error&&events.length===0&&view!=='day'&&<p className="fp-cal-empty">{t.noEvents}</p>}
        {loading&&<span className="fp-cal-loading" role="status">{t.loading}…</span>}
      </div>
    </section>
    {taskCreateTarget&&<CreateTaskModal
      members={taskCreateMembers}
      existingTaskDefinitions={taskDefinitions}
      defaultMemberId={currentUser.memberId}
      initialDate={taskCreateTarget.date}
      initialScheduledStartTime={taskCreateTarget.scheduledStartTime}
      initialScheduledEndTime={taskCreateTarget.scheduledEndTime}
      onClose={()=>setTaskCreateTarget(null)}
      onCreated={async()=>{setTaskCreateTarget(null);setRefresh(value=>value+1)}}
    />}
  </main>
}

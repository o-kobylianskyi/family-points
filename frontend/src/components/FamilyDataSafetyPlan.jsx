import { useEffect, useState } from 'react'
import { useAuth } from '../context/authContextValue'
import { listProtectiveBackups, getProtectiveBackup } from '../api/backupApi'
import { useTranslation } from 'react-i18next'
import FamilyResetReadiness from './FamilyResetReadiness'

// Architecture 77d8d2d4: approved product matrix, NOT an executable reset/restore plan.
const dictionary = {
  uk: ['Дані сім’ї: очищення та резервні копії','Очищення','Відновлення з файлу','Повне','Вибіркове','Видалити','Залишити','Категорія','Попередній план. Виконання заблоковано до перевіреної резервної копії, узгодження залежностей і підтвердження Backend.','Завантаження та імпорт зашифрованих файлів стануть доступними після впровадження перевірених API.','Тимчасові копії на сервері зберігаються до 30 днів; завантажений вами файл сервер автоматично видалити не може.','Незмінно захищені: облікові записи, сім’я, доступ власника, інші сім’ї, глобальний каталог і журнал безпеки.','Вибір категорій є лише локальним переглядом. Жодних змін у базі даних.','Відновлення вимагає перевірки цілісності файлу, сумісності та конфліктів.'],
  ru: ['Данные семьи: очистка и резервные копии','Очистка','Восстановление из файла','Полная','Выборочная','Удалить','Сохранить','Категория','Предварительный план. Выполнение заблокировано до подтверждённой резервной копии, проверки зависимостей и одобрения Backend.','Загрузка и импорт зашифрованных файлов станут доступны после готовности проверенных API.','Временные копии на сервере хранятся до 30 дней; скачанный файл сервер автоматически удалить не может.','Всегда защищены: учётные записи, семья, доступ владельца, другие семьи, глобальный каталог и журнал безопасности.','Выбор категорий — только локальный просмотр. База данных не изменяется.','Восстановление требует проверки целостности, совместимости и конфликтов.'],
  de: ['Familiendaten: Zurücksetzen und Sicherung','Zurücksetzen','Aus Datei wiederherstellen','Vollständig','Selektiv','Löschen','Behalten','Kategorie','Nur Vorplanung. Ausführung bleibt gesperrt bis zur verifizierten Sicherung, Abhängigkeitsprüfung und Backend-Freigabe.','Download und Upload verschlüsselter Dateien erst nach Freigabe geprüfter APIs.','Serverkopien werden bis zu 30 Tage aufbewahrt; heruntergeladene Dateien können nicht vom Server gelöscht werden.','Immer geschützt: Konten, Familie, Eigentümerzugang, andere Familien, globaler Katalog und Sicherheitsprotokoll.','Die Auswahl ist lediglich eine lokale Vorschau. Keine Datenbankänderung.','Wiederherstellung erfordert Integritäts-, Kompatibilitäts- und Konfliktprüfung.'],
  en: ['Family data: reset and backups','Reset','Restore from file','Full','Selective','Delete','Retain','Category','Planning preview only. Execution is blocked pending a verified backup, dependency checks and Backend approval.','Encrypted file download and upload become available only after verified APIs are released.','Server-side temporary copies expire after 30 days; downloaded files cannot be remotely deleted.','Always protected: accounts, family identity, owner access, other families, global catalog and security audit.','Category choices are local-only preview. No database changes.','Restore requires file integrity, schema compatibility and conflict checks.'],
}
const entries = [
  ['tasks',true,['Завдання, розклади, виконання та історія','Задачи, расписания, выполнения и история','Aufgaben, Zeitpläne und Verlauf','Tasks, schedules, executions and history']],
  ['rewards',true,['Нагороди, запити та покупки','Награды, запросы и покупки','Belohnungen, Anfragen und Käufe','Rewards, requests and purchases']],
  ['economy',true,['Баланси, бали, репутація та економічна історія','Балансы, баллы, репутация и история','Guthaben, Punkte, Reputation und Verlauf','Balances, points, reputation and history']],
  ['groups',true,['Групи учасників та папки завдань','Группы участников и папки задач','Mitgliedergruppen und Aufgabenordner','Member groups and task folders']],
  ['templates',true,['Приватні шаблони','Частные шаблоны','Private Vorlagen','Private templates']],
  ['media',true,['Медіафайли сім’ї','Медиафайлы семьи','Familienmedien','Family-uploaded media']],
  ['members',false,['Учасники, крім власника','Участники, кроме владельца','Mitglieder außer Eigentümer','Non-owner family participants']],
  ['currencies',false,['Валюти та економічні налаштування','Валюты и настройки экономики','Währungen und Wirtschaftseinstellungen','Currencies and economy configuration']],
  ['settings',false,['Налаштування сім’ї','Настройки семьи','Familieneinstellungen','Family settings']],
]
const indexes = {uk:0,ru:1,de:2,en:3}
export default function FamilyDataSafetyPlan() {
  const { currentUser } = useAuth()
  const account = currentUser?.accountId ?? currentUser?.userId ?? currentUser?.id ?? currentUser?.username ?? null
  const canManage = currentUser?.permissions?.includes('MANAGE_WORKSPACE') || currentUser?.permissions?.includes('ADMIN_OVERRIDE')
  const key = [account, currentUser?.workspaceId, canManage ? 'manage' : 'read-only'].join(':')
  return <FamilyDataSafetyPlanContent key={key} />
}

function FamilyDataSafetyPlanContent() {
  const { i18n } = useTranslation()
  const language = i18n.language.split('-')[0]
  const w = dictionary[language] || dictionary.en
  const index = indexes[language] ?? 3
  const { currentUser, getAccessToken } = useAuth()
  const workspaceId = currentUser?.workspaceId
  const accountScope = currentUser?.accountId ?? currentUser?.userId ?? currentUser?.id ?? currentUser?.username ?? null
  const canManage = currentUser?.permissions?.includes('MANAGE_WORKSPACE') || currentUser?.permissions?.includes('ADMIN_OVERRIDE')
  const [backups,setBackups] = useState([])
  const [details,setDetails] = useState(null)
  const [detailError,setDetailError] = useState(false)
  const [detailBusy,setDetailBusy] = useState(false)
  const [selectedSnapshot,setSelectedSnapshot] = useState(null)
  const [backupError,setBackupError] = useState(false)
  const [backupLoading,setBackupLoading] = useState(true)
  const [reload,setReload] = useState(0)
  const [detailReload,setDetailReload] = useState(0)
  useEffect(() => {
    if (!workspaceId || !accountScope || !canManage) return
    let alive = true
    listProtectiveBackups(getAccessToken(), workspaceId).then(result => {
      if (alive) setBackups(result)
    }).catch(() => { if (alive) { setBackups([]); setBackupError(true) } })
      .finally(() => { if (alive) setBackupLoading(false) })
    return () => { alive = false }
  }, [workspaceId, accountScope, canManage, reload, getAccessToken])
  useEffect(() => {
    if (!canManage || !accountScope || !workspaceId || !selectedSnapshot) return
    let active = true
    getProtectiveBackup(getAccessToken(),workspaceId,selectedSnapshot)
      .then(result => { if (active) setDetails(result) })
      .catch(() => { if (active) { setDetails(null); setDetailError(true) } })
      .finally(() => { if (active) setDetailBusy(false) })
    return () => { active = false }
  }, [canManage,workspaceId,accountScope,selectedSnapshot,detailReload,reload,getAccessToken])
  const [tab,setTab] = useState('backup')
  const [mode,setMode] = useState('selective')
  const [chosen,setChosen] = useState(() => entries.filter(x=>x[1]).map(x=>x[0]))
  const [restoreMode,setRestoreMode] = useState('selective')
  const [restoreChosen,setRestoreChosen] = useState([])
  // FULL is not "delete every checkbox": some categories reset to defaults,
  // while identity/ledger-dependent operations remain unavailable pending verified executor support.
  const fullAction = code => code === 'currencies' || code === 'settings' ? 'RESET_DEFAULT'
    : code === 'members' || code === 'economy' ? 'BLOCKED' : 'DELETE'
  const actionLabels = {
    uk: {DELETE:'Видалити після перевірки', RETAIN:'Залишити', RESET_DEFAULT:'Скинути до стандартних значень після перевірки', BLOCKED:'Недоступно до перевіреної реалізації'},
    ru: {DELETE:'Удалить после проверки', RETAIN:'Сохранить', RESET_DEFAULT:'Сбросить настройки после проверки', BLOCKED:'Недоступно до проверенной реализации'},
    de: {DELETE:'Nach Prüfung löschen', RETAIN:'Behalten', RESET_DEFAULT:'Nach Prüfung zurücksetzen', BLOCKED:'Bis zur geprüften Umsetzung gesperrt'},
    en: {DELETE:'Delete after validation', RETAIN:'Retain', RESET_DEFAULT:'Reset to defaults after validation', BLOCKED:'Unavailable until verified implementation'}
  }
  const resetCount = mode === 'full' ? entries.filter(([code]) => fullAction(code) === 'DELETE').length : chosen.length
  const fullBlockedCount = entries.filter(([code]) => fullAction(code) === 'BLOCKED').length
  const restoreCount = restoreMode === 'full' ? 0 : restoreChosen.length
  const workflow = {
    uk: ['Вибір категорій','Перевірка наслідків','Перевірена захисна копія','Повторна авторизація','Підтвердження','Квитанція операції'],
    ru: ['Выбор категорий','Проверка последствий','Проверенная защитная копия','Повторная авторизация','Подтверждение','Квитанция операции'],
    de: ['Kategorien auswählen','Auswirkungen prüfen','Verifizierte Schutzkopie','Erneute Anmeldung','Bestätigung','Vorgangsbeleg'],
    en: ['Select categories','Review impact','Verified protective backup','Reauthenticate','Confirm','Operation receipt']
  }
  // No upload endpoint currently exists. Categories below are planning-only;
  // archive manifest and compatibility MUST come from validated server preview.
  if (!canManage || !accountScope || !workspaceId) return null
  return <section className="settings-section family-data-safety-settings" aria-label="Family data safety planning">
    <h2>{w[0]}</h2>
    <div className="settings-subtabs safety-subtabs" role="group" aria-label={w[0]}>
      <button type="button" className="secondary-button" aria-pressed={tab==='backup'} onClick={()=>setTab('backup')}>{({uk:'Резервні копії',ru:'Резервные копии',de:'Sicherungen',en:'Backups'})[language]}</button>
      <button type="button" className="secondary-button" aria-pressed={tab==='reset'} onClick={()=>setTab('reset')}>{w[1]}</button>
      <button type="button" className="secondary-button" aria-pressed={tab==='restore'} onClick={()=>setTab('restore')}>{w[2]}</button>
    </div>
    {tab==='reset' ? <>
      <p>{w[8]}</p>
      <fieldset><legend>{w[3]} / {w[4]}</legend>
        <label><input type="radio" name="safety-reset-mode" checked={mode==='full'} onChange={()=>setMode('full')}/>{w[3]}</label>
        <label><input type="radio" name="safety-reset-mode" checked={mode==='selective'} onChange={()=>setMode('selective')}/>{w[4]}</label>
      </fieldset>
      <div style={{maxHeight:340,overflowY:'auto'}}>
        {entries.map(([code,,label])=><label key={code} style={{display:'flex',gap:10,padding:'5px 0',alignItems:'center'}}>
          <input type="checkbox" checked={mode==='full' ? fullAction(code)==='DELETE' : chosen.includes(code)} disabled={mode==='full'} onChange={()=>setChosen(v=>v.includes(code)?v.filter(c=>c!==code):[...v,code])}/>
          <span>{label[index]} — {(actionLabels[language] || actionLabels.en)[mode==='full'?fullAction(code):(chosen.includes(code)?'DELETE':'RETAIN')]}</span>
        </label>)}
      </div>
      {mode==='full' && <p role="alert">{({uk:'У повному режимі захищені та заблоковані категорії не видаляються автоматично. Заблокованих категорій:',ru:'В полном режиме защищённые и заблокированные категории не удаляются автоматически. Заблокировано категорий:',de:'Im vollständigen Modus werden geschützte und gesperrte Kategorien nicht automatisch gelöscht. Gesperrte Kategorien:',en:'Full reset does not automatically remove protected or blocked categories. Blocked categories:'})[language]} {fullBlockedCount}</p>}
      <p role="status">{({uk:'У попередньому плані вибрано',ru:'В предварительном плане выбрано',de:'In der Vorplanung ausgewählt',en:'Selected in planning preview'})[language]}: {resetCount} / {entries.length}. {({uk:'Це не серверний план і не дозвіл на видалення.',ru:'Это не серверный план и не разрешение на удаление.',de:'Dies ist weder ein Serverplan noch eine Löschfreigabe.',en:'This is not a server-approved plan or deletion authorization.'})[language]}</p>
      <p>{w[11]}</p><p>{w[12]}</p>
      <h3>{({uk:'Окрема серверна перевірка залежностей',ru:'Отдельная серверная проверка зависимостей',de:'Gesonderte serverseitige Abhängigkeitsprüfung',en:'Separate server dependency check'})[language]}</h3>
      <p>{({uk:'Вибір у цьому локальному плані не передається автоматично в серверний план. Додаткові залежності можна перевірити нижче; виконання залишається вимкненим.',ru:'Выбор в локальном плане не передаётся автоматически на сервер. Зависимости можно проверить ниже; выполнение недоступно.',de:'Diese lokale Auswahl wird nicht automatisch an den Serverplan übertragen. Abhängigkeiten können unten geprüft werden; Ausführung ist gesperrt.',en:'This local selection is not automatically submitted to the server plan. Check dependencies separately below; execution remains disabled.'})[language]}</p>
      <FamilyResetReadiness />
    </> : tab==='restore' ? <>
      <p>{w[9]}</p><p>{w[13]}</p>
      <fieldset><legend>{({uk:'Режим відновлення — лише план',ru:'Режим восстановления — только план',de:'Wiederherstellungsmodus — nur Planung',en:'Restore mode — planning only'})[language]}</legend>
        <label><input type="radio" name="restore-plan-mode" checked={restoreMode==='full'} onChange={()=>setRestoreMode('full')}/>{w[3]}</label>
        <label><input type="radio" name="restore-plan-mode" checked={restoreMode==='selective'} onChange={()=>setRestoreMode('selective')}/>{w[4]}</label>
      </fieldset>
      <p>{({uk:'Ці категорії не підтверджені складом архіву. Після завантаження файлу Backend має перевірити фактичний вміст, сумісність, залежності й конфлікти.',ru:'Категории не подтверждены содержимым архива. Backend должен проверить состав, совместимость, зависимости и конфликты.',de:'Kategorien sind nicht aus einer Archivdatei verifiziert. Backend muss Inhalt, Kompatibilität, Abhängigkeiten und Konflikte prüfen.',en:'Categories are not verified against an archive. Backend must validate actual contents, compatibility, dependencies and conflicts.'})[language]}</p>
      <div style={{maxHeight:280,overflowY:'auto'}}>
        {entries.map(([code,,label])=><label key={code} style={{display:'flex',gap:10,padding:'5px 0'}}>
          <input type="checkbox" checked={restoreMode==='selective' && restoreChosen.includes(code)} disabled={restoreMode==='full'} onChange={()=>setRestoreChosen(v=>v.includes(code)?v.filter(c=>c!==code):[...v,code])}/>
          <span>{label[index]} — {restoreMode==='full' ? ({uk:'Невідомо без перевіреного архіву',ru:'Неизвестно без проверенного архива',de:'Ohne geprüftes Archiv unbekannt',en:'Unknown without verified archive'})[language] : restoreChosen.includes(code) ? ({uk:'Намір, не перевірено',ru:'Намерение, не проверено',de:'Absicht, nicht geprüft',en:'Intent, not verified'})[language] : w[6]}</span>
        </label>)}
      </div>
      <p>{({uk:'Конфлікти невідомі до серверної перевірки архіву. Для SELECTIVE погоджено лише явну заміну вибраних категорій (REPLACE_SELECTED), не об’єднання (MERGE). Виконання наразі недоступне.',ru:'Конфликты неизвестны до проверки архива сервером. Для SELECTIVE разрешена только явная замена выбранных категорий (REPLACE_SELECTED), не объединение (MERGE). Выполнение пока недоступно.',de:'Konflikte sind bis zur serverseitigen Archivprüfung unbekannt. Bei SELECTIVE ist nur das ausdrückliche Ersetzen gewählter Kategorien (REPLACE_SELECTED) vorgesehen, kein Zusammenführen (MERGE). Ausführung bleibt gesperrt.',en:'Conflicts are unknown until server-side archive verification. SELECTIVE permits only explicit replacement of selected categories (REPLACE_SELECTED), never merge (MERGE). Execution remains disabled.'})[language]}</p>
      <p role="status">{({uk:'Заплановано категорій',ru:'Запланировано категорий',de:'Vorgesehene Kategorien',en:'Planned categories'})[language]}: {restoreCount} / {entries.length}</p>
      <p>{w[11]}</p>
    </> : null}
    {tab==='backup' && <div>
      <h3>{({uk:'Серверні резервні копії',ru:'Резервные копии на сервере',de:'Server-Sicherungen',en:'Server backup records'})[language] || 'Server backup records'}</h3>
      <p>{({uk:'Це лише реєстр станів. Запис REQUESTED не означає наявність файлу або можливість відновлення.',ru:'Это только реестр статусов. REQUESTED не означает, что файл существует или доступен для восстановления.',de:'Nur Statusregister. REQUESTED bedeutet nicht, dass die Datei existiert oder wiederherstellbar ist.',en:'Metadata only. REQUESTED does not mean the file exists or can be restored.'})[language]}</p>
      <button type="button" className="secondary-button" disabled={backupLoading} onClick={()=>{setBackupLoading(true);setBackupError(false);setBackups([]);setDetails(null);setSelectedSnapshot(null);setReload(v=>v+1)}}>{({uk:'Оновити список',ru:'Обновить список',de:'Liste aktualisieren',en:'Refresh list'})[language]}</button>
      {backupLoading && <p role="status">{({uk:'Завантаження…',ru:'Загрузка…',de:'Laden…',en:'Loading…'})[language]}</p>}
      {backupError && <p role="alert">{({uk:'Не вдалося отримати реєстр резервних копій.',ru:'Не удалось загрузить реестр резервных копий.',de:'Sicherungsliste konnte nicht geladen werden.',en:'Could not load backup records.'})[language]}</p>}
      {!backupLoading && !backupError && !backups.length && <p>{({uk:'Записів немає.',ru:'Записей нет.',de:'Keine Einträge.',en:'No records.'})[language]}</p>}
      {!backupLoading && !backupError && backups.length > 0 && <p role="status">{({uk:'Записи реєстру',ru:'Записи реестра',de:'Registereinträge',en:'Registry records'})[language]}: {backups.length}. {({uk:'Нижче лише метадані, не файли резервних копій.',ru:'Ниже только метаданные, не файлы резервных копий.',de:'Nur Metadaten, keine Sicherungsdateien.',en:'These are metadata records, not backup files.'})[language]}</p>}
      {backups.map(item => <div key={item.snapshotId} style={{padding:'8px 0',borderBottom:'1px solid var(--border-color, #7775)'}}>
        <strong>{item.state === 'VERIFIED' && item.restoreVerified && item.executable ? ({uk:'Статус реєстру: перевірено',ru:'Статус реестра: проверено',de:'Registerstatus: verifiziert',en:'Registry status: verified'})[language] : item.state === 'EXPIRED' ? ({uk:'Термін минув',ru:'Срок истёк',de:'Abgelaufen',en:'Expired'})[language] : ({uk:'Не підтверджено',ru:'Не подтверждено',de:'Nicht bestätigt',en:'Unverified'})[language]}</strong>
        <span> · {item.resetMode} · {item.snapshotId.slice(0,8)}</span>
        <div>{item.createdAt ? new Date(item.createdAt).toLocaleString(language) : '—'} / {item.expiresAt ? new Date(item.expiresAt).toLocaleString(language) : '—'}</div>
        <p style={{margin:'4px 0'}}>{({uk:'Метадані: наявність файлу та можливість імпорту не підтверджені.',ru:'Метаданные: наличие файла и возможность импорта не подтверждены.',de:'Nur Metadaten: Datei und Importfähigkeit sind nicht bestätigt.',en:'Metadata only: file availability and import capability are not confirmed.'})[language]}</p>
        <small>{item.state} · {item.selectedCategories?.length || 0} {({uk:'категорій',ru:'категорий',de:'Kategorien',en:'categories'})[language]}</small>
        <div><button type="button" className="secondary-button" aria-expanded={selectedSnapshot === item.snapshotId}
          onClick={()=>{setDetails(null);setDetailError(false);setDetailBusy(true);setSelectedSnapshot(v=>v===item.snapshotId?null:item.snapshotId)}}>
          {({uk:'Переглянути запис',ru:'Просмотреть запись',de:'Eintrag ansehen',en:'View metadata'})[language]}
        </button></div>
        {selectedSnapshot === item.snapshotId && <div role="region" style={{padding:'8px 12px'}}>
          {detailBusy && <p role="status">{({uk:'Завантаження…',ru:'Загрузка…',de:'Laden…',en:'Loading…'})[language]}</p>}
          {detailError && <p role="alert">{({uk:'Деталі недоступні.',ru:'Детали недоступны.',de:'Details nicht verfügbar.',en:'Details unavailable.'})[language]}</p>}
          {!detailBusy && <button type="button" className="secondary-button" onClick={()=>{setDetailBusy(true);setDetailError(false);setDetails(null);setDetailReload(n=>n+1)}}>{({uk:'Оновити деталі',ru:'Обновить детали',de:'Details aktualisieren',en:'Refresh details'})[language]}</button>}
          {details && details.snapshotId === selectedSnapshot && details.workspaceId != null && String(details.workspaceId) === String(workspaceId) && <div>
            <p>{({uk:'Статус',ru:'Статус',de:'Status',en:'Status'})[language]}: {details.state}</p>
            <p>{({uk:'Створено',ru:'Создано',de:'Erstellt',en:'Created'})[language]}: {details.createdAt ? new Date(details.createdAt).toLocaleString(language) : '—'}</p>
            <p>{({uk:'Термін серверного зберігання до',ru:'Срок хранения на сервере до',de:'Server-Aufbewahrung bis',en:'Server retention until'})[language]}: {details.expiresAt ? new Date(details.expiresAt).toLocaleString(language) : '—'}</p>
            <p>{({uk:'Підтверджено відновлення',ru:'Восстановление подтверждено',de:'Wiederherstellung bestätigt',en:'Restore verified'})[language]}: {details.restoreVerified && details.state==='VERIFIED' ? ({uk:'Так (лише статус реєстру)',ru:'Да (только статус реестра)',de:'Ja (nur Registerstatus)',en:'Yes (registry status only)'})[language] : ({uk:'Ні',ru:'Нет',de:'Nein',en:'No'})[language]}</p>
            <ul>{details.selectedCategories.map(code=><li key={code}>{code}</li>)}</ul>
            <p>{({uk:'Цей запис не підтверджує можливість відновлення.',ru:'Запись не подтверждает возможность восстановления.',de:'Dieser Eintrag bestätigt keine Wiederherstellbarkeit.',en:'This record does not prove recoverability.'})[language]}</p>
          </div>}
        </div>}
      </div>)}
      <p>{w[10]}</p>
    </div>}
    {tab!=='backup' && <section aria-label="Safety gates" style={{marginTop:16}}>
      <h3>{({uk:'Етапи безпечного виконання (ще недоступні)',ru:'Этапы безопасного выполнения (пока недоступны)',de:'Sichere Ausführung (noch nicht verfügbar)',en:'Safe execution gates (not yet available)'})[language]}</h3>
      <ol>{(workflow[language] || workflow.en).map((step,i)=><li key={step}>{step} — {i===0 ? ({uk:'тільки локальне планування',ru:'только локальное планирование',de:'nur lokale Planung',en:'local planning only'})[language] : ({uk:'очікує Backend та перевірок',ru:'ожидает Backend и проверок',de:'wartet auf Backend und Prüfungen',en:'pending Backend and verification'})[language]}</li>)}</ol>
      <p role="status">{({uk:'Дії очищення та відновлення заблоковані; жодні файли чи сімейні записи не змінено.',ru:'Очистка и восстановление заблокированы; файлы и семейные данные не изменены.',de:'Zurücksetzen und Wiederherstellen sind gesperrt; Dateien und Familiendaten bleiben unverändert.',en:'Reset and restore actions are locked; no files or family records were changed.'})[language]}</p>
    </section>}
  </section>
}

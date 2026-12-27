import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../src/',import.meta.url))
function sources(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const path=join(dir,entry.name)
    if(entry.isDirectory()) return sources(path)
    return /\.jsx?$/.test(entry.name)?[path]:[]
  })
}
test('Settings regression: no boolean variable followed by parenthesized expression without semicolon',()=>{
  const pattern=/\b(?:let|const|var)\s+[A-Za-z_$][\w$]*\s*=\s*(?:true|false)\s*(?:\/\/[^\n]*)?\r?\n\s*\(/g
  for(const path of sources(root)){
    const source=readFileSync(path,'utf8')
    assert.equal(pattern.test(source),false,`Potential automatic semicolon insertion boolean-call in ${path}`)
    pattern.lastIndex=0
  }
})
test('Settings currency loader does not invoke the alive boolean as a function',()=>{
  const source=readFileSync(new URL('../src/components/CurrencyFormsSettings.jsx',import.meta.url),'utf8')
  assert.match(source,/let alive = true;\s*\n\s*\(canManage \? getAllPointTypes/)
})

test('Safety plan remount scope includes username fallback used by loader identity',()=>{
  const source=readFileSync(new URL('../src/components/FamilyDataSafetyPlan.jsx',import.meta.url),'utf8')
  const expected='currentUser?.accountId ?? currentUser?.userId ?? currentUser?.id ?? currentUser?.username ?? null'
  assert.ok(source.includes('const account = '+expected),
    'Backup wrapper identity must include username-only fallback')
  assert.ok(source.includes("const key = [account, currentUser?.workspaceId, canManage ? 'manage' : 'read-only'].join(':')"),
    'The component must remount when user, family or permission changes')
  assert.ok(source.includes('const accountScope = '+expected),
    'The backup request scope must use the same account identity as the wrapper key')
})

test('V49 remount identity exactly matches pending finalize marker account scope',()=>{
  const source=readFileSync(new URL('../src/components/InitialFamilySetupReview.jsx',import.meta.url),'utf8')
  const identity='currentUser?.accountId ?? currentUser?.userId ?? currentUser?.id ?? currentUser?.workspaceMemberId ?? currentUser?.username'
  assert.ok(source.includes('const owner = '+identity),
    'React component remount owner must use the same account identity as V49 pending markers')
  assert.ok(source.includes('const accountId = '+identity),
    'V49 pending marker account identity must remain aligned with React wrapper')
})

test('Safety plan does not fetch or display backup metadata without authorized account scope',()=>{
  const source=readFileSync(new URL('../src/components/FamilyDataSafetyPlan.jsx',import.meta.url),'utf8')
  assert.match(source,/if \(!workspaceId \|\| !accountScope \|\| !canManage\) return/)
  assert.match(source,/if \(!canManage \|\| !accountScope \|\| !workspaceId \|\| !selectedSnapshot\) return/)
  assert.match(source,/if \(!canManage \|\| !accountScope \|\| !workspaceId\) return null/)
})

test('additional-family action lives on Members and Settings, not the global header', () => {
  const layout = readFileSync(new URL('../src/components/AppLayout.jsx', import.meta.url), 'utf8')
  const members = readFileSync(new URL('../src/pages/MembersPage.jsx', import.meta.url), 'utf8')
  const settings = readFileSync(new URL('../src/pages/SettingsPage.jsx', import.meta.url), 'utf8')
  const button = readFileSync(new URL('../src/components/CreateFamilyButton.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(layout.slice(layout.indexOf('<header'), layout.indexOf('</header>')), /createFamily|CreateFamilyButton/)
  assert.match(members, /<CreateFamilyButton \/>/)
  assert.match(settings, /<CreateFamilyButton \/>/)
  assert.match(button, /if \(!context\?\.canCreateFamily\) return null/)
  assert.match(layout, /<Outlet context=\{\{ canCreateFamily, switching, openCreateFamily \}\}/)
})
test('additional-family dialog uses theme-aware modal and guards submit', () => {
  const layout = readFileSync(new URL('../src/components/AppLayout.jsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/App.css', import.meta.url), 'utf8')
  assert.match(layout, /className="modal-card create-family-modal"/)
  assert.match(layout, /aria-labelledby="new-family-title"/)
  assert.match(layout, /if \(!canCreateFamily \|\| switching \|\| createLock\.current/)
  assert.match(layout, /createLock\.current = true/)
  assert.match(layout, /await createAdditionalFamily\(newFamilyName\.trim\(\), newOwnerName\.trim\(\)\)/)
  assert.match(css, /\.create-family-modal \{[^}]*background:var\(--fp-surface\)/)
})

test('settings UX groups every existing block into one persistent panel', () => {
  const page=readFileSync(new URL('../src/pages/SettingsPage.jsx',import.meta.url),'utf8')
  const css=readFileSync(new URL('../src/pages/SettingsPage.css',import.meta.url),'utf8')
  for (const tab of ['general','family','account','economy','roles']) {
    assert.ok(page.includes(`hidden={settingsTab !== '${tab}'}`))
  }
  for(const name of ['ThemePreference','FamilyCoverSettings','InitialFamilySetupReview','FamilyDataSafetyPlan','GooglePasswordSetup','GoogleAccountLink','CurrencyFormsSettings','RoleCatalogSettings','CreateFamilyButton']){
    assert.ok(page.includes('<'+name))
  }
  assert.match(css,/\.settings-panel\[hidden\] \{ display:none !important;/)
  assert.match(page,/aria-pressed=\{settingsTab === tab\}/)
})
test('settings economy forms align distinct sections and size checkbox independently', () => {
  const source=readFileSync(new URL('../src/components/CurrencyFormsSettings.jsx',import.meta.url),'utf8')
  const css=readFileSync(new URL('../src/pages/SettingsPage.css',import.meta.url),'utf8')
  assert.match(source,/currency-definition-panel/)
  assert.match(source,/currency-language-panel/)
  assert.match(source,/currency-create-panel/)
  assert.match(source,/className="currency-active-control">\s*<input type="checkbox"/)
  assert.match(css,/\.currency-forms-picker \{ grid-column:1\/-1;/)
  assert.match(css,/\.currency-active-control input\[type="checkbox"\] \{[^}]*width:18px; height:18px;/)
  for(const submit of ['saveCurrency','save','addCurrency']) assert.ok(source.includes('onSubmit={'+submit+'}'))
})

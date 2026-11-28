import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeRewardPurchaseIntent, saveRewardPurchaseIntent } from '../src/utils/rewardPurchaseIntent.js'
import { inspectPendingRewardPurchase } from '../src/utils/rewardPurchaseReconciliation.js'

// Isolate the production rewardApi source with an injected fake API requester.
// All tests stay offline and never call real localhost or workspace data.
const source = readFileSync(new URL('../src/api/rewardApi.js', import.meta.url), 'utf8')
  .replace("import { apiRequest } from './client'", "const apiRequest = (...args) => globalThis.__rewardReceiptTestApiRequest(...args)")
const { getRewardPurchaseOperationReceipt, getRewardPurchaseHistory } = await import(
  'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
)

const operationId = 'e489ea25-4e10-48ee-b8ea-7a9f4b2e3456'
const intent = makeRewardPurchaseIntent({
  accountId: 'parent', workspaceId: 13, memberId: 7, rewardId: 45, operationId, expectedPointTypeId: 2, expectedPointTypeCode: 'POINTS', expectedPriceAmount: 10
})
const records = new Map()
const storage = {
  getItem: key => records.has(key) ? records.get(key) : null,
  setItem: (key, value) => records.set(key, value)
}
const purchase = {
  operationId, replayed: true,
  purchase: {
    id: 777, rewardDefinitionId: 45, memberId: 7,
    pointTypeId: 2, pointTypeCode: 'POINTS',
    priceAmount: 10, status: 'READY'
  }
}
function prepare() {
  records.clear()
  saveRewardPurchaseIntent(storage, intent)
  return records.get(intent.scope)
}
function readWithToken(token = 'fake-jwt-never-networked') {
  return inspectPendingRewardPurchase({
    storage, accountId: 'parent', workspaceId: 13, memberId: 7,
    receiptFetcher: (workspaceId, uuid) =>
      getRewardPurchaseOperationReceipt(token, workspaceId, uuid)
  })
}

test('PR57 read-only API uses exact original UUID and no-store GET; matching receipt confirms without journal deletion', async () => {
  const before = prepare()
  const calls = []
  globalThis.__rewardReceiptTestApiRequest = async (path, options) => {
    calls.push({ path, options })
    return { status: 200, json: async () => purchase }
  }
  const state = await readWithToken()
  assert.equal(state.status, 'CONFIRMED_PURCHASE')
  assert.equal(state.receipt.purchase.priceAmount, 10)
  assert.equal(records.get(intent.scope), before)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].path, `/workspaces/13/rewards/purchases/receipts/${operationId}`)
  assert.deepEqual(calls[0].options, {
    token: 'fake-jwt-never-networked', method: 'GET', cache: 'no-store'
  })
})

test('real GET adapter keeps UNKNOWN and original UUID on 401/403/404/409/500', async () => {
  for (const status of [401, 403, 404, 409, 500]) {
    const before = prepare()
    let readBody = false
    globalThis.__rewardReceiptTestApiRequest = async () => ({
      status,
      json: async () => { readBody = true; throw Error('SHOULD_NOT_PARSE_ERROR_BODY') }
    })
    const result = await readWithToken()
    assert.notEqual(result.status, 'CONFIRMED_PURCHASE')
    assert.equal(readBody, false)
    assert.equal(records.get(intent.scope), before)
  }
})

test('receipt GET parsing error and connection loss never trigger a second POST or clear stored intent', async () => {
  for (const behavior of ['broken-json', 'network']) {
    const before = prepare()
    let calls = 0
    globalThis.__rewardReceiptTestApiRequest = async (path, options) => {
      calls++
      assert.equal(options.method, 'GET')
      if (behavior === 'network') throw Error('CONNECTION_RESET')
      return { status: 200, json: async () => { throw Error('BAD_JSON') } }
    }
    const result = await readWithToken()
    assert.equal(result.status, 'UNKNOWN_NO_REPLAY')
    assert.equal(calls, 1)
    assert.equal(records.get(intent.scope), before)
  }
})

test('Web receipt API is not yet wired into active reward mutation and the old path is quarantined from receipt recovery', () => {
  const page = readFileSync(new URL('../src/pages/PointsPage.jsx', import.meta.url), 'utf8')
  const modal = readFileSync(new URL('../src/components/PointOperationModal.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(page + modal, /getRewardPurchaseOperationReceipt/)
  assert.doesNotMatch(page + modal, /inspectPendingRewardPurchase/)
})

test('receipt transport rejects malformed scope, missing auth and noncanonical UUID before network', async () => {
  let calls = 0
  globalThis.__rewardReceiptTestApiRequest = async () => {
    calls++
    throw Error('NEVER_SEND')
  }
  const invalid = [
    ['', 13, operationId],
    [null, 13, operationId],
    ['fake-jwt-never-networked', 0, operationId],
    ['fake-jwt-never-networked', -1, operationId],
    ['fake-jwt-never-networked', 'not-a-family', operationId],
    ['fake-jwt-never-networked', 13, '../../unrelated'],
    ['fake-jwt-never-networked', 13, operationId.toUpperCase()],
    ['fake-jwt-never-networked', 13, 'not-a-uuid']
  ]
  for (const args of invalid) {
    await assert.rejects(
      getRewardPurchaseOperationReceipt(...args),
      /REWARD_PURCHASE_RECEIPT_REQUEST_INVALID/
    )
  }
  assert.equal(calls, 0)
})

test('receipt status progression is read-only and never invents a fresh purchase intent', async () => {
  const before = prepare()
  const states = [
    ['READY', 'CONFIRMED_PURCHASE'],
    ['REDEEMED', 'CONFIRMED_PURCHASE'],
    ['CANCELLED', 'HISTORICAL_PURCHASE_CANCELLED_HOLD'],
    ['PENDING_APPROVAL', 'UNKNOWN_NO_REPLAY']
  ]
  let getCount = 0
  for (const [status, expected] of states) {
    globalThis.__rewardReceiptTestApiRequest = async (path, options) => {
      getCount++
      assert.equal(options.method, 'GET')
      assert.match(path, new RegExp(operationId + '$'))
      return { status: 200, json: async () => ({
        ...purchase, purchase: { ...purchase.purchase, status }
      }) }
    }
    const observed = await readWithToken()
    assert.equal(observed.status, expected)
    assert.equal(records.get(intent.scope), before)
  }
  assert.equal(getCount, states.length)
})

test('history GET preserves HTTP status, code and request ID without retry', async () => {
  const requestId = '00000000-0000-4000-8000-000000000001'
  for (const [status, code] of [[401,'AUTH_REQUIRED'],[403,'ACCESS_DENIED'],[409,'INSUFFICIENT_POINTS'],[500,'INTERNAL_SERVER_ERROR'],[503,'AUTH_SERVICE_UNAVAILABLE']]) {
    let calls = 0
    globalThis.__rewardReceiptTestApiRequest = async (path, options) => {
      calls++
      assert.match(path, /rewards\/history/)
      assert.equal(options.cache, 'no-store')
      return {ok:false,status,json:async()=>({status:401,code,requestId,message:'Synthetic backend detail'})}
    }
    await assert.rejects(getRewardPurchaseHistory('fake',13), error => {
      assert.equal(error.status,status)
      assert.equal(error.code,code)
      assert.equal(error.requestId,requestId)
      assert.equal(error.message,status >= 500 ? 'Failed to load reward purchase history' : 'Synthetic backend detail')
      return true
    })
    assert.equal(calls,1)
  }
})

test('legacy or non-JSON history failures preserve status and validated header correlation', async () => {
  const requestId = '00000000-0000-4000-8000-000000000002'
  globalThis.__rewardReceiptTestApiRequest = async () => ({
    ok:false,status:409,headers:new Headers({'X-Request-Id':requestId}),
    json:async()=>{throw Error('not JSON')}
  })
  await assert.rejects(getRewardPurchaseHistory('fake',13), error => {
    assert.equal(error.status,409)
    assert.equal(error.code,null)
    assert.equal(error.requestId,requestId)
    assert.equal(error.message,'Failed to load reward purchase history')
    return true
  })
})

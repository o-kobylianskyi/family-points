import test from 'node:test'
import assert from 'node:assert/strict'
import { rewardMemberChoices, rewardMemberTarget, rewardMemberRows, rewardMemberViewKey, rewardMemberSnapshot, validateRewardMemberBalances } from '../src/utils/rewardMemberScope.js'
const choices = rewardMemberChoices([{id:1,workspaceId:15},{id:2,workspaceId:15},{id:3,workspaceId:16}],15)
test('manager target restricted to current family, ordinary role always self', () => {
  assert.deepEqual(choices.map(x=>x.id),[1,2])
  assert.equal(rewardMemberTarget(1,'2',true,choices),2)
  assert.equal(rewardMemberTarget(1,2,false,choices),1)
  assert.equal(rewardMemberTarget(1,3,true,choices),1)
})
test('selected scope filters requests, purchases, obligations and missing ids', () => {
  assert.deepEqual(rewardMemberRows([{memberId:1},{memberId:2},{}],2),[{memberId:2}])
  assert.deepEqual(rewardMemberRows([{requestedByMemberId:1},{requestedByMemberId:'2'}],2,'requestedByMemberId'),[{requestedByMemberId:'2'}])
  assert.deepEqual(rewardMemberRows([],2),[])
})
test('another member/workspace or stale revision cannot render a snapshot', () => {
  const snapshot={key:rewardMemberViewKey('a:15:1',1,0),balances:[10]}
  assert.equal(rewardMemberSnapshot(snapshot,rewardMemberViewKey('a:15:1',2,0)),null)
  assert.equal(rewardMemberSnapshot(snapshot,rewardMemberViewKey('a:16:1',1,0)),null)
  assert.equal(rewardMemberSnapshot(snapshot,rewardMemberViewKey('a:15:1',1,1)),null)
  assert.equal(rewardMemberSnapshot(snapshot,snapshot.key),snapshot)
})

test('balance response must identify the target member even for an empty balance', () => {
  assert.deepEqual(validateRewardMemberBalances({memberId:2,balances:[]},2).balances,[])
  assert.throws(() => validateRewardMemberBalances({memberId:1,balances:[10]},2), /SCOPE_MISMATCH/)
  assert.throws(() => validateRewardMemberBalances({balances:[]},2), /SCOPE_MISMATCH/)
})

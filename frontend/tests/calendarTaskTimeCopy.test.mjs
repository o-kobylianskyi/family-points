import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

test('calendar explains scheduled interval separately from deadline in all locales', async () => {
  const source = await readFile(new URL('../src/pages/CalendarPage.jsx', import.meta.url), 'utf8')
  for (const obsolete of [
    'Час означає дедлайн, а не початок завдання',
    'Aufgabenzeit ist die Frist, nicht die Startzeit',
    'Task times are deadlines, not start times',
    'Время задания — срок, а не начало',
  ]) {
    assert.equal(source.includes(obsolete), false)
  }
  for (const current of [
    'Час завдання — це інтервал; дедлайн задається окремо',
    'Aufgabenzeit ist ein Zeitraum; die Frist wird getrennt festgelegt',
    'Task time is a scheduled interval; the deadline is separate',
    'Время задания — интервал; срок выполнения указывается отдельно',
  ]) {
    assert.equal(source.includes(current), true)
  }
})

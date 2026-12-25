import { expect, it } from 'vitest'
import { view } from './view'

it.each([
  ['loading', false, 'splash'],
  ['loading', true, 'app'],
  ['none', false, 'login'],
  ['none', true, 'app'],
  ['active', false, 'app'],
  ['active', true, 'app'],
] as const)('Sitzung %s, bekanntes Gerät %s → %s', (session, known, expected) => {
  expect(view(session, known)).toBe(expected)
})

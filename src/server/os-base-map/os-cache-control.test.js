import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeDate } from '../../test-utils/fake-date.js'
import {
  oneDayCaching,
  oneHourCaching,
  upstreamOneHour,
  upstreamPublicOneHour
} from '../../test-utils/fixtures/cache-control.js'
import { osCacheControl } from './os-cache-control.js'

const notCached = 'no-store'
const almostOneHour = '3500'
const sentAt = 'Thu, 24 Dec 2026 12:00:00 GMT'
const twoHoursEarlier = 'Thu, 24 Dec 2026 10:00:00 GMT'
const oneHourEarlier = 'Thu, 24 Dec 2026 11:00:00 GMT'
const halfHourEarlier = 'Thu, 24 Dec 2026 11:30:00 GMT'
const oneHourLater = 'Thu, 24 Dec 2026 13:00:00 GMT'

describe('osCacheControl', () => {
  fakeDate()

  beforeEach(() => {
    vi.setSystemTime(Date.parse(sentAt))
  })

  it.each([
    ['no header', {}],
    ['an empty header', { 'cache-control': '' }],
    ['a shared-cache lifetime only', { 'cache-control': 's-maxage=60' }],
    ['an age with no lifetime', { age: almostOneHour }]
  ])('uses the default lifetime for %s', (_description, upstream) => {
    expect(osCacheControl(new Headers(upstream))).toBe(oneDayCaching)
  })

  it.each([
    upstreamOneHour,
    upstreamPublicOneHour,
    'Max-Age=3600',
    'max-age=3600, max-age=7200'
  ])('keeps the upstream lifetime for "%s"', (upstream) => {
    expect(osCacheControl(new Headers({ 'cache-control': upstream }))).toBe(
      oneHourCaching
    )
  })

  it.each([
    ['must-revalidate', 'private, max-age=86400, must-revalidate'],
    ['max-age=3600, must-revalidate', 'private, max-age=3600, must-revalidate']
  ])('never allows stale tiles for "%s"', (upstream, expected) => {
    expect(osCacheControl(new Headers({ 'cache-control': upstream }))).toBe(
      expected
    )
  })

  it.each([
    notCached,
    'NO-STORE',
    'no-cache',
    'no-store, max-age=3600',
    'no-cache, max-age=3600',
    'max-age=0',
    'max-age=-1',
    'max-age=abc',
    'max-age=',
    'max-age',
    'max-age = 0',
    'max-age = 3600',
    'max-age=3600=invalid',
    'max-age=3600 invalid'
  ])('does not allow caching for "%s"', (upstream) => {
    expect(osCacheControl(new Headers({ 'cache-control': upstream }))).toBe(
      notCached
    )
  })

  it.each([
    [
      'the age is taken off max-age',
      { 'cache-control': upstreamOneHour, age: almostOneHour },
      'private, max-age=100, stale-while-revalidate=604800'
    ],
    [
      'an unreadable age is ignored',
      { 'cache-control': upstreamOneHour, age: 'old' },
      oneHourCaching
    ],
    [
      'Expires sets the lifetime when there is no max-age',
      { date: sentAt, expires: oneHourLater },
      oneHourCaching
    ],
    [
      'the age is taken off Expires',
      { date: sentAt, expires: oneHourLater, age: almostOneHour },
      'private, max-age=100, stale-while-revalidate=604800'
    ],
    [
      'the time since it was sent is taken off when there is no age',
      { 'cache-control': upstreamOneHour, date: halfHourEarlier },
      'private, max-age=1800, stale-while-revalidate=604800'
    ],
    [
      'the time since it was sent is used when the age is understated',
      { 'cache-control': upstreamOneHour, date: halfHourEarlier, age: '60' },
      'private, max-age=1800, stale-while-revalidate=604800'
    ],
    [
      'a tile that expired before it reached us is not cached',
      { date: twoHoursEarlier, expires: oneHourEarlier },
      notCached
    ],
    [
      'an old must-revalidate tile is not cached',
      {
        'cache-control': 'max-age=3600, must-revalidate',
        date: twoHoursEarlier
      },
      notCached
    ],
    [
      'max-age wins over Expires',
      { 'cache-control': upstreamOneHour, date: sentAt, expires: sentAt },
      oneHourCaching
    ],
    [
      'a response older than its max-age is not cached',
      { 'cache-control': upstreamOneHour, age: '3600' },
      notCached
    ],
    [
      'a response past its Expires is not cached',
      { date: oneHourLater, expires: sentAt },
      notCached
    ],
    [
      'an unreadable Expires is not cached',
      { date: sentAt, expires: 'never' },
      notCached
    ],
    [
      'a bare number in Expires is not read as a year',
      { date: sentAt, expires: '3600' },
      notCached
    ],
    [
      'an unreadable date is not cached',
      { date: 'today', expires: oneHourLater },
      notCached
    ]
  ])('passes on only the freshness left: %s', (_rule, upstream, expected) => {
    expect(osCacheControl(new Headers(upstream))).toBe(expected)
  })

  it('measures Expires from now, in whole seconds, when upstream sends no date', () => {
    vi.setSystemTime(Date.parse(sentAt) - 500)

    expect(osCacheControl(new Headers({ expires: oneHourLater }))).toBe(
      oneHourCaching
    )
  })

  it.each([
    ['a shorter window is kept', '60', '60'],
    ['a zero window is kept', '0', '0'],
    ['an invalid window allows no stale tiles', 'soon', '0'],
    ['a longer window is cut to ours', '9999999', '604800']
  ])('limits stale tiles: %s', (_rule, upstreamWindow, expectedWindow) => {
    const headers = new Headers({
      'cache-control': `max-age=3600, stale-while-revalidate=${upstreamWindow}`
    })

    expect(osCacheControl(headers)).toBe(
      `private, max-age=3600, stale-while-revalidate=${expectedWindow}`
    )
  })
})

import { parseTourState } from '../logic'

it.each([
  null,
  '{',
  '[]',
  '{}',
  '{"status":"other"}',
  '{"status":"active"}',
  '{"status":"active","slide":0}',
  '{"status":"active","slide":7}',
  '{"status":"active","slide":1.5}',
  '{"status":"active","slide":"1"}',
])('rejects invalid state %s', (value) => {
  expect(parseTourState(value)).toBeNull()
})

it('reads valid states', () => {
  expect(parseTourState('{"status":"active","slide":6}')).toEqual({ status: 'active', slide: 6 })
  expect(parseTourState('{"status":"available"}')).toEqual({ status: 'available' })
  expect(parseTourState('{"status":"dismissed"}')).toEqual({ status: 'dismissed' })
  expect(parseTourState('{"status":"completed"}')).toEqual({ status: 'completed' })
})

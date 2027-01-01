import { render } from '@testing-library/react-native'
import NiyyatRoute from '../../../app/(tabs)/niyyat'

jest.mock('expo-router', () => ({ Redirect: jest.fn(() => null) }))
import { Redirect } from 'expo-router'

it('redirects old intentions links to the intentions side of the adhkar page', () => {
  render(<NiyyatRoute />)
  expect((Redirect as jest.Mock).mock.calls[0][0]).toEqual(
    expect.objectContaining({ href: '/adhkar?side=niyyat' }),
  )
})

import { resolveSystemPath } from '../deepLinks'

describe('resolveSystemPath', () => {
  it.each([
    ['nabd://niyyat', '/adhkar?side=niyyat'],
    ['/adhkar?side=niyyat', '/adhkar?side=niyyat'],
    ['nabd://home', '/'],
    ['/home', '/'],
    ['nabd://today/2026-11-19', '/today/2026-11-19'],
    ['nabd://today', '/today'],
    ['nabd://today/2026%2D11%2D19', '/today/2026-11-19'],
    ['/today/2026-11-19', '/today/2026-11-19'],
    ['nabd://today/not-a-day', '/today'],
    ['nabd://today/%E0%A4%A', '/today'],
    ['/today/2026-02-30', '/today'],
    ['nabd://adhkar/morning', '/adhkar/morning'],
    ['nabd://adhkar/%6Dorning', '/adhkar/morning'],
    ['nabd://adhkar/%E0%A4%A', '/adhkar'],
    ['nabd://adhkar/morning/', '/adhkar/morning'],
    ['/adhkar/morning?source=widget', '/adhkar/morning?source=widget'],
    ['/adhkar/hisn', '/adhkar/hisn'],
    ['/adhkar/hisn/132?entry=267', '/adhkar/hisn/132?entry=267'],
    ['/adhkar/hisn/133', '/adhkar/hisn'],
    ['/adhkar/hisn/0', '/adhkar/hisn'],
    ['/adhkar/hisn/1/extra', '/adhkar/hisn'],
    ['/adhkar/unknown', '/adhkar'],
    ['nabd://adhkar/', '/adhkar'],
    ['/today/2026-11-19/?source=widget', '/today/2026-11-19?source=widget'],
    ['nabd://today/2026-11-19/?source=widget', '/today/2026-11-19?source=widget'],
    ['/home/', '/'],
    ['/external/path?x=1', '/external/path?x=1'],
    ['https://example.test/path', 'https://example.test/path'],
  ])('resolves %s to %s', (path, expected) => {
    expect(resolveSystemPath(path)).toBe(expected)
  })
})

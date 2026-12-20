type WindowsCmakePlugin = {
  addWindowsCmakeBlock: (source: string) => string
}

const plugin = require('../withNabdWindowsCmake.cjs') as WindowsCmakePlugin

const SETTINGS_GRADLE = `rootProject.name = 'nabd'\n\ninclude ':app'\n`

describe('withNabdWindowsCmake', () => {
  it('pins CMake 3.31.6 for Android modules only on Windows', () => {
    const result = plugin.addWindowsCmakeBlock(SETTINGS_GRADLE)

    expect(result.startsWith(SETTINGS_GRADLE.trimEnd())).toBe(true)
    expect(result).toContain('System.getProperty("os.name").toLowerCase().contains("windows")')
    expect(result).toContain('android.externalNativeBuild.cmake.version = "3.31.6"')
  })

  it('adds the block once when prebuild runs again', () => {
    const once = plugin.addWindowsCmakeBlock(SETTINGS_GRADLE)

    expect(plugin.addWindowsCmakeBlock(once)).toBe(once)
  })
})

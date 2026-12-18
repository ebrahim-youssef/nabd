const { withSettingsGradle } = require('expo/config-plugins')

const MARKER = '// nabd:windows-cmake'
const WINDOWS_CMAKE_VERSION = '3.31.6'

// The default Android CMake (3.22.1) bundles ninja 1.10, which cannot create paths longer than
// 260 characters on Windows even with long paths enabled. React Native codegen object paths pass
// that limit; ninja 1.12 in CMake 3.31 handles them. Linux CI keeps the default CMake.
// Registered from settings.gradle because the root build.gradle runs after some modules are
// configured, when AGP refuses a new CMake version.
const WINDOWS_CMAKE_BLOCK = `
${MARKER}
if (System.getProperty("os.name").toLowerCase().contains("windows")) {
    gradle.beforeProject { nabdProject ->
        ["com.android.application", "com.android.library"].each { nabdPluginId ->
            nabdProject.plugins.withId(nabdPluginId) {
                nabdProject.android.externalNativeBuild.cmake.version = "${WINDOWS_CMAKE_VERSION}"
            }
        }
    }
}
`

function addWindowsCmakeBlock(source) {
  if (source.includes(MARKER)) return source
  return `${source.trimEnd()}\n${WINDOWS_CMAKE_BLOCK}`
}

function withNabdWindowsCmake(config) {
  return withSettingsGradle(config, (gradleConfig) => {
    if (gradleConfig.modResults.language !== 'groovy') {
      throw new Error(
        `withNabdWindowsCmake expects a Groovy settings.gradle, got ${gradleConfig.modResults.language}`,
      )
    }
    gradleConfig.modResults.contents = addWindowsCmakeBlock(gradleConfig.modResults.contents)
    return gradleConfig
  })
}

module.exports = withNabdWindowsCmake
module.exports.addWindowsCmakeBlock = addWindowsCmakeBlock

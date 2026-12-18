const fs = require('fs')
const path = require('path')
const { withDangerousMod } = require('expo/config-plugins')

const MARKER = '# nabd:proguard-rules'

// Room creates the generated *_Impl database (WorkManager's WorkDatabase_Impl included) by
// reflection through its no-arg constructor. WorkManager ships `-keep class * extends RoomDatabase`
// without members, and R8 full mode (the AGP 9 default) no longer keeps the default constructor
// from such a rule, so the release app crashed at start with InstantiationException.
const NABD_PROGUARD_RULES = `
${MARKER}
-keep class * extends androidx.room.RoomDatabase { <init>(); }
`

function addNabdProguardRules(source) {
  if (source.includes(MARKER)) return source
  return `${source.trimEnd()}\n${NABD_PROGUARD_RULES}`
}

function withNabdProguardRules(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const rulesPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro',
      )
      const source = fs.existsSync(rulesPath) ? fs.readFileSync(rulesPath, 'utf8') : ''
      fs.writeFileSync(rulesPath, addNabdProguardRules(source))
      return modConfig
    },
  ])
}

module.exports = withNabdProguardRules
module.exports.addNabdProguardRules = addNabdProguardRules

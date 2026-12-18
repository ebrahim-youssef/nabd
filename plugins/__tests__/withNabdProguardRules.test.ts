type ProguardRulesPlugin = {
  addNabdProguardRules: (source: string) => string
}

const plugin = require('../withNabdProguardRules.cjs') as ProguardRulesPlugin

const TEMPLATE_RULES = `# react-native-reanimated\n-keep class com.swmansion.reanimated.** { *; }\n`

describe('withNabdProguardRules', () => {
  it('keeps the no-arg constructor of every Room database for reflective creation', () => {
    const result = plugin.addNabdProguardRules(TEMPLATE_RULES)

    expect(result.startsWith(TEMPLATE_RULES.trimEnd())).toBe(true)
    expect(result).toContain('-keep class * extends androidx.room.RoomDatabase { <init>(); }')
  })

  it('adds the rules once when prebuild runs again', () => {
    const once = plugin.addNabdProguardRules(TEMPLATE_RULES)

    expect(plugin.addNabdProguardRules(once)).toBe(once)
  })
})

// Deterministic display formatting shared across features (importable by logic.ts).

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']

// Every number nabd shows is Arabic-Indic (DESIGN_SYSTEM.md "One identity").
export function toArabicIndic(value: number | string): string {
  return String(value)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? ARABIC_INDIC_DIGITS[Number(ch)] : ch))
    .join('')
}

const RIGHT_TO_LEFT_MARK = '\u200F'

// Without the mark, text layout treats "1/562" as one number and shows the page before the volume.
export function formatHadithSource(source: string): string {
  return toArabicIndic(source.replace(/(\d)\s*\/\s*(?=\d)/g, `$1/${RIGHT_TO_LEFT_MARK}`))
}

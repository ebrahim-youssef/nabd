export function splitHisnText(text: string): ({ text: string } | { note: number })[] {
  return text
    .split(/\[\^(\d+)\]/g)
    .map((part, index) => (index % 2 === 0 ? { text: part } : { note: Number(part) }))
}

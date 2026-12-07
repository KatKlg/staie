// Unicode gives tone variants the base short name followed by one or two
// tones. Mixed-tone sequences can use different code points from their base.
const toneName = '(?:medium-light|medium-dark|light|medium|dark) skin tone'
const toneSuffix = new RegExp(`(?:, |: )${toneName}(?:, ${toneName})*$`)
const mixedPersonNames = new Map([
  ['kiss: person, person', 'kiss'],
  ['couple with heart: person, person', 'couple with heart'],
])

export function groupEmojiTones(catalog) {
  return catalog.map(([label, entries]) => {
    const bases = new Map()
    const variants = []
    for (const [emoji, name] of entries) {
      const baseName = name.replace(toneSuffix, '')
      if (baseName === name) {
        bases.set(name, { emoji, name, tones: [] })
      } else {
        variants.push({ emoji, name, baseName })
      }
    }

    for (const { emoji, name, baseName } of variants) {
      const base = bases.get(mixedPersonNames.get(baseName) || baseName)
      if (base) base.tones.push({ emoji, name })
      else bases.set(name, { emoji, name, tones: [] })
    }

    return [label, [...bases.values()]]
  })
}

// Emoji 18.0 additions whose artwork may not be available in the system font.
// PNGs are published in public/emoji18 under public/license-noto-emoji-art.txt.
const emoji18Artwork = new Set([
  '1faeb', '1faf9', '1faf9_1f3fb', '1faf9_1f3fc', '1faf9_1f3fd', '1faf9_1f3fe', '1faf9_1f3ff',
  '1fafa', '1fafa_1f3fb', '1fafa_1f3fc', '1fafa_1f3fd', '1fafa_1f3fe', '1fafa_1f3ff',
  '1facc', '1fadd', '1f6d9', '1fa8b', '1fa8c', '1fa8d',
])

export default function EmojiGlyph({ emoji }) {
  const key = Array.from(emoji, (character) => character.codePointAt(0).toString(16)).join('_')
  if (!emoji18Artwork.has(key)) return emoji

  return (
    <img
      alt={emoji}
      src={`${import.meta.env.BASE_URL}emoji18/${key}.png`}
      draggable={false}
      className="inline-block h-[1em] w-[1em] align-[-0.1em]"
    />
  )
}

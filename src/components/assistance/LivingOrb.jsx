// Bridge the validated opportunity and the Astral Nebula element. The
// assistance controller remains responsible for all interaction and AI.
import { useLayoutEffect, useRef } from 'react'
import { paths } from './assistanceIcons'
import './StaieOrb'
import './assistance.css'

export function AssistanceIcon({ name = 'sparkle' }) {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name] || paths.sparkle} />
    </svg>
  )
}

// Canvas converts the theme's CSS colours (including oklch mixes) to the
// renderer's six-digit sRGB input once per opportunity or theme change.
function orbColour(element) {
  const swatch = document.createElement('canvas')
  swatch.width = swatch.height = 1
  const paint = swatch.getContext('2d')
  paint.fillStyle = getComputedStyle(element).color
  paint.fillRect(0, 0, 1, 1)
  const [r, g, b] = paint.getImageData(0, 0, 1, 1).data
  return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('')
}

const rendererIcons = { sparkle: 'sparkles', cup: 'coffee' }

export default function LivingOrb({ idea, expanded, onClick, panelId }) {
  const ref = useRef(null)
  const previous = useRef()
  const { semanticId, label, icon, colour } = idea || {}
  useLayoutEffect(() => {
    const orb = ref.current
    orb.addEventListener('opportunity-open', onClick)
    return () => orb.removeEventListener('opportunity-open', onClick)
  }, [onClick])

  useLayoutEffect(() => {
    const orb = ref.current
    const changed = previous.current && previous.current !== semanticId
    previous.current = semanticId
    if (!semanticId) {
      orb.removeAttribute('active')
      return
    }
    const applyTheme = () => orb.setAttribute('color', orbColour(orb))
    applyTheme()
    orb.setAttribute('active', '')
    if (changed) orb.replay()
    const theme = new MutationObserver(applyTheme)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => theme.disconnect()
  }, [semanticId, colour])

  return (
    <staie-orb class="living-orb" ref={ref} label={label} icon={rendererIcons[icon] || icon}
      data-colour={colour} aria-expanded={String(expanded)} aria-controls={expanded ? panelId : undefined}>
      {label && !expanded && <span className="orb-label text-[12px]">{label}</span>}
    </staie-orb>
  )
}


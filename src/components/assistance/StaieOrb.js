// Astral Nebula custom element. The label shares the canvas button so
// mouse, touch and keyboard always open the same opportunity exactly once.
import { AstralNebulaRenderer } from './staie-astral-nebula-final'
import styles from './StaieOrb.css?inline'

const fadeSeconds = 0.38

class StaieOrb extends HTMLElement {
  static observedAttributes = ['active', 'color', 'icon', 'label', 'aria-expanded', 'aria-controls']

  constructor() {
    super()
    const root = this.attachShadow({ mode: 'open', delegatesFocus: true })
    root.innerHTML = '<style></style><button type="button"><slot></slot><span class="symbol"><canvas aria-hidden="true"></canvas></span></button>'
    root.querySelector('style').textContent = styles
    this.button = root.querySelector('button')
    const canvas = root.querySelector('canvas')
    canvas.width = canvas.height = 420
    this.renderer = new AstralNebulaRenderer(canvas)
    this.frame = 0
    this.age = -1
    this.restAge = 0
    this.tick = this.tick.bind(this)
    this.button.addEventListener('click', () => this.dispatchEvent(new CustomEvent('opportunity-open', {
      bubbles: true, composed: true,
      detail: { active: this.hasAttribute('active'), label: this.getAttribute('label') || '' },
    })))
  }

  connectedCallback() {
    this.sync()
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.wasActive = false
    this.age = -1
  }

  attributeChangedCallback() {
    if (this.isConnected) this.sync()
  }

  // MARK: - State changes and accessible controls
  sync() {
    const active = this.hasAttribute('active')
    this.button.setAttribute('aria-label', active ? this.getAttribute('label') || 'Conversation opportunity' : 'Chat assistance')
    this.button.setAttribute('aria-expanded', this.getAttribute('aria-expanded') || 'false')
    const panel = document.getElementById(this.getAttribute('aria-controls'))
    if ('ariaControlsElements' in this.button) this.button.ariaControlsElements = panel ? [panel] : []
    // Attribute removals can precede deactivation in the same React commit.
    // Preserve the outgoing glyph and tint for the entire fade.
    if (active && this.hasAttribute('icon')) this.renderer.configure(this.getAttribute('color'), this.getAttribute('icon'))
    if (active !== this.wasActive) {
      if (active) this.age = 0
      this.restAge = 0
      this.wasActive = active
    }
    if (!active && this.age < 0) {
      this.drawIdle()
    } else if (!this.frame) {
      this.previous = performance.now()
      this.frame = requestAnimationFrame(this.tick)
    }
  }

  // SVG images decode asynchronously. Redraw once when ready without
  // leaving an animation loop running at rest.
  drawIdle() {
    this.age = -1
    this.renderer.draw(this.age, false)
    for (const image of this.renderer.images.values()) {
      if (!image.complete && !image.onload) image.onload = () => {
        if (this.isConnected && !this.frame) this.renderer.draw(this.age, this.wasActive)
      }
    }
  }

  replay() {
    if (!this.hasAttribute('active')) this.setAttribute('active', '')
    this.age = this.restAge = 0
    this.sync()
  }

  // MARK: - Original Astral Nebula timing and dissolve
  tick(now) {
    this.frame = 0
    if (!this.isConnected) return
    const dt = Math.max(0, Math.min(0.05, (now - this.previous) / 1000))
    this.previous = now
    if (this.wasActive) {
      this.age += dt
      this.renderer.draw(this.age, true)
    } else if (this.age >= 0 && this.restAge < fadeSeconds) {
      this.restAge += dt
      const progress = Math.min(1, this.restAge / fadeSeconds)
      this.renderer.draw(this.age, true, 1 - progress * progress * (3 - 2 * progress))
    } else {
      this.drawIdle()
      return
    }
    this.frame = requestAnimationFrame(this.tick)
  }
}

if (!customElements.get('staie-orb')) customElements.define('staie-orb', StaieOrb)

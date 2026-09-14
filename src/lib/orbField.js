export function startOrbPhysics(orbField) {
  if (!orbField) return () => {}

  const nodes = Array.from(orbField.querySelectorAll('.orb'))
  if (nodes.length < 3) return () => {}

  const state = nodes.map((el, i) => ({
    el,
    x: 0,
    y: 0,
    vx: [38, -44, 34, -30][i % 4],
    vy: [28, -32, -40, 36][i % 4],
    phase: [0.8, 2.6, 4.2, 5.4][i % 4],
  }))
  const bounds = { width: 0, height: 0 }
  let seeded = false
  let lastTime = performance.now()
  let rafId = 0

  function updateBounds({ preserveRatio = false } = {}) {
    const previousWidth = bounds.width
    const previousHeight = bounds.height
    const previousCenters = state.map((orb) => ({
      x: orb.x + (orb.radius || 0),
      y: orb.y + (orb.radius || 0),
    }))
    const rect = orbField.getBoundingClientRect()
    bounds.width = rect.width
    bounds.height = rect.height

    for (const orb of state) {
      orb.size = orb.el.offsetWidth
      orb.radius = orb.size / 2
    }

    if (!seeded && bounds.width > 0 && bounds.height > 0) {
      const spots = [
        [0.18, 0.14],
        [0.56, 0.28],
        [0.26, 0.55],
        [0.58, 0.58],
      ]
      for (const [index, orb] of state.entries()) {
        const [fx, fy] = spots[index % spots.length]
        orb.x = Math.max(0, bounds.width * fx)
        orb.y = Math.max(0, bounds.height * fy)
      }
      seeded = true
    }

    if (preserveRatio && previousWidth > 0 && previousWidth !== bounds.width) {
      for (const [index, orb] of state.entries()) {
        orb.x = (previousCenters[index].x / previousWidth) * bounds.width - orb.radius
      }
    }

    if (preserveRatio && previousHeight > 0 && previousHeight !== bounds.height) {
      for (const [index, orb] of state.entries()) {
        orb.y = (previousCenters[index].y / previousHeight) * bounds.height - orb.radius
      }
    }

    for (const orb of state) {
      orb.x = Math.min(Math.max(0, orb.x), Math.max(0, bounds.width - orb.size))
      orb.y = Math.min(Math.max(0, orb.y), Math.max(0, bounds.height - orb.size))
    }
  }

  function limitSpeed(orb) {
    const speed = Math.hypot(orb.vx, orb.vy)
    if (speed === 0) return

    const target = Math.min(65, Math.max(24, speed))
    orb.vx = (orb.vx / speed) * target
    orb.vy = (orb.vy / speed) * target
  }

  function bounceBounds(orb) {
    const maxX = Math.max(0, bounds.width - orb.size)
    const maxY = Math.max(0, bounds.height - orb.size)

    if (orb.x <= 0) {
      orb.x = 0
      orb.vx = Math.abs(orb.vx)
    } else if (orb.x >= maxX) {
      orb.x = maxX
      orb.vx = -Math.abs(orb.vx)
    }

    if (orb.y <= 0) {
      orb.y = 0
      orb.vy = Math.abs(orb.vy)
    } else if (orb.y >= maxY) {
      orb.y = maxY
      orb.vy = -Math.abs(orb.vy)
    }
  }

  function collideOrbs(a, b) {
    const ax = a.x + a.radius
    const ay = a.y + a.radius
    const bx = b.x + b.radius
    const by = b.y + b.radius
    const dx = bx - ax
    const dy = by - ay
    const distance = Math.hypot(dx, dy) || 1
    const minimumDistance = a.radius + b.radius

    if (distance >= minimumDistance) return

    const nx = dx / distance
    const ny = dy / distance
    const overlap = (minimumDistance - distance) / 2

    a.x -= nx * overlap
    a.y -= ny * overlap
    b.x += nx * overlap
    b.y += ny * overlap

    const aNormal = a.vx * nx + a.vy * ny
    const bNormal = b.vx * nx + b.vy * ny
    const closingSpeed = aNormal - bNormal

    if (closingSpeed <= 0) return

    const impulse = closingSpeed * 0.98
    a.vx -= impulse * nx
    a.vy -= impulse * ny
    b.vx += impulse * nx
    b.vy += impulse * ny
  }

  function render(now) {
    rafId = requestAnimationFrame(render)

    if (document.hidden) {
      lastTime = now
      return
    }

    const dt = Math.min(0.04, (now - lastTime) / 1000)
    lastTime = now

    for (const orb of state) {
      orb.vx += Math.sin(now * 0.0008 + orb.phase) * 10 * dt
      orb.vy += Math.cos(now * 0.0007 + orb.phase) * 10 * dt
      // weak pull toward the viewport center so the glow lingers where panels sit
      orb.vx += (bounds.width * 0.4 - orb.x) * 0.02 * dt
      orb.vy += (bounds.height * 0.42 - orb.y) * 0.02 * dt
      limitSpeed(orb)
      orb.x += orb.vx * dt
      orb.y += orb.vy * dt
      bounceBounds(orb)
    }

    for (let a = 0; a < state.length; a += 1) {
      for (let b = a + 1; b < state.length; b += 1) {
        collideOrbs(state[a], state[b])
      }
    }

    for (const orb of state) {
      bounceBounds(orb)
      orb.el.style.transform = `translate3d(${Math.round(orb.x)}px, ${Math.round(orb.y)}px, 0)`
    }
  }

  updateBounds()
  const onResize = () => updateBounds({ preserveRatio: true })
  window.addEventListener('resize', onResize)

  let resizeObserver = null
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => updateBounds({ preserveRatio: true }))
    resizeObserver.observe(orbField)
  }

  rafId = requestAnimationFrame(render)

  return () => {
    cancelAnimationFrame(rafId)
    window.removeEventListener('resize', onResize)
    if (resizeObserver) resizeObserver.disconnect()
  }
}

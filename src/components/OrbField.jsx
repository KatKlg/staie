import { useEffect, useRef } from 'react'
import { startOrbPhysics } from '../lib/orbField'

export default function OrbField() {
  const fieldRef = useRef(null)

  useEffect(() => {
    if (!fieldRef.current) return
    return startOrbPhysics(fieldRef.current)
  }, [])

  return (
    <div className="orb-field" ref={fieldRef} aria-hidden="true">
      <span className="orb orb-one"><span className="orb-core" /></span>
      <span className="orb orb-two"><span className="orb-core" /></span>
      <span className="orb orb-three"><span className="orb-core" /></span>
      <span className="orb orb-four"><span className="orb-core" /></span>
    </div>
  )
}

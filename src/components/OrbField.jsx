// Ambient drifting orbs. Movement is pure CSS (see .orb-* in index.css):
// rAF-driven physics froze inside some Android WebViews, so there is no
// JavaScript here on purpose.
export default function OrbField() {
  return (
    <div className="orb-field" aria-hidden="true">
      <span className="orb orb-one"><span className="orb-core" /></span>
      <span className="orb orb-two"><span className="orb-core" /></span>
      <span className="orb orb-three"><span className="orb-core" /></span>
      <span className="orb orb-four"><span className="orb-core" /></span>
    </div>
  )
}

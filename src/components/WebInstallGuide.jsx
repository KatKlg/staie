import { useEffect, useRef } from 'react'

export default function WebInstallGuide() {
  const dialog = useRef(null)
  useEffect(() => {
    const node = dialog.current
    function open() {
      if (location.hash !== '#install') return
      history.replaceState(history.state, '', location.pathname + location.search)
      if (!navigator.standalone && !matchMedia('(display-mode: standalone)').matches) node.showModal()
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])

  return (
    <dialog ref={dialog} aria-labelledby="install-title" data-no-swipe
      className="m-auto w-[min(340px,90vw)] glass-card-strong rounded-[var(--radius-lg)] app-shadow-xl p-5 backdrop:bg-black/40 backdrop:backdrop-blur-sm">
      <img src="/assets/staie-192.png" width="56" height="56" alt="staie" className="mx-auto rounded-2xl" />
      <h2 id="install-title" className="my-4 text-center text-lg font-semibold app-text-primary">Add staie to your iPhone</h2>
      <ol className="list-decimal pl-5 text-sm app-text-secondary space-y-3">
        <li>Open this page in <strong>Safari</strong> on your iPhone.</li>
        <li>Tap <strong>Share</strong> <svg aria-hidden="true" className="inline-block align-text-bottom" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15V2m-5 5 5-5 5 5M7 10H4v12h16V10h-3"/>
        </svg> and choose <strong>Add to Home Screen</strong>.</li>
        <li>Leave <strong>Open as Web App</strong> on if shown, then tap <strong>Add</strong>.</li>
      </ol>
      <button type="button" className="mt-5 w-full min-h-[44px] rounded-full app-accent-bg text-sm font-semibold press-scale"
        onClick={() => dialog.current.close()}>Got it</button>
    </dialog>
  )
}

const shapes = {
  home: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/></>,
  music: <path d="M12 22c-4.1 0-7-2.7-7-6.3C5 12 8.5 9.5 9 5c2.6 1.4 3.9 3.5 4 5.7 1.5-1.6 2.4-3.6 2-6.7 3.1 3.5 5 7.5 5 11 0 4-3.4 7-8 7Zm0 0c-1.9 0-3.1-1.3-3.1-3 0-1.9 1.6-3 3.1-4.7 1.6 1.7 3.1 2.8 3.1 4.7 0 1.7-1.2 3-3.1 3Z"/>,
  life: <><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h4v4H8zM15 8h2m-2 4h2m-9 4h9"/></>,
  photos: <><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 4-4 3 3 4-5 5 6"/></>,
  thoughts: <><path d="M20 10.5c0-3.3-3.6-6-8-6s-8 2.7-8 6c0 3.2 3.6 6 8 6h1.7l3.8 2.3-.9-3.4c2.1-1.1 3.4-2.8 3.4-4.9Z"/><path d="M8.5 10.5h.02m3.48 0h.02m3.48 0h.02"/></>,
  rants: <><path d="M16 7c.5-1.6 1.8-2.8 4-3M15.9 7.1c-2.4-.9-4.7.7-5.8 3.2C8.4 14 6 17 3 18c5.8 3.3 13-1.2 15.6-6.6.9-1.9-.5-3.8-2.7-4.3Z"/><path d="M12.5 8.2c.4 2.4 2.8 3.8 5.4 3.5"/></>,
  deep: <><path d="M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></>,
  question: <><circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 1 1 3.5 2.7c-.8.3-.8.8-.8 1.6m0 2.8h.02"/></>,
  teachMe: <><path d="M3 5.5c3-.9 6-.6 9 1.2v13c-3-1.8-6-2.1-9-1.2zM21 5.5c-3-.9-6-.6-9 1.2v13c3-1.8 6-2.1 9-1.2z"/><path d="M6 9.5c1-.1 2 .1 3 .6m6 0c1-.5 2-.7 3-.6"/></>,
  passball: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M6 5.3c5 4 5 9.4 0 13.4m12-13.4c-5 4-5 9.4 0 13.4"/></>,
  prompt: <><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 8h.02M16 8h.02M12 12h.02M8 16h.02M16 16h.02"/></>,
  capsule: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  exchange: <><path d="m3 9 4-5h10l4 5-9 11L3 9Z"/><path d="M3 9h18M9 9l3 11 3-11m-6 0 3-5 3 5"/></>,
  silly: <><path d="M10 3c0 5-2 7-7 7 5 0 7 2 7 7 0-5 2-7 7-7-5 0-7-2-7-7Zm8 11v7m-3.5-3.5h7"/></>,
  twoTruths: <><path d="M4 5h16v10H9l-5 4z"/><path d="m8 10 2 2 3-4m3 4h.02"/></>,
  answers: <><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5h6"/></>,
  previous: <path d="m14 6-6 6 6 6"/>,
  next: <path d="m10 6 6 6-6 6"/>,
}

export default function ActivitySymbol({ name, className }) {
  return (
    <svg aria-hidden="true" className={className} width="24" height="24" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      {shapes[name] || shapes.thoughts}
    </svg>
  )
}

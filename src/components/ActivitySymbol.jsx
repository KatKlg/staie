const shapes = {
  home: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/></>,
  music: <path d="M12 22c-4.1 0-7-2.7-7-6.3C5 12 8.5 9.5 9 5c2.6 1.4 3.9 3.5 4 5.7 1.5-1.6 2.4-3.6 2-6.7 3.1 3.5 5 7.5 5 11 0 4-3.4 7-8 7Zm0 0c-1.9 0-3.1-1.3-3.1-3 0-1.9 1.6-3 3.1-4.7 1.6 1.7 3.1 2.8 3.1 4.7 0 1.7-1.2 3-3.1 3Z"/>,
  life: <><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h4v4H8zM15 8h2m-2 4h2m-9 4h9"/></>,
  photos: <><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 4-4 3 3 4-5 5 6"/></>,
  thoughts: <><path d="M20 10.5c0-3.3-3.6-6-8-6s-8 2.7-8 6c0 3.2 3.6 6 8 6h1.7l3.8 2.3-.9-3.4c2.1-1.1 3.4-2.8 3.4-4.9Z"/><path d="M8.5 10.5h.02m3.48 0h.02m3.48 0h.02"/></>,
  rants: <><path d="M16 7c.5-1.6 1.8-2.8 4-3M15.9 7.1c-2.4-.9-4.7.7-5.8 3.2C8.4 14 6 17 3 18c5.8 3.3 13-1.2 15.6-6.6.9-1.9-.5-3.8-2.7-4.3Z"/><path d="M12.5 8.2c.4 2.4 2.8 3.8 5.4 3.5"/></>,
  deep: <><path d="M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></>,
  question: <path fill="currentColor" stroke="none" fillRule="evenodd" d="M12 2.8c5.4 0 9.5 3.5 9.5 8.3 0 4.7-4.1 8.2-9.5 8.2-.9 0-1.6-.1-2.4-.2l-4.7 2.1.8-4.5a7.6 7.6 0 0 1-3.2-5.6c0-4.8 4.1-8.3 9.5-8.3Zm-.3 11.6a1.05 1.05 0 1 0 0 2.1 1.05 1.05 0 0 0 0-2.1Zm.5-8.3c-1.8 0-3.1 1-3.3 2.5a.8.8 0 0 0 1.6.2c.1-.7.8-1.2 1.7-1.2 1 0 1.7.5 1.7 1.2 0 .6-.4.9-1.3 1.5-1.2.7-1.8 1.4-1.8 2.6a.8.8 0 0 0 1.6 0c0-.5.3-.8 1.1-1.3 1.2-.7 2-1.4 2-2.8 0-1.6-1.4-2.7-3.3-2.7Z"/>,
  teachMe: <><circle cx="12" cy="12" r="6.6" fill="currentColor" fillOpacity=".38"/><path d="M10 5.7c-1 2.4-.2 4.4 1.9 5.3 1.6.7 2.2 2.6.9 4.7l-1.5 2.6M17.9 9.5l-3.8-.5-2.7-2.8" strokeWidth="1.3"/><ellipse cx="12" cy="12" rx="10.8" ry="3.5" transform="rotate(-27 12 12)" strokeWidth="1.55"/></>,
  passball: <><path d="M2 9h6M2 14h5m-4 4h6" strokeWidth="1.45"/><path fill="currentColor" stroke="none" fillRule="evenodd" d="M14.4 4.1c1.7 0 3.3.6 4.6 1.6a8 8 0 0 0-3.3 4.5l-2.8-1.5a8.3 8.3 0 0 0-.1-4.4l1.6-.2ZM11.5 4.7c.4 1.2.4 2.3.2 3.3L8.9 6.5a7.4 7.4 0 0 1 2.6-1.8ZM8.1 7.5l3.2 1.7a6.8 6.8 0 0 1-4.3 4 7.5 7.5 0 0 1 1.1-5.7Zm-.8 6.9a8 8 0 0 0 5.1-4.6l2.9 1.6a8.3 8.3 0 0 0 1.4 7 7.5 7.5 0 0 1-9.4-4Zm10.8 3.4a7 7 0 0 1-1.6-5.8l4.6 2.5a7.4 7.4 0 0 1-3 3.3Zm3.5-4.5-4.8-2.6a6.8 6.8 0 0 1 3.1-4.1 7.4 7.4 0 0 1 1.7 6.7Z"/></>,
  prompt: <><path d="m4 8.4 8-4.6 8 4.6v8.5l-8 4.6-8-4.6z" fill="currentColor" fillOpacity=".26"/><path d="m4 8.4 8 4.6 8-4.6m-8 4.6v8.5M10 8.3h.02m3.98 0h.02M7.8 13.5h.02m8.8 1.3h.02m1.7-2.9h.02"/></>,
  capsule: <><path d="M7 3.5h10M7 20.5h10M8 3.5v3.2c0 2.2 1.1 3.2 4 5.3-2.9 2.1-4 3.1-4 5.3v3.2m8-17v3.2c0 2.2-1.1 3.2-4 5.3 2.9 2.1 4 3.1 4 5.3v3.2"/><path d="m9 18.8 3-3.1 3 3.1Z" fill="currentColor" stroke="none"/><path d="m9.7 7.6 2.3 2.1 2.3-2.1Z" fill="currentColor" fillOpacity=".53" stroke="none"/></>,
  exchange: <><path d="m2.8 9 4.6-5h9.2l4.6 5-9.2 11Z" fill="currentColor" fillOpacity=".33"/><path d="M2.8 9h18.4M8 9l4 11 4-11M8 9l4-5 4 5" strokeWidth="1.25"/><path d="m12 4 4 5h-8Z" fill="currentColor" stroke="none"/></>,
  silly: <path fill="currentColor" stroke="none" d="M9.6 2.5c.6 5.1 2.3 6.8 7.4 7.5-5.1.7-6.8 2.4-7.4 7.5C9 12.4 7.2 10.7 2 10c5.2-.7 7-2.4 7.6-7.5ZM18 12.8c.4 3.1 1.6 4.3 4.7 4.7-3.1.4-4.3 1.6-4.7 4.7-.4-3.1-1.6-4.3-4.7-4.7 3.1-.4 4.3-1.6 4.7-4.7ZM19 2l.6 2.2L22 5l-2.4.7L19 8l-.6-2.3L16 5l2.4-.8Z"/>,
  twoTruths: <><path d="m4.5 6.5 6.1-2.1a1.8 1.8 0 0 1 2.3 1.1l3 8.7a1.8 1.8 0 0 1-1.1 2.3l-6.1 2.1a1.8 1.8 0 0 1-2.3-1.1l-3-8.7a1.8 1.8 0 0 1 1.1-2.3Z" fill="currentColor" fillOpacity=".22"/><rect x="12" y="7.5" width="8" height="12.2" rx="1.6" fill="currentColor" fillOpacity=".47"/><path d="m14.1 13.4 1.3 1.3 2.2-2.4M6.5 10.1l2.6 1.1m-.7-1.8-1.2 2.5" strokeWidth="1.45"/></>,
  answers: <><path d="M5 4h12a2 2 0 0 1 2 2v12.5a1.5 1.5 0 0 1-1.5 1.5H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1Z" fill="currentColor" fillOpacity=".24"/><path d="M4 16h12a2 2 0 0 1 2 2v2M8 8h7m-7 4h5m2-8v4l2-1 2 1" strokeWidth="1.5"/></>,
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

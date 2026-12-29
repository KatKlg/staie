// Only IDs and version counts are retained for dismissals. Drafts and results stay in memory.
export const timing = { incoming: 950, sent: 1800, draft: 2600, pause: 45000, cooldown: 5000, expiry: 180000 }

// A pause in a mutual exchange can be a useful moment even when the last
// message is short. Only the model judges whether an opening is welcome.
function exchanging(turns, now) {
  const recent = turns.slice(-6).filter(t => now - Date.parse(t.createdAt) < 20 * 60000 && t.text?.trim())
  return recent.length >= 4 && recent.filter((turn, i) => i && turn.user !== recent[i - 1].user).length >= 2
}

export function triggerFor({ head, turns = [], uid, draft, settings, evaluated, paused, now = Date.now() }) {
  if (!settings?.proactive || (settings.effective && !settings.effective.automatic)) return null
  if (draft.trim()) return settings.drafts && !evaluated ? 'draft' : null
  if (!head || now - Date.parse(head.createdAt) > 86400000) return null
  if (head.user===uid) {
    // A reply may resolve just one part of a turn. Coalesce on the newest
    // canonical revision. A02 never waits on these visibility hints.
    return settings.everyday && !evaluated && turns.slice(-14).some(t=>t.user!==uid) ? 'sent' : null
  }
  if (!evaluated) return 'incoming'
  if (!paused && now - Date.parse(head.createdAt) < 600000 &&
    (head.text?.trim().length > 32 || exchanging(turns, now))) return 'pause'
  return null
}

export function dismissal(scope, head, write = false) {
  if (!head) return false
  const key = 'staie-orb-' + JSON.stringify(scope)
  const value = JSON.stringify([head.id, head.versions?.length || 0])
  try {
    if (write) localStorage.setItem(key, value)
    return localStorage.getItem(key) === value
  } catch {
    return false
  }
}

// Only build the payload once the debounce has elapsed. Never serialize a whole
// turn, settings record or disabled draft, including during explicit refinement.
export function assistanceInput({ contactUid, threadId, head, focusId, draft, settings, mode, operation = 'guide', idea, instruction, previous, original }) {
  const { wording, trail, ...selected } = idea || {}
  const authority = settings.generation ? { version:1,generation:settings.generation,controlRevision:settings.scopeRevision } : {}
  const goalOnly = settings.everyday && !head && (operation==='guide' || (idea && !idea.standalone)) && (instruction || original)
  if (settings.effective && ['manual','refine'].includes(mode) && (!settings.effective.conversation || (!head && !goalOnly))) {
    if (!settings.effective.own || (!instruction && !original) || !['wording','personalize','rewrite'].includes(operation)) return null
    return { ...authority,contactUid,own:true,mode,operation,language:settings.language,instruction,
      ...(mode === 'refine' ? { original,selected,previous:previous || wording } : {}) }
  }
  const another = mode === 'refine' && operation === 'rewrite'
  return {
    ...authority,contactUid,
    threadId: head ? String(threadId) : null,
    headId: head ? String(head.id) : null,
    revision: head?.authority?.revision ?? head?.versions?.length ?? 0,
    focusId: focusId == null ? null : String(focusId), mode, operation,
    ...(!goalOnly && settings.drafts && draft.trim() ? { draft: draft.trim().slice(0, 1600) } : {}),
    ...(instruction ? { instruction } : {}),
    ...(mode === 'refine' ? { selected, original } : {}),
    // A manually edited example can change the aim. Start fresh in that case.
    ...(another && trail && (!previous || previous === wording) ? { trail } : {}),
    ...(['rewrite', 'personalize'].includes(operation) ? { previous: previous || wording } : {}),
  }
}

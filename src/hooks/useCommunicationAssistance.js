// Coordinates one mounted conversation. The caller keys this hook by account,
// link and thread so a late model response cannot cross a workspace boundary.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useOpportunityPresentation } from './useOpportunityPresentation'
import { requestOpportunity, saveAssistance, watchAssistance } from '../lib/communicationAssistance'
import { earlierReferences } from '../lib/assistanceRecall'
import { mayEvaluate, recentIdeas, rememberIdea, repeatedIdea } from '../lib/assistanceHistory'
import { assistanceInput, dismissal, timing, triggerFor } from '../lib/assistanceTiming'

export function useCommunicationAssistance({ owner, threadId, spaceId, turns, history = turns, draft, replyId, partnerTyping, enabled, anchor, privateCue }) {
  const { uid, contactUid, version } = owner
  const head = turns.at(-1)
  const [settings, setSettings] = useState(null)
  const scope = [uid,contactUid,settings?.scopeRevision || version,spaceId,threadId]
  const [offline, setOffline] = useState(false)
  const [page, setPage] = useState(null)
  const [target, setTarget] = useState(null)
  // Keep the user's literal alternative out of the selected idea sent on
  // subsequent requests. Both expire together when the opportunity changes.
  const [response, setResponse] = useState(null)
  const { idea, ownWords, revision } = response || {}
  const [status, setStatus] = useState('idle')
  const [question,setQuestion] = useState('')
  const [visible, setVisible] = useState(false)
  const ticket = useRef(0)
  const pendingAction = useRef(null)
  const evidence = useRef([])
  const lastRun = useRef(0)
  const evaluated = useRef(false)
  const paused = useRef(false)
  const request = useRef(null)
  const typing = useRef(partnerTyping)
  const delivery = useRef(null)
  const coordinated = settings?.everyday
  const invalidate = useCallback(receipt=>{
    if (delivery.current!==receipt) return
    delivery.current=null
    ticket.current++
    receipt.finish()
    setResponse(null)
    setStatus('idle')
  },[])
  useOpportunityPresentation(response?.receipt,anchor,page,visible,privateCue,invalidate)
  useLayoutEffect(()=>{
    if (privateCue && delivery.current?.automatic && !page) invalidate(delivery.current)
  },[privateCue,page,response?.receipt,invalidate])
  useLayoutEffect(() => { typing.current = partnerTyping }, [partnerTyping])
  const focusId = target?.id ?? replyId ?? head?.id
  const focus = turns.find(t => t.id === focusId)
  const context = JSON.stringify([turns.slice(-14).map(t => [t.id, t.text, t.replyToId, t.authority?.revision ?? t.versions?.length]), replyId])
  const config = JSON.stringify(settings)
  const staleEvidence = evidence.current.some(record => {
    const turn = history.find(t => t.id === record.id)
    return !turn || record.text !== turn.text || record.threadId !== turn.threadId
  })

  useEffect(() => {
    if (!uid || !contactUid) return
    return watchAssistance({ uid, contactUid, version }, values => {
      setOffline(!values)
      setSettings(values)
    }, () => {
      setOffline(true)
      setSettings(null)
    })
  }, [uid, contactUid, version])

  useEffect(() => {
    const node = anchor.current
    const refresh = () => setVisible(!document.hidden && Boolean(node?.getClientRects().length))
    const observer = new ResizeObserver(refresh)
    observer.observe(node)
    document.addEventListener('visibilitychange', refresh)
    refresh()
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [anchor])

  // Firebase callable requests already in flight cannot be recalled. Invalidate
  // their results synchronously on navigation, message edits or changed consent.
  useLayoutEffect(() => {
    ticket.current++
    evidence.current = []
    setResponse(null)
    setQuestion('')
    setStatus('idle')
    evaluated.current = false
    paused.current = false
    return () => {
      ticket.current++
      delivery.current?.finish()
      delivery.current=null
    }
  }, [context, config, draft, enabled, visible, staleEvidence])

  useLayoutEffect(() => {
    pendingAction.current = null
    setPage(current => current === 'settings' || current === 'notes' ? current : null)
    setTarget(null)
  }, [context, draft, enabled, visible, staleEvidence])

  useEffect(() => {
    if (!idea || page || response?.receipt) return
    const timer = setTimeout(() => setResponse(null), timing.expiry)
    return () => clearTimeout(timer)
  }, [idea, page])

  async function run({ mode, operation = 'guide', instruction = '', selected = target, previous = '', prefs = settings }) {
    if (!prefs?.reviewed || !enabled || !visible) return
    const serial = ++ticket.current
    const current = () => serial === ticket.current
    const automatic = mode !== 'manual' && mode !== 'refine'
    const input = assistanceInput({
      contactUid, threadId, head, focusId: selected?.id ?? replyId ?? head?.id, draft, settings: prefs,
      mode, operation, idea, instruction, previous, original: selected?.instruction || '',
    })
    if (!input) {
      if (!prefs.effective?.own || instruction) setStatus('error')
      return
    }
    const selectedTurn = turns.find(turn => String(turn.id) === input.focusId)
    const prior = automatic && !prefs.everyday ? recentIdeas(scope) : null
    if (prior) input.recentSkills = prior.skills
    if (selectedTurn) input.focusRevision = selectedTurn.authority?.revision ?? selectedTurn.versions?.length ?? 0
    const sources = mode === 'refine' ? idea?.references?.filter(id => id !== input.focusId) : []
    if (!input.own && input.headId) {
      const eligible = turn => !prefs.generation || (turn?.authority?.generation === prefs.generation
        && (turn.kind !== 'voice' || prefs.effective.transcripts))
      const earlier = earlierReferences(history.filter(eligible),turns.filter(eligible),
        eligible(selectedTurn) ? selectedTurn : null,input,prior?.references)
      input.earlierIds = [...new Set([...(sources || []), ...earlier])].slice(0,4)
    }
    const sourceIds = new Set([input.focusId, ...(input.earlierIds || []), String(selectedTurn?.replyToId ?? '')])
    evidence.current = history.filter(turn => sourceIds.has(String(turn.id)))
    lastRun.current = Date.now()
    evaluated.current = true
    if (mode === 'pause' || !automatic) paused.current = true
    setStatus('loading')
    setQuestion('')
    try {
      let result = await requestOpportunity(input)
      if (current() && result.stale) {
        // A send or edit can still be in the existing debounced sync queue.
        await new Promise(resolve => setTimeout(resolve, 1200))
        if (current()) result = await requestOpportunity(input)
      }
      if (!current()) { result.receipt?.finish(); return }
      if (result.reconsider==='context-change') paused.current=true
      if (result.stale) {
        setResponse(null)
        setStatus(automatic ? 'idle' : 'stale')
        return
      }
      if (automatic && (typing.current || (!prefs.everyday && (!mayEvaluate(scope, head, mode)
        || (result.available && repeatedIdea(scope, result, input.focusId, mode)))))) {
        result.receipt?.finish()
        setStatus('idle')
        return
      }
      if (!prefs.everyday && (operation === 'guide' || operation === 'different')) rememberIdea(scope, head, result, input.focusId, mode)
      if (result.available) {
        const {receipt, ...card}=result
        if (receipt) {
          delivery.current?.finish()
          delivery.current=receipt
        }
        setResponse({
          idea: card, receipt:delivery.current, revision: serial,
          ownWords: operation === 'personalize' ? instruction : operation === 'rewrite' ? ownWords : '',
        })
      } else if (mode !== 'refine') setResponse(null)
      setQuestion(result.question || '')
      setStatus(result.available || result.question ? 'idle' : 'empty')
    } catch {
      if (!current()) return
      paused.current = true
      setStatus(automatic ? 'idle' : 'error')
    }
  }
  useLayoutEffect(() => { request.current = run })

  useEffect(() => {
    if (!visible || !enabled || partnerTyping || privateCue || page || idea || status === 'loading' ||
      (!coordinated && dismissal(scope, head))) return
    const mode = triggerFor({ head, turns, uid, draft, settings, evaluated: evaluated.current, paused: paused.current })
    if (!mode || (mode === 'pause' && replyId) || (!coordinated && !mayEvaluate(scope, head, mode))) return
    const delay = Math.max(timing[mode], lastRun.current + timing.cooldown - Date.now())
    const timer = setTimeout(() => {
      if (!document.hidden && !typing.current && anchor.current?.getClientRects().length && (coordinated || mayEvaluate(scope, head, mode))) {
        request.current({ mode, selected: null })
      }
    }, delay)
    return () => clearTimeout(timer)
  }, [visible, enabled, partnerTyping, privateCue, page, idea, status, context, config, draft, uid, anchor])

  // A swipe may arrive while the owner-only preference snapshot is loading.
  // Wait for the acknowledged choice, and drop work if the user moved on.
  useEffect(() => {
    if (page !== 'idea' || !settings?.reviewed || !pendingAction.current || !visible || !enabled) return
    const selected = pendingAction.current
    pendingAction.current = null
    if (head || selected.instruction || (settings.drafts && draft.trim())) {
      request.current({ mode: 'manual', operation: selected.operation, instruction: selected.instruction, selected })
    }
  }, [page, settings, visible, enabled, head, draft])

  function close() {
    pendingAction.current = null
    ticket.current++
    setStatus('idle')
    setPage(null)
    if (!idea) setTarget(null)
  }

  function dismiss(outcome) {
    delivery.current?.finish(outcome==='accepted'?'accepted':'declined')
    delivery.current=null
    if (!coordinated) dismissal(scope, head, true)
    evaluated.current = true
    paused.current = true
    setResponse(null)
    setTarget(null)
    close()
  }

  function openFor(turn, operation = 'guide', instruction = '') {
    delivery.current?.finish()
    delivery.current=null
    setQuestion('')
    ticket.current++
    const selected = { id: turn?.id ?? replyId ?? head?.id, operation, instruction }
    setTarget(selected)
    setResponse(null)
    setStatus('idle')
    setPage('idea')
    if (!settings?.reviewed || !enabled || !visible) pendingAction.current = selected
    else if (head || instruction || (settings.drafts && draft.trim())) {
      run({ mode: 'manual', operation, instruction, selected })
    }
  }

  function toggle() {
    if (page) close()
    else if (idea || status === 'loading') setPage('idea')
    else openFor()
  }

  function ask(operation, instruction, previous) {
    if (operation==='guide' || (operation==='wording' && instruction)) {
      const request=question && target?.instruction ? [target.instruction,instruction].join('\n') : instruction
      openFor(focus,operation,request)
    }
    else if (idea) run({ mode: 'refine', operation, instruction, previous })
    else openFor(focus, operation, instruction)
  }

  async function save(values) {
    const setup = !settings?.reviewed
    await saveAssistance(owner, values)
    if (!setup) close()
  }

  return {
    settings, offline, idea, ownWords, revision, status, question, page, focus, ask, save, openFor, toggle, close, dismiss,
    show: next => { ticket.current++; setStatus('idle'); setPage(next) },
  }
}

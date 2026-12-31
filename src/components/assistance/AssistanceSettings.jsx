// These controls write only to the current account. Sharing is a distinct grant.
import KnowledgeSettings from './KnowledgeSettings'
import { useState } from 'react'

export default function AssistanceSettings({ owner, settings, partner, focus, save }) {
  const [values, setValues] = useState(settings)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const setup = !settings.reviewed
  const change = patch => setValues(old => ({ ...old, ...patch }))
  const submit = async event => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(false)
    try { await save(values) }
    catch { setSaving(false); setError(true) }
  }
  return (
    <form className="assist-form assist-stack" onSubmit={submit}>
      <p className="assist-secondary">
        Shared chat assistance uses recent and relevant earlier messages and permitted preferences.
        Both people must allow each shared use. Only you see your ideas and refinements.
      </p>
      {values.effective && (
        <p className="assist-secondary" role="status">
          {values.effective.conversation ? 'Shared chat assistance is available.' : 'Shared chat assistance is off. You can still ask for help with words you enter yourself.'}
        </p>
      )}
      {values.choices && [
        ['own',settings.perspective?'Allow private requests in Perspective and help with my own words in Chat':'Help with just the words I enter when shared assistance is off'],
        ['conversation','Use our messages when either of us asks for help'],
        ['activities','Use shared messages for activities and weekly highlights, and invitations for requested Exchange help'],
        ['transcribe','Transcribe voice notes I send'],
        ['transcripts','Include voice transcripts in shared assistance'],
      ].map(([key,label]) => (
        <label className="assist-option" key={key}>
          <input type="checkbox" checked={values.choices[key]}
            onChange={event => change({choices:{...values.choices,[key]:event.target.checked}})} />
          {label}
        </label>
      ))}
      <label className="assist-option">
        <input type="checkbox" checked={values.proactive} onChange={e => change({ proactive: e.target.checked })} />
        Look for ideas automatically as we chat
      </label>
      <label className="assist-option">
        <input type="checkbox" checked={values.drafts} onChange={e => change({ drafts: e.target.checked, ...(!e.target.checked && values.choices && {choices:{...values.choices,draftRisk:false}}) })} />
        Include my unsent draft
      </label>
      <p className="assist-secondary">
        {values.drafts
          ? 'Your assistant receives your draft when you ask for help' + (values.proactive ? ' and after a pause in typing.' : '.')
          : 'Your unsent draft stays on your device.'}
      </p>
      {settings.knowledge && <KnowledgeSettings {...{owner,settings,partner,values,change}} />}
      {values.immediate && <fieldset className="assist-stack">
        <legend className="font-display">Private support</legend>
        <label className="assist-option">
          <input type="checkbox" checked={values.choices.risk}
            onChange={event=>change({choices:{...values.choices,risk:event.target.checked}})} />
          Check new messages for hurtful language or pressure
        </label>
        <p className="assist-secondary">
          When you both agree, AI can check new messages, edits and nearby conversation even with automatic ideas off.
          Voice transcripts require separate permission. Each person’s help stays private. Sending always stays available.
        </p>
        <label>A boundary to consider in these checks for both people
          <textarea rows={2} maxLength={400} value={values.riskBoundary || ''}
            onChange={event=>change({riskBoundary:event.target.value})} />
        </label>
        <p className="assist-secondary">Optional. This can shape help for either person. Clear and save to remove it.</p>
        <label className="assist-option">
          <input type="checkbox" disabled={!values.drafts} checked={values.drafts && values.choices.draftRisk}
            onChange={event=>change({choices:{...values.choices,draftRisk:event.target.checked}})} />
          Also check my unsent words privately after I pause typing
        </label>
        <p className="assist-secondary">Requires draft access. AI receives your draft for this check only while you type. The check is temporary and can miss things.</p>
      </fieldset>}
      <label className="assist-option">
        Assistance language
        <select className="assist-chip app-surface-secondary" value={values.language || 'en'} onChange={e => change({ language: e.target.value })}>
          <option value="en">English</option>
          <option value="el">Ελληνικά</option>
        </select>
      </label>
      <details>
        <summary>My preferences with {partner}</summary>
        <div className="assist-stack">
          <label>How I write and what kind of help I like
            <textarea rows={2} maxLength={600} value={values.voice} onChange={e => change({ voice: e.target.value })} />
          </label>
          <label>What {partner} has told me helps them
            <textarea rows={2} maxLength={600} value={values.partnerNotes} onChange={e => change({ partnerNotes: e.target.value })} />
          </label>
          <p className="assist-secondary">These two notes are private to you. Clear a note and save to remove it.</p>
          <label>What I want {partner}’s assistant to know about how to reach me
            <textarea rows={2} maxLength={600} value={values.receiving} onChange={e => change({ receiving: e.target.value })} />
          </label>
          <p className="assist-secondary">Only this last field is shared with their assistant. It may show up in their ideas. Clear it and save to stop sharing.</p>
        </div>
      </details>
      {(focus || values.situation) && (
        <details>
          <summary>Correct a specific situation</summary>
          <div className="assist-stack">
            {values.situation && values.situation.id !== String(focus?.id) && (
              <div>
                <p>{values.situation.text}</p>
                <button className="assist-link" type="button" onClick={() => change({ situation: null })}>Forget earlier correction</button>
              </div>
            )}
            {focus && (
              <label>
                <span className="assist-secondary">For “{focus.text?.slice(0, 100)}” only. Replaces your previous correction for this chat.</span>
                <textarea rows={2} maxLength={400} value={values.situation?.id === String(focus.id) ? values.situation.text : ''}
                  onChange={e => change({ situation: e.target.value ? { id: String(focus.id), text: e.target.value } : null })} />
              </label>
            )}
          </div>
        </details>
      )}
      {error && <p role="alert">Couldn’t save. Check your connection and try again.</p>}
      <button className="assist-primary app-accent-bg app-accent-hover-bg press-scale font-semibold" disabled={saving}>{saving ? 'Saving…' : setup ? 'Continue' : 'Save preferences'}</button>
    </form>
  )
}

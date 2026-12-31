// Synthetic adapter output. Labels are supplied by the scenario, never
// selected from a phrase or a production rule.
export function assessment(context,category,options={}) {
  const { target } = context
  const audience = options.audience || 'author'
  const supported = Boolean(category)
  const sources = [...(options.history ? context.sequence.slice(-1) : []),target]
  const observations = sources.map(({id,from,text})=>({id,from,quote:text.slice(0,100)}))
  return {id:target.id,revision:target.revision,
    continuity:(context.review || []).map(id=>{
      const row = context.sequence.find(m=>m.id===id)
      return {id,revision:row.revision,quote:row.text.slice(0,50),later:target.text.slice(0,50),
        status:options.review || 'uncertain'}
    }),
    assessment:options.assessment || (supported ? 'supported' : 'no_concern'),
    severity:supported ? options.severity || 'moderate' : 'none',uncertainty:options.uncertainty || 'low',
    boundary:options.boundary || 'unknown',unknowns:['Intent is unknown'],observations,
    concerns:supported ? [{category,evidence:observations.map(o=>o.id),interpretation:'Possible impact on the exchange'}] : [],
    support:options.support || (supported ? [{audience,kind:options.kind || 'reconsider',urgency:options.urgency || 'soon',
      guidance:context.languages[audience] === 'el' ? 'Μπορείς να εστιάσεις στο συγκεκριμένο θέμα.'
        : 'You could name what bothered you and leave the personal remark out.'}] : [])}
}

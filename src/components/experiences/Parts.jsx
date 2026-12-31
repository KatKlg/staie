// MARK: - Secondary controls are submitted and revealed with the main move.
export function completePart(kind,value,card) {
  if (value==null) return false
  if (kind==='draw') return value.path.length>1
  if (kind==='connect') return value.length===2
  if (kind==='order'||kind==='match') return value.length===card.choices.length
  if (typeof value==='string') return !!value.trim()
  return !Array.isArray(value)||!!value.length
}

export function Parts({parts,values,set,World,Drawing,Choices}) {
  return parts?.map((field,i)=>{
    const key='p'+i, value=values[key], kind=field.control
    function change(next) {
      const updated={...values}
      if (next==null || next==='') delete updated[key]
      else updated[key]=next
      set(updated)
    }
    return <fieldset key={key} className="xp-stack min-w-0">
      <legend className="font-display mb-2">{field.prompt}{field.optional?' · Optional':''}</legend>
      {field.scene && <World scene={field.scene} mode={kind} value={value} change={change}/>}
      {field.choices && <Choices card={field} mode={kind} value={value} change={change}/>}
      {kind==='draw' && <Drawing rows={[]} value={value} change={change}/>}
      {kind==='line' && <input className="xp-field" aria-label={field.prompt} value={value||''} maxLength={160} onChange={e=>change(e.target.value)}/>}
      {kind==='slider' && <label className="xp-row"><input type="range" min={field.min} max={field.max} aria-label={field.prompt}
        value={value??field.min} onChange={e=>change(+e.target.value)}/>{value??<button onClick={()=>change(field.min)}>Use minimum</button>}</label>}
      {kind==='colour' && <div className="xp-row"><input type="color" aria-label={field.prompt}
        value={value||'#a68ade'} onChange={e=>change(e.target.value)}/>{!value && <button onClick={()=>change('#a68ade')}>Use this colour</button>}</div>}
      {field.optional && value!=null && <button className="assist-link" onClick={()=>change(null)}>Clear</button>}
    </fieldset>
  })
}

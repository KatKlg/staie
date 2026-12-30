// MARK: - Authenticated read, scoped object URL and explicit human submission.
import { useEffect, useRef, useState } from 'react'
import { playCall } from './useExperiencePlay'

export function Media({owner,session,file,index,type}) {
  const [url,setUrl]=useState(null)
  useEffect(()=>{
    let live=true,link
    const request=file?playCall(owner,'media',{key:session,file}):playCall(owner,'fetchAsset',{key:session,index})
    request.then(({body,mime})=>{
      if (!live) return
      link=URL.createObjectURL(new Blob([Uint8Array.from(atob(body),c=>c.charCodeAt(0))],{type:mime}))
      setUrl(link)
    }).catch(()=>{if(live)setUrl(false)})
    return ()=>{live=false;if(link)URL.revokeObjectURL(link)}
  },[owner,session,file,index])
  if (!url) return <span role="status">{url===false?'Media unavailable':'Opening…'}</span>
  return ['audio','sound'].includes(type)?<audio controls src={url}/>:<img src={url} alt={file?'Shared photograph':'Experience artwork'} className="rounded-2xl max-h-80 mx-auto"/>
}

const encode=file=>new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(reader.result.split(',')[1])
  reader.onerror=reject
  reader.readAsDataURL(file)
})

export function Upload({game,commit}) {
  const {owner,view:v,busy,setError}=game
  const photo=v.control==='photo'
  const [files,setFiles]=useState([])
  const [uploading,setUploading]=useState(false)
  const [recording,setRecording]=useState(false)
  const recorder=useRef(null),live=useRef(false)
  const [previews,setPreviews]=useState([])
  const pending=useRef(null)
  useEffect(()=>{
    live.current=true
    return ()=>{live.current=false;recorder.current?.stream.getTracks().forEach(t=>t.stop())}
  },[])
  useEffect(()=>{
    const urls=files.map(f=>URL.createObjectURL(f))
    setPreviews(urls)
    return ()=>urls.forEach(url=>URL.revokeObjectURL(url))
  },[files])
  function choose(items) {
    if (items.some(f=>!f.size || f.size>4194304)) return setError('Choose files up to 4 MB each.')
    setFiles(prev=>[...prev,...items].slice(0,v.mode==='alternate'?1:v.remaining))
  }
  async function record() {
    if (recording) return recorder.current.stop()
    let stream
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:true})
      if (!live.current) return stream.getTracks().forEach(t=>t.stop())
      const next=new MediaRecorder(stream)
      recorder.current=next
      const chunks=[]
      next.ondataavailable=e=>chunks.push(e.data)
      next.onstop=()=>{
        clearTimeout(timer)
        stream.getTracks().forEach(t=>t.stop())
        if (live.current) {setRecording(false);choose([new Blob(chunks,{type:next.mimeType.split(';')[0]})])}
      }
      const timer=setTimeout(()=>{if(next.state==='recording')next.stop()},120000)
      next.start()
      setRecording(true)
    } catch {stream?.getTracks().forEach(t=>t.stop());setError('Recording unavailable. Choose an audio file.')}
  }
  async function submit() {
    setUploading(true)
    try {
      const values=[]
      const scope=JSON.stringify([v.key,v.stage,v.round,v.revision])
      if (pending.current?.scope!==scope) pending.current={scope,keys:new WeakMap()}
      for(const file of files) {
        if (!live.current) return
        const ids=pending.current.keys
        if (!ids.has(file)) ids.set(file,crypto.randomUUID())
        const result=await playCall(owner,'upload',{key:v.key,mime:file.type.split(';')[0],body:await encode(file),expected:v.revision},ids.get(file))
        values.push(result.file)
      }
      if (live.current && await commit(values)) setFiles([])
    } catch { setError('Upload failed. Your selection is still here.') }
    finally {setUploading(false)}
  }
  return <section className="xp-stack">
    <p>{v.required-v.remaining} of {v.required} submitted · {files.length} selected</p>
    <div className="xp-files">{previews.map((url,i)=><div key={url}>
      {photo?<img src={url} alt={'Photo '+(i+1)}/>:<audio src={url} controls/>}
      <button disabled={uploading} onClick={()=>setFiles(files.filter((_,k)=>k!==i))}>Remove</button>
    </div>)}</div>
    <div className="xp-row">
      <label className="assist-chip relative overflow-hidden">Choose {photo?'photos':'audio'}
        <input type="file" className="absolute inset-0 opacity-0" multiple={v.remaining>1 && v.mode!=='alternate'}
          disabled={uploading} accept={photo?'image/png,image/jpeg,image/webp':'audio/*'}
          onChange={e=>{choose([...e.target.files]);e.target.value=''}}/>
      </label>
      {photo?<label className="assist-chip relative overflow-hidden">Camera
        <input type="file" className="absolute inset-0 opacity-0" disabled={uploading} accept="image/*" capture="environment"
          onChange={e=>{choose([...e.target.files]);e.target.value=''}}/>
      </label>:<button className="assist-chip" onClick={record}>{recording?'Stop recording':'Record audio'}</button>}
    </div>
    <button className="xp-primary app-accent-bg" disabled={busy || recording || uploading || !files.length} onClick={submit}>
      {uploading?'Uploading…':files.length===v.remaining?'Submit all':'Submit selection'}</button>
  </section>
}

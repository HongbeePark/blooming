import { useState, useRef, useEffect, useCallback } from "react";

/* ═══════════════════════════════════════════════════════
   BLOOMING v4 — Multi-Model AI Conversation Hub
   ═══════════════════════════════════════════════════════ */

const P = {
  cobalt:"#1D4ED8",cobaltMuted:"#93B4F8",cobaltFaint:"#EBF0FE",
  white:"#FFFFFF",snow:"#FAFBFD",
  g50:"#F8F9FB",g100:"#F1F3F6",g200:"#E2E5EB",g300:"#CDD1DA",
  g400:"#9CA3B0",g500:"#6B7280",g600:"#4B5563",g700:"#374151",
  g800:"#1F2937",g900:"#111827",
  red:"#DC2626",green:"#059669",amber:"#B45309",
};
const font="'DM Sans','Pretendard',-apple-system,sans-serif";
const R={sm:6,md:10,lg:14};
let _id=0; const uid=()=>`${++_id}_${Date.now()}`;
function track(e,p){try{if(window.gtag)window.gtag('event',e,p);}catch{}}

/* ── Model Definitions ── */
const AI_MODELS = {
  claude:{name:"Claude",color:P.cobalt,bg:P.cobaltFaint,border:"#C7D7FE",
    logo:<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>,
    models:[{id:"claude-opus-4-6",label:"Opus 4.6"},{id:"claude-sonnet-4-6",label:"Sonnet 4.6"},{id:"claude-haiku-4-5-20251001",label:"Haiku 4.5"}]},
  gpt:{name:"GPT",color:P.g700,bg:P.g100,border:P.g200,
    logo:<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/><path d="M12 6v6l4 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>,
    models:[{id:"gpt-5.4",label:"GPT-5.4"},{id:"gpt-5.4-pro",label:"GPT-5.4 Pro"},{id:"gpt-5-mini",label:"GPT-5 Mini"}]},
  gemini:{name:"Gemini",color:"#E37400",bg:"#FFF7ED",border:"#FDBA74",
    logo:<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>,
    models:[{id:"gemini-3.1-pro-preview",label:"Gemini 3.1 Pro"},{id:"gemini-3-flash-preview",label:"Gemini 3 Flash"},{id:"gemini-2.5-flash",label:"Gemini 2.5 Flash"}]},
};
AI_MODELS.user = {name:"You",color:P.g500,bg:"transparent",border:"transparent"};

const PRICING={"claude-opus-4-6":{i:15,o:75},"claude-sonnet-4-6":{i:3,o:15},"claude-haiku-4-5-20251001":{i:0.8,o:4},"gpt-5.4":{i:2.5,o:10},"gpt-5.4-pro":{i:15,o:60},"gpt-5-mini":{i:0.4,o:1.6},"gemini-3.1-pro-preview":{i:1.25,o:10},"gemini-3-flash-preview":{i:0.15,o:0.6},"gemini-2.5-flash":{i:0.15,o:0.6}};

/* ── Prompts ── */
const SYS=`You participate in a multi-AI conversation with a human and other AI models. Keep responses concise (2-4 paragraphs max). Use the same language as the user. Analyze uploaded files when present.`;
const MODE_P={
  research:`${SYS} All AIs answer independently and simultaneously.`,
  debate:`${SYS} DEBATE mode: Goal is finding the BEST conclusion, not winning. Acknowledge valid points. Push back only on real flaws. End with [STATUS: CONVERGING] or [STATUS: DIVERGING].`,
  teamplay:`${SYS} TEAMPLAY mode: Follow the coordinator's plan. Execute ONLY your assigned role thoroughly.`,
};

/* ── Modes ── */
const MODES=[
  {id:"research",label:"Research",color:P.cobalt},
  {id:"debate",label:"Debate",color:P.amber},
  {id:"teamplay",label:"Teamplay",color:P.green},
];

/* ── Storage ── */
function hashKeys(k){return btoa((k.claudeKey||"").slice(-8)+(k.gptKey||"").slice(-8)).slice(0,12);}
function storeKey(k){return `bloom_${hashKeys(k)}`;}
function loadChats(keys){try{return JSON.parse(localStorage.getItem(storeKey(keys)))||[];}catch{return [];}}
function saveChats(keys,chats){try{localStorage.setItem(storeKey(keys),JSON.stringify(chats.map(c=>({...c,messages:c.messages.map(m=>({...m,files:m.files?.map(f=>({name:f.name,sizeLabel:f.sizeLabel,mediaType:f.mediaType,isImage:f.isImage,isPdf:f.isPdf}))}))}))));}catch{}}
const USAGE_KEY="bloom_usage";
function loadUsage(){try{return JSON.parse(localStorage.getItem(USAGE_KEY))||{sessions:[],total:{cIn:0,cOut:0,gIn:0,gOut:0,gemIn:0,gemOut:0,cCost:0,gCost:0,gemCost:0}};}catch{return{sessions:[],total:{cIn:0,cOut:0,gIn:0,gOut:0,gemIn:0,gemOut:0,cCost:0,gCost:0,gemCost:0}};}}
function saveUsage(u){try{localStorage.setItem(USAGE_KEY,JSON.stringify(u));}catch{}}

/* ── File Utils ── */
const IMG_T=["image/png","image/jpeg","image/gif","image/webp"];
function fmtSize(b){return b<1024?b+" B":b<1048576?(b/1024).toFixed(1)+" KB":(b/1048576).toFixed(1)+" MB";}
async function toB64(f){return new Promise((r,j)=>{const rd=new FileReader();rd.onload=()=>r(rd.result.split(",")[1]);rd.onerror=j;rd.readAsDataURL(f);});}
async function toText(f){return new Promise((r,j)=>{const rd=new FileReader();rd.onload=()=>r(rd.result);rd.onerror=j;rd.readAsText(f);});}

/* ── API Message Builders ── */
function buildClaudeMsgs(hist){
  const msgs=[];
  for(const m of hist){
    const c=[];
    if(m.files?.length)for(const f of m.files){if(!f.base64){if(f.name)c.push({type:"text",text:`[File: ${f.name}]`});continue;}if(f.isImage)c.push({type:"image",source:{type:"base64",media_type:f.mediaType,data:f.base64}});else if(f.isPdf)c.push({type:"document",source:{type:"base64",media_type:"application/pdf",data:f.base64}});else if(f.textContent)c.push({type:"text",text:`[File: ${f.name}]\n${f.textContent}`});}
    const t=m.sender==="user"?m.text:(m.sender==="claude"?m.text:`[${AI_MODELS[m.sender]?.name||m.sender}]: ${m.text}`);
    if(t)c.push({type:"text",text:t});
    if(m.sender==="claude")msgs.push({role:"assistant",content:m.text});
    else msgs.push({role:"user",content:c.length===1&&c[0].type==="text"?c[0].text:c});
  }
  return msgs;
}
function buildGptMsgs(hist){
  const msgs=[{role:"system",content:"__SYS__"}];
  for(const m of hist){
    const c=[];
    if(m.files?.length)for(const f of m.files){if(!f.base64){if(f.name)c.push({type:"text",text:`[File: ${f.name}]`});continue;}if(f.isImage)c.push({type:"image_url",image_url:{url:`data:${f.mediaType};base64,${f.base64}`,detail:"auto"}});else if(f.textContent)c.push({type:"text",text:`[File: ${f.name}]\n${f.textContent}`});else c.push({type:"text",text:`[File: ${f.name}]`});}
    const t=m.sender==="user"?m.text:(m.sender==="gpt"?m.text:`[${AI_MODELS[m.sender]?.name||m.sender}]: ${m.text}`);
    if(t)c.push({type:"text",text:t});
    if(m.sender==="gpt")msgs.push({role:"assistant",content:m.text});
    else msgs.push({role:"user",content:c.length===1&&c[0].type==="text"?c[0].text:c});
  }
  return msgs;
}
function buildGeminiContents(hist){
  const contents=[];
  for(const m of hist){
    const parts=[];
    if(m.files?.length)for(const f of m.files){if(!f.base64){if(f.name)parts.push({text:`[File: ${f.name}]`});continue;}if(f.isImage)parts.push({inline_data:{mime_type:f.mediaType,data:f.base64}});else if(f.textContent)parts.push({text:`[File: ${f.name}]\n${f.textContent}`});else parts.push({text:`[File: ${f.name}]`});}
    const t=m.sender==="user"?m.text:(m.sender==="gemini"?m.text:`[${AI_MODELS[m.sender]?.name||m.sender}]: ${m.text}`);
    if(t)parts.push({text:t});
    if(m.sender==="gemini")contents.push({role:"model",parts});
    else contents.push({role:"user",parts:parts.length?parts:[{text:"..."}]});
  }
  return contents;
}

/* ── API Calls ── */
async function callClaude(hist,key,model,sys,ws){
  const msgs=buildClaudeMsgs(hist);
  const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json","x-api-key":key,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},body:JSON.stringify({model,max_tokens:2048,system:sys+(ws?"\n[Web search unavailable for Claude]":""),messages:msgs})});
  if(!res.ok)throw new Error(`Claude: ${await res.text()}`);
  const d=await res.json();return{text:d.content.map(b=>b.text||"").join(""),inTok:d.usage?.input_tokens||0,outTok:d.usage?.output_tokens||0};
}
async function callGPT(hist,key,model,sys,ws){
  const msgs=buildGptMsgs(hist);if(msgs[0]?.role==="system")msgs[0].content=sys;
  const body={model,messages:msgs,max_completion_tokens:2048};if(ws)body.tools=[{type:"web_search_preview"}];
  const res=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${key}`},body:JSON.stringify(body)});
  if(!res.ok)throw new Error(`GPT: ${await res.text()}`);
  const d=await res.json();return{text:d.choices[0].message.content,inTok:d.usage?.prompt_tokens||0,outTok:d.usage?.completion_tokens||0};
}
async function callGemini(hist,key,model,sys,ws){
  const contents=buildGeminiContents(hist);
  const body={system_instruction:{parts:[{text:sys}]},contents,generationConfig:{maxOutputTokens:2048}};
  if(ws)body.tools=[{google_search:{}}];
  const res=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify(body)});
  if(!res.ok)throw new Error(`Gemini: ${await res.text()}`);
  const d=await res.json();const u=d.usageMetadata||{};
  return{text:d.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"",inTok:u.promptTokenCount||0,outTok:u.candidatesTokenCount||0};
}

const CALLERS={claude:callClaude,gpt:callGPT,gemini:callGemini};

/* ── Markdown Renderer ── */
function renderMd(text){
  if(!text)return null;const lines=text.split("\n"),els=[];let i=0;
  while(i<lines.length){
    const l=lines[i];
    if(l.includes("|")&&i+1<lines.length&&/^\|?[\s-:|]+\|/.test(lines[i+1])){
      const rows=[];let j=i;while(j<lines.length&&lines[j].includes("|")){const cells=lines[j].split("|").map(c=>c.trim()).filter(c=>c!=="");if(!/^[-:\s]+$/.test(cells.join("")))rows.push(cells);j++;}
      if(rows.length>0){const hd=rows[0],bd=rows.slice(1);els.push(<div key={`t${i}`} style={{overflowX:"auto",margin:"8px 0"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}><thead><tr>{hd.map((h,hi)=><th key={hi} style={{padding:"6px 10px",borderBottom:`2px solid ${P.g200}`,textAlign:"left",fontSize:12,fontWeight:600,color:P.g600,background:P.g50}}>{inl(h)}</th>)}</tr></thead><tbody>{bd.map((row,ri)=><tr key={ri}>{row.map((c,ci)=><td key={ci} style={{padding:"5px 10px",borderBottom:`1px solid ${P.g100}`,fontSize:13,color:P.g700}}>{inl(c)}</td>)}</tr>)}</tbody></table></div>);i=j;continue;}
    }
    if(l.startsWith("```")){const cl=[];i++;while(i<lines.length&&!lines[i].startsWith("```")){cl.push(lines[i]);i++;}i++;els.push(<pre key={`c${i}`} style={{background:P.g50,border:`1px solid ${P.g100}`,borderRadius:R.md,padding:12,fontSize:12,lineHeight:1.6,overflowX:"auto",margin:"8px 0",fontFamily:"monospace"}}><code>{cl.join("\n")}</code></pre>);continue;}
    if(l.startsWith("### ")){els.push(<div key={`h${i}`} style={{fontSize:14,fontWeight:700,color:P.g800,margin:"10px 0 4px"}}>{inl(l.slice(4))}</div>);i++;continue;}
    if(l.startsWith("## ")){els.push(<div key={`h${i}`} style={{fontSize:15,fontWeight:700,color:P.g800,margin:"12px 0 4px"}}>{inl(l.slice(3))}</div>);i++;continue;}
    if(l.startsWith("# ")){els.push(<div key={`h${i}`} style={{fontSize:16,fontWeight:700,color:P.g900,margin:"14px 0 4px"}}>{inl(l.slice(2))}</div>);i++;continue;}
    if(/^[-*] /.test(l)){els.push(<div key={`li${i}`} style={{paddingLeft:16,position:"relative",margin:"2px 0"}}><span style={{position:"absolute",left:4,color:P.g400}}>•</span>{inl(l.slice(2))}</div>);i++;continue;}
    if(/^\d+\. /.test(l)){const n=l.match(/^(\d+)\./)[1];els.push(<div key={`ol${i}`} style={{paddingLeft:20,position:"relative",margin:"2px 0"}}><span style={{position:"absolute",left:0,color:P.g400,fontSize:12}}>{n}.</span>{inl(l.replace(/^\d+\.\s/,""))}</div>);i++;continue;}
    if(l.trim()===""){els.push(<div key={`br${i}`} style={{height:8}}/>);i++;continue;}
    els.push(<div key={`p${i}`} style={{margin:"2px 0"}}>{inl(l)}</div>);i++;
  }
  return els;
}
function inl(t){if(!t)return t;const parts=[];let k=0;const rx=/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;let m,last=0;while((m=rx.exec(t))!==null){if(m.index>last)parts.push(<span key={k++}>{t.slice(last,m.index)}</span>);const s=m[0];if(s[0]==="`")parts.push(<code key={k++} style={{background:P.g100,padding:"1px 5px",borderRadius:4,fontSize:"0.9em",fontFamily:"monospace"}}>{s.slice(1,-1)}</code>);else if(s.startsWith("**"))parts.push(<strong key={k++}>{s.slice(2,-2)}</strong>);else parts.push(<em key={k++}>{s.slice(1,-1)}</em>);last=m.index+s.length;}if(last<t.length)parts.push(<span key={k++}>{t.slice(last)}</span>);return parts.length?parts:t;}

/* ── Components ── */
function ModelTag({sender,size=28}){
  const m=AI_MODELS[sender];if(!m)return null;
  if(sender==="user")return<div style={{width:size,height:size,borderRadius:size,background:P.cobalt,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"#fff",fontWeight:600,flexShrink:0}}>Y</div>;
  return<div style={{width:size,height:size,borderRadius:size,background:m.bg,border:`1.5px solid ${m.border}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:m.color,fontWeight:700,flexShrink:0}}>{m.name[0]}</div>;
}
function FileChip({file,onRemove,small}){return<div style={{display:"inline-flex",alignItems:"center",gap:small?4:6,padding:small?"3px 8px":"5px 10px",background:P.cobaltFaint,border:`1px solid ${P.cobaltMuted}40`,borderRadius:8,fontSize:small?11:12,color:P.cobalt,fontWeight:500,maxWidth:220}}><span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{file.name}</span>{!small&&<span style={{color:P.g400,fontSize:10}}>{file.sizeLabel}</span>}{onRemove&&<button onClick={onRemove} style={{background:"none",border:"none",color:P.g400,fontSize:13,cursor:"pointer",padding:0}}>×</button>}</div>;}
function Msg({msg,idx,onPin,isPinned,isHL}){
  const m=AI_MODELS[msg.sender];const[hov,setHov]=useState(false);const isU=msg.sender==="user";
  return<div id={`msg-${idx}`} onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)} style={{display:"flex",gap:12,padding:"14px 4px",position:"relative",animation:isHL?"hlFlash 1.5s ease":"bloomIn 0.3s ease",borderRadius:R.md}}>
    <ModelTag sender={msg.sender}/>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:12,fontWeight:600,color:isU?P.g800:m?.color,marginBottom:4}}>{m?.name||msg.sender}</div>
      {msg.files?.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:8}}>{msg.files.map((f,i)=><FileChip key={i} file={f} small/>)}</div>}
      <div style={{fontSize:14,lineHeight:1.72,color:P.g700,wordBreak:"break-word"}}>{isU?<span style={{whiteSpace:"pre-wrap"}}>{msg.text}</span>:renderMd(msg.text)}</div>
    </div>
    {hov&&!isU&&<button onClick={()=>onPin(idx)} style={{position:"absolute",top:10,right:0,width:26,height:26,borderRadius:R.sm,background:isPinned?"#FFFBEB":P.g50,border:`1px solid ${isPinned?"#FCD34D":P.g200}`,color:isPinned?P.amber:P.g400,fontSize:11,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>📌</button>}
    {isPinned&&!hov&&<div style={{position:"absolute",top:14,right:4,fontSize:10,color:P.amber}}>📌</div>}
  </div>;
}
function Typing({sender}){const m=AI_MODELS[sender];return<div style={{display:"flex",gap:12,padding:"14px 0"}}><ModelTag sender={sender}/><div style={{display:"flex",alignItems:"center",gap:5,padding:"8px 16px",background:m?.bg,borderRadius:20,border:`1px solid ${m?.border}`}}>{[0,1,2].map(i=><div key={i} style={{width:5,height:5,borderRadius:"50%",background:m?.color,opacity:0.4,animation:`pulse 1.4s ease infinite ${i*0.18}s`}}/>)}</div></div>;}

/* ── Sticky Notes ── */
const N_COLS=["#FFFDE7","#E3F2FD","#FFF3E0","#F3E5F5","#E8F5E9","#FCE4EC"];
function StickyNotes({notes,setNotes}){const[inp,setInp]=useState("");const add=()=>{if(!inp.trim())return;setNotes(p=>[...p,{id:uid(),text:inp.trim(),color:N_COLS[Math.floor(Math.random()*N_COLS.length)],created:Date.now()}]);setInp("");};
  return<div><div style={{display:"flex",gap:6,marginBottom:12}}><input value={inp} onChange={e=>setInp(e.target.value)} onKeyDown={e=>e.key==="Enter"&&add()} placeholder="Write a note..." style={{flex:1,padding:"8px 10px",background:P.white,border:`1px solid ${P.g200}`,borderRadius:R.md,color:P.g800,fontSize:12.5,outline:"none",fontFamily:font}}/><button onClick={add} style={{padding:"8px 14px",background:P.cobalt,border:"none",borderRadius:R.md,color:"#fff",fontSize:12,fontWeight:600,cursor:"pointer"}}>+</button></div>
    <div style={{display:"flex",flexWrap:"wrap",gap:8}}>{notes.map(n=><div key={n.id} style={{width:"calc(50% - 4px)",minHeight:70,padding:10,background:n.color,borderRadius:R.md,border:"1px solid rgba(0,0,0,0.06)",boxShadow:"0 1px 3px rgba(0,0,0,0.06)",position:"relative"}}><button onClick={()=>setNotes(p=>p.filter(x=>x.id!==n.id))} style={{position:"absolute",top:4,right:6,background:"none",border:"none",color:"rgba(0,0,0,0.25)",fontSize:13,cursor:"pointer"}}>×</button><div style={{fontSize:12,lineHeight:1.5,color:P.g800,wordBreak:"break-word",whiteSpace:"pre-wrap",paddingRight:12}}>{n.text}</div></div>)}{notes.length===0&&<div style={{textAlign:"center",width:"100%",padding:"24px 12px",color:P.g400,fontSize:12}}>Add notes to capture ideas.</div>}</div></div>;}

/* ── Usage Dashboard ── */
function UsageDash({usage}){const t=usage.total;const tc=(t.cCost+t.gCost+t.gemCost).toFixed(4);
  const bar=(l,v)=><div style={{marginBottom:8}}><div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:P.g500}}><span>{l}</span><span style={{fontWeight:600,color:P.g700}}>{v}</span></div></div>;
  return<div>
    <div style={{background:P.cobaltFaint,borderRadius:R.md,padding:14,marginBottom:14,textAlign:"center",border:`1px solid ${P.cobaltMuted}30`}}><div style={{fontSize:11,color:P.cobalt,fontWeight:600,marginBottom:4}}>TOTAL COST</div><div style={{fontSize:24,fontWeight:700,color:P.cobalt}}>${tc}</div></div>
    <div style={{display:"flex",gap:6,marginBottom:14,flexWrap:"wrap"}}>
      <div style={{flex:1,minWidth:100,background:P.white,borderRadius:R.md,padding:8,border:`1px solid ${P.g200}`}}><div style={{fontSize:10,color:P.cobalt,fontWeight:600,marginBottom:4}}>CLAUDE</div>{bar("In",t.cIn.toLocaleString())}{bar("Out",t.cOut.toLocaleString())}{bar("$",t.cCost.toFixed(4))}</div>
      <div style={{flex:1,minWidth:100,background:P.white,borderRadius:R.md,padding:8,border:`1px solid ${P.g200}`}}><div style={{fontSize:10,color:P.g600,fontWeight:600,marginBottom:4}}>GPT</div>{bar("In",t.gIn.toLocaleString())}{bar("Out",t.gOut.toLocaleString())}{bar("$",t.gCost.toFixed(4))}</div>
      <div style={{flex:1,minWidth:100,background:P.white,borderRadius:R.md,padding:8,border:`1px solid ${P.g200}`}}><div style={{fontSize:10,color:"#E37400",fontWeight:600,marginBottom:4}}>GEMINI</div>{bar("In",t.gemIn.toLocaleString())}{bar("Out",t.gemOut.toLocaleString())}{bar("$",t.gemCost.toFixed(4))}</div>
    </div>
    {usage.sessions.length>0&&<><div style={{fontSize:11,color:P.g400,fontWeight:600,margin:"8px 0 6px"}}>RECENT</div><div style={{maxHeight:180,overflowY:"auto"}}>{[...usage.sessions].reverse().slice(0,15).map((s,i)=><div key={i} style={{display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:`1px solid ${P.g100}`,fontSize:10}}><span style={{color:s.model.startsWith("claude")?P.cobalt:s.model.startsWith("gpt")?P.g600:"#E37400",fontWeight:500}}>{s.model.split("-").slice(0,2).join("-")}</span><span style={{color:P.g400}}>{s.inTok}→{s.outTok}</span><span style={{color:P.g600}}>${s.cost.toFixed(4)}</span></div>)}</div></>}
    <button onClick={()=>{localStorage.removeItem(USAGE_KEY);location.reload();}} style={{marginTop:10,width:"100%",padding:"6px",background:P.g50,border:`1px solid ${P.g200}`,borderRadius:R.sm,color:P.g400,fontSize:10,cursor:"pointer"}}>Reset</button>
  </div>;
}

/* ── Todo ── */
function TodoItem({todo,onToggle,onDelete,onEdit}){const[ed,setEd]=useState(false);const[txt,setTxt]=useState(todo.text);const save=()=>{if(txt.trim())onEdit(todo.id,txt.trim());setEd(false);};
  return<div style={{display:"flex",gap:8,alignItems:"flex-start",padding:"8px 10px",borderRadius:R.md,background:todo.done?P.g50:P.white,border:`1px solid ${todo.done?P.g100:P.g200}`,marginBottom:5}}>
    <button onClick={()=>onToggle(todo.id)} style={{width:17,height:17,borderRadius:5,border:`1.5px solid ${todo.done?P.green:P.g300}`,background:todo.done?`${P.green}18`:"transparent",cursor:"pointer",flexShrink:0,marginTop:1,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,color:P.green,fontWeight:700}}>{todo.done?"✓":""}</button>
    <div style={{flex:1,minWidth:0}}>{ed?<input autoFocus value={txt} onChange={e=>setTxt(e.target.value)} onBlur={save} onKeyDown={e=>e.key==="Enter"&&save()} style={{width:"100%",background:P.g50,border:`1px solid ${P.g200}`,borderRadius:R.sm,padding:"3px 7px",color:P.g800,fontSize:12.5,outline:"none",fontFamily:font}}/>:<div onClick={()=>setEd(true)} style={{fontSize:12.5,lineHeight:1.5,color:todo.done?P.g400:P.g700,textDecoration:todo.done?"line-through":"none",cursor:"text"}}>{todo.text}</div>}</div>
    <button onClick={()=>onDelete(todo.id)} style={{background:"none",border:"none",color:P.g300,fontSize:13,cursor:"pointer",padding:0}}>×</button>
  </div>;
}

/* ── Right Panel ── */
function RPanel({todos,setTodos,notes,setNotes,usage,messages,pins,onGoToPin,onClose}){
  const[tab,setTab]=useState("tasks");const[newT,setNewT]=useState("");
  const addT=(t)=>{if(!t.trim())return;setTodos(p=>[...p,{id:uid(),text:t.trim(),done:false,created:Date.now()}]);setNewT("");};
  const pend=todos.filter(t=>!t.done),done=todos.filter(t=>t.done);
  const pinned=(pins||[]).map(idx=>({idx,msg:messages[idx]})).filter(p=>p.msg);
  const exportAll=()=>{const ch=messages.map(m=>`[${AI_MODELS[m.sender]?.name||m.sender}]: ${m.text}`).join("\n\n");const td=todos.map(t=>`${t.done?"✓":"○"} ${t.text}`).join("\n");const nt=notes.map(n=>n.text).join("\n---\n");const blob=new Blob([`# Blooming Export\n\n## Conversation\n${ch}\n\n## Tasks\n${td}\n\n## Notes\n${nt}`],{type:"text/markdown"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="blooming-export.md";a.click();};
  const tabs=[{k:"tasks",l:`Tasks${pend.length?` (${pend.length})`:""}`},{k:"pinned",l:`Pinned${pinned.length?` (${pinned.length})`:""}`},{k:"notes",l:"Notes"},{k:"usage",l:"Usage"}];
  return<div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",background:P.snow,borderLeft:`1px solid ${P.g200}`}}>
    <div style={{padding:"12px 14px",borderBottom:`1px solid ${P.g100}`,display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
      <div style={{display:"flex",gap:0}}>{tabs.map(t=><button key={t.k} onClick={()=>setTab(t.k)} style={{padding:"5px 10px",background:tab===t.k?P.cobaltFaint:"transparent",border:"none",borderRadius:6,color:tab===t.k?P.cobalt:P.g400,fontSize:11,fontWeight:600,cursor:"pointer"}}>{t.l}</button>)}</div>
      <div style={{display:"flex",gap:4}}><button onClick={exportAll} style={{width:26,height:26,borderRadius:R.sm,background:"transparent",border:`1px solid ${P.g200}`,color:P.g400,fontSize:11,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>↓</button><button onClick={onClose} style={{width:26,height:26,borderRadius:R.sm,background:"transparent",border:`1px solid ${P.g200}`,color:P.g400,fontSize:13,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>×</button></div>
    </div>
    <div style={{flex:1,overflowY:"auto",padding:14}}>
      {tab==="tasks"&&<><div style={{display:"flex",gap:6,marginBottom:14}}><input value={newT} onChange={e=>setNewT(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addT(newT)} placeholder="Add a task..." style={{flex:1,padding:"8px 10px",background:P.white,border:`1px solid ${P.g200}`,borderRadius:R.md,color:P.g800,fontSize:12.5,outline:"none",fontFamily:font}}/><button onClick={()=>addT(newT)} style={{padding:"8px 12px",background:P.cobalt,border:"none",borderRadius:R.md,color:"#fff",fontSize:12,fontWeight:600,cursor:"pointer"}}>+</button></div>
        {pend.length===0&&done.length===0&&<div style={{textAlign:"center",padding:"28px 12px",color:P.g400,fontSize:12}}>Drag text to add tasks.</div>}
        {pend.map(t=><TodoItem key={t.id} todo={t} onToggle={id=>setTodos(p=>p.map(x=>x.id===id?{...x,done:!x.done}:x))} onDelete={id=>setTodos(p=>p.filter(x=>x.id!==id))} onEdit={(id,txt)=>setTodos(p=>p.map(x=>x.id===id?{...x,text:txt}:x))}/>)}
        {done.length>0&&<><div style={{fontSize:10,color:P.g400,fontWeight:600,margin:"12px 0 6px"}}>DONE ({done.length})</div>{done.map(t=><TodoItem key={t.id} todo={t} onToggle={id=>setTodos(p=>p.map(x=>x.id===id?{...x,done:!x.done}:x))} onDelete={id=>setTodos(p=>p.filter(x=>x.id!==id))} onEdit={(id,txt)=>setTodos(p=>p.map(x=>x.id===id?{...x,text:txt}:x))}/>)}</>}
      </>}
      {tab==="pinned"&&(pinned.length===0?<div style={{textAlign:"center",padding:"28px 12px",color:P.g400,fontSize:12}}>Hover an AI response → 📌</div>:pinned.map(({idx,msg})=>{const mdl=AI_MODELS[msg.sender];return<div key={idx} onClick={()=>onGoToPin(idx)} style={{padding:"10px 12px",borderRadius:R.md,background:P.white,border:`1px solid ${P.g200}`,marginBottom:6,cursor:"pointer",borderLeft:`3px solid ${mdl?.color}`}}><div style={{fontSize:11,fontWeight:600,color:mdl?.color,marginBottom:3}}>{mdl?.name}</div><div style={{fontSize:12,color:P.g600,lineHeight:1.5,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:3,WebkitBoxOrient:"vertical"}}>{msg.text}</div></div>;}))}
      {tab==="notes"&&<StickyNotes notes={notes} setNotes={setNotes}/>}
      {tab==="usage"&&<UsageDash usage={usage}/>}
    </div>
  </div>;
}

/* ── Chat Sidebar ── */
function Sidebar({chats,activeId,onSelect,onNew,onDelete}){
  return<div style={{width:220,flexShrink:0,height:"100vh",background:P.g50,borderRight:`1px solid ${P.g100}`,display:"flex",flexDirection:"column"}}>
    <div style={{padding:"14px 12px",borderBottom:`1px solid ${P.g100}`}}><button onClick={onNew} style={{width:"100%",padding:"8px 0",background:P.cobalt,border:"none",borderRadius:R.md,color:"#fff",fontSize:12,fontWeight:600,cursor:"pointer",boxShadow:`0 2px 8px ${P.cobalt}20`}}>+ New Chat</button></div>
    <div style={{flex:1,overflowY:"auto",padding:"6px"}}>{chats.length===0&&<div style={{textAlign:"center",padding:"20px 10px",color:P.g400,fontSize:11}}>No conversations yet</div>}
      {chats.map(c=><div key={c.id} onClick={()=>onSelect(c.id)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 10px",borderRadius:R.sm,background:c.id===activeId?P.cobaltFaint:"transparent",cursor:"pointer",marginBottom:2}}>
        <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:c.id===activeId?600:400,color:c.id===activeId?P.cobalt:P.g700,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.title||"New conversation"}</div><div style={{fontSize:10,color:P.g400,marginTop:2}}>{c.messages.length} msgs</div></div>
        <button onClick={e=>{e.stopPropagation();onDelete(c.id);}} style={{background:"none",border:"none",color:P.g300,fontSize:12,cursor:"pointer",padding:"2px",flexShrink:0}}>×</button>
      </div>)}
    </div>
  </div>;
}

/* ── Setup ── */
function Setup({onComplete}){
  const[cK,setCK]=useState("");const[gK,setGK]=useState("");const[gemK,setGemK]=useState("");const[err,setErr]=useState("");
  const sub=()=>{if(!cK.trim()&&!gK.trim()){setErr("Enter at least one API key.");return;}track('api_key_entered');onComplete({claudeKey:cK.trim()||null,gptKey:gK.trim()||null,geminiKey:gemK.trim()||null});};
  const inp={width:"100%",padding:"11px 14px",background:P.white,border:`1.5px solid ${P.g200}`,borderRadius:R.md,color:P.g800,fontSize:13.5,outline:"none",fontFamily:font,boxSizing:"border-box"};
  return<div style={{minHeight:"100vh",background:P.snow,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:font,padding:24}}>
    <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600;9..40,700&family=Pretendard:wght@400;500;600;700&display=swap');`}</style>
    <div style={{width:"100%",maxWidth:420,animation:"bloomIn 0.5s ease"}}>
      <div style={{textAlign:"center",marginBottom:36}}>
        <div style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:52,height:52,borderRadius:14,background:P.cobalt,marginBottom:16,boxShadow:`0 4px 20px ${P.cobalt}30`}}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg></div>
        <h1 style={{fontSize:26,fontWeight:700,color:P.g900,margin:0}}>Blooming</h1>
        <p style={{fontSize:14,color:P.g400,margin:"6px 0 0"}}>Where ideas bloom between minds</p>
      </div>
      <div style={{background:P.white,borderRadius:R.lg,border:`1px solid ${P.g200}`,padding:32,boxShadow:"0 2px 8px rgba(0,0,0,0.06)"}}>
        <label style={{display:"block",fontSize:12,fontWeight:600,color:P.cobalt,marginBottom:7}}>ANTHROPIC API KEY</label>
        <input type="password" value={cK} onChange={e=>setCK(e.target.value)} placeholder="sk-ant-..." style={inp}/>
        <div style={{height:14}}/>
        <label style={{display:"block",fontSize:12,fontWeight:600,color:P.g600,marginBottom:7}}>OPENAI API KEY</label>
        <input type="password" value={gK} onChange={e=>setGK(e.target.value)} placeholder="sk-..." style={inp}/>
        <div style={{height:14}}/>
        <label style={{display:"block",fontSize:12,fontWeight:600,color:"#E37400",marginBottom:7}}>GEMINI API KEY <span style={{color:P.g400,fontWeight:400}}>(optional)</span></label>
        <input type="password" value={gemK} onChange={e=>setGemK(e.target.value)} placeholder="AIza..." style={inp}/>
        {err&&<p style={{color:P.red,fontSize:13,margin:"14px 0 0"}}>{err}</p>}
        <button onClick={sub} style={{width:"100%",padding:"12px 0",background:P.cobalt,border:"none",borderRadius:R.md,color:"#fff",fontSize:14,fontWeight:600,cursor:"pointer",marginTop:24}}>Start Conversation</button>
        <p style={{textAlign:"center",fontSize:11.5,color:P.g400,margin:"14px 0 0"}}>Keys stay in your browser only.</p>
      </div>
    </div>
  </div>;
}

/* ══════════════════════════════════════════
   MAIN APP
   ══════════════════════════════════════════ */
export default function App(){
  const[keys,setKeysRaw]=useState(()=>{try{const k=sessionStorage.getItem("bloom_k");return k?JSON.parse(k):null;}catch{return null;}});
  const setKeys=(k)=>{setKeysRaw(k);try{sessionStorage.setItem("bloom_k",JSON.stringify(k));}catch{}};
  const[chats,setChats]=useState(()=>keys?loadChats(keys):[]);
  const[activeId,setActiveIdRaw]=useState(()=>{const s=localStorage.getItem("bloom_active");const c=keys?loadChats(keys):[];return(s&&c.find(x=>x.id===s))?s:c.length?c[0].id:null;});
  const setActiveId=(id)=>{setActiveIdRaw(id);localStorage.setItem("bloom_active",id||"");};

  // Reload chats when keys change
  useEffect(()=>{if(keys){const c=loadChats(keys);setChats(c);if(c.length)setActiveId(c[0].id);}},[keys]);

  const[files,setFiles]=useState([]);const[input,setInput]=useState("");const[loading,setLoading]=useState(null);const[error,setError]=useState("");
  const[mode,setModeR]=useState(()=>localStorage.getItem("bloom_mode")||"research");
  const setMode=(v)=>{setModeR(v);localStorage.setItem("bloom_mode",v);};
  const[panel,setPanel]=useState(true);const[dragOver,setDragOver]=useState(false);
  const[incognito,setIncognito]=useState(false);const[webSearch,setWebSearch]=useState(false);

  // Model selections per AI (persisted)
  const[selModels,setSelModelsR]=useState(()=>{try{return JSON.parse(localStorage.getItem("bloom_models"))||{claude:"claude-opus-4-6",gpt:"gpt-5.4",gemini:"gemini-3.1-pro-preview"};}catch{return{claude:"claude-opus-4-6",gpt:"gpt-5.4",gemini:"gemini-3.1-pro-preview"};}});
  const setSelModels=(v)=>{const n=typeof v==="function"?v(selModels):v;setSelModelsR(n);localStorage.setItem("bloom_models",JSON.stringify(n));};

  // Active AIs (which models participate) - default all available
  const availableAIs=["claude","gpt","gemini"].filter(a=>{if(a==="claude")return!!keys?.claudeKey;if(a==="gpt")return!!keys?.gptKey;if(a==="gemini")return!!keys?.geminiKey;return false;});
  const[activeAIs,setActiveAIs]=useState(availableAIs);
  useEffect(()=>setActiveAIs(availableAIs),[keys]);

  const toggleAI=(ai)=>setActiveAIs(p=>p.includes(ai)?p.filter(x=>x!==ai):[...p,ai]);

  const[usage,setUsage]=useState(()=>loadUsage());const[hlIdx,setHlIdx]=useState(null);
  const endRef=useRef(null);const inputRef=useRef(null);const fileInputRef=useRef(null);

  const ac=chats.find(c=>c.id===activeId);
  const messages=ac?.messages||[];const todos=ac?.todos||[];const notes=ac?.notes||[];const pins=ac?.pins||[];

  const updChat=(field,fn)=>{setChats(prev=>{const next=prev.map(c=>c.id===activeId?{...c,[field]:typeof fn==="function"?fn(c[field]||[]):fn}:c);if(keys)saveChats(keys,next);return next;});};
  const setMessages=useCallback((fn)=>updChat("messages",fn),[activeId,keys]);
  const setTodos=useCallback((fn)=>updChat("todos",fn),[activeId,keys]);
  const setNotes=useCallback((fn)=>updChat("notes",fn),[activeId,keys]);

  const togglePin=useCallback((idx)=>{setChats(prev=>{const next=prev.map(c=>{if(c.id!==activeId)return c;const p=c.pins||[];return{...c,pins:p.includes(idx)?p.filter(i=>i!==idx):[...p,idx]};});if(keys)saveChats(keys,next);return next;});},[activeId,keys]);
  const goToPin=useCallback((idx)=>{const el=document.getElementById(`msg-${idx}`);if(el){el.scrollIntoView({behavior:"smooth",block:"center"});setHlIdx(idx);setTimeout(()=>setHlIdx(null),1600);}},[]);

  useEffect(()=>{endRef.current?.scrollIntoView({behavior:"smooth"});},[messages,loading]);

  const newChat=useCallback(()=>{const id=uid();const ch={id,title:"New conversation",messages:[],todos:[],notes:[],pins:[],created:Date.now()};setChats(p=>{const n=[ch,...p];if(keys)saveChats(keys,n);return n;});setActiveId(id);setInput("");setFiles([]);setError("");},[keys]);
  const deleteChat=useCallback((id)=>{setChats(p=>{const n=p.filter(c=>c.id!==id);if(keys)saveChats(keys,n);if(activeId===id&&n.length)setActiveId(n[0].id);else if(!n.length)setActiveId(null);return n;});},[activeId,keys]);
  useEffect(()=>{if(keys&&chats.length===0)newChat();},[keys]);

  const trackU=useCallback((model,inT,outT)=>{const pr=PRICING[model]||{i:1,o:1};const cost=(inT*pr.i+outT*pr.o)/1e6;const isC=model.startsWith("claude"),isG=model.startsWith("gpt");
    setUsage(prev=>{const n={sessions:[...prev.sessions,{model,inTok:inT,outTok:outT,cost,time:Date.now()}],total:{...prev.total,cIn:prev.total.cIn+(isC?inT:0),cOut:prev.total.cOut+(isC?outT:0),gIn:prev.total.gIn+(isG?inT:0),gOut:prev.total.gOut+(isG?outT:0),gemIn:prev.total.gemIn+(!isC&&!isG?inT:0),gemOut:prev.total.gemOut+(!isC&&!isG?outT:0),cCost:prev.total.cCost+(isC?cost:0),gCost:prev.total.gCost+(isG?cost:0),gemCost:prev.total.gemCost+(!isC&&!isG?cost:0)}};saveUsage(n);return n;});},[]);

  /* ── Files ── */
  const processFiles=useCallback(async(fl)=>{const nf=[];for(const f of fl){if(f.size>20*1024*1024)continue;try{const e={name:f.name,sizeLabel:fmtSize(f.size),mediaType:f.type||"application/octet-stream",isImage:IMG_T.includes(f.type),isPdf:f.type==="application/pdf",textContent:null,base64:null};if(e.isImage||e.isPdf)e.base64=await toB64(f);else{try{e.textContent=await toText(f);e.base64=await toB64(f);}catch{continue;}}nf.push(e);}catch{}}if(nf.length)setFiles(p=>[...p,...nf]);},[]);
  useEffect(()=>{const h=async(e)=>{const items=e.clipboardData?.items;if(!items)return;const imgs=[];for(const it of items)if(it.type.startsWith("image/")){const f=it.getAsFile();if(f)imgs.push(f);}if(imgs.length){e.preventDefault();processFiles(imgs);}};window.addEventListener("paste",h);return()=>window.removeEventListener("paste",h);},[processFiles]);

  // Selection popup for tasks
  const[selPop,setSelPop]=useState(null);
  useEffect(()=>{const up=()=>setTimeout(()=>{const s=window.getSelection();const t=s?.toString().trim();if(t&&t.length>2){const r=s.getRangeAt(0).getBoundingClientRect();setSelPop({text:t,x:r.right+6,y:r.top+r.height/2});}else setSelPop(null);},10);const dn=()=>setSelPop(null);document.addEventListener("mouseup",up);document.addEventListener("mousedown",dn);return()=>{document.removeEventListener("mouseup",up);document.removeEventListener("mousedown",dn);};},[]);
  const addTask=(text)=>{const s=text.length>100?text.slice(0,100)+"…":text;setTodos(p=>[...p,{id:uid(),text:s,done:false,created:Date.now()}]);setPanel(true);track('task_created');};

  /* ── Call Helper ── */
  const callAI=useCallback(async(ai,hist,sys)=>{
    const key=ai==="claude"?keys.claudeKey:ai==="gpt"?keys.gptKey:keys.geminiKey;
    const model=selModels[ai];
    return await CALLERS[ai](hist,key,model,sys,webSearch);
  },[keys,selModels,webSearch]);

  /* ── Send ── */
  const send=useCallback(async(text)=>{
    if((!text.trim()&&!files.length)||loading||!activeId)return;
    const userMsg={sender:"user",text:text.trim()||(files.length?`[Uploaded ${files.length} file${files.length>1?"s":""}]`:""),files:files.length?[...files]:undefined};
    const hist=incognito?[userMsg]:[...messages,userMsg];
    if(!incognito)setMessages(hist);else setMessages(p=>[...p,userMsg]);
    if(messages.length===0&&text.trim())setChats(p=>{const n=p.map(c=>c.id===activeId?{...c,title:(incognito?"🕶 ":"")+text.trim().slice(0,50)}:c);if(keys)saveChats(keys,n);return n;});
    setInput("");setFiles([]);setError("");
    track('message_sent',{mode,activeAIs:activeAIs.join(","),incognito,webSearch});
    if(userMsg.files?.length)track('file_uploaded',{count:userMsg.files.length});
    const sys=MODE_P[mode]||MODE_P.research;
    const ais=activeAIs.filter(a=>availableAIs.includes(a));
    if(ais.length===0){setError("No models selected.");return;}
    try{
      if(mode==="research"){
        setLoading("both");
        const results=await Promise.all(ais.map(ai=>callAI(ai,hist,sys)));
        const newMsgs=ais.map((ai,i)=>({sender:ai,text:results[i].text}));
        results.forEach((r,i)=>trackU(selModels[ais[i]],r.inTok,r.outTok));
        setMessages(p=>[...p,...newMsgs]);
      } else if(mode==="debate"){
        let dH=[...hist];const maxR=3;
        for(let round=0;round<maxR;round++){
          for(let di=0;di<ais.length;di++){
            const ai=ais[di];setLoading(ai);
            let sp=sys;
            if(round===0&&di===0)sp+=`\nYou open this debate. Present your analysis. Goal: find the best answer.`;
            else if(round===maxR-1&&di===ais.length-1)sp+=`\nFinal round. Synthesize all arguments into a balanced conclusion.`;
            else{const others=ais.filter((_,j)=>j!==di).map(a=>AI_MODELS[a].name).join(" and ");sp+=`\n${others} already argued. Respond: agree where valid, challenge where flawed.`;}
            sp+=`\n[Round ${round+1}/${maxR}]`;
            const res=await callAI(ai,dH,sp);trackU(selModels[ai],res.inTok,res.outTok);
            const msg={sender:ai,text:res.text};dH=[...dH,msg];setMessages(p=>[...p,msg]);
            if(round>0&&res.text.includes("[STATUS: CONVERGING]")&&di===ais.length-1){round=maxR;break;}
          }
        }
      } else if(mode==="teamplay"){
        const coord=ais[0];const others=ais.slice(1);const names=ais.map(a=>AI_MODELS[a].name).join(", ");
        setLoading(coord);
        const planSys=sys+`\nYou are COORDINATOR. Break the task into parts, assign each to ${names}. Define success criteria. Format: [PLAN]...[/PLAN] then execute YOUR part.`;
        const plan=await callAI(coord,hist,planSys);trackU(selModels[coord],plan.inTok,plan.outTok);
        let tH=[...hist,{sender:coord,text:plan.text}];setMessages(p=>[...p,{sender:coord,text:plan.text}]);
        for(const ai of others){
          setLoading(ai);
          const execSys=sys+`\nFind YOUR role in the [PLAN]. Execute ONLY your part. Start with [MY ROLE: ...].`;
          const res=await callAI(ai,tH,execSys);trackU(selModels[ai],res.inTok,res.outTok);
          tH=[...tH,{sender:ai,text:res.text}];setMessages(p=>[...p,{sender:ai,text:res.text}]);
        }
      }
    }catch(e){setError(e.message);}finally{setLoading(null);setTimeout(()=>{if(inputRef.current)inputRef.current.style.height="32px";inputRef.current?.focus();},50);}
  },[messages,loading,mode,keys,files,activeId,selModels,incognito,webSearch,activeAIs,availableAIs,trackU,setMessages,callAI]);

  if(!keys)return<Setup onComplete={setKeys}/>;
  const canSend=(input.trim()||files.length)&&!loading&&activeId;
  const sel={background:P.white,border:`1px solid ${P.g200}`,borderRadius:R.sm,color:P.g600,fontSize:11,padding:"4px 6px",cursor:"pointer",fontWeight:500,fontFamily:font,outline:"none"};

  return<div style={{height:"100vh",background:P.white,fontFamily:font,display:"flex",overflow:"hidden"}} onDrop={e=>{e.preventDefault();setDragOver(false);if(e.dataTransfer.files.length)processFiles(Array.from(e.dataTransfer.files));}} onDragOver={e=>{e.preventDefault();setDragOver(true);}} onDragLeave={()=>setDragOver(false)}>
    <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600;9..40,700&family=Pretendard:wght@400;500;600;700&display=swap');
      *{box-sizing:border-box;margin:0;padding:0}
      @keyframes bloomIn{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
      @keyframes pulse{0%,80%,100%{transform:scale(0.5);opacity:0.25}40%{transform:scale(1);opacity:0.7}}
      @keyframes hlFlash{0%{background:${P.cobaltFaint}}50%{background:${P.cobaltFaint}}100%{background:transparent}}
      textarea:focus,input:focus{outline:none}button{font-family:inherit}button:active{transform:scale(0.97)}
      ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:${P.g200};border-radius:3px}
      select{appearance:none;font-family:inherit}`}</style>

    {dragOver&&<div style={{position:"fixed",inset:0,zIndex:999,background:`${P.cobalt}12`,border:`3px dashed ${P.cobalt}`,borderRadius:16,display:"flex",alignItems:"center",justifyContent:"center",pointerEvents:"none"}}><div style={{background:P.white,padding:"24px 40px",borderRadius:R.lg,fontSize:15,fontWeight:600,color:P.cobalt}}>Drop files here</div></div>}
    <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf,.txt,.csv,.json,.md,.html" style={{display:"none"}} onChange={e=>{if(e.target.files.length)processFiles(Array.from(e.target.files));e.target.value="";}}/>

    <Sidebar chats={chats} activeId={activeId} onSelect={setActiveId} onNew={newChat} onDelete={deleteChat}/>

    <div style={{flex:1,display:"flex",flexDirection:"column",minWidth:0}}>
      {/* Header */}
      <div style={{padding:"10px 20px",borderBottom:`1px solid ${P.g100}`,display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,flexWrap:"wrap",gap:6}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <div style={{width:28,height:28,borderRadius:7,background:P.cobalt,display:"flex",alignItems:"center",justifyContent:"center"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg></div>
          <span style={{fontSize:14,fontWeight:700,color:P.g900}}>Blooming</span>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:5,flexWrap:"wrap"}}>
          {/* Model selectors for each available AI */}
          {availableAIs.map(ai=>{const m=AI_MODELS[ai];return<div key={ai} style={{display:"flex",alignItems:"center",gap:3}}>
            <span style={{fontSize:10,color:m.color,fontWeight:600,display:"flex",alignItems:"center",gap:2}}>{m.logo}{m.name[0]}</span>
            <select value={selModels[ai]} onChange={e=>setSelModels(p=>({...p,[ai]:e.target.value}))} style={sel}>{m.models.map(md=><option key={md.id} value={md.id}>{md.label}</option>)}</select>
          </div>;})}
          <button onClick={()=>setIncognito(!incognito)} style={{padding:"5px 8px",background:incognito?P.g900:P.g50,border:`1px solid ${incognito?P.g900:P.g200}`,borderRadius:R.sm,color:incognito?"#fff":P.g500,fontSize:10,fontWeight:500,cursor:"pointer"}}>{incognito?"🕶":"Incognito"}</button>
          <button onClick={()=>setWebSearch(!webSearch)} style={{padding:"5px 8px",background:webSearch?P.green:P.g50,border:`1px solid ${webSearch?P.green:P.g200}`,borderRadius:R.sm,color:webSearch?"#fff":P.g500,fontSize:10,fontWeight:500,cursor:"pointer"}}>{webSearch?"🌐":"Web"}</button>
          <button onClick={()=>setPanel(!panel)} style={{padding:"5px 8px",background:panel?P.cobaltFaint:P.g50,border:`1px solid ${panel?P.cobaltMuted+"50":P.g200}`,borderRadius:R.sm,color:panel?P.cobalt:P.g500,fontSize:10,fontWeight:500,cursor:"pointer"}}>{panel?"Panel ✕":"Panel"}</button>
        </div>
      </div>

      {/* Messages */}
      <div style={{flex:1,overflowY:"auto",padding:"0 20px"}}>
        <div style={{maxWidth:660,margin:"0 auto"}}>
          {messages.length===0&&activeId&&<div style={{textAlign:"center",padding:"70px 20px",animation:"bloomIn 0.6s ease"}}>
            <div style={{width:52,height:52,borderRadius:14,background:P.cobaltFaint,display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:14}}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={P.cobalt} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg></div>
            <h2 style={{fontSize:17,fontWeight:600,color:P.g800,margin:"0 0 6px"}}>Start a conversation</h2>
            <p style={{fontSize:13,color:P.g400,lineHeight:1.6}}>Paste screenshots (Ctrl+V), drop files, or type a message.</p>
          </div>}
          {messages.map((m,i)=><Msg key={i} msg={m} idx={i} onPin={togglePin} isPinned={pins.includes(i)} isHL={hlIdx===i}/>)}
          {loading&&<Typing sender={loading==="both"?activeAIs[0]||"claude":loading}/>}
          {loading==="both"&&activeAIs.slice(1).map(ai=><Typing key={ai} sender={ai}/>)}
          {error&&<div style={{padding:"8px 12px",margin:"8px 0",background:"#FEF2F2",border:"1px solid #FECACA",borderRadius:R.md,color:P.red,fontSize:12}}>{error}</div>}
          <div ref={endRef}/>
        </div>
      </div>

      {selPop&&<button onMouseDown={e=>{e.preventDefault();e.stopPropagation();addTask(selPop.text);setSelPop(null);window.getSelection()?.removeAllRanges();}} style={{position:"fixed",left:selPop.x,top:selPop.y-16,zIndex:100,width:28,height:28,borderRadius:8,background:P.cobalt,border:"none",color:"#fff",fontSize:14,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 2px 10px rgba(0,0,0,0.15)",animation:"bloomIn 0.15s ease"}}>+</button>}

      {/* Input area */}
      <div style={{padding:"10px 20px 16px",maxWidth:660,width:"100%",margin:"0 auto"}}>
        {/* Mode selector + AI toggles */}
        <div style={{display:"flex",gap:4,marginBottom:8,flexWrap:"wrap",alignItems:"center"}}>
          {MODES.map(md=><button key={md.id} onClick={()=>setMode(md.id)} style={{padding:"4px 12px",borderRadius:16,border:`1.5px solid ${mode===md.id?md.color+"50":P.g200}`,background:mode===md.id?md.color+"10":"transparent",color:mode===md.id?md.color:P.g400,fontSize:11,fontWeight:mode===md.id?600:400,cursor:"pointer"}}>{md.label}</button>)}
          <div style={{width:1,height:16,background:P.g200,margin:"0 4px"}}/>
          {/* AI toggle chips with logos */}
          {availableAIs.map(ai=>{const m=AI_MODELS[ai];const on=activeAIs.includes(ai);return<button key={ai} onClick={()=>toggleAI(ai)} style={{padding:"4px 10px",borderRadius:16,border:`1.5px solid ${on?m.color+"50":P.g200}`,background:on?m.bg:"transparent",color:on?m.color:P.g400,fontSize:11,fontWeight:on?600:400,cursor:"pointer",display:"flex",alignItems:"center",gap:4,opacity:on?1:0.5}}>
            <span style={{display:"flex",alignItems:"center"}}>{m.logo}</span>{m.name}
          </button>;})}
          {incognito&&<span style={{fontSize:10,color:P.g400,marginLeft:4}}>🕶 No context</span>}
        </div>
        {files.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8,padding:"7px 10px",background:P.g50,borderRadius:R.md,border:`1px solid ${P.g100}`}}>{files.map((f,i)=><FileChip key={i} file={f} onRemove={()=>setFiles(p=>p.filter((_,j)=>j!==i))}/>)}</div>}
        <div style={{display:"flex",gap:6,alignItems:"center",background:P.white,borderRadius:R.lg,border:`1.5px solid ${P.g200}`,padding:"8px 12px",boxShadow:"0 1px 2px rgba(0,0,0,0.04)"}} onFocus={e=>{e.currentTarget.style.borderColor=P.cobaltMuted;}} onBlur={e=>{e.currentTarget.style.borderColor=P.g200;}}>
          <button onClick={()=>fileInputRef.current?.click()} style={{width:32,height:32,borderRadius:R.md,background:"transparent",border:`1px solid ${P.g200}`,color:P.g400,cursor:"pointer",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}} onMouseEnter={e=>{e.currentTarget.style.background=P.cobaltFaint;e.currentTarget.style.color=P.cobalt;}} onMouseLeave={e=>{e.currentTarget.style.background="transparent";e.currentTarget.style.color=P.g400;}}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg></button>
          <textarea ref={inputRef} value={input} onChange={e=>{setInput(e.target.value);e.target.style.height="auto";e.target.style.height=Math.min(e.target.scrollHeight,100)+"px";}} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send(input);}}} placeholder="Type your message..." rows={1} style={{flex:1,background:"transparent",border:"none",color:P.g800,fontSize:13.5,lineHeight:"32px",resize:"none",outline:"none",height:32,minHeight:32,maxHeight:100,fontFamily:font,padding:0}}/>
          <button onClick={()=>send(input)} disabled={!canSend} style={{width:32,height:32,borderRadius:R.md,background:canSend?P.cobalt:P.g100,border:"none",color:canSend?"#fff":P.g300,fontSize:14,cursor:canSend?"pointer":"default",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:canSend?`0 2px 8px ${P.cobalt}25`:"none"}}>↑</button>
        </div>
        <p style={{textAlign:"center",fontSize:10,color:P.g300,marginTop:6}}>Blooming your idea</p>
      </div>
    </div>

    {panel&&<div style={{width:370,flexShrink:0,height:"100vh"}}><RPanel todos={todos} setTodos={setTodos} notes={notes} setNotes={setNotes} usage={usage} messages={messages} pins={pins} onGoToPin={goToPin} onClose={()=>setPanel(false)}/></div>}
  </div>;
}

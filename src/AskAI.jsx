import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, X, Send, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
const AI_ENDPOINT = import.meta.env.VITE_ZELVON_AI_ENDPOINT || "";
const quickQuestions = ["What services does Zelvon Studios offer?","How do I start a project?","How can I contact the team?"];
function localAnswer(question) {
 const q=question.toLowerCase();
 if(/service|offer|do you do/.test(q)) return "Zelvon Studios works across website design and development, Discord community development, social media management and Roblox game development. Visit Services for details.";
 if(/project|hire|start|work with|request/.test(q)) return "To discuss a project, open Contact and send a project request. You can use My Tickets to follow up.";
 if(/contact|email|discord|instagram/.test(q)) return "Reach Zelvon Studios through the Contact page or the social links in the website footer.";
 if(/ticket|track|message staff/.test(q)) return "Open My Tickets and sign in with the email and password used for your project request.";
 if(/founder|staff|team|member/.test(q)) return "Visit Team for public team information. Private Founder and Studio areas are restricted to authorised accounts.";
 if(/promo|discount|code|offer/.test(q)) return "Check website announcements for current promotions and their terms.";
 if(/who are you|what are you/.test(q)) return "I’m the Zelvon Studios website assistant. I can help explain the studio, its services and how to get in touch.";
 return "I can answer basic questions about Zelvon Studios right now. Live AI for general questions will be available after the secure assistant service is connected. You can also use Contact to ask the team.";
}
export default function AskAI() {
 const [open,setOpen]=useState(false),[messages,setMessages]=useState([{role:"assistant",content:"Hi! I’m the Zelvon Studios assistant. Ask me about the studio, services, projects or website."}]),[draft,setDraft]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 async function send(value=draft) {
  const question=value.trim(); if(!question||busy)return;
  setMessages(old=>[...old,{role:"user",content:question}]);setDraft("");setBusy(true);setNotice("");
  try {
   if(!AI_ENDPOINT){await new Promise(r=>setTimeout(r,350));setMessages(old=>[...old,{role:"assistant",content:localAnswer(question)}]);setNotice("Website help is active. General AI answers are waiting for the secure service connection.");}
   else {const response=await fetch(AI_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:[...messages.slice(-8),{role:"user",content:question}].map(m=>({role:m.role,content:m.content}))})});if(!response.ok)throw new Error();const data=await response.json();if(!data.reply)throw new Error();setMessages(old=>[...old,{role:"assistant",content:data.reply}]);}
  } catch {setMessages(old=>[...old,{role:"assistant",content:"I couldn’t reach the assistant service just now. Please try again, or contact the Zelvon Studios team."}]);}
  finally{setBusy(false);}
 }
 return <>
  <button className="ask-ai-launcher" onClick={()=>setOpen(v=>!v)} aria-label={open?"Close Ask Zelvon AI":"Open Ask Zelvon AI"}>{open?<X size={21}/>:<><Sparkles size={18}/><span>Ask AI</span></>}</button>
  <AnimatePresence>{open&&<motion.aside className="ask-ai-panel" initial={{opacity:0,y:18,scale:.97}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:18,scale:.97}} transition={{duration:.2}} aria-label="Ask Zelvon AI chat">
   <header className="ask-ai-head"><div className="ask-ai-avatar"><Bot size={20}/></div><div><b>Ask Zelvon AI</b><small>Zelvon Studios assistant</small></div><button onClick={()=>setOpen(false)} aria-label="Close chat"><X size={18}/></button></header>
   <div className="ask-ai-messages" aria-live="polite">{messages.map((m,i)=><div key={i} className={"ask-ai-message "+m.role}><p>{m.content}</p></div>)}{busy&&<div className="ask-ai-message assistant"><p className="ask-ai-typing">Thinking…</p></div>}</div>
   {messages.length===1&&<div className="ask-ai-suggestions">{quickQuestions.map(q=><button key={q} onClick={()=>send(q)}>{q}</button>)}</div>}
   {notice&&<small className="ask-ai-notice">{notice}</small>}
   <form className="ask-ai-compose" onSubmit={e=>{e.preventDefault();send();}}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Ask a question…" maxLength={1200} aria-label="Your question"/><button type="submit" disabled={busy||!draft.trim()} aria-label="Send question"><Send size={17}/></button></form>
   <div className="ask-ai-links"><Link to="/services" onClick={()=>setOpen(false)}>Services</Link><Link to="/contact" onClick={()=>setOpen(false)}>Contact</Link><Link to="/faq" onClick={()=>setOpen(false)}>FAQ</Link></div>
  </motion.aside>}</AnimatePresence>
 </>;
}

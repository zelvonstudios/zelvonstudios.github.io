import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { addDoc, collection, doc, onSnapshot, orderBy, query, serverTimestamp, where } from "firebase/firestore";
import { ArrowLeft, Send, Ticket } from "lucide-react";
import { auth, db } from "./firebase";

export default function Tickets() {
 const { ticketId } = useParams();
 const navigate = useNavigate();
 const [user,setUser] = useState(auth.currentUser);
 const [tickets,setTickets] = useState([]);
 const [selected,setSelected] = useState(null);
 const [messages,setMessages] = useState([]);
 const [draft,setDraft] = useState("");
 const [busy,setBusy] = useState(false);
 const [error,setError] = useState("");
 useEffect(()=>{const off=auth.onAuthStateChanged(setUser);return off;},[]);
 useEffect(()=>{
  if(!user){setTickets([]);return;}
  return onSnapshot(query(collection(db,"projectSubmissions"),where("clientUid","==",user.uid),orderBy("createdAt","desc")),snap=>setTickets(snap.docs.map(d=>({id:d.id,...d.data()})).filter(t=>t.clientUid===user.uid)),e=>setError("Could not load your tickets: "+e.message));
 },[user]);
 useEffect(()=>{
  const ticket=tickets.find(t=>t.id===ticketId);
  setSelected(ticket||null);
  if(!user||!ticketId||!ticket)return;
  return onSnapshot(query(collection(db,"projectSubmissions",ticketId,"messages"),orderBy("createdAt","asc")),snap=>setMessages(snap.docs.map(d=>({id:d.id,...d.data()}))),e=>setError("Could not load conversation: "+e.message));
 },[user,ticketId,tickets]);
 async function login(){setError("");try{const result=await signInWithPopup(auth,new GoogleAuthProvider());setUser(result.user);}catch(e){setError(e.message||"Google sign-in failed.");}}
 async function send(e){e.preventDefault();if(!draft.trim()||!user||!selected)return;setBusy(true);setError("");try{await addDoc(collection(db,"projectSubmissions",selected.id,"messages"),{text:draft.trim(),senderUid:user.uid,senderName:user.displayName||user.email||"Client",senderRole:"client",createdAt:serverTimestamp()});setDraft("");}catch(e){setError("Message could not be sent: "+e.message);}finally{setBusy(false);}}
 if(!user)return <main className="container page-intro"><span className="eyebrow">CLIENT TICKET CENTRE</span><h1>Your project tickets</h1><p>Sign in with the same Google account you use in your Zelvon Profile Centre to view and discuss your project tickets.</p><button className="primary-btn" onClick={login}>Continue with Google</button>{error&&<p className="form-error">{error}</p>}</main>;
 return <main className="container" style={{paddingTop:48,paddingBottom:80,maxWidth:980}}>
  <button className="secondary-btn" onClick={()=>navigate("/")}><ArrowLeft size={16}/> Back to website</button>
  <div className="page-intro"><span className="eyebrow">CLIENT TICKET CENTRE</span><h1>My tickets</h1><p>View your project requests and continue the conversation with the Zelvon team.</p></div>
  {!ticketId?<section className="portal-project-list">{tickets.length?tickets.map(t=><article className="portal-project-card" key={t.id}><div className="portal-project-head"><div><b>{t.subject||"Project request"}</b><small>{t.createdAt?.toDate?t.createdAt.toDate().toLocaleString():"Recently submitted"}</small></div><span className="team-role-pill">{t.status||"Open"}</span></div><p>{t.message}</p><button className="primary-btn" onClick={()=>navigate("/my-tickets/"+t.id)}>Open conversation</button></article>):<p>You don't have any tickets linked to this Google account yet. New tickets submitted while signed in will appear here.</p>}</section>:selected?<section className="contact-form"><div className="portal-project-head"><div><h2>{selected.subject}</h2><small>Ticket status: {selected.status||"Open"}</small></div><button className="secondary-btn" onClick={()=>navigate("/my-tickets")}>All tickets</button></div><div style={{padding:"18px 0",minHeight:220}}>{messages.map(m=><article key={m.id} style={{padding:14,marginBottom:10,border:"1px solid var(--line)",borderRadius:12,background:m.senderUid===user.uid?"var(--soft)":"var(--surface)"}}><b>{m.senderName||"Zelvon team"}</b><small style={{display:"block",opacity:.7}}>{m.senderRole==="staff"?"Studio team":"You"}</small><p style={{whiteSpace:"pre-wrap",marginBottom:0}}>{m.text}</p></article>)}{!messages.length&&<p>Conversation started. Send a message to discuss your project with the team.</p>}</div><form onSubmit={send}><label className="cms-field"><span>Your message</span><textarea rows="4" maxLength={4000} required value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message to the Zelvon team…"/></label><button className="primary-btn" disabled={busy||!draft.trim()}>{busy?"Sending…":"Send message"} <Send size={15}/></button></form>{error&&<p className="form-error">{error}</p>}</section>:<p>Ticket not found in this account. <button onClick={()=>navigate("/my-tickets")}>Return to your tickets</button></p>}
 </main>;
}

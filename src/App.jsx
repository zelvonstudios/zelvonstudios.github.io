
import React, { createContext, useContext, useEffect, useState } from "react";
import {
  HashRouter, Link, NavLink, Route, Routes,
  useLocation, useNavigate
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, Menu, X, Sparkles, UserRound, Crown, Camera, Save, Globe, ChevronDown, Snowflake,
  ShieldCheck, Users, Heart, FolderKanban, TrendingUp,
  MessageCircle, Instagram, Mail, Palette, Bot,
  LayoutDashboard, LogOut, LockKeyhole, CheckCircle2,
  MessagesSquare, Share2, PanelsTopLeft, Gamepad2,
  Newspaper, Presentation, Lightbulb, Rocket, Image,
  BarChart3, Settings, Minus, Plus, Send, Search
} from "lucide-react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from "firebase/auth";
import { auth, db } from "./firebase";
import { addDoc, collection, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";

import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FounderTools, StudioTools } from "./Portal";
import { services, navItems, impactItems, galleryImages } from "./data";
import Contact from "./Contact";
import Tickets from "./Tickets";
import AskAI from "./AskAI";

const FOUNDER_UID = "Ud7nDLSttxScaejS4bNeLB1v1ea2";
const SiteContentContext = createContext({});
const iconMap = { MessagesSquare, Share2, PanelsTopLeft, Gamepad2, Bot, Sparkles, ShieldCheck, Lightbulb };
const ease = [0.22, 1, 0.36, 1];

async function compressProfileImage(file, maxBytes=240*1024) {
  if (!file || !file.type.startsWith("image/")) throw new Error("Choose an image file.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d"); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  let blob = null; for (const quality of [0.76,0.66,0.56,0.46,0.36]) { blob = await new Promise(resolve => canvas.toBlob(resolve,"image/webp",quality)); if (blob && blob.size <= maxBytes) break; }
  if (!blob || blob.size > maxBytes) throw new Error("Image is too large after compression. Try a smaller image.");
  return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error("Could not read this image."));reader.readAsDataURL(blob);});
}

async function uploadAnimatedProfileAsset(file,uid){if(!file||file.type!=="image/gif")throw new Error("Choose an animated GIF.");if(file.size>5*1024*1024)throw new Error("Animated GIFs must be 5 MB or smaller.");const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error("Could not read the GIF."));reader.readAsDataURL(file)});const base64=dataUrl.split(",")[1]||"";const chunkSize=350000;const chunkCount=Math.ceil(base64.length/chunkSize);const asset=await addDoc(collection(db,"siteAssets"),{filename:file.name,mimeType:"image/gif",animated:true,chunkCount,uploadedAt:serverTimestamp(),uploadedBy:uid});for(let i=0;i<chunkCount;i++)await setDoc(doc(db,"siteAssets",asset.id,"chunks",String(i)),{index:i,data:base64.slice(i*chunkSize,(i+1)*chunkSize)});return "firestore://"+asset.id;}

function ManagedImage({src,...props}) {
  const [resolved,setResolved]=useState(src||"");
  useEffect(()=>{
    let live=true;
    if(!src || !src.startsWith("firestore://")){setResolved(src||"");return ()=>{live=false};}
    setResolved("");
    const assetId=src.slice("firestore://".length);
    getDoc(doc(db,"siteAssets",assetId)).then(async snap=>{if(!snap.exists()){if(live)setResolved("");return}const meta=snap.data();if(meta.chunkCount){const parts=await Promise.all(Array.from({length:meta.chunkCount},(_,i)=>getDoc(doc(db,"siteAssets",assetId,"chunks",String(i)))));const base64=parts.map(x=>x.data()?.data||"").join("");if(live)setResolved("data:"+(meta.mimeType||"image/gif")+";base64,"+base64)}else if(live)setResolved(meta.dataUrl||"")}).catch(()=>{if(live)setResolved("")});
    return ()=>{live=false};
  },[src]);
  return <img src={resolved||undefined} {...props}/>;
}

function ManagedProfileBackground({src}) {
  const [url,setUrl]=useState("");
  useEffect(()=>{
    let live=true;
    if(!src){setUrl("");return()=>{live=false};}
    if(!src.startsWith("firestore://")){setUrl(src);return()=>{live=false};}
    getDoc(doc(db,"siteAssets",src.slice(11))).then(async snap=>{if(!snap.exists()){if(live)setUrl("");return}const meta=snap.data();if(meta.chunkCount){const parts=await Promise.all(Array.from({length:meta.chunkCount},(_,i)=>getDoc(doc(db,"siteAssets",src.slice(11),"chunks",String(i)))));const base64=parts.map(x=>x.data()?.data||"").join("");if(live)setUrl("data:"+(meta.mimeType||"image/gif")+";base64,"+base64)}else if(live)setUrl(meta.dataUrl||"")}).catch(()=>{if(live)setUrl("");});
    return()=>{live=false};
  },[src]);
  return url?<div className="site-profile-background-image" style={{backgroundImage:"url("+url+")"}} aria-hidden="true"/>:null;
}

const PAGE_SEO = {
  "/studio": { title: "Studio Portal | Zelvon Studios", description: "Private workspace for authorised Zelvon Studios team members." },
  "/": { title: "Zelvon Studios | Website Design, Discord & Digital Development", description: "Zelvon Studios provides business branding, social media creatives, business presentations, digital support, website development, Discord community development and Roblox game development." },
  "/about": { title: "About Zelvon Studios | Our Studio & Approach", description: "Learn about Zelvon Studios, our creative approach and how we build thoughtful digital experiences." },
  "/services": { title: "Services | Zelvon Studios", description: "Explore Zelvon Studios services, including website design and development, Discord server development, social media management and Roblox game development." },
  "/team": { title: "Our Team | Zelvon Studios", description: "Meet the people and roles behind Zelvon Studios and our creative digital projects." },
  "/news": { title: "News & Updates | Zelvon Studios", description: "Read the latest studio announcements, project updates and news from Zelvon Studios." },
  "/presentations": { title: "Presentations | Zelvon Studios", description: "Explore presentations and featured work from Zelvon Studios." },
  "/reviews": { title: "Reviews | Zelvon Studios", description: "Read approved feedback and reviews about working with Zelvon Studios." },
  "/faq": { title: "FAQ | Zelvon Studios", description: "Find answers to common questions about Zelvon Studios, our services and starting a project." },
  "/contact": { title: "Contact Zelvon Studios | Start a Project", description: "Contact Zelvon Studios to discuss a website, Discord community, social media or Roblox development project." }
};

function RouteSeo() {
  const location = useLocation();
  useEffect(() => {
    const page = PAGE_SEO[location.pathname] || { title: "Private Studio Area | Zelvon Studios", description: "Secure private access for authorised Zelvon Studios team members." };
    document.title = page.title;
    let description = document.querySelector('meta[name="description"]');
    if (!description) { description = document.createElement("meta"); description.name = "description"; document.head.appendChild(description); }
    description.content = page.description;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.appendChild(canonical); }
    canonical.href = "https://zelvonstudios.github.io/" + (location.pathname === "/" ? "" : "#" + location.pathname);
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) { robots = document.createElement("meta"); robots.name = "robots"; document.head.appendChild(robots); }
    robots.content = location.pathname.startsWith("/founder") || location.pathname.startsWith("/studio") ? "noindex, nofollow" : "index, follow, max-image-preview:large";
  }, [location.pathname]);
  return null;
}

function SiteVisitTracker() {
  const location = useLocation();
  useEffect(() => {
    if (["/founder", "/studio", "/founder/dashboard", "/studio/dashboard"].includes(location.pathname)) return;
    const day = new Date().toISOString().slice(0,10);
    const key = "zelvon-view-" + day + "-" + location.pathname;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch {}
    addDoc(collection(db, "siteVisits"), { path: location.pathname || "/", day, createdAt: serverTimestamp() }).catch(() => {});
  }, [location.pathname]);
  return null;
}

function PageMotion({ children }) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: .38, ease }}
    >
      {children}
    </motion.main>
  );
}

function Header({ onCustomize }) {
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [section, setSection] = useState("profile");
  const [accountUser, setAccountUser] = useState(null);
  const [accountProfile, setAccountProfile] = useState(null);
  const [members, setMembers] = useState([]);
  const [presenceTick, setPresenceTick] = useState(Date.now());
  const [search, setSearch] = useState("");
  const [selectedMember, setSelectedMember] = useState(null);
  const [profileDraft, setProfileDraft] = useState({displayName:"",bio:"",instagramUrl:"",discordUrl:"",websiteUrl:"",photoUrl:"",backgroundUrl:""});
  const [canOpenPortal, setCanOpenPortal] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleMessage, setGoogleMessage] = useState("");
  const location = useLocation();
  const isFounder = accountUser?.uid === FOUNDER_UID;
  const portalPath = isFounder ? "/founder/dashboard" : "/studio/dashboard";
  const displayName = accountProfile?.displayName || accountUser?.displayName || (isFounder ? "Tanish" : "Zelvon member");
  const displayRole = isFounder ? "Founder" : (accountProfile?.role || "Member");
  const initials = displayName.split(/[\\s._-]+/).filter(Boolean).slice(0,2).map(x=>x[0]?.toUpperCase()).join("") || "Z";

  useEffect(() => { setOpen(false); setMenuOpen(false); }, [location.pathname]);
  useEffect(() => onAuthStateChanged(auth, async currentUser => {
    setAccountUser(currentUser || null);
    if (!currentUser) { setAccountProfile(null); setCanOpenPortal(false); return; }
    setCanOpenPortal(currentUser.uid === FOUNDER_UID);
    try {
      const profileSnap = await getDoc(doc(db, "publicProfiles", currentUser.uid));
      let safeProfile = profileSnap.exists() ? profileSnap.data() : null;
      let staffRecord = null;
      if (currentUser.uid !== FOUNDER_UID) { const staffSnap = await getDoc(doc(db,"staffProfiles",currentUser.uid)); staffRecord = staffSnap.exists() ? staffSnap.data() : null; }
      const suspensionEnd = staffRecord?.suspensionUntil?.toMillis?.() || staffRecord?.suspensionUntil?.toDate?.()?.getTime?.() || 0;
      const approvedStaff = !!staffRecord && (staffRecord.active === true || (staffRecord.status === "Suspended" && suspensionEnd > 0 && suspensionEnd <= Date.now()));
      setCanOpenPortal(currentUser.uid === FOUNDER_UID || approvedStaff);
      if (!safeProfile && currentUser.uid === FOUNDER_UID) {
        safeProfile = {uid:currentUser.uid,displayName:currentUser.displayName||"Tanish",username:"",role:"Founder",bio:"",photoUrl:"",instagramUrl:"",discordUrl:"",websiteUrl:"",status:"active"};
        await setDoc(doc(db,"publicProfiles",currentUser.uid),safeProfile);
      } else if (!safeProfile && approvedStaff) {
        safeProfile = {uid:currentUser.uid,displayName:staffRecord.name||staffRecord.username||currentUser.displayName||"Zelvon member",username:staffRecord.username||"",role:staffRecord.role||"Member",bio:"",photoUrl:"",backgroundUrl:"",instagramUrl:"",discordUrl:"",websiteUrl:"",status:"active"};
        await setDoc(doc(db,"publicProfiles",currentUser.uid),safeProfile);
      } else if (!safeProfile) {
        safeProfile = {uid:currentUser.uid,displayName:currentUser.displayName||"Zelvon member",username:"",role:"Member",bio:"",photoUrl:"",backgroundUrl:"",instagramUrl:"",discordUrl:"",websiteUrl:"",status:"active"};
        await setDoc(doc(db,"publicProfiles",currentUser.uid),safeProfile);
      }
      setAccountProfile(safeProfile);
      setProfileDraft({displayName:safeProfile?.displayName||currentUser.displayName||"",bio:safeProfile?.bio||"",instagramUrl:safeProfile?.instagramUrl||"",discordUrl:safeProfile?.discordUrl||"",websiteUrl:safeProfile?.websiteUrl||"",photoUrl:safeProfile?.photoUrl||"",backgroundUrl:safeProfile?.backgroundUrl||""});
    } catch { setAccountProfile(null); }
  }), []);
  useEffect(() => {
    if (!open || section !== "members") return;
    return onSnapshot(collection(db, "publicProfiles"), snap => {
      setMembers(snap.docs.map(d => ({ id:d.id, ...d.data() })));
    }, () => setMembers([]));
  }, [open, section]);
  useEffect(() => {
    if (!open || section !== "members") return;
    const timer = setInterval(() => setPresenceTick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [open, section]);
  // Keep signed-in members marked online while they are actively using the site.
  // Members become offline automatically when their heartbeat is older than two minutes.
  useEffect(() => {
    if (!accountUser || !accountProfile) return;
    const profileRef = doc(db, "publicProfiles", accountUser.uid);
    const heartbeat = () => updateDoc(profileRef, { status: "active", lastSeen: serverTimestamp() }).catch(() => {});
    heartbeat();
    const timer = setInterval(heartbeat, 60000);
    return () => clearInterval(timer);
  }, [accountUser, accountProfile?.uid]);

  async function savePublicProfile() {
    if (!accountUser) return;
    setProfileBusy(true); setProfileMessage("");
    try {
      const clean = {
        displayName:profileDraft.displayName.trim().slice(0,60),
        bio:profileDraft.bio.trim().slice(0,240),
        instagramUrl:profileDraft.instagramUrl.trim().slice(0,300),
        discordUrl:profileDraft.discordUrl.trim().slice(0,300),
        websiteUrl:profileDraft.websiteUrl.trim().slice(0,300),
        photoUrl:profileDraft.photoUrl||"",
        backgroundUrl:profileDraft.backgroundUrl||"",
        updatedAt:serverTimestamp()
      };
      if (!clean.displayName) throw new Error("Please enter your display name.");
      await updateDoc(doc(db,"publicProfiles",accountUser.uid),clean);
      setAccountProfile(prev=>({...prev,...clean}));
      setProfileMessage("Your public profile has been updated.");
    } catch(e) { setProfileMessage(e.message || "Could not save your profile."); }
    finally { setProfileBusy(false); }
  }
  async function handleGoogleMemberSignIn() {
    setGoogleBusy(true); setGoogleMessage("");
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({prompt:"select_account"});
      await signInWithPopup(auth, provider);
      setSection("profile");
      setSelectedMember(null);
      setGoogleMessage("Google sign-in successful. Your member profile is ready.");
    } catch (error) {
      const code = error?.code || "";
      setGoogleMessage(code === "auth/popup-closed-by-user" ? "Sign-in was cancelled." :
        code === "auth/unauthorized-domain" ? "This website domain is not authorised in Firebase Authentication." :
        code === "auth/operation-not-allowed" ? "Google sign-in is not enabled in Firebase Authentication yet." :
        error?.message || "Google sign-in could not be completed.");
    } finally { setGoogleBusy(false); }
  }

  async function handleProfileSignOut() {
    await signOut(auth);
    setAccountUser(null); setAccountProfile(null); setCanOpenPortal(false); setOpen(false);
  }

  const visibleMembers = members.filter(member => {
    const haystack = [member.displayName, member.username, member.role, member.bio].join(" ").toLowerCase();
    return haystack.includes(search.toLowerCase());
  }).sort((a,b) => (a.id === FOUNDER_UID ? -1 : b.id === FOUNDER_UID ? 1 : 0));
  const memberIsOnline = member => {
    const seen = member.lastSeen?.toMillis ? member.lastSeen.toMillis() : (member.lastSeen?.seconds ? member.lastSeen.seconds * 1000 : 0);
    return !!seen && Date.now() - seen < 120000;
  };

  return (
    <>
      <header className="site-header">
        <div className="container nav-wrap">
          <Link to="/" className="brand" aria-label="Zelvon Studios home">
            <span className="brand-monogram" aria-hidden="true">ZS</span>
            <span className="brand-wordmark">ZELVON STUDIOS<small>Digital experiences, thoughtfully built.</small></span>
          </Link>
          <nav className={menuOpen ? "main-nav open" : "main-nav"} aria-label="Main navigation">
            {navItems.map(([label, path]) => <NavLink key={path} to={path} end={path === "/"} onClick={() => setMenuOpen(false)}>{label}{label === "Services" && <ChevronDown size={13}/>}</NavLink>)}
          </nav>
          <div className="nav-actions">
            <button className="customize-btn" onClick={onCustomize}><Palette size={16}/> Customize</button>
            <button className="site-profile-btn" type="button" onClick={() => {setOpen(true);setMenuOpen(false);setSection("profile");setSelectedMember(null);}} aria-label="Open Zelvon Profile Centre" title="Profile Centre">
              <span className="site-profile-trigger-avatar">{accountProfile?.photoUrl ? <ManagedImage src={accountProfile.photoUrl} alt=""/> : <UserRound size={21}/>}</span>
              <ChevronDown size={14}/>{accountUser && <i className="site-profile-online-dot" aria-label="Signed in"/>}
            </button>
            <button className="icon-btn menu-btn" aria-label={menuOpen ? "Close navigation" : "Open navigation"} onClick={() => setMenuOpen(value => !value)}>{menuOpen ? <X/> : <Menu/>}</button>
          </div>
        </div>
      </header>
      {open && <div className="site-profile-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setOpen(false);}}>
        <section className="site-profile-centre" role="dialog" aria-modal="true" aria-label="Zelvon Profile Centre">
          <aside className="site-profile-sidebar">
            <div className="site-profile-brand"><span className="site-profile-symbol"><Users size={18}/></span><div><b>Zelvon Profile Centre</b><small>People, identity & access</small></div></div>
            <div className="site-profile-user">
              <span className="site-profile-avatar">{accountProfile?.photoUrl?<ManagedImage src={accountProfile.photoUrl} alt=""/>:initials}</span>
              <div><b>{accountUser ? displayName : "Guest visitor"}</b><small>{accountUser ? displayRole : "Public access"}</small></div>
            </div>
            <button className={section==="profile"?"active":""} onClick={()=>{setSection("profile");setSelectedMember(null);}}><UserRound size={17}/> My Profile</button>
            <button className={section==="members"?"active":""} onClick={()=>{setSection("members");setSelectedMember(null);}}><Users size={17}/> Members</button>
            {canOpenPortal && <Link className="site-profile-portal-link" to={portalPath} onClick={()=>setOpen(false)}><Crown size={17}/>{isFounder?"Open Founder Portal":"Open Studio Portal"}<ArrowUpRight size={15}/></Link>}
            {accountUser && <button className="site-profile-signout" onClick={handleProfileSignOut}><LogOut size={16}/> Sign out of this account</button>}
            <div className="site-profile-sidebar-foot"><span>Public profiles show roles and approved profile details only.</span><button onClick={()=>setOpen(false)}><X size={16}/> Close</button></div>
          </aside>
          <div className="site-profile-main">
            <div className="site-profile-main-head"><div><span className="eyebrow">ZELVON STUDIOS</span><h2>{selectedMember ? "Member profile" : section==="members" ? "Our members" : "My profile"}</h2><p>{selectedMember ? "Public team profile" : section==="members" ? "Discover the people behind the studio." : "Your public identity and studio access."}</p></div><button className="icon-btn" onClick={()=>setOpen(false)} aria-label="Close profile centre"><X size={19}/></button></div>
            {selectedMember ? <div className="site-public-profile-card">
              <ManagedProfileBackground src={selectedMember.backgroundUrl}/>
              <span className="site-public-avatar">{selectedMember.photoUrl?<ManagedImage src={selectedMember.photoUrl} alt=""/>:(selectedMember.displayName||"Z").split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase()}</span>
              <h3>{selectedMember.displayName||"Zelvon member"}</h3><span className="site-public-role">{selectedMember.id===FOUNDER_UID?"Founder":selectedMember.role||"Member"}</span>
              <p>{selectedMember.bio||"A member of the Zelvon Studios team."}</p>
              <div className="site-public-links">{selectedMember.instagramUrl&&<a href={selectedMember.instagramUrl} target="_blank" rel="noreferrer"><Instagram size={16}/> Instagram</a>}{selectedMember.discordUrl&&<a href={selectedMember.discordUrl} target="_blank" rel="noreferrer"><MessageCircle size={16}/> Discord</a>}{selectedMember.websiteUrl&&<a href={selectedMember.websiteUrl} target="_blank" rel="noreferrer"><Globe size={16}/> Website / Contact</a>}</div>
              <button className="secondary-btn" onClick={()=>setSelectedMember(null)}>Back to members</button>
            </div> : section==="members" ? <div className="site-members-content">
              <label className="site-members-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search members by name or role..."/></label>
              <div className="site-members-grid">{visibleMembers.map(member=><button className="site-member-card" key={member.id} onClick={()=>setSelectedMember(member)}>
                <span className="site-public-avatar small">{member.photoUrl?<ManagedImage src={member.photoUrl} alt=""/>:(member.displayName||"Z").split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase()}</span>
                <span className="site-member-copy"><b>{member.displayName||"Zelvon member"}</b><small>{member.id===FOUNDER_UID?"Founder":member.role||"Member"}</small></span>
                <span className={memberIsOnline(member)?"site-member-presence online":"site-member-presence"}><i/>{memberIsOnline(member)?"Online":"Offline"}</span>
                <ArrowUpRight size={16}/>
              </button>)}
              {visibleMembers.length===0&&<p className="site-members-empty">No public member profiles found yet.</p>}</div>
            </div> : <div className="site-my-profile">
              <div className="site-public-profile-card compact"><ManagedProfileBackground src={accountProfile?.backgroundUrl}/><span className="site-public-avatar">{accountProfile?.photoUrl?<ManagedImage src={accountProfile.photoUrl} alt=""/>:initials}</span><h3>{accountUser?displayName:"Guest visitor"}</h3><span className="site-public-role">{accountUser?displayRole:"Not signed in"}</span><p>{accountProfile?.bio||"Add a short introduction to your public Zelvon profile."}</p><div className="site-public-links">{accountProfile?.instagramUrl&&<a href={accountProfile.instagramUrl} target="_blank" rel="noreferrer"><Instagram size={16}/> Instagram</a>}{accountProfile?.discordUrl&&<a href={accountProfile.discordUrl} target="_blank" rel="noreferrer"><MessageCircle size={16}/> Discord</a>}{accountProfile?.websiteUrl&&<a href={accountProfile.websiteUrl} target="_blank" rel="noreferrer"><Globe size={16}/> Website / Contact</a>}</div></div>
              {!accountUser&&<div className="site-member-signin"><div><b>Create your Zelvon member profile</b><p>Sign in with Google to add your profile picture, background, bio and contact links, and appear in Members.</p></div><button className="primary-btn" type="button" onClick={handleGoogleMemberSignIn} disabled={googleBusy}><Globe size={16}/>{googleBusy?"Connecting Google...":"Continue with Google"}</button>{googleMessage&&<p className="site-profile-message">{googleMessage}</p>}</div>}
              {accountUser&&<div className="site-profile-editor"><b>Edit your public profile</b>{(isFounder||canOpenPortal)&&<><div className="profile-upload-grid"><label className="site-photo-upload"><Camera size={16}/> Profile picture from device<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const photoUrl=file.type==="image/gif"?await uploadAnimatedProfileAsset(file,accountUser.uid):await compressProfileImage(file,160*1024);setProfileDraft(v=>({...v,photoUrl}));setProfileMessage("Profile picture ready. Save to publish.");}catch(err){setProfileMessage(err.message);}e.target.value="";}}/></label><label className="site-photo-upload"><Image size={16}/> Background image from device<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const backgroundUrl=file.type==="image/gif"?await uploadAnimatedProfileAsset(file,accountUser.uid):await compressProfileImage(file,240*1024);setProfileDraft(v=>({...v,backgroundUrl}));setProfileMessage("Background image ready. Save to publish.");}catch(err){setProfileMessage(err.message);}e.target.value="";}}/></label></div><div className="profile-upload-previews">{profileDraft.photoUrl&&<ManagedImage className="profile-preview-avatar" src={profileDraft.photoUrl} alt="Profile preview"/>}{profileDraft.backgroundUrl&&<div className="profile-preview-background"><ManagedProfileBackground src={profileDraft.backgroundUrl}/>Background preview</div>}</div><div className="profile-upload-actions"><button type="button" onClick={()=>setProfileDraft(v=>({...v,photoUrl:""}))}>Remove photo</button><button type="button" onClick={()=>setProfileDraft(v=>({...v,backgroundUrl:""}))}>Remove background</button></div></>}<label>Display name<input maxLength={60} value={profileDraft.displayName} onChange={e=>setProfileDraft(v=>({...v,displayName:e.target.value}))}/></label><label>Bio<textarea maxLength={240} rows={3} value={profileDraft.bio} onChange={e=>setProfileDraft(v=>({...v,bio:e.target.value}))}/></label><label>Instagram URL<input type="url" value={profileDraft.instagramUrl} onChange={e=>setProfileDraft(v=>({...v,instagramUrl:e.target.value}))} placeholder="https://instagram.com/..."/></label><label>Discord URL<input type="url" value={profileDraft.discordUrl} onChange={e=>setProfileDraft(v=>({...v,discordUrl:e.target.value}))} placeholder="https://discord.gg/..."/></label><label>Website / contact URL<input type="url" value={profileDraft.websiteUrl} onChange={e=>setProfileDraft(v=>({...v,websiteUrl:e.target.value}))} placeholder="https://..."/></label><button className="primary-btn" disabled={profileBusy} onClick={savePublicProfile}><Save size={16}/>{profileBusy?"Saving...":"Save public profile"}</button>{profileMessage&&<p className="site-profile-message">{profileMessage}</p>}</div>}
              <div className="site-profile-facts"><div><small>PUBLIC ROLE</small><b>{accountUser?displayRole:"Guest"}</b></div><div><small>ACCOUNT</small><b>{accountUser?(isFounder?"Founder account":"Studio team account"):"Visitor"}</b></div><div><small>VISIBILITY</small><b>{accountUser?"Visible in Members":"Browse public members"}</b></div></div>
              {canOpenPortal ? <Link className="primary-btn" to={portalPath} onClick={()=>setOpen(false)}>{isFounder?"Open Founder Portal":"Open Studio Portal"} <ArrowUpRight size={16}/></Link> : accountUser ? <p className="site-profile-note">Your account has public profile access. Workspace access is shown only for approved studio staff.</p> : null}
            </div>}
          </div>
        </section>
      </div>}
    </>
  );
}

function CustomizePanel({ open, onClose, accent, setAccent, radius, setRadius, backgroundColor, setBackgroundColor }) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <motion.aside
        className="custom-panel"
        initial={{ x: 420, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 420, opacity: 0 }}
        onMouseDown={e => e.stopPropagation()}
      >
        <div className="panel-head">
          <div>
            <span className="eyebrow">STUDIO PREFERENCES</span>
            <h3>Customize experience</h3>
            <p>Adjust the visual feel of this preview.</p>
          </div>
          <button className="icon-btn" onClick={onClose}><X/></button>
        </div>

        <div className="panel-section">
          <h4>Appearance</h4>
          <p className="muted">Bright studio theme</p>
          <div className="theme-choice selected">
            <span className="theme-dot light-dot"/> Studio Light
            <CheckCircle2 size={16}/>
          </div>
        </div>

        <div className="panel-section">
          <h4>Personal background colour</h4>
          <p className="muted">Only you see this colour on this device. It does not change the website for other visitors.</p>
          <div className="swatches">
            {["#f3f8ff","#eaf4ff","#ffffff","#e4f1ff","#edf6ff","#dcecff"].map(c => (
              <button key={c} type="button" aria-label={"Set background colour " + c} className={"swatch " + (backgroundColor === c ? "active" : "")} style={{ background: c }} onClick={() => setBackgroundColor(c)} />
            ))}
            <label className="swatch custom-color-swatch" title="Choose a custom background colour">
              <input aria-label="Choose custom background colour" type="color" value={backgroundColor} onChange={e => setBackgroundColor(e.target.value)}/>
            </label>
          </div>
          <button type="button" className="background-reset" onClick={() => setBackgroundColor("#f3f8ff")}>Reset background colour</button>
        </div>

        <div className="panel-section">
          <h4>Accent color</h4>
          <div className="swatches">
            {["#0874f5","#1268e8","#38a4ff","#155cae"].map(c => (
              <button
                key={c}
                className={`swatch ${accent === c ? "active" : ""}`}
                style={{ background: c }}
                onClick={() => setAccent(c)}
              />
            ))}
          </div>
        </div>

        <div className="panel-section">
          <h4>Surface corners</h4>
          <div className="segmented">
            {["Crisp","Balanced","Rounded"].map((v,i) => (
              <button
                key={v}
                className={radius === i ? "active" : ""}
                onClick={() => setRadius(i)}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        <div className="panel-note">
          <ShieldCheck size={17}/>
          Preferences are local to this preview.
        </div>
      </motion.aside>
    </div>
  );
}

function Footer() {
  return (
    <footer className="v2-footer">
      <div className="container v2-footer-grid">
        <div className="v2-footer-brand">
          <Link to="/" className="brand"><span className="brand-monogram">ZS</span><span className="brand-wordmark">ZELVON STUDIOS<small>Digital experiences, thoughtfully built.</small></span></Link>
          <p>Creative technology, digital experiences and communities built with intention.</p>
          <div className="v2-socials"><a href="https://discord.gg/3qVKq8HyRN" target="_blank" rel="noreferrer" aria-label="Discord"><MessageCircle size={18}/></a><a href="https://www.instagram.com/zelvonstudios" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={18}/></a></div>
        </div>
        <div><b>Explore</b><Link to="/about">About</Link><Link to="/services">Services</Link><Link to="/team">Our team</Link><Link to="/news">News</Link></div>
        <div><b>Resources</b><Link to="/presentations">Presentations</Link><Link to="/reviews">Reviews</Link><Link to="/faq">FAQ</Link><Link to="/my-tickets">My tickets</Link></div>
        <div><b>Get started</b><p>Have an idea in mind? Tell us what you're building.</p><Link className="primary-btn" to="/contact">Start a project <ArrowUpRight size={15}/></Link><Link to="/founder">Founder access</Link></div>
      </div>
      <div className="container v2-footer-bottom"><span>© {new Date().getFullYear()} Zelvon Studios. All rights reserved.</span><span>Build · Create · Grow</span></div>
    </footer>
  );
}

function Hero() {
  const siteContent = useContext(SiteContentContext);
  const home = siteContent.home || {};
  return (
    <section className="reference-hero-shell">
      <div className="reference-hero-frame">
        <div className="reference-hero-layout">
          <motion.div className="reference-hero-copy" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.6,ease}}>
            <span className="reference-kicker">CRAFTING DIGITAL EXPERIENCES WITH PURPOSE</span>
            <h1>Transforming<br/>visions into digital<br/><span>reality.</span></h1>
            <p>{home.description || "We build thoughtful websites, online communities and digital experiences that help ideas move forward."}</p>
            <div className="reference-hero-actions">
              <Link className="reference-primary" to="/contact">Start your project <ArrowRight size={16}/></Link>
              <Link className="reference-secondary" to="/presentations">View our work</Link>
            </div>
            <div className="reference-proof"><span className="reference-proof-mark">ZS</span><span>Creative thinking.<br/>Careful execution.</span></div>
          </motion.div>
          <motion.div className="reference-art" initial={{opacity:0,scale:.94}} animate={{opacity:1,scale:1}} transition={{duration:.8,delay:.1,ease}}>
            <div className="reference-orbit reference-orbit-one"/><div className="reference-orbit reference-orbit-two"/>
            <svg className="reference-link-art" viewBox="0 0 360 520" role="img" aria-label="Glowing violet linked-loop sculpture">
              <defs>
                <linearGradient id="linkGlow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0c4ff"/><stop offset=".35" stopColor="#a33cff"/><stop offset=".7" stopColor="#eee1ff"/><stop offset="1" stopColor="#6d19c9"/></linearGradient>
                <filter id="linkBlur"><feGaussianBlur stdDeviation="8"/></filter>
              </defs>
              <g transform="rotate(24 180 260)" fill="none" strokeLinecap="round">
                <rect x="65" y="58" width="230" height="410" rx="112" stroke="#a52dff" strokeWidth="22" opacity=".42" filter="url(#linkBlur)"/>
                <rect x="65" y="58" width="230" height="410" rx="112" stroke="url(#linkGlow)" strokeWidth="12"/>
                <rect x="87" y="80" width="186" height="366" rx="92" stroke="#f4d9ff" strokeWidth="3" opacity=".9"/>
                <path d="M95 145 Q180 100 265 145 M95 385 Q180 430 265 385" stroke="#6e2ba8" strokeWidth="5" opacity=".8"/>
                <rect x="142" y="16" width="76" height="142" rx="38" fill="#09080d" stroke="url(#linkGlow)" strokeWidth="10"/>
              </g>
            </svg>
            <div className="reference-stat reference-chart reference-stat-top" aria-label="Graph area one"><span className="reference-chart-grid"/></div>
            <div className="reference-stat reference-chart reference-stat-mid" aria-label="Graph area two"><span className="reference-chart-grid"/></div>
            <div className="reference-stat reference-chart reference-stat-low" aria-label="Graph area three"><span className="reference-chart-grid"/></div>
          </motion.div>
          <Link className="reference-scroll" to="/about" aria-label="Explore Zelvon Studios"><ArrowRight size={17}/></Link>
        </div>
      </div>
    </section>
  );
}
function Impact() {
  const [metrics,setMetrics] = useState([]);
  useEffect(() => onSnapshot(collection(db,"publicMetrics"), snap =>
    setMetrics(snap.docs.map(d => ({id:d.id,...d.data()})).filter(m => m.verified === true))
  ),[]);
  const labels = [
    ["Community Reach", Users, "Growing together"],
    ["Client Satisfaction", Heart, "Building trust"],
    ["Projects Completed", CheckCircle2, "Delivering excellence"],
    ["Communities Built", Users, "Creating spaces"],
    ["Engagement", BarChart3, "Growing stronger"]
  ];
  return (
    <section className="winter-impact container" aria-label="Zelvon Studios impact">
      {labels.map(([label,Icon,note]) => {
        const metric = metrics.find(item => (item.label || "").toLowerCase() === label.toLowerCase());
        return <article className="winter-impact-item" key={label}>
          <Icon size={27}/>
          <div><b>{label}</b><strong>{metric ? String(metric.value ?? "—")+(metric.suffix || "") : "—"}</strong><small>{metric?.note || note}</small></div>
        </article>;
      })}
    </section>
  );
}
function WinterServices() {
  const items = [
    [MessagesSquare,"Discord community development","Organised servers, roles, onboarding and moderation systems."],
    [PanelsTopLeft,"Website design & development","Responsive websites with clear structure and simple navigation."],
    [Gamepad2,"Roblox game development","Gameplay systems and interactive experiences."],
    [Share2,"Social media management","Content planning and consistent digital communication."],
    [ShieldCheck,"Bug testing & quality assurance","Structured testing to identify issues before launch."],
    [Sparkles,"Creative digital solutions","Practical support for projects with specific needs."],
    [Palette,"Business branding & identity","Brand direction, visual identity concepts and promotional materials."],
    [Presentation,"Business presentations","Company profiles, pitch decks and polished business documents."],
    [TrendingUp,"Digital business support","Content calendars, campaign creatives and practical digital planning."]
  ];
  return (
    <>
      <section className="zelvon-work-section container" aria-label="Selected studio work">
        <div className="zelvon-work-heading">
          <div><span className="eyebrow">SELECTED WORK</span><h2>Built with ideas.<br/><span>Made to be experienced.</span></h2><p>A look at real community and game-development work, alongside clearly labelled creative concepts.</p></div>
          <Link className="v2-link" to="/presentations">Explore our work <ArrowUpRight size={16}/></Link>
        </div>
        <div className="zelvon-work-grid">
          <motion.article className="zelvon-work-card zelvon-work-game" initial={{opacity:0,y:22}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.18}} transition={{duration:.55}}>
            <div className="zelvon-work-visual zelvon-game-visual"><div className="zelvon-game-sky"/><div className="zelvon-game-platform"/><div className="zelvon-game-ring"/><span className="zelvon-game-tag">DCC / ROBLOX</span><span className="zelvon-game-title">DO CRAZY<br/>CHALLENGES</span><span className="zelvon-game-sub">TEAM UP · BUILD · COMPETE</span></div>
            <div className="zelvon-work-copy"><span>01 / GAME DEVELOPMENT · REAL PROJECT</span><h3>DCC — Do Crazy Challenges</h3><p>A team-based Roblox challenge lobby concept with team selection, host controls and a timed build experience.</p><Link to="/contact">Discuss a game project <ArrowUpRight size={15}/></Link></div>
          </motion.article>
          <motion.article className="zelvon-work-card zelvon-work-discord" initial={{opacity:0,y:22}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.18}} transition={{duration:.55,delay:.08}}>
            <div className="zelvon-work-visual zelvon-discord-visual"><div className="zelvon-discord-top"><span>ZS</span><b>ZELVON STUDIO</b><i>COMMUNITY</i></div><div className="zelvon-discord-body"><div className="zelvon-discord-rail"><b>●</b><b>◈</b><b>✦</b></div><div className="zelvon-discord-channels"><span>GENERAL</span><b>◉  question-and-answer</b><b>▦  services</b><b>◉  help-desk</b><span>VOICE CHANNELS</span><b>◖  lounge</b><b>◖  duo · trio · squad</b><span>MANAGEMENT</span><b>⚙  devs-chat</b><b>✦  updates</b></div></div><div className="zelvon-discord-foot">COMMUNITY · SUPPORT · COLLABORATION</div></div>
            <div className="zelvon-work-copy"><span>02 / DISCORD DEVELOPMENT · REAL PROJECT</span><h3>Zelvon Studios Community</h3><p>A structured community with service, support, discussion, voice and management spaces.</p><a href="https://discord.gg/3qVKq8HyRN" target="_blank" rel="noreferrer">View Discord community <ArrowUpRight size={15}/></a></div>
          </motion.article>
          <motion.article className="zelvon-work-card zelvon-work-brand" initial={{opacity:0,y:22}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.18}} transition={{duration:.55,delay:.16}}>
            <div className="zelvon-work-visual zelvon-brand-visual"><div className="zelvon-brand-orbit"/><div className="zelvon-brand-mark">N<span>OVA</span></div><div className="zelvon-brand-caption">IDENTITY STUDY / 2027</div><div className="zelvon-brand-swatches"><i/><i/><i/><i/></div><div className="zelvon-brand-type">BRAND<br/>DIRECTION</div></div>
            <div className="zelvon-work-copy"><span>03 / BRANDING · CONCEPT SHOWCASE</span><h3>Nova — Brand Identity Study</h3><p>A fictional business-branding concept exploring a clean visual system, colour palette and typography direction.</p><Link to="/contact">Request branding support <ArrowUpRight size={15}/></Link></div>
          </motion.article>
        </div>
        <p className="zelvon-work-disclaimer">Project descriptions reflect current showcase work. The Nova identity is a fictional concept, not a commissioned client project.</p>
      </section>
      <section className="v2-home-services">
        <div className="container">
          <div className="v2-section-head">
            <div><span className="eyebrow">SERVICES</span><h2>What we can help <span>you build.</span></h2><p className="v2-section-description">Focused digital services, explained simply and shaped around the project.</p></div>
            <Link className="v2-link" to="/services">View all services <ArrowUpRight size={16}/></Link>
          </div>
          <div className="v2-home-service-grid">{items.map(([Icon,title,desc],i)=><motion.article className="v2-home-service" key={title} initial={{opacity:0,y:14}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.2}} transition={{duration:.35,delay:i*.04}}><span className="v2-service-index">{String(i+1).padStart(2,"0")}</span><span className="v2-home-service-icon"><Icon size={21}/></span><h3>{title}</h3><p>{desc}</p><Link to="/services" aria-label={"Explore "+title}><ArrowUpRight size={17}/></Link></motion.article>)}</div>
          <section className="zelvon-business-section" aria-label="Business and digital services">
            <div className="zelvon-business-heading"><span className="eyebrow">BUSINESS & DIGITAL SERVICES</span><h2>Give your business a <span>clearer presence.</span></h2><p>Practical creative support for businesses that want to present themselves professionally online.</p></div>
            <div className="zelvon-business-grid">
              <article><span>01 / SOCIAL</span><h3>Social media creatives</h3><p>Branded posts, promotional graphics, stories and content calendars.</p><b>From ₹799</b></article>
              <article><span>02 / BRAND</span><h3>Brand identity</h3><p>Logo concepts, colour direction, typography and brand starter kits.</p><b>From ₹1,499</b></article>
              <article><span>03 / BUSINESS</span><h3>Presentations & profiles</h3><p>Company introductions, pitch decks, proposals and product catalogues.</p><b>From ₹999</b></article>
            </div>
            <p className="zelvon-business-note">Starting prices are indicative. Final quotes depend on scope, content and delivery requirements.</p>
            <div className="zelvon-business-cta"><div><span className="eyebrow">A SIMPLE START</span><h3>Tell us what your business needs.</h3><p>We’ll review your brief and discuss a suitable scope before work begins.</p></div><Link className="primary-btn" to="/contact">Request a quote <ArrowUpRight size={17}/></Link></div>
          </section>
          <div className="v2-project-strip"><div><span className="eyebrow">HAVE A PROJECT IN MIND?</span><h2>Start with a clear brief.</h2><p>Tell us what you need. We’ll review it and get back to you.</p></div><Link className="primary-btn" to="/contact">Send a project request <ArrowUpRight size={17}/></Link></div>
        </div>
      </section>
      <section className="studio-process container">
        <div className="studio-process-heading"><span className="eyebrow">HOW IT WORKS</span><h2>A straightforward process.</h2><p>From the first message to the final handover, you know what happens next.</p></div>
        <div className="studio-process-grid">
          <article><b>01</b><h3>Tell us about it</h3><p>Share your idea, requirements and budget through a project request.</p></article>
          <article><b>02</b><h3>Plan the work</h3><p>We review the brief, clarify the scope and discuss the next steps.</p></article>
          <article><b>03</b><h3>Build together</h3><p>Follow progress and keep the conversation in your project ticket.</p></article>
        </div>
      </section>
    </>
  );
}
function Home() {
  return <PageMotion><Hero/><WinterServices/></PageMotion>;
}

function PageIntro({ eyebrow, title, description }) {
  return (
    <div className="page-intro container">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}

function About() {
  const siteContent = useContext(SiteContentContext);
  const aboutContent = siteContent.about || {};
  return (
    <PageMotion>
      <PageIntro
        eyebrow="ABOUT ZELVON STUDIOS"
        title={<>A studio focused on <span className="gradient-text">useful work.</span></>}
        description="We bring creativity, technology and community together to turn ideas into meaningful digital experiences."
      />
      <section className="container split-section">
        <div className="split-image">
          <ManagedImage src={aboutContent.image || "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1200&q=85"} alt="Modern creative workspace"/>
        </div>
        <div className="split-copy">
          <span className="eyebrow">OUR STORY</span>
          <h2>Small beginnings.<br/><span className="gradient-text">Ambitious thinking.</span></h2>
          <p>{aboutContent.story || "Zelvon Studios is a creative digital studio focused on helping people and organisations build a stronger online presence."}</p>
          <p>We work across web design, online communities, social media, Roblox development and AI-powered solutions.</p>
          <p>Our approach is simple: understand the idea, build with care and keep improving.</p>
        </div>
      </section>

      <section className="container values-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">WHAT GUIDES US</span>
            <h2>Our core <span className="gradient-text">values.</span></h2>
          </div>
        </div>
        <div className="values-grid">
          {[
            [Lightbulb,"Creativity","Fresh ideas and thoughtful design."],
            [ShieldCheck,"Trust","Clear communication and honest work."],
            [Rocket,"Innovation","Always learning and exploring better ways."],
            [Users,"Community","Building meaningful connections."]
          ].map(([Icon,title,desc]) => (
            <article className="value-card" key={title}>
              <Icon size={23}/><h3>{title}</h3><p>{desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container founder-note">
        <div className="founder-avatar">T</div>
        <div>
          <span className="eyebrow">FOUNDER</span>
          <h2>{aboutContent.founder || "Tanish"}</h2>
          <p>Founder of Zelvon Studios. Building a space where creativity, technology and community can grow together.</p>
        </div>
      </section>
    </PageMotion>
  );
}

function Services() {
  const siteContent = useContext(SiteContentContext);
  const visibleServices = (siteContent.services?.length ? siteContent.services : services).filter(s => s.published !== false);
  return (
    <PageMotion>
      <PageIntro
        eyebrow="OUR SERVICES"
        title={<>Digital services, built around <span className="gradient-text">your goals.</span></>}
        description="Explore what we do, understand how each service works and choose the right starting point for your project."
      />
      <section className="container service-list">
        {visibleServices.map((s,i) => {
          const Icon = iconMap[s.icon] || Sparkles;
          return (
            <motion.article className="service-row" key={s.title} initial={{ opacity:0,y:20 }} whileInView={{ opacity:1,y:0 }} viewport={{ once:true }}>
              <div className="service-row-number"><span>CAPABILITY</span><b>{String(i+1).padStart(2,"0")}</b><i/></div>
              <div className="service-row-content">
                <span className="eyebrow">0{i+1} / {s.tag}</span>
                <h2>{s.title}</h2>
                <p>{s.description}</p>
                <Link className="text-btn" to="/contact">
                  Discuss this service <ArrowUpRight size={16}/>
                </Link>
              </div>
              <div className="service-row-icon"><Icon size={25}/></div>
            </motion.article>
          );
        })}
      </section>
    </PageMotion>
  );
}

function Team() {
  const siteContent = useContext(SiteContentContext);
  const [publicTeam,setPublicTeam]=useState([]);
  useEffect(()=>onSnapshot(collection(db,"publicProfiles"),snap=>setPublicTeam(snap.docs.map(d=>({id:d.id,...d.data()})).filter(m=>m.studioMember===true&&m.role!=="Founder"))),[]);
  const members = (siteContent.team?.length ? siteContent.team : [{name:"Tanish",role:"Founder",bio:"Leading the studio's vision, creative direction and development.",published:true}]).filter(m => m.published !== false);
  return (
    <PageMotion>
      <PageIntro
        eyebrow="THE PEOPLE BEHIND THE IDEAS"
        title={<>Meet the people behind <span className="gradient-text">the studio.</span></>}
        description="A growing team bringing creative thinking and practical skills to each project."
      />
      <section className="container team-section">
        <div className="team-managed-grid">
          {members.map((m,i) => <article className="team-feature" key={m.id || m.name || i}>
            {m.image && <div className="team-photo"><ManagedImage src={m.image} alt={m.name}/></div>}
            <div className="team-info"><span className="eyebrow">{m.role || "TEAM"}</span><h2>{m.name}</h2><p>{m.bio}</p></div>
          </article>)}
        </div>
        {publicTeam.length>0&&<div className="team-managed-grid team-live-directory">{publicTeam.map(member=><article className="team-feature" key={member.id}>
          {member.photoUrl&&<div className="team-photo"><ManagedImage src={member.photoUrl} alt={member.displayName||member.username||"Team member"}/></div>}
          <div className="team-info"><span className="eyebrow">{member.role||"TEAM"}</span><h2>{member.displayName||member.username||"Team member"}</h2><p>{member.bio||"A member of the Zelvon Studios team."}</p><small className="team-member-status">{(member.lastSeen?.toMillis?.()||0)>Date.now()-120000?"Online":"Offline"}</small></div>
        </article>)}</div>}
        {!members.length && !publicTeam.length && <div className="team-note"><Users size={22}/><div><b>Team profiles coming soon.</b><p>Confirmed team members will appear here.</p></div></div>}
      </section>
    </PageMotion>
  );
}

function News() {
  const siteContent = useContext(SiteContentContext);
  const posts = (siteContent.news || []).filter(p => p.published !== false);
  return (
    <PageMotion>
      <PageIntro
        eyebrow="LATEST UPDATES"
        title={<>Studio news and <span className="gradient-text">updates.</span></>}
        description="Studio announcements, project updates and news from our journey."
      />
      <section className="container news-section">
        {posts.length ? <div className="managed-card-grid">{posts.map((p,i) => <article className="managed-card" key={p.id || i}>{p.image && <ManagedImage src={p.image} alt=""/>}<div><span className="eyebrow">{p.date || "STUDIO UPDATE"}</span><h2>{p.title}</h2><p>{p.summary}</p></div></article>)}</div> : <div className="news-empty"><div className="news-empty-icon"><Newspaper size={28}/></div><span className="eyebrow">STUDIO JOURNAL</span><h2>Something new is on its way.</h2><p>Official announcements and updates will appear here when published by the studio.</p><Link to="/contact" className="text-btn">Get in touch <ArrowRight size={16}/></Link></div>}
      </section>
    </PageMotion>
  );
}

function Presentations() {
  const siteContent = useContext(SiteContentContext);
  const items = (siteContent.presentations || []).filter(p => p.published !== false);
  return (
    <PageMotion>
      <PageIntro
        eyebrow="OUR WORK"
        title={<>Selected work and <span className="gradient-text">presentations.</span></>}
        description="Explore selected presentations, project showcases and creative work from Zelvon Studios."
      />
      <section className="container presentation-section">
        {items.length ? <div className="managed-card-grid">{items.map((p,i) => <article className="managed-card" key={p.id || i}>{p.image && <ManagedImage src={p.image} alt=""/>}<div><h2>{p.title}</h2><p>{p.description}</p>{p.url && <a className="text-btn" href={p.url} target="_blank" rel="noreferrer">Open presentation <ArrowUpRight size={15}/></a>}</div></article>)}</div> : <div className="presentation-empty"><div className="presentation-icon"><Presentation size={30}/></div><h2>Our showcase is being prepared.</h2><p>Presentations and project showcases will be added here as they become available.</p></div>}
      </section>
    </PageMotion>
  );
}

function Reviews() {
 const siteContent=useContext(SiteContentContext);
 const reviews=(siteContent.reviews||[]).filter(r=>r.published===true);
 const [review,setReview]=useState({name:"",email:"",role:"",rating:"5",quote:""}),[feedback,setFeedback]=useState({name:"",message:""}),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 async function sendReview(e){e.preventDefault();setBusy(true);setNotice("");setError("");try{await addDoc(collection(db,"publicReviews"),{...review,name:review.name.trim(),email:review.email.trim(),role:review.role.trim(),quote:review.quote.trim(),rating:Number(review.rating),status:"Pending",createdAt:serverTimestamp()});setReview({name:"",email:"",role:"",rating:"5",quote:""});setNotice("Thank you! Your review has been sent for approval.");}catch(err){setError("Could not submit your review. Please try again.");}finally{setBusy(false)}}
 async function sendFeedback(e){e.preventDefault();setBusy(true);setNotice("");setError("");try{await addDoc(collection(db,"publicFeedback"),{name:feedback.name.trim(),message:feedback.message.trim(),status:"New",createdAt:serverTimestamp()});setFeedback({name:"",message:""});setNotice("Thanks for sharing your feedback with the studio.");}catch(err){setError("Could not send feedback. Please try again.");}finally{setBusy(false)}}
 return <PageMotion><PageIntro eyebrow="COMMUNITY FEEDBACK" title={<>Words that <span className="gradient-text">matter.</span></>} description="Read approved reviews, share your experience or send us private feedback."/><section className="container reviews-section">
 {reviews.length?<div className="managed-card-grid">{reviews.map((r,i)=><article className="managed-card review-card" key={r.id||i}><div className="review-stars">{"★".repeat(Math.max(1,Math.min(5,Number(r.rating)||5)))}</div><p>“{r.quote}”</p><b>{r.name}</b><small>{r.role}</small></article>)}</div>:<div className="review-empty"><h2>Real feedback. Real people.</h2><p>Approved client reviews appear here. Submissions are checked before publication.</p></div>}
 <div className="review-submit-grid">
 <form className="contact-form" onSubmit={sendReview}><span className="eyebrow">SHARE YOUR EXPERIENCE</span><h2>Submit a review</h2><p>Your review appears publicly only after approval.</p>
 <div className="contact-field"><label>Your name</label><input required maxLength="80" value={review.name} onChange={e=>setReview(v=>({...v,name:e.target.value}))}/></div>
 <div className="contact-field"><label>Email (not published)</label><input type="email" required maxLength="254" value={review.email} onChange={e=>setReview(v=>({...v,email:e.target.value}))}/></div>
 <div className="contact-field"><label>Project / service</label><input maxLength="100" value={review.role} onChange={e=>setReview(v=>({...v,role:e.target.value}))}/></div>
 <div className="contact-field"><label>Rating</label><select value={review.rating} onChange={e=>setReview(v=>({...v,rating:e.target.value}))}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Could improve</option><option value="1">1 — Poor</option></select></div>
 <div className="contact-field"><label>Your review</label><textarea required rows="4" maxLength="1200" value={review.quote} onChange={e=>setReview(v=>({...v,quote:e.target.value}))}/></div><button className="primary-btn" disabled={busy}>Submit review <Send size={15}/></button></form>
 <form className="contact-form" onSubmit={sendFeedback}><span className="eyebrow">HELP US IMPROVE</span><h2>Send private feedback</h2><p>Suggestions are sent privately to the studio.</p><div className="contact-field"><label>Your name (optional)</label><input maxLength="80" value={feedback.name} onChange={e=>setFeedback(v=>({...v,name:e.target.value}))}/></div><div className="contact-field"><label>Your feedback</label><textarea required rows="6" maxLength="2000" value={feedback.message} onChange={e=>setFeedback(v=>({...v,message:e.target.value}))}/></div><button className="primary-btn" disabled={busy}>Send feedback <Send size={15}/></button></form></div>
 {notice&&<p className="muted">{notice}</p>}{error&&<p className="form-error">{error}</p>}</section></PageMotion>;
}

function FAQ() {
 const siteContent=useContext(SiteContentContext);
 const questions=(siteContent.faq?.length?siteContent.faq:[{question:"What is Zelvon Studios?",answer:"Zelvon Studios is a creative digital studio working across websites, online communities, social media and Roblox development."},{question:"What services do you offer?",answer:"Our services include Discord server development, social media management, website design and Roblox game development."},{question:"How can I work with Zelvon Studios?",answer:"Visit our Contact page and send us a message describing your idea or project."}]).filter(q=>q.published!==false).map(q=>[q.question,q.answer]);
 const [open,setOpen]=useState(0),[form,setForm]=useState({name:"",email:"",question:""}),[busy,setBusy]=useState(false),[sent,setSent]=useState(""),[error,setError]=useState("");
 async function ask(e){e.preventDefault();setBusy(true);setSent("");setError("");try{await addDoc(collection(db,"publicQuestions"),{name:form.name.trim(),email:form.email.trim(),question:form.question.trim(),status:"New",createdAt:serverTimestamp()});setForm({name:"",email:"",question:""});setSent("Your question has been sent to the studio for review.");}catch(err){setError("Could not send your question. Please try again.");}finally{setBusy(false)}}
 return <PageMotion><PageIntro eyebrow="HELP CENTRE" title={<>Questions? We’ve got <span className="gradient-text">answers.</span></>} description="Find answers to common questions or send the studio a question of your own."/><section className="container faq-section"><div className="faq-list">{questions.map(([q,a],i)=><div className={"faq-item "+(open===i?"active":"")} key={q}><button className="faq-question" onClick={()=>setOpen(open===i?-1:i)}><span>{q}</span>{open===i?<Minus size={19}/>:<Plus size={19}/>}</button><AnimatePresence initial={false}>{open===i&&<motion.div className="faq-answer" initial={{height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}}><p>{a}</p></motion.div>}</AnimatePresence></div>)}</div>
 <form className="contact-form faq-ask-form" onSubmit={ask}><span className="eyebrow">CAN’T FIND YOUR ANSWER?</span><h2>Ask us a question</h2><p>Questions are reviewed by the team. Helpful answers may be added to this FAQ after approval.</p><div className="contact-field"><label>Your name</label><input required maxLength="80" value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))}/></div><div className="contact-field"><label>Email address (private)</label><input type="email" required maxLength="254" value={form.email} onChange={e=>setForm(v=>({...v,email:e.target.value}))}/></div><div className="contact-field"><label>Your question</label><textarea required rows="4" maxLength="1000" value={form.question} onChange={e=>setForm(v=>({...v,question:e.target.value}))}/></div><button className="primary-btn" disabled={busy}>{busy?"Sending…":"Send question"} <Send size={15}/></button>{sent&&<p className="muted">{sent}</p>}{error&&<p className="form-error">{error}</p>}</form></section></PageMotion>;
}
function Login({ isFounder }) {
  const navigate = useNavigate();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(false);
  const [resetMessage,setResetMessage] = useState("");

  async function handlePasswordReset() {
    setError("");
    setResetMessage("");
    const address=email.trim();
    if(!address){setError("Enter your founder email address first.");return;}
    try { await sendPasswordResetEmail(auth,address); setResetMessage("Password reset email sent. Check your inbox and spam folder."); }
    catch(err) { setError(err.code==="auth/user-not-found" ? "No Firebase account was found for that email." : (err.message||"Could not send the reset email.")); }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      let loginId=email.trim();
      if(!isFounder && !loginId.includes("@")){        const usernameSnap=await getDoc(doc(db,"staffUsernames",loginId.toLowerCase()));
        if(!usernameSnap.exists())throw new Error("Username or password is incorrect.");
        loginId=usernameSnap.data().loginEmail;
      }
      const result = await signInWithEmailAndPassword(auth,loginId,password);
      const user = result.user;

      if (isFounder && user.uid !== FOUNDER_UID) {
        await signOut(auth);
        throw new Error("This account is not authorised for the Founder Portal.");
      }

      if (!isFounder && user.uid === FOUNDER_UID) {
        navigate("/founder/dashboard");
      } else if (!isFounder) {
        const staffSnap = await getDoc(doc(db,"staffProfiles",user.uid));
        if (!staffSnap.exists() || staffSnap.data().active !== true) {
          await signOut(auth);
          throw new Error("This account does not have an active staff profile.");
        }
        navigate("/studio/dashboard");
      } else {
        navigate("/founder/dashboard");
      }
    } catch (err) {
      const code = err.code || "";
      const friendly = code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")
        ? "Username or password is incorrect. Check your details and try again."
        : code.includes("network")
          ? "Connection problem. Check your internet and try again."
          : err.message || "Unable to sign in. Please check your details.";
      setError(friendly);
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageMotion>
      <section className={`container login-section ${isFounder ? "founder-login" : "studio-login"}`}>
        <div className="login-card">
          <div className="login-icon"><LockKeyhole size={26}/></div>
          <span className="eyebrow">ZELVON STUDIOS PRIVATE AREA</span>
          <h1>{isFounder ? "Founder Portal" : "Studio Portal"}</h1>
          <p>{isFounder
            ? "Your private control room for website content, staff access, verified analytics and studio settings."
            : "Your team workspace for assigned tasks, role-based tools and studio updates."}</p>

          <form onSubmit={handleLogin}>
            <label>{isFounder ? "Founder email address" : "Staff username"}</label>
            <input type={isFounder ? "email" : "text"} autoCapitalize="none" value={email} onChange={e=>setEmail(e.target.value)} placeholder={isFounder ? "Founder email" : "Enter your username"} required/>

            <label>Password</label>
            <input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/>

            {error && <p className="form-error">{error}</p>}

            <button className="primary-btn" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"} <ArrowRight size={17}/>
            </button>
            {isFounder&&<button type="button" className="login-reset-link" onClick={handlePasswordReset}>Forgot password? Send a reset email</button>}
            {resetMessage&&<p className="login-reset-message" role="status">{resetMessage}</p>}
          </form>
          <div className="login-security-note"><ShieldCheck size={16}/><span>Private access · Secure Firebase sign-in</span></div>
          <small>{isFounder ? "Founder access is restricted to the registered founder account." : "Studio access is available only to active staff accounts."}</small>
        </div>
      </section>
    </PageMotion>
  );
}

function PortalDashboard({ isFounder }) {
  const navigate = useNavigate();
  const [user,setUser] = useState(null);
  const [checking,setChecking] = useState(true);
  const [authorised,setAuthorised] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async currentUser => {
      if (!currentUser) {
        setAuthorised(false);
        setChecking(false);
        navigate(isFounder ? "/founder" : "/studio");
        return;
      }

      try {
        if (isFounder && currentUser.uid === FOUNDER_UID) {
          setUser(currentUser);
          setAuthorised(true);
        } else if (!isFounder && currentUser.uid !== FOUNDER_UID) {
          const staffSnap = await getDoc(doc(db,"staffProfiles",currentUser.uid));
          if (staffSnap.exists()) {
            const staff = staffSnap.data();
            const suspensionEnd = staff.suspensionUntil?.toMillis?.() || staff.suspensionUntil?.toDate?.()?.getTime?.() || 0;
            const suspensionExpired = staff.status === "Suspended" && suspensionEnd > 0 && suspensionEnd <= Date.now();
            if (staff.active === true || suspensionExpired) {
              if (suspensionExpired) await updateDoc(doc(db,"staffProfiles",currentUser.uid),{active:true,status:"Active",suspensionUntil:null,updatedAt:serverTimestamp()});
              setUser(currentUser);
              setAuthorised(true);
            } else {
              await signOut(auth);
              setAuthorised(false);
              navigate("/studio");
            }
          } else {
            await signOut(auth);
            setAuthorised(false);
            navigate("/studio");
          }
        } else {
          setAuthorised(false);
          navigate(isFounder ? "/founder" : "/studio");
        }
      } catch {
        setAuthorised(false);
      } finally {
        setChecking(false);
      }
    });

    return unsubscribe;
  },[navigate,isFounder]);

  async function handleLogout() {
    await signOut(auth);
    navigate("/");
  }

  if (checking) return <div className="portal-loading">Checking secure access...</div>;
  if (!authorised || !user) return null;

  const title = isFounder ? "Founder Dashboard" : "Studio Workspace";
  return (
    <PageMotion>
      <section className="container portal-page">
        <div className="portal-header">
          <div>
            <span className="eyebrow">ZELVON STUDIOS · PRIVATE AREA</span>
            <h1>{title}</h1>
            <p>{isFounder ? "Manage your studio and website." : "Welcome to your studio workspace."}</p>
          </div>
          <button className="secondary-btn" onClick={handleLogout}>
            <LogOut size={16}/> Sign out
          </button>
        </div>
        {isFounder ? <FounderTools user={user}/> : <StudioTools user={user}/>}
      </section>
    </PageMotion>
  );
}

function CampaignBanner({ads=[]}) {
  const [dismissed,setDismissed]=useState([]);
  const today=new Date().toISOString().slice(0,10);
  const campaign=ads.find(item=>item.published!==false&&(!item.startsAt||item.startsAt<=today)&&(!item.endsAt||item.endsAt>=today)&&item.message&&!dismissed.includes(item.code||item.title));
  if(!campaign)return null;
  return <aside className="campaign-banner" role="region" aria-label="Studio announcement">
    <div><span className="campaign-banner-tag">ZELVON UPDATE</span><b>{campaign.title||"Announcement"}</b><p>{campaign.message}</p></div>
    {campaign.link&&<a href={campaign.link} target="_blank" rel="noreferrer">{campaign.buttonLabel||"Learn more"} <ArrowUpRight size={14}/></a>}
    <button type="button" aria-label="Dismiss announcement" onClick={()=>setDismissed(v=>[...v,(campaign.code||campaign.title)])}><X size={16}/></button>
  </aside>;
}

export default function App() {
  const [customizeOpen,setCustomizeOpen] = useState(false);
  const [siteContent,setSiteContent] = useState({});
  useEffect(() => onSnapshot(doc(db,"publicContent","site"),snap => setSiteContent(snap.exists() ? snap.data() : {})),[]);
  const [accent,setAccent] = useState("#7c8cff");
  const [radius,setRadius] = useState(1);
  const [backgroundColor,setBackgroundColor] = useState(() => {
    try {
      const saved = localStorage.getItem("zelvon-personal-background-color");
      return saved && !["#fbfcff","#faf7f2","#f2eadf","#fffdf9","#eee3d2","#f4eee5","#e8dccb"].includes(saved.toLowerCase()) && /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : "#0b0f19";
    } catch { return "#0b0f19"; }
  });
  useEffect(() => {
    const hex = backgroundColor.replace("#", "");
    const rgb = [0,2,4].map(i => parseInt(hex.slice(i,i+2),16));
    const luminance = (0.2126*rgb[0] + 0.7152*rgb[1] + 0.0722*rgb[2]) / 255;
    const dark = luminance < 0.48;
    document.documentElement.dataset.palette = dark ? "dark" : "light";
    document.documentElement.style.setProperty("--page-bg", backgroundColor);
    document.documentElement.style.setProperty("--ink", dark ? "#f4f8ff" : "#122e55");
    document.documentElement.style.setProperty("--muted", dark ? "#c3d8f1" : "#627b9d");
    document.documentElement.style.setProperty("--line", dark ? "#31527c" : "#d8e8fa");
    document.documentElement.style.setProperty("--surface", dark ? "#12294a" : "#ffffff");
    document.documentElement.style.setProperty("--soft", dark ? "#19365d" : "#edf5ff");
    document.body.style.background = backgroundColor;
    try { localStorage.setItem("zelvon-personal-background-color",backgroundColor); } catch {}
  },[backgroundColor]);
  useEffect(() => {
    const savedAccent=siteContent.design?.accent;
    if(savedAccent && ["#0874f5","#1268e8","#38a4ff","#155cae"].includes(savedAccent.toLowerCase())) setAccent(savedAccent);
    else setAccent("#7c8cff");
    const savedRadius=siteContent.design?.radius;
    if(savedRadius) setRadius(Math.max(0,Math.min(2,parseInt(savedRadius,10)/8-1)));
  },[siteContent.design?.accent,siteContent.design?.radius]);

  useEffect(() => {
    document.documentElement.style.setProperty("--accent",accent);
    document.documentElement.style.setProperty("--radius-level",radius);
  },[accent,radius]);

  return (
    <HashRouter>
      <SiteVisitTracker/>
      <SiteContentContext.Provider value={siteContent}>
      <div className="app-shell">
        <Header onCustomize={() => setCustomizeOpen(true)}/>\n        <CampaignBanner ads={siteContent.ads||[]}/>

        <main>
          <AnimatePresence mode="wait">
            <Routes>
              <Route path="/" element={<Home/>}/>
              <Route path="/about" element={<About/>}/>
              <Route path="/services" element={<Services/>}/>
              <Route path="/team" element={<Team/>}/>
              <Route path="/news" element={<News/>}/>
              <Route path="/presentations" element={<Presentations/>}/>
              <Route path="/reviews" element={<Reviews/>}/>
              <Route path="/faq" element={<FAQ/>}/>
              <Route path="/contact" element={<Contact/>}/>
              <Route path="/my-tickets" element={<Tickets/>}/>
              <Route path="/my-tickets/:ticketId" element={<Tickets/>}/>
              <Route path="/founder" element={<Login isFounder={true}/>}/>
              <Route path="/studio" element={<Login isFounder={false}/>}/>
              <Route path="/founder/dashboard" element={<PortalDashboard isFounder={true}/>}/>
              <Route path="/studio/dashboard" element={<PortalDashboard isFounder={false}/>}/>
              <Route
                path="*"
                element={
                  <PageMotion>
                    <PageIntro
                      eyebrow="404 · PAGE NOT FOUND"
                      title={<>That page isn't <span className="gradient-text">here.</span></>}
                      description="The page may have moved or the link may be incorrect."
                    />
                    <div className="container">
                      <Link className="primary-btn" to="/">Back to home <ArrowRight size={16}/></Link>
                    </div>
                  </PageMotion>
                }
              />
            </Routes>
          </AnimatePresence>
        </main>

        <Footer/>
        <AskAI/>

        <AnimatePresence>
          {customizeOpen && (
            <CustomizePanel
              open={customizeOpen}
              onClose={() => setCustomizeOpen(false)}
              accent={accent}
              setAccent={setAccent}
              radius={radius}
              setRadius={setRadius}
              backgroundColor={backgroundColor}
              setBackgroundColor={setBackgroundColor}
            />
          )}
        </AnimatePresence>
      </div>
      </SiteContentContext.Provider>
    </HashRouter>
  );
}
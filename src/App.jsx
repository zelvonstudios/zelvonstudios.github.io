
import React, { createContext, useContext, useEffect, useState } from "react";
import {
  HashRouter, Link, NavLink, Route, Routes,
  useLocation, useNavigate
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, Menu, X, Sparkles, UserRound, Crown, Camera, Save, Globe,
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
  "/": { title: "Zelvon Studios | Website Design, Discord & Digital Development", description: "Zelvon Studios creates thoughtful digital experiences through website design and development, Discord community development, social media management and Roblox game development." },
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

  useEffect(() => setOpen(false), [location.pathname]);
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
            <span className="brand-monogram" aria-hidden="true"><i>Z</i><i>S</i></span>
            <span className="brand-wordmark">ZELVON STUDIOS<small>Digital experiences, thoughtfully built.</small></span>
          </Link>
          <nav className={open ? "main-nav open" : "main-nav"}>
            {navItems.map(([label, path]) => <NavLink key={path} to={path} end={path === "/"}>{label}</NavLink>)}
          </nav>
          <div className="nav-actions">
            <button className="customize-btn" onClick={onCustomize}><Palette size={16}/> Customize</button>
            <button className="site-profile-btn" type="button" onClick={() => {setOpen(true);setSection("profile");setSelectedMember(null);}} aria-label="Open Zelvon Profile Centre" title="Profile Centre">
              {accountProfile?.photoUrl ? <ManagedImage src={accountProfile.photoUrl} alt=""/> : <UserRound size={19}/>} 
              <span>Profile</span>
            </button>
            <Link className="nav-cta" to="/contact">Start a project <ArrowUpRight size={16}/></Link>
            <button className="icon-btn menu-btn" onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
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
            {["#faf7f2","#f2eadf","#fffdf9","#eee3d2","#f4eee5","#e8dccb"].map(c => (
              <button key={c} type="button" aria-label={"Set background colour " + c} className={"swatch " + (backgroundColor === c ? "active" : "")} style={{ background: c }} onClick={() => setBackgroundColor(c)} />
            ))}
            <label className="swatch custom-color-swatch" title="Choose a custom background colour">
              <input aria-label="Choose custom background colour" type="color" value={backgroundColor} onChange={e => setBackgroundColor(e.target.value)}/>
            </label>
          </div>
          <button type="button" className="background-reset" onClick={() => setBackgroundColor("#faf7f2")}>Reset background colour</button>
        </div>

        <div className="panel-section">
          <h4>Accent color</h4>
          <div className="swatches">
            {["#b89562","#a77d43","#d0ad73","#806342"].map(c => (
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
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <Link to="/" className="brand footer-brand">
            <span className="brand-mark">Z</span>
            <span>
              ZELVON<span className="brand-light"> STUDIOS</span>
              <small>Build what moves people.</small>
            </span>
          </Link>
          <p className="muted footer-copy">
            Creative technology, thoughtful design and digital communities.
          </p>
        </div>

        <div>
          <h4>Explore</h4>
          {navItems.slice(1,6).map(([n,p]) => (
            <Link key={p} to={p}>{n}</Link>
          ))}
        </div>

        <div>
          <h4>Connect</h4>
          <a href="https://www.instagram.com/zelvonstudios?evlk=MTFrMGM2OG45MXE1YQ==" target="_blank" rel="noreferrer">
            <Instagram size={15}/> Instagram
          </a>
          <a href="https://discord.gg/3qVKq8HyRN" target="_blank" rel="noreferrer">
            <MessageCircle size={15}/> Discord
          </a>
          <Link to="/contact"><Mail size={15}/> Contact studio</Link>
        </div>

        <div className="footer-portals">
          <h4>Workspace</h4>
          <Link to="/founder"><LockKeyhole size={15}/> Founder Portal</Link>
          <Link to="/studio"><LayoutDashboard size={15}/> Studio Portal</Link>
        </div>
      </div>

      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} Zelvon Studios</span>
        <span>Designed with clarity and creativity.</span>
      </div>
    </footer>
  );
}

function Hero() {
  const siteContent = useContext(SiteContentContext);
  const home = siteContent.home || {};
  return (
    <section className="hero container">
      <div className="hero-copy">
        <div className="eyebrow-pill">
          <span className="live-dot"/> CREATIVE TECHNOLOGY STUDIO
        </div>
        <motion.h1 initial={{ opacity:0,y:24 }} animate={{ opacity:1,y:0 }}>
          {home.title || "Ideas deserve a bigger digital life."}
        </motion.h1>
        <p className="hero-lede">
          {home.description || "We design digital experiences, build online communities and create technology that helps ideas move forward."}
        </p>
        <div className="hero-actions">
          <Link className="primary-btn" to="/contact">
            Tell us your idea <ArrowRight size={17}/>
          </Link>
          <Link className="text-btn" to="/services">
            Explore what we build <ArrowUpRight size={16}/>
          </Link>
        </div>
        <div className="hero-reassurance"><ShieldCheck size={15}/><span>No-pressure first conversation · Clear next steps · Built around your goals</span></div>
        <div className="hero-proof">
          <div className="avatar-stack"><span>T</span><span>Z</span><span>✦</span></div>
          <p>Built around ideas, people<br/>and meaningful experiences.</p>
        </div>
      </div>

      <div className="hero-visual">
        <div className="hero-image-wrap">
          <ManagedImage src={home.heroImage || "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1500&q=90"} alt="Creative team collaborating"/>
        </div>
        <motion.div className="float-card float-card-top" animate={{ y:[0,-9,0] }} transition={{ duration:5,repeat:Infinity }}>
          <Sparkles size={18}/>
          <span><b>Ideas into impact</b><small>Design · Build · Grow</small></span>
        </motion.div>
        <motion.div className="float-card float-card-bottom" animate={{ y:[0,8,0] }} transition={{ duration:6,repeat:Infinity }}>
          <TrendingUp size={18}/>
          <span><b>Made to move forward</b><small>Digital, with purpose</small></span>
        </motion.div>
        <div className="hero-orb orb-one"/>
        <div className="hero-orb orb-two"/>
      </div>
    </section>
  );
}

function Impact() {
  const [metrics,setMetrics] = useState([]);
  useEffect(() => onSnapshot(collection(db,"publicMetrics"), snap =>
    setMetrics(snap.docs.map(d => ({id:d.id,...d.data()})).filter(m => m.verified === true))
  ),[]);
  const chartData = metrics.filter(m => Number.isFinite(Number(m.value))).map(m => ({
    name:m.label || m.id, value:Number(m.value)
  }));
  return (
    <section className="section container impact-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">THE STUDIO AT A GLANCE</span>
          <h2>Our impact, <span className="gradient-text">measured honestly.</span></h2>
          <p>Only metrics verified and published by the studio are shown.</p>
        </div>
        <span className="data-tag">VERIFIED DATA ONLY</span>
      </div>
      <div className="impact-grid">
        {metrics.length ? metrics.slice(0,4).map((item,i) => (
          <motion.div className={`impact-card ${["blue","violet","mint","amber"][i%4]}`} key={item.id}>            <div className="impact-top"><span>{item.label || item.id}</span><BarChart3/></div>
            <strong>{item.value ?? "—"}{item.suffix || ""}</strong>
            <small>{item.note || "Verified studio metric"}</small>
          </motion.div>
        )) : <div className="impact-empty">Verified studio metrics will appear here when published.</div>}
      </div>
      <div className="chart-card">
        <div className="chart-copy">
          <span className="eyebrow">VERIFIED METRICS</span>
          <h3>Progress worth sharing.</h3>
          <p>Figures appear only after the Founder Portal marks them as verified.</p>
        </div>
        <div className="live-chart">
          {chartData.length ? <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} margin={{top:12,right:10,left:0,bottom:8}}>
              <CartesianGrid strokeDasharray="3 3" vertical={false}/>
              <XAxis dataKey="name" tick={{fontSize:10}}/>
              <YAxis tick={{fontSize:10}}/>
              <Tooltip/>
              <Bar dataKey="value" fill="#6688ed" radius={[7,7,0,0]}/>
            </BarChart>
          </ResponsiveContainer> : <div className="empty-chart"><TrendingUp size={28}/><b>Analytics are getting ready</b><small>No verified numeric metrics published yet.</small></div>}
        </div>
      </div>
    </section>
  );
}
function ServicesPreview() {
  const siteContent = useContext(SiteContentContext);
  const visibleServices = (siteContent.services?.length ? siteContent.services : services).filter(s => s.published !== false);
  return (
    <section className="section container">
      <div className="section-heading">
        <div>
          <span className="eyebrow">WHAT WE DO</span>
          <h2>Digital services, <span className="gradient-text">built around you.</span></h2>
          <p>From community foundations to complete digital experiences.</p>
        </div>
        <Link className="text-btn" to="/services">All services <ArrowRight size={16}/></Link>
      </div>

      <div className="service-grid">
        {visibleServices.slice(0,3).map(s => {
          const Icon = iconMap[s.icon] || Sparkles;
          return (
            <motion.article className="service-card" key={s.title} whileHover={{ y:-7 }}>
              <div className="service-image">
                <ManagedImage src={s.image} alt="" loading="lazy"/>
                <span className="service-icon"><Icon size={19}/></span>
              </div>
              <div className="service-body">
                <span className="eyebrow">{s.tag}</span>
                <h3>{s.title}</h3>
                <p>{s.description}</p>
                <Link to="/services" className="card-link">
                  Explore service <ArrowUpRight size={15}/>
                </Link>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}

function ImageBand() {
  return (
    <section className="container image-band">
      <div className="image-band-copy">
        <span className="eyebrow">GOOD WORK IS A TEAM SPORT</span>
        <h2>Better ideas happen<br/>when we <span className="gradient-text">build together.</span></h2>
        <Link to="/team" className="primary-btn">Meet the team <ArrowRight size={16}/></Link>
      </div>
      <div className="image-band-photos">
        {galleryImages.map((src,i) => (
          <img key={src} src={src} alt="Creative team at work" className={`band-img band-${i}`} loading="lazy"/>
        ))}
      </div>
    </section>
  );
}

function StudioCapabilities() {
  const items = [
    {icon:PanelsTopLeft,number:"01",title:"Digital experiences",copy:"Responsive websites with clear structure, polished interfaces and thoughtful interactions.",tag:"DESIGN + DEVELOPMENT"},
    {icon:MessagesSquare,number:"02",title:"Online communities",copy:"Discord spaces with purposeful channels, roles, onboarding and moderation systems.",tag:"COMMUNITY BUILDING"},
    {icon:Gamepad2,number:"03",title:"Interactive worlds",copy:"Roblox game concepts and engaging experiences built around a strong idea.",tag:"GAME DEVELOPMENT"},
    {icon:Bot,number:"04",title:"Smart solutions",copy:"Practical AI ideas, automation and quality checks that make digital work smoother.",tag:"INNOVATION"}
  ];
  return <section className="capabilities-section"><div className="container"><div className="capabilities-heading"><div><span className="eyebrow">ONE STUDIO. MANY POSSIBILITIES.</span><h2>From first sketch <span className="gradient-text">to launch day.</span></h2><p>Bring the idea. We help shape the digital experience around it.</p></div><Link className="text-btn" to="/services">Explore all services <ArrowRight size={16}/></Link></div><div className="capability-grid">{items.map((item,i)=>{const Icon=item.icon;return <motion.article className="capability-card" key={item.number} whileHover={{y:-7}} transition={{duration:.2}}><div className="capability-card-top"><span>{item.number} / 04</span><span className="capability-icon"><Icon size={21}/></span></div><span className="capability-tag">{item.tag}</span><h3>{item.title}</h3><p>{item.copy}</p><Link to="/contact" aria-label={"Discuss "+item.title}>Discuss a project <ArrowUpRight size={15}/></Link><span className="capability-glow"/></motion.article>})}</div></div></section>;
}

function WorkProcess() {
 const steps=[["01","Discover","We listen to the idea, goals and people it's for."],["02","Shape","We map the experience and agree on a clear direction."],["03","Build","We create, test and refine the work with care."],["04","Launch","We help bring it into the world and improve from feedback."]];
 return <section className="container process-section"><div className="process-intro"><span className="eyebrow">A CLEAR WAY FORWARD</span><h2>Good work, <span className="gradient-text">without the guesswork.</span></h2><p>A simple process keeps every project focused, collaborative and moving.</p></div><div className="process-steps">{steps.map(([n,t,d])=><div className="process-step" key={n}><span>{n}</span><div><b>{t}</b><p>{d}</p></div></div>)}</div></section>;
}

function ProjectConfidence() {
 const points=[
  ["A real conversation","Tell us what you want to achieve. You don't need a perfect brief."],
  ["A clear direction","We'll discuss scope, priorities and a sensible next step before work begins."],
  ["A thoughtful build","The focus stays on useful, polished work—not unnecessary complexity."]
 ];
 const audiences=[
  ["Starting something new","Turn a rough idea into a clear digital starting point."],
  ["Growing a community","Create a space people understand, enjoy and want to return to."],
  ["Improving what exists","Refresh a website or digital experience that no longer fits."]
 ];
 return <section className="confidence-section"><div className="container"><div className="confidence-head"><span className="eyebrow">YOUR IDEA HAS A PLACE HERE</span><h2>Not sure where to start? <span className="gradient-text">That's what we're here for.</span></h2><p>You bring the goal. We'll help work out the right digital solution—one practical step at a time.</p></div><div className="confidence-grid">{audiences.map(([title,copy],i)=><article className="confidence-card" key={title}><span>0{i+1}</span><h3>{title}</h3><p>{copy}</p></article>)}</div><div className="confidence-bottom"><div><span className="eyebrow">A SIMPLE, TRANSPARENT APPROACH</span><div className="confidence-points">{points.map(([title,copy])=><div key={title}><CheckCircle2 size={17}/><p><b>{title}</b><small>{copy}</small></p></div>)}</div></div><aside className="confidence-cta"><Sparkles size={22}/><h3>Let's make your next move a good one.</h3><p>Share a little about your idea. We'll take it from there.</p><Link className="primary-btn" to="/contact">Start your project <ArrowUpRight size={17}/></Link><small>Friendly first step. No commitment required.</small></aside></div></div></section>;
}

function Home() {
  return (
    <PageMotion>
      <Hero/><StudioCapabilities/><ProjectConfidence/><ServicesPreview/><WorkProcess/><Impact/><ImageBand/>
      <section className="container closing-cta">
        <div>
          <span className="eyebrow">HAVE AN IDEA?</span>
          <h2>Let's make something <span className="gradient-text">meaningful.</span></h2>
          <p>Tell us what you're imagining. We'll take it from there.</p>
        </div>
        <Link className="primary-btn" to="/contact">
          Start a conversation <ArrowUpRight size={17}/>
        </Link>
      </section>
    </PageMotion>
  );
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
        title={<>A studio built on <span className="gradient-text">possibility.</span></>}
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
        title={<>Ideas into <span className="gradient-text">digital experiences.</span></>}
        description="Flexible creative and technology services to help your next idea take shape."
      />
      <section className="container service-list">
        {visibleServices.map((s,i) => {
          const Icon = iconMap[s.icon] || Sparkles;
          return (
            <motion.article className="service-row" key={s.title} initial={{ opacity:0,y:20 }} whileInView={{ opacity:1,y:0 }} viewport={{ once:true }}>
              <div className="service-row-image">
                <ManagedImage src={s.image} alt={s.title} loading="lazy"/>
              </div>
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
  const members = (siteContent.team?.length ? siteContent.team : [{name:"Tanish",role:"Founder",bio:"Leading the studio's vision, creative direction and development.",published:true}]).filter(m => m.published !== false);
  return (
    <PageMotion>
      <PageIntro
        eyebrow="THE PEOPLE BEHIND THE IDEAS"
        title={<>A team with <span className="gradient-text">big energy.</span></>}
        description="Meet the people helping shape the Zelvon Studios journey."
      />
      <section className="container team-section">
        <div className="team-managed-grid">
          {members.map((m,i) => <article className="team-feature" key={m.id || m.name || i}>
            {m.image && <div className="team-photo"><ManagedImage src={m.image} alt={m.name}/></div>}
            <div className="team-info"><span className="eyebrow">{m.role || "TEAM"}</span><h2>{m.name}</h2><p>{m.bio}</p></div>
          </article>)}
        </div>
        {!members.length && <div className="team-note"><Users size={22}/><div><b>Team profiles coming soon.</b><p>Confirmed team members will appear here.</p></div></div>}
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
        title={<>What's happening at <span className="gradient-text">Zelvon.</span></>}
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
        title={<>Ideas worth <span className="gradient-text">showing.</span></>}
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

export default function App() {
  const [customizeOpen,setCustomizeOpen] = useState(false);
  const [siteContent,setSiteContent] = useState({});
  useEffect(() => onSnapshot(doc(db,"publicContent","site"),snap => setSiteContent(snap.exists() ? snap.data() : {})),[]);
  const [accent,setAccent] = useState("#b89562");
  const [radius,setRadius] = useState(1);
  const [backgroundColor,setBackgroundColor] = useState(() => {
    try {
      const saved = localStorage.getItem("zelvon-personal-background-color");
      return saved && saved !== "#fbfcff" && /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : "#faf7f2";
    } catch { return "#faf7f2"; }
  });
  useEffect(() => {
    const hex = backgroundColor.replace("#", "");
    const rgb = [0,2,4].map(i => parseInt(hex.slice(i,i+2),16));
    const luminance = (0.2126*rgb[0] + 0.7152*rgb[1] + 0.0722*rgb[2]) / 255;
    const dark = luminance < 0.48;
    document.documentElement.dataset.palette = dark ? "dark" : "light";
    document.documentElement.style.setProperty("--page-bg", backgroundColor);
    document.documentElement.style.setProperty("--ink", dark ? "#f4f0e8" : "#2d2924");
    document.documentElement.style.setProperty("--muted", dark ? "#c9bdab" : "#82786b");
    document.documentElement.style.setProperty("--line", dark ? "#514638" : "#e8dfd2");
    document.documentElement.style.setProperty("--surface", dark ? "#2b261f" : "#fffdf9");
    document.documentElement.style.setProperty("--soft", dark ? "#393126" : "#f4eee5");
    document.body.style.background = backgroundColor;
    try { localStorage.setItem("zelvon-personal-background-color",backgroundColor); } catch {}
  },[backgroundColor]);
  useEffect(() => {
    const savedAccent=siteContent.design?.accent;
    if(savedAccent && ["#b89562","#a77d43","#d0ad73","#806342"].includes(savedAccent.toLowerCase())) setAccent(savedAccent);
    else setAccent("#b89562");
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
        <Header onCustomize={() => setCustomizeOpen(true)}/>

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
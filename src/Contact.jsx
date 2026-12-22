import React, { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "./firebase";
import { Send } from "lucide-react";
import { db } from "./firebase";

const budgetPresets = {
  INR: [
    ["under-5000", "Under ₹5,000"],
    ["5000-15000", "₹5,000 – ₹15,000"],
    ["15000-30000", "₹15,000 – ₹30,000"],
    ["30000-50000", "₹30,000 – ₹50,000"],
    ["50000-plus", "₹50,000+"],
    ["not-sure", "Not sure yet"]
  ],
  USD: [
    ["under-100", "Under $100"],
    ["100-250", "$100 – $250"],
    ["250-500", "$250 – $500"],
    ["500-1000", "$500 – $1,000"],
    ["1000-plus", "$1,000+"],
    ["not-sure", "Not sure yet"]
  ]
};

export default function Contact() {
  const [form, setForm] = useState({
    name: "", email: "", subject: "", message: "",
    budgetCurrency: "INR", budgetChoice: "5000-15000",
    budgetMode: "preset", customBudget: ""
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function update(field, value) {
    setForm(current => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    try {
      let client = auth.currentUser;
      if (!client) client = (await signInWithPopup(auth, new GoogleAuthProvider())).user;
      const budgetLabel = form.budgetMode === "custom"
        ? form.customBudget.trim()
        : budgetPresets[form.budgetCurrency].find(([value]) => value === form.budgetChoice)?.[1] || "Not sure yet";
      await addDoc(collection(db, "projectSubmissions"), {
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim(),
        message: form.message.trim(),
        budgetCurrency: form.budgetCurrency,
        budgetMode: form.budgetMode,
        budgetChoice: form.budgetMode === "preset" ? form.budgetChoice : "custom",
        budgetLabel,
        customBudget: form.budgetMode === "custom" ? form.customBudget.trim() : "",
        status: "Open",
        claimedByUid: null,
        claimedByName: "",
        source: "website",
        clientUid: client.uid,
        clientName: client.displayName || form.name.trim(),
        createdAt: serverTimestamp()
      });
      setForm({
        name: "", email: "", subject: "", message: "",
        budgetCurrency: "INR", budgetChoice: "5000-15000",
        budgetMode: "preset", customBudget: ""
      });
      setNotice("Your project ticket is open. Sign in with the same Google account anytime to view it and chat with the team in My Tickets.");
    } catch (err) {
      console.error("Project ticket submission failed:", err);
      setError("We couldn't open your project ticket. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <section className="page-intro container">
        <span className="eyebrow">LET'S BUILD SOMETHING</span>
        <h1>Start your <span className="gradient-text">project.</span></h1>
        <p>Open a private project ticket. Our team will review your brief and manage the request inside the Zelvon Studios workspace.</p>
      </section>
      <section className="container contact-section" style={{paddingBottom: "clamp(64px, 9vw, 112px)"}}>
        <div className="contact-form" style={{maxWidth: 760, margin: "0 auto"}}>
          <div className="login-security-note"><span>PROJECT TICKET · PRIVATE STUDIO WORKSPACE</span></div>
          <form onSubmit={submit}>
            <div className="contact-field">
              <label htmlFor="project-name">Your name</label>
              <input id="project-name" name="name" autoComplete="name" required maxLength={100} value={form.name} onChange={e => update("name", e.target.value)} />
            </div>
            <div className="contact-field">
              <label htmlFor="project-email">Email address (for project contact)</label>
              <input id="project-email" name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={e => update("email", e.target.value)} />
              <small>Your address is stored with the private ticket. The team will manage the request inside the website.</small>
            </div>
            <div className="contact-field">
              <label htmlFor="project-subject">What do you need help with?</label>
              <input id="project-subject" name="subject" required maxLength={160} value={form.subject} onChange={e => update("subject", e.target.value)} placeholder="Website, Discord, Roblox, social media…" />
            </div>
            <div className="contact-field">
              <label>Project budget</label>
              <div className="budget-currency-switch" role="group" aria-label="Budget currency">
                <button type="button" className={form.budgetCurrency === "INR" ? "active" : ""} onClick={() => update("budgetCurrency", "INR")}>₹ INR</button>
                <button type="button" className={form.budgetCurrency === "USD" ? "active" : ""} onClick={() => update("budgetCurrency", "USD")}>$ USD</button>
              </div>
              <div className="budget-mode-switch" role="group" aria-label="Budget selection type">
                <button type="button" className={form.budgetMode === "preset" ? "active" : ""} onClick={() => update("budgetMode", "preset")}>Choose a range</button>
                <button type="button" className={form.budgetMode === "custom" ? "active" : ""} onClick={() => update("budgetMode", "custom")}>Enter my own budget</button>
              </div>
              {form.budgetMode === "preset" ? (
                <select value={form.budgetChoice} onChange={e => update("budgetChoice", e.target.value)} aria-label="Choose project budget">
                  {budgetPresets[form.budgetCurrency].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              ) : (
                <input value={form.customBudget} onChange={e => update("customBudget", e.target.value)} required maxLength={80} placeholder={form.budgetCurrency === "INR" ? "e.g. ₹12,000 or ₹8,000–₹15,000" : "e.g. $150 or $100–$250"} />
              )}
            </div>
            <div className="contact-field">
              <label htmlFor="project-message">Tell us about your project</label>
              <textarea id="project-message" name="message" required rows={6} maxLength={5000} value={form.message} onChange={e => update("message", e.target.value)} placeholder="Your goals, timeline and any details that will help us understand your idea." />
            </div>
            {notice && <p className="muted" role="status">{notice}</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-btn" type="submit" disabled={busy}>
              {busy ? "Opening ticket…" : "Open project ticket"} <Send size={16}/>
            </button>
          </form>
        </div>
        <p className="muted" style={{textAlign:"center", marginTop:24}}>Your ticket is linked to your Google account. <a href="/#/my-tickets">Open My Tickets</a> to follow up and chat with the team.</p>
      </section>
    </main>
  );
}

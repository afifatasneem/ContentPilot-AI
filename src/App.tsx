import { createContext, lazy, Suspense, useContext, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import {
  BarChart3, Bell, Copy, Download, Edit3, Grid2X2,
  Heart, LayoutDashboard, Library as LibraryIcon, LogOut, Menu, Megaphone, Moon, Plus,
  Search, Settings as SettingsIcon, Sparkles, Sun, Trash2, Wand2, X, Zap
} from 'lucide-react'
import { supabase, supabaseConfigurationError, getCurrentAccessToken, formatAnalyticsSaveError, formatSavedContentError, listContent, createContent, updateContent, removeContent, listCampaigns, saveCampaign, removeCampaign, listUsage, recordUsage } from './lib/backend'
import type { ContentRecord, CampaignRecord, UsageRecord } from './lib/backend'
import { analyzeSeo } from './lib/seo'

type ContentItem = ContentRecord
type Campaign = CampaignRecord
type AuthState = { session: Session | null; userId: string | null; demo: boolean; ready: boolean; setDemo: (value:boolean)=>void; setSession:(value:Session|null)=>void }
const AuthContext = createContext<AuthState>({ session: null, userId: null, demo: false, ready: false, setDemo:()=>{}, setSession:()=>{} })
function useAuthState() { return useContext(AuthContext) }
const DashboardCharts = lazy(()=>import('./components/AnalyticsCharts').then(module=>({default:module.DashboardCharts})))
const UsageBarChart = lazy(()=>import('./components/AnalyticsCharts').then(module=>({default:module.UsageBarChart})))

const nav = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/generator', label: 'AI Generator', icon: Wand2 },
  { to: '/app/blog', label: 'Blog Writer', icon: Edit3 },
  { to: '/app/social', label: 'Social Studio', icon: Megaphone },
  { to: '/app/seo', label: 'SEO Analyzer', icon: BarChart3 },
  { to: '/app/campaigns', label: 'Campaigns', icon: Grid2X2 },
  { to: '/app/library', label: 'Content Library', icon: LibraryIcon },
  { to: '/app/analytics', label: 'AI Analytics', icon: BarChart3 },
]

const contentTypes = ['Blog Article','Marketing Email','Product Description','Social Media Post','Advertisement','Website Content']
const appStartDate = new Date()
function dateKey(date:Date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
function monthKey(date:Date){return dateKey(date).slice(0,7)}
function useUsageRecords(){
  const {userId}=useAuthState()
  const [data,setData]=useState<{owner:string|null;items:UsageRecord[]}>({owner:null,items:[]})
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{let active=true;listUsage(userId).then(rows=>{if(active){setData({owner:userId,items:rows});setError('')}}).catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Unable to load AI usage')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[userId])
  return {items:data.owner===userId?data.items:[],loading:loading||data.owner!==userId,error,userId}
}
function useCampaignRecords(){
  const {userId}=useAuthState()
  const [data,setData]=useState<{owner:string|null;items:Campaign[]}>({owner:null,items:[]})
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{let active=true;listCampaigns(userId).then(rows=>{if(active){setData({owner:userId,items:rows});setError('')}}).catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Unable to load campaigns')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[userId])
  return {items:data.owner===userId?data.items:[],loading:loading||data.owner!==userId,error,userId}
}
function Shell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [dark, setDark] = useState(false)
  const [notificationsOpen,setNotificationsOpen]=useState(false)
  const [logoutError,setLogoutError]=useState('')
  const { session,setDemo } = useAuthState()
  const navigate = useNavigate()
  async function logout() {
    setLogoutError('')
    if (supabase && session) {
      try {
        const { error } = await supabase.auth.signOut()
        if (error) {setLogoutError(error.message);return}
      } catch(reason) {setLogoutError(reason instanceof Error?reason.message:'Unable to sign out');return}
    }
    localStorage.removeItem('cp-demo-mode')
    setDemo(false)
    navigate('/login')
  }
  useEffect(() => { document.documentElement.classList.toggle('dark', dark) }, [dark])
  return <div className="app-shell">
    <aside className={open ? 'sidebar open' : 'sidebar'}>
      <button className="close-mobile" aria-label="Close navigation" onClick={() => setOpen(false)}><X /></button>
      <div className="brand"><span className="brand-mark"><Sparkles size={18}/></span><span>ContentPilot</span></div>
      <nav>{nav.map(({to,label,icon:Icon}) => <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}><Icon size={18}/>{label}</NavLink>)}</nav>
      <NavLink to="/app/settings" className="nav-link bottom"><SettingsIcon size={18}/>Settings</NavLink>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <button className="icon-button menu-button" onClick={() => setOpen(true)}><Menu/></button>
        <div className="search"><Search size={17}/><input aria-label="Search workspace" placeholder="Search workspace..." onKeyDown={event=>{if(event.key==='Enter'&&event.currentTarget.value.trim())navigate(`/app/library?search=${encodeURIComponent(event.currentTarget.value.trim())}`)}}/></div>
        <div className="top-actions">
          <button className="icon-button" aria-label="Toggle theme" onClick={() => setDark(!dark)}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
          <div className="notification-wrap"><button className="icon-button" aria-label="Notifications" aria-expanded={notificationsOpen} onClick={()=>setNotificationsOpen(value=>!value)}><Bell size={18}/></button>{notificationsOpen&&<div className="notification-panel">No new notifications</div>}</div>
          <div className="avatar">{session?.user.email?.slice(0, 2).toUpperCase() || 'DM'}</div><span className="profile-name">{session?.user.email || 'Demo workspace'}</span><button className="icon-button" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut size={17}/></button>
        </div>
      </header>
      <div className="page">{logoutError&&<div className="error" role="alert">{logoutError}</div>}{children}</div>
    </main>
  </div>
}

function Protected({ children }: { children: React.ReactNode }) {
  const { session, demo, ready } = useAuthState()
  if (!ready) return <div className="auth-page"><div className="spinner dark-spinner"/></div>
  return session || demo ? children : <Navigate to="/login" replace/>
}

function authErrorMessage(reason:unknown) {
  if(!(reason instanceof Error))return 'Authentication failed. Please try again.'
  if(/user already registered|already exists/i.test(reason.message))return 'An account with this email already exists. Sign in instead.'
  if(/invalid api key|apikey is invalid/i.test(reason.message))return 'Supabase rejected the API key. Make sure the project URL and public anon/publishable key are from the same project, then restart `npm run dev`.'
  if(/invalid login credentials|invalid credentials/i.test(reason.message))return 'Email or password is incorrect. Check your details and try again.'
  if(/email not confirmed/i.test(reason.message))return 'Confirm your email address before signing in.'
  if(/failed to fetch|network request failed|load failed/i.test(reason.message))return 'Could not connect to Supabase. Check your project URL and internet connection, then restart the app.'
  return reason.message
}

function Landing() {
  const nav = useNavigate()
  const {setDemo}=useAuthState()
  function enterDemo() {
    localStorage.setItem('cp-demo-mode', 'true')
    setDemo(true)
    nav('/app/dashboard')
  }
  return <div className="landing">
    <nav className="landing-nav"><div className="brand"><span className="brand-mark"><Sparkles size={18}/></span>ContentPilot</div><div><a href="#features">Features</a><a href="#pricing">Pricing</a><button className="button ghost" onClick={() => nav('/login')}>Sign in</button><button className="button primary" onClick={() => nav('/signup')}>Get started</button></div></nav>
    <section className="hero-section">
      <div className="hero-copy"><span className="eyebrow">AI-POWERED CONTENT WORKSPACE</span><h1>Create better content,<br/><em>10x faster.</em></h1><p>Plan, write, optimize and publish content that connects. One intelligent workspace for every marketing channel.</p><div><button className="button primary large" onClick={() => nav('/signup')}>Start creating free <Zap size={17}/></button><button className="button ghost large" onClick={enterDemo}>View demo</button></div><small>Free plan includes 10 generations · No credit card</small></div>
      <div className="hero-preview"><div className="preview-head"><div className="dots"><i/><i/><i/></div><span>AI Content Generator</span></div><div className="preview-body"><aside><b>Settings</b><label>Content type<select><option>Blog Article</option></select></label><label>Tone<select><option>Professional</option></select></label></aside><main><span className="ai-label"><Sparkles size={13}/>Generated with AI</span><h3>The Future of Remote Work</h3><p>Remote work is reshaping how teams collaborate, innovate, and build meaningful careers...</p><div className="preview-lines"><i/><i/><i/><i/></div></main></div></div>
    </section>
    <section className="logo-strip"><span>Trusted by modern teams</span><b>Northstar</b><b>Vertex</b><b>QUANTUM</b><b>Layers</b><b>Cloudline</b></section>
    <section className="landing-section" id="features"><span className="eyebrow">EVERYTHING YOU NEED</span><h2>From idea to published in minutes</h2><div className="feature-grid">{[['Wand2','Create with AI','Generate blog posts, emails, ads and social copy tailored to your audience.'],['BarChart3','Optimize for SEO','Analyze readability, keywords and metadata with practical recommendations.'],['Library','Organize your work','Save, edit, favorite and export every piece of content in one library.']].map(([icon,title,text]) => {const Icon=icon==='Wand2'?Wand2:icon==='Library'?LibraryIcon:BarChart3;return <article key={title}><div className="feature-icon"><Icon/></div><h3>{title}</h3><p>{text}</p></article>})}</div></section>
    <section className="landing-section" id="pricing"><span className="eyebrow">SIMPLE PRICING</span><h2>Choose the plan that fits</h2><div className="pricing-grid">{[['Starter','$0','For exploring AI writing'],['Pro','$19','For creators and small teams'],['Business','$49','For growing marketing teams']].map((p,i)=><article className={i===1?'price-card popular':'price-card'} key={p[0]}>{i===1&&<span className="popular-label">Most popular</span>}<h3>{p[0]}</h3><strong>{p[1]}<small>/month</small></strong><p>{p[2]}</p><button className={i===1?'button primary':'button outline'} onClick={() => nav('/signup')}>Get started</button></article>)}</div></section>
  </div>
}

function Auth({mode}:{mode:'login'|'signup'|'reset'}) {
  const {setDemo,setSession}=useAuthState()
  const navigate=useNavigate();const location=useLocation(); const [email,setEmail]=useState(''); const [password,setPassword]=useState('')
  const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [message,setMessage]=useState(typeof location.state?.authMessage==='string'?location.state.authMessage:'')
  async function submit(e:React.FormEvent){
    e.preventDefault();setError('');setMessage('')
    if(mode!=='login'&&password.length<8){setError('Password must be at least 8 characters.');return}
    if(!supabase){setError(`${supabaseConfigurationError||'Supabase authentication is not configured.'} Restart \`npm run dev\` after correcting .env.`);return}
    setLoading(true)
    try {
      if(mode==='signup'){
        const {data,error:signupError}=await supabase.auth.signUp({email:email.trim(),password})
        if(signupError)throw signupError
        if(!data.session){setMessage('Account created. Check your inbox for a confirmation link, then return here to sign in.');return}
        setSession(data.session)
      }else if(mode==='login'){
        const {data,error:loginError}=await supabase.auth.signInWithPassword({email:email.trim(),password})
        if(loginError)throw loginError
        if(!data.session)throw new Error('Sign-in did not return a session. Check your email confirmation and try again.')
        setSession(data.session)
      }else{
        const {error:updateError}=await supabase.auth.updateUser({password})
        if(updateError)throw updateError
        navigate('/login',{state:{authMessage:'Password updated. Sign in with your new password.'}})
        return
      }
      localStorage.removeItem('cp-demo-mode');setDemo(false);navigate('/app/dashboard')
    } catch (reason) { setError(authErrorMessage(reason)) }
    finally { setLoading(false) }
  }
  async function resetPassword() {
    setError('');setMessage('')
    if(!supabase){setError(supabaseConfigurationError||'Password reset requires Supabase configuration.');return}
    if(!email.trim()){setError('Enter your email address first.');return}
    setLoading(true)
    try {const {error:resetError}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:`${window.location.origin}/reset-password`});if(resetError)throw resetError;setMessage('If an account exists for this address, a password reset email has been sent.')}
    catch(reason){setError(authErrorMessage(reason))}
    finally{setLoading(false)}
  }
  return <div className="auth-page"><div className="auth-card"><div className="brand"><span className="brand-mark"><Sparkles size={18}/></span>ContentPilot</div><h1>{mode==='login'?'Welcome back':mode==='reset'?'Set a new password':'Create your account'}</h1><p>{mode==='login'?'Sign in to continue':mode==='reset'?'Choose a strong password for your account.':'Start creating with AI today'}</p><form onSubmit={submit}>{mode!=='reset'&&<label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email"/></label>}<label>Password<input type="password" required minLength={mode==='login'?1:8} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==='login'?'Your password':'At least 8 characters'} autoComplete={mode==='login'?'current-password':'new-password'}/></label>{error&&<div className="error" role="alert">{error}</div>}{message&&<div className="success" role="status">{message}</div>}<button className="button primary" type="submit" disabled={loading}>{loading?<><span className="spinner"/>Please wait...</>:mode==='login'?'Sign in':mode==='reset'?'Update password':'Create account'}</button></form>{mode==='login'&&<button className="text-button" disabled={loading} onClick={resetPassword}>Forgot password?</button>}{mode==='reset'?<span>Return to sign in <button className="text-button" onClick={()=>navigate('/login')}>Sign in</button></span>:<span>{mode==='login'?"Don't have an account?":"Already have an account?"} <button className="text-button" onClick={()=>navigate(mode==='login'?'/signup':'/login')}>{mode==='login'?'Create account':'Sign in'}</button></span>}{mode!=='reset'&&<button className="button ghost full demo-login" onClick={()=>{localStorage.setItem('cp-demo-mode','true');setDemo(true);navigate('/app/dashboard')}}>Continue in demo workspace</button>}</div></div>
}

function PageHeader({title,subtitle,action}:{title:string;subtitle?:string;action?:React.ReactNode}) {
  return <div className="page-header"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>
}

function Dashboard() {
  const navigate=useNavigate()
  const {session}=useAuthState()
  const {items:content,loading:contentLoading,error:contentError}=useSavedContent()
  const {items:usage,loading:usageLoading,error:usageError}=useUsageRecords()
  const {items:campaigns,error:campaignError}=useCampaignRecords()
  const now=appStartDate
  const activity=Array.from({length:7},(_,index)=>{
    const date=new Date(now);date.setDate(now.getDate()-(6-index))
    const day=dateKey(date)
    return {name:date.toLocaleDateString(undefined,{weekday:'short'}),value:usage.filter(row=>dateKey(new Date(row.createdAt))===day).length}
  })
  const distribution=content.reduce<Array<{name:string;value:number}>>((rows,item)=>{
    const found=rows.find(row=>row.name===item.type)
    if(found)found.value+=1;else rows.push({name:item.type,value:1})
    return rows
  },[])
  const monthUsage=usage.filter(row=>monthKey(new Date(row.createdAt))===monthKey(now)).length
  const pendingCampaigns=campaigns.filter(campaign=>campaign.status==='Active'||campaign.status==='Scheduled').length
  return <>
    <PageHeader title="Good morning, Afifa" subtitle="Here's what's happening with your content today." action={<button className="button primary" onClick={()=>navigate('/app/generator')}><Plus size={17}/>Create content</button>}/>
    {!session&&<div className="demo-banner"><Sparkles size={16}/><span><b>Demo workspace</b> — Data is stored in this browser only. Configure Supabase and sign in for private cloud storage.</span></div>}
    {(contentError||usageError||campaignError)&&<div className="error" role="alert">{contentError||usageError||campaignError}</div>}
    {(contentLoading||usageLoading)?<div className="skeleton-editor"><i/><i/><i/></div>:<section className="stat-grid">
      {[[`Generated total`,String(usage.length),'text-purple'],['Saved content',String(content.length),'text-blue'],['AI usage this month',String(monthUsage),'text-pink'],['Active campaigns',String(pendingCampaigns),'text-green']].map(([label,value,cls])=><article className="stat-card" key={label}><span>{label}</span><strong>{value}</strong><small className={cls}>Your workspace data</small></article>)}
    </section>}
    <Suspense fallback={<div className="skeleton-editor"><i/><i/></div>}><DashboardCharts activity={activity} distribution={distribution}/></Suspense>
    <section className="quick-grid">{[
      ['Write an article','Blog articles and guides', '/app/blog'],['Create social posts','Captions for every channel','/app/social'],['Optimize for SEO','Improve rankings','/app/seo'],['Start a campaign','Plan your next launch','/app/campaigns']
    ].map(([title,sub,to])=><button className="quick-card" key={title} onClick={()=>navigate(to)}><span><Sparkles size={17}/></span><div><b>{title}</b><small>{sub}</small></div></button>)}</section>
  </>
}

async function generateAI(prompt:string,tool:string,userId:string|null) {
  const apiBase=(import.meta.env.VITE_API_BASE_URL||'').replace(/\/$/,'')
  async function send(accessToken?:string) {
    const headers:Record<string,string>={'Content-Type':'application/json'}
    if(accessToken)headers.Authorization=`Bearer ${accessToken}`
    return fetch(`${apiBase}/api/generate`,{method:'POST',headers,body:JSON.stringify({prompt})})
  }
  let response:Response
  try {
    let accessToken=userId?await getCurrentAccessToken():undefined
    response=await send(accessToken)
    if(response.status===401&&userId){
      accessToken=await getCurrentAccessToken(undefined,true)
      response=await send(accessToken)
    }
  } catch(reason) {
    if(reason instanceof TypeError)throw new Error('Could not reach the AI server. Start it with `npm run server`, then try again.')
    throw reason
  }
  let body:string
  try {
    body=await response.text()
  } catch {
    throw new Error('Could not read the AI server response. Restart the API with `npm run server` and try again.')
  }
  let payload:unknown
  try {
    payload=body.trim()?JSON.parse(body):null
  } catch {
    payload=null
  }
  const data=payload&&typeof payload==='object'?payload as {text?:unknown;error?:unknown}:null
  if(!response.ok){
    const message=typeof data?.error==='string'&&data.error.trim()
      ?data.error
      :response.status>=500
        ?`The AI server returned an unreadable error (HTTP ${response.status}). Restart it with \`npm run server\` and check its terminal output.`
        :`AI server returned HTTP ${response.status}. Please try again.`
    throw new Error(message)
  }
  if(!data||typeof data.text!=='string'||!data.text.trim()){
    throw new Error('AI server returned an empty or invalid response. Restart the API server and try again.')
  }
  const text=data.text.trim()
  let usageError=''
  try { await recordUsage(userId,tool) } catch (reason) { usageError=formatAnalyticsSaveError(reason);console.error('AI usage could not be recorded:',usageError) }
  return {text,usageError}
}

function useSavedContent(){
  const {userId}=useAuthState()
  const [data,setData]=useState<{owner:string|null;items:ContentItem[]}>({owner:null,items:[]})
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{
    let active=true
    listContent(userId).then(items=>{if(active){setData({owner:userId,items});setError('')}}).catch(reason=>{if(active)setError(formatSavedContentError(reason))}).finally(()=>{if(active)setLoading(false)})
    return()=>{active=false}
  },[userId])
  const setItems:React.Dispatch<React.SetStateAction<ContentItem[]>>=action=>setData(previous=>({
    owner:userId,
    items:typeof action==='function'?action(previous.owner===userId?previous.items:[]):action,
  }))
  return {items:data.owner===userId?data.items:[],setItems,loading:loading||data.owner!==userId,error,setError,userId}
}

function Generator() {
  const [topic,setTopic]=useState('')
  const [type,setType]=useState(contentTypes[0])
  const [tone,setTone]=useState('Professional')
  const [audience,setAudience]=useState('Small business owners')
  const [language,setLanguage]=useState('English')
  const [length,setLength]=useState('Medium')
  const [result,setResult]=useState('')
  const [loading,setLoading]=useState(false)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const {items,setItems,userId}=useSavedContent()
  async function run(){
    if(loading)return
    if(!topic.trim()){setError('Please enter a topic');return}
    setLoading(true);setError('');setMessage('')
    try {
      const generated=await generateAI(`Write a ${length.toLowerCase()} ${type} in ${language} for ${audience}. Tone: ${tone}. Topic: ${topic}. Include clear formatting and an actionable conclusion.`,'AI Generator',userId)
      setResult(generated.text)
      if(generated.usageError)setError(`Content was generated, but analytics could not be saved: ${generated.usageError}`)
    }catch(reason){setError(reason instanceof Error?reason.message:'Unable to generate content')}
    finally{setLoading(false)}
  }
  async function save(){
    if(!result||saving||loading)return
    setSaving(true);setError('');setMessage('')
    try {
      const item=await createContent(userId,{title:topic,type,body:result,status:'Completed',favorite:false,date:dateKey(new Date())})
      setItems([item,...items])
      setMessage('Saved to your content library.')
    }catch(reason){setError(reason instanceof Error?reason.message:'Unable to save content')}
    finally{setSaving(false)}
  }
  async function copyResult(){
    if(!result||loading)return
    setError('');setMessage('')
    try {
      await navigator.clipboard.writeText(result)
      setMessage('Copied to clipboard.')
    }catch{
      setError('Could not copy content. Check clipboard permissions and try again.')
    }
  }
  function download(){
    const blobUrl=URL.createObjectURL(new Blob([result],{type:'text/plain'}))
    const link=document.createElement('a')
    link.href=blobUrl;link.download='content.txt';link.click();URL.revokeObjectURL(blobUrl)
  }

  return <>
    <PageHeader title="AI Content Generator" subtitle="Turn a simple idea into polished content."/>
    {message&&<div className="success" role="status">{message}</div>}
    <div className="generator-layout">
      <aside className="card generator-settings">
        <label>Topic / Brief<textarea value={topic} onChange={event=>setTopic(event.target.value)} placeholder="e.g. Benefits of remote-first teams"/></label>
        <label>Content type<select value={type} onChange={event=>setType(event.target.value)}>{contentTypes.map(option=><option key={option}>{option}</option>)}</select></label>
        <label>Target audience<input value={audience} onChange={event=>setAudience(event.target.value)}/></label>
        <div className="split-fields">
          <label>Tone<select value={tone} onChange={event=>setTone(event.target.value)}><option>Professional</option><option>Conversational</option><option>Persuasive</option><option>Friendly</option></select></label>
          <label>Language<select value={language} onChange={event=>setLanguage(event.target.value)}><option>English</option><option>Spanish</option><option>French</option></select></label>
        </div>
        <label>Length<select value={length} onChange={event=>setLength(event.target.value)}><option>Short</option><option>Medium</option><option>Long</option></select></label>
        {error&&<div className="error" role="alert">{error}</div>}
        <button className="button primary full" disabled={loading} onClick={run}>{loading?<><span className="spinner"/>Generating...</>:<><Sparkles size={17}/>Generate content</>}</button>
      </aside>
      <article className="card editor-card">
        <div className="editor-toolbar"><span>{result?'Ready to edit':'Generated content'}</span><div>{result&&<><button className="icon-button" title="Copy" aria-label="Copy generated content" disabled={loading} onClick={copyResult}><Copy size={17}/></button><button className="icon-button" title="Download" aria-label="Download generated content" disabled={loading} onClick={download}><Download size={17}/></button></>}</div></div>
        {loading?<div className="skeleton-editor" aria-label="Generating content"><i/><i/><i/><i/><i/></div>:<textarea aria-label="Generated content editor" className="editor" value={result} onChange={event=>setResult(event.target.value)} placeholder="Your generated content will appear here..."/>}
        <div className="editor-footer"><button className="button ghost" disabled={!result||loading} onClick={run}>Regenerate</button><button className="button primary" disabled={!result||saving||loading} onClick={save}>{saving?'Saving…':'Save to library'}</button></div>
      </article>
    </div>
  </>
}

function BlogWriter(){
 const [topic,setTopic]=useState('');const [title,setTitle]=useState('');const [body,setBody]=useState('');const [audience,setAudience]=useState('General audience');const [style,setStyle]=useState('Educational');const [loading,setLoading]=useState(false);const [error,setError]=useState('')
 const {userId,items,setItems}=useSavedContent()
 async function generate(){if(!topic.trim()){setError('Enter a blog topic first.');return}setLoading(true);setError('');try{const generated=await generateAI(`Write a complete SEO blog post about "${topic}" for "${audience}" in a ${style.toLowerCase()} style. Start with a clear title on its own line, then a compelling introduction, informative sections with markdown headings, practical examples, a conclusion, a suggested SEO meta description, and 5 SEO keywords.`,'Blog Writer',userId);const first=generated.text.split('\n').find(line=>line.trim());setTitle(first?.replace(/^#+\s*/,'').trim()||topic);setBody(generated.text);if(generated.usageError)setError(`Article was generated, but analytics could not be saved: ${generated.usageError}`)}catch(reason){setError(reason instanceof Error?reason.message:'Unable to generate article')}finally{setLoading(false)}}
 async function save(){if(!body)return;setError('');try{const item=await createContent(userId,{title:title||topic,type:'Blog Article',body,status:'Draft',favorite:false,date:new Date().toISOString().slice(0,10)});setItems([item,...items])}catch(reason){setError(reason instanceof Error?reason.message:'Unable to save blog')}}
 function download(){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([`# ${title}\n\n${body}`],{type:'text/markdown'}));link.download='blog-post.md';link.click();URL.revokeObjectURL(link.href)}
 return<><PageHeader title="Blog Writer" subtitle="Create structured, search-friendly articles."/><div className="generator-layout"><aside className="card generator-settings"><label>Blog topic<input value={topic} onChange={e=>setTopic(e.target.value)} placeholder="What should we write about?"/></label><label>Target audience<select value={audience} onChange={e=>setAudience(e.target.value)}><option>General audience</option><option>Marketing professionals</option><option>Small businesses</option></select></label><label>Article style<select value={style} onChange={e=>setStyle(e.target.value)}><option>Educational</option><option>Thought leadership</option><option>How-to guide</option></select></label>{error&&<div className="error" role="alert">{error}</div>}<button className="button primary full" onClick={generate} disabled={loading}>{loading?'Generating…':'Generate article'}</button></aside><article className="card editor-card"><input aria-label="Blog title" className="title-input" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Blog title"/><textarea aria-label="Blog content editor" className="editor blog-editor" value={body} onChange={e=>setBody(e.target.value)} placeholder="Your generated article will appear here."/><div className="editor-footer"><button className="button ghost" disabled={!body} onClick={download}><Download size={16}/>Export Markdown</button><button className="button primary" disabled={!body} onClick={save}>Save draft</button></div></article></div></>
}

function SocialStudio(){
 const [platform,setPlatform]=useState('Instagram');const [topic,setTopic]=useState('');const [tone,setTone]=useState('Friendly');const [result,setResult]=useState('');const [loading,setLoading]=useState(false);const [error,setError]=useState('')
 const {userId,items,setItems}=useSavedContent()
 async function generate(){if(!topic.trim()){setError('Enter a topic first.');return}setLoading(true);setError('');try{const generated=await generateAI(`Create a ${tone.toLowerCase()} ${platform} caption about "${topic}". Include a hook, concise body, call to action, and 5 relevant hashtags.`,'Social Studio',userId);setResult(generated.text);if(generated.usageError)setError(`Post was generated, but analytics could not be saved: ${generated.usageError}`)}catch(reason){setError(reason instanceof Error?reason.message:'Unable to generate post')}finally{setLoading(false)}}
 async function save(){if(!result)return;setError('');try{const item=await createContent(userId,{title:`${platform}: ${topic}`,type:'Social Media Post',body:result,status:'Completed',favorite:false,date:new Date().toISOString().slice(0,10)});setItems([item,...items])}catch(reason){setError(reason instanceof Error?reason.message:'Unable to save post')}}
 return<><PageHeader title="Social Media Studio" subtitle="Create scroll-stopping posts for every channel."/><div className="social-layout"><aside className="card generator-settings"><label>Platform<div className="platforms">{['Instagram','LinkedIn','Facebook','X','YouTube'].map(p=><button type="button" key={p} className={platform===p?'platform active':'platform'} onClick={()=>setPlatform(p)}>{p}</button>)}</div></label><label>Topic<textarea value={topic} onChange={e=>setTopic(e.target.value)} placeholder="What are you announcing?"/></label><label>Tone<select value={tone} onChange={e=>setTone(e.target.value)}><option>Friendly</option><option>Professional</option><option>Playful</option><option>Inspirational</option></select></label>{error&&<div className="error" role="alert">{error}</div>}<button className="button primary full" onClick={generate} disabled={loading}>{loading?'Generating…':'Generate post'}</button></aside><article className="card social-preview"><div className="post-head"><div className="avatar">CP</div><div><b>ContentPilot Studio</b><small>{platform} · Preview</small></div></div><textarea aria-label="Social post editor" value={result} onChange={e=>setResult(e.target.value)} placeholder="Your generated caption will appear here..."/><div className="editor-footer"><button className="button ghost" disabled={!result} onClick={()=>navigator.clipboard.writeText(result)}><Copy size={16}/>Copy</button><button className="button ghost" disabled={!result} onClick={save}>Save post</button><button className="button primary" onClick={generate} disabled={loading||!topic.trim()}>Regenerate</button></div></article></div></>
}

function SeoAnalyzer(){
 const [title,setTitle]=useState('');const [description,setDescription]=useState('');const [text,setText]=useState('');const [keyword,setKeyword]=useState('')
 const analysis=useMemo(()=>analyzeSeo({title,description,content:text,keyword}),[title,description,text,keyword])
 return<><PageHeader title="SEO Analyzer" subtitle="Calculated SEO checks based on your title, metadata, keyword, and content."/><div className="seo-layout"><article className="card seo-input"><label>SEO title<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} placeholder="Enter your page title"/><small>{analysis.titleLength}/60 characters recommended</small></label><label>Meta description<textarea value={description} onChange={e=>setDescription(e.target.value)} maxLength={300} placeholder="Summarize this page for search results"/></label><label>Content<textarea value={text} onChange={e=>setText(e.target.value)} placeholder="Paste or write your content here..."/></label><label>Target keyword<input value={keyword} onChange={e=>setKeyword(e.target.value)} placeholder="e.g. remote work"/></label></article><aside><div className="seo-score"><span>On-page checklist score</span><strong>{analysis.score}<small>/100</small></strong></div><div className="metric-grid">{[['Word count',String(analysis.wordCount)],['Keyword uses',String(analysis.keywordCount)],['Keyword density',`${analysis.keywordDensity}%`],['Readability',analysis.readability===null?'—':String(analysis.readability)],['Headings',String(analysis.headingCount)],['Title / meta',`${analysis.titleLength} / ${analysis.descriptionLength}`]].map(([label,value])=><div className="metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><article className="card seo-recommendations"><h3>Analysis and suggestions</h3>{analysis.suggestions.length?<ul>{analysis.suggestions.map(suggestion=><li key={suggestion}>{suggestion}</li>)}</ul>:<p>Your measured title, metadata, keyword, and heading checks look good.</p>}<p className="disclaimer">Readability is an automated estimate; suggestions are rule-based, not an AI ranking guarantee.</p></article></aside></div></>
}

function Campaigns(){
 const {userId}=useAuthState();const [items,setItems]=useState<Campaign[]>([]);const [owner,setOwner]=useState<string|null>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState('')
 const [query,setQuery]=useState('');const [statusFilter,setStatusFilter]=useState('All');const [sort,setSort]=useState('date');const [show,setShow]=useState(false);const [editingId,setEditingId]=useState<string|null>(null)
 const [form,setForm]=useState({title:'',type:'Product Launch',audience:'',date:'',description:'',platform:'Instagram',status:'Draft' as Campaign['status']})
 useEffect(()=>{let active=true;listCampaigns(userId).then(rows=>{if(active){setItems(rows);setOwner(userId);setError('')}}).catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Unable to load campaigns')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[userId])
 async function save(e:React.FormEvent){e.preventDefault();setError('');try{const saved=await saveCampaign(userId,{id:editingId||'',...form});setItems(current=>editingId?current.map(row=>row.id===saved.id?saved:row):[saved,...current]);setOwner(userId);setShow(false);setEditingId(null);setForm({title:'',type:'Product Launch',audience:'',date:'',description:'',platform:'Instagram',status:'Draft'})}catch(reason){setError(reason instanceof Error?reason.message:'Unable to save campaign')}}
 function edit(campaign:Campaign){setEditingId(campaign.id);setForm({title:campaign.title,type:campaign.type,audience:campaign.audience,date:campaign.date,description:campaign.description,platform:campaign.platform,status:campaign.status});setShow(true)}
 const filtered=(owner===userId?items:[]).filter(x=>x.title.toLowerCase().includes(query.toLowerCase())&&(statusFilter==='All'||x.status===statusFilter)).sort((a,b)=>sort==='title'?a.title.localeCompare(b.title):a.date.localeCompare(b.date))
 return<><PageHeader title="Marketing Campaigns" subtitle="Plan and track your marketing initiatives." action={<button className="button primary" onClick={()=>{setEditingId(null);setShow(true)}}><Plus size={17}/>New campaign</button>}/>{error&&<div className="error" role="alert">{error}</div>}<div className="table-tools"><div className="search"><Search size={16}/><input aria-label="Search campaigns" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search campaigns"/></div><select aria-label="Filter campaigns by status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option>All</option><option>Active</option><option>Scheduled</option><option>Draft</option></select><select aria-label="Sort campaigns" value={sort} onChange={e=>setSort(e.target.value)}><option value="date">Start date</option><option value="title">Title</option></select></div><article className="card table-card">{loading||owner!==userId?<div className="empty-state">Loading campaigns…</div>:filtered.length===0?<div className="empty-state">No campaigns match your search. Create a campaign to get started.</div>:<table><thead><tr><th>Campaign</th><th>Type / platform</th><th>Audience</th><th>Start date</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filtered.map(c=><tr key={c.id}><td><b>{c.title}</b><small className="table-description">{c.description}</small></td><td>{c.type}<small className="table-description">{c.platform}</small></td><td>{c.audience}</td><td>{c.date||'—'}</td><td><span className={'status '+c.status.toLowerCase()}>{c.status}</span></td><td><button className="icon-button" aria-label={`Edit ${c.title}`} onClick={()=>edit(c)}><Edit3 size={16}/></button><button className="icon-button" aria-label={`Delete ${c.title}`} onClick={async()=>{if(!window.confirm(`Delete "${c.title}"?`))return;try{await removeCampaign(userId,c.id);setItems(current=>current.filter(row=>row.id!==c.id))}catch(reason){setError(reason instanceof Error?reason.message:'Unable to delete campaign')}}}><Trash2 size={16}/></button></td></tr>)}</tbody></table>}</article>{show&&<div className="modal-backdrop" onClick={()=>setShow(false)}><form className="modal" onSubmit={save} onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>{editingId?'Edit campaign':'Create campaign'}</h2><button type="button" className="icon-button" aria-label="Close campaign dialog" onClick={()=>setShow(false)}><X/></button></div><label>Campaign title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label>Campaign type<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option>Product Launch</option><option>Social Media</option><option>Email Marketing</option><option>Content Marketing</option></select></label><label>Target audience<input required value={form.audience} onChange={e=>setForm({...form,audience:e.target.value})}/></label><label>Description<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><label>Platform<select value={form.platform} onChange={e=>setForm({...form,platform:e.target.value})}><option>Instagram</option><option>LinkedIn</option><option>Facebook</option><option>X</option><option>YouTube</option><option>Email</option></select></label><label>Start date<input required type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label><label>Status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value as Campaign['status']})}><option>Draft</option><option>Scheduled</option><option>Active</option></select></label>{error&&<div className="error" role="alert">{error}</div>}<button className="button primary" type="submit">{editingId?'Save changes':'Create campaign'}</button></form></div>}</>
}

function Library(){
 const {items,setItems,loading,error,setError,userId}=useSavedContent()
 const [searchParams,setSearchParams]=useSearchParams();const query=searchParams.get('search')||'';const [filter,setFilter]=useState('All');const [sort,setSort]=useState('newest');const [editing,setEditing]=useState<ContentItem|null>(null)
 const filtered=items.filter(x=>(filter==='All'||x.type===filter)&&x.title.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='oldest'?a.date.localeCompare(b.date):b.date.localeCompare(a.date))
 async function persist(item:ContentItem){setError('');try{await updateContent(userId,item);setItems(current=>current.map(row=>row.id===item.id?item:row))}catch(reason){setError(reason instanceof Error?reason.message:'Unable to update content')}}
 async function remove(item:ContentItem){if(!window.confirm(`Delete "${item.title}"? This cannot be undone.`))return;setError('');try{await removeContent(userId,item.id);setItems(current=>current.filter(row=>row.id!==item.id))}catch(reason){setError(reason instanceof Error?reason.message:'Unable to delete content')}}
 return<><PageHeader title="Content Library" subtitle="Find and manage all your saved work."/><div className="table-tools"><div className="search"><Search size={16}/><input aria-label="Search content" value={query} onChange={e=>{const next=new URLSearchParams(searchParams);if(e.target.value)next.set('search',e.target.value);else next.delete('search');setSearchParams(next,{replace:true})}} placeholder="Search content"/></div><select aria-label="Filter by content type" value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option>{contentTypes.map(x=><option key={x}>{x}</option>)}</select><select aria-label="Sort content" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></div>{error&&<div className="error" role="alert">{error}</div>}{loading?<div className="empty-state">Loading your saved content…</div>:filtered.length===0?<div className="empty-state"><LibraryIcon/><h3>{query?'No matching content':'Your library is empty'}</h3><p>Save generated content to find it here.</p></div>:<div className="library-grid">{filtered.map(item=><article className="card content-card" key={item.id}><div className="content-card-head"><span className="type-badge">{item.type}</span><button className="icon-button" aria-label={`${item.favorite?'Unfavorite':'Favorite'} ${item.title}`} onClick={()=>persist({...item,favorite:!item.favorite})}><Heart size={16} fill={item.favorite?'currentColor':'none'}/></button></div><h3>{item.title}</h3><p>{item.body.slice(0,110)}{item.body.length>110?'…':''}</p><small className="table-description">{item.date}</small><div className="content-card-foot"><span className={'status '+item.status.toLowerCase()}>{item.status}</span><div><button className="icon-button" title="Edit content" aria-label={`Edit ${item.title}`} onClick={()=>setEditing(item)}><Edit3 size={15}/></button><button className="icon-button" title="Copy" aria-label={`Copy ${item.title}`} onClick={()=>navigator.clipboard.writeText(item.body)}><Copy size={15}/></button><button className="icon-button" title="Delete" aria-label={`Delete ${item.title}`} onClick={()=>remove(item)}><Trash2 size={15}/></button></div></div></article>)}</div>}{editing&&<div className="modal-backdrop" onClick={()=>setEditing(null)}><form className="modal content-edit-modal" onSubmit={async e=>{e.preventDefault();await persist(editing);setEditing(null)}} onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>Edit saved content</h2><button type="button" className="icon-button" aria-label="Close edit dialog" onClick={()=>setEditing(null)}><X/></button></div><label>Title<input required value={editing.title} onChange={e=>setEditing({...editing,title:e.target.value})}/></label><label>Type<select value={editing.type} onChange={e=>setEditing({...editing,type:e.target.value})}>{contentTypes.map(type=><option key={type}>{type}</option>)}</select></label><label>Content<textarea required value={editing.body} onChange={e=>setEditing({...editing,body:e.target.value})}/></label><button className="button primary">Save changes</button></form></div>}</>
}

function Analytics(){
 const {items:content,loading:contentLoading,error:contentError}=useSavedContent();const {items:usage,loading:usageLoading,error:usageError}=useUsageRecords();const {items:campaigns,error:campaignError}=useCampaignRecords()
 const now=appStartDate;const monthly=Array.from({length:12},(_,index)=>{const date=new Date(now.getFullYear(),now.getMonth()-11+index,1);const key=monthKey(date);return{m:date.toLocaleDateString(undefined,{month:'short'}),v:usage.filter(row=>monthKey(new Date(row.createdAt))===key).length}})
 const tools=usage.reduce<Array<{name:string;value:number}>>((rows,item)=>{const found=rows.find(row=>row.name===item.tool);if(found)found.value++;else rows.push({name:item.tool,value:1});return rows},[])
 const totalTools=usage.length
 const wordCount=content.reduce((sum,item)=>sum+(item.body.match(/\b[\p{L}\p{N}'’-]+\b/gu)||[]).length,0)
 const recent=usage.slice(0,5)
 return<><PageHeader title="AI Analytics" subtitle="Workspace metrics calculated from your saved content and AI usage."/>{(contentError||usageError||campaignError)&&<div className="error" role="alert">{contentError||usageError||campaignError}</div>}<section className="stat-grid">{[['AI generations',String(usage.length)],['Words saved',String(wordCount)],['Campaigns',String(campaigns.length)],['Saved pieces',String(content.length)]].map(([label,value])=><article className="stat-card" key={label}><span>{label}</span><strong>{contentLoading||usageLoading?'…':value}</strong><small className="text-purple">Workspace total</small></article>)}</section><section className="chart-grid"><article className="card"><div className="card-head"><h3>Monthly AI usage</h3><span>Past 12 months</span></div><Suspense fallback={<div className="skeleton-editor"><i/><i/></div>}><UsageBarChart data={monthly.map(row=>({name:row.m,value:row.v}))}/></Suspense></article><article className="card"><h3>Most-used tools</h3>{tools.length?<div className="tool-list">{tools.sort((a,b)=>b.value-a.value).map(({name,value})=><div key={name}><span>{name}</span><div><i style={{width:`${totalTools?value/totalTools*100:0}%`}}/></div><b>{totalTools?Math.round(value/totalTools*100):0}%</b></div>)}</div>:<p className="empty-state">Generate content to see tool usage.</p>}</article></section><section className="card recent-activity"><div className="card-head"><div><h3>Recent AI activity</h3><p>Latest generation events</p></div></div>{recent.length?recent.map(item=><div className="activity-row" key={item.id}><Sparkles size={16}/><span>{item.tool}</span><time>{new Date(item.createdAt).toLocaleString()}</time></div>):<p className="empty-state">No generation activity yet.</p>}</section></>
}

function Settings(){
 const {userId,session,demo}=useAuthState();const [name,setName]=useState(localStorage.getItem('cp-display-name')||'');const email=session?.user.email||localStorage.getItem('cp-email')||'';const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [message,setMessage]=useState('')
 useEffect(()=>{if(!supabase||!userId)return;let active=true;supabase.from('profiles').select('display_name').eq('id',userId).maybeSingle().then(({data,error:profileError})=>{if(profileError){if(active)setError(profileError.message);return}if(active&&data?.display_name)setName(data.display_name)});return()=>{active=false}},[userId])
 async function save(){setLoading(true);setError('');setMessage('');try{if(supabase&&userId){const {error:saveError}=await supabase.from('profiles').upsert({id:userId,display_name:name,email:session?.user.email||''});if(saveError)throw saveError}else if(demo){localStorage.setItem('cp-display-name',name);localStorage.setItem('cp-email',email)}else throw new Error('Sign in before saving profile settings.');setMessage('Profile details saved.')}catch(reason){setError(reason instanceof Error?reason.message:'Unable to save profile settings')}finally{setLoading(false)}}
 return<><PageHeader title="Settings" subtitle="Manage your account and workspace preferences."/><div className="settings-layout"><aside className="card settings-nav"><b>Profile</b><span>Workspace</span><span>Notifications</span><span>Billing & plan</span></aside><article className="card settings-form"><h2>Profile details</h2><div className="profile-row"><div className="avatar large">{(name||email||'CP').slice(0,2).toUpperCase()}</div></div><label>Display name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label><label>Email address<input type="email" value={email} readOnly={Boolean(session)}/></label>{error&&<div className="error" role="alert">{error}</div>}{message&&<div className="success" role="status">{message}</div>}<button className="button primary" disabled={loading} onClick={save}>{loading?'Saving…':'Save changes'}</button></article></div></>
}

function AppRoutes(){
 const [session,setSession]=useState<Session|null>(null)
 const [ready,setReady]=useState(()=>!supabase)
 const [demo,setDemo]=useState(()=>localStorage.getItem('cp-demo-mode')==='true')
 useEffect(()=>{
   if(!supabase)return
   let active=true
   let authEventReceived=false
   const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,nextSession)=>{
     authEventReceived=true
     if(active){setSession(nextSession);setReady(true)}
   })
   supabase.auth.getSession().then(({data,error})=>{
     if(error)console.error('Unable to restore the Supabase session')
     if(active){
       if(!authEventReceived)setSession(error?null:data.session)
       setReady(true)
     }
   }).catch(()=>{
     if(active){console.error('Unable to restore the Supabase session');if(!authEventReceived)setSession(null);setReady(true)}
   })
   return()=>{active=false;subscription.unsubscribe()}
 },[])
 const authState:AuthState={session,userId:session?.user.id||null,demo,ready,setDemo,setSession}
 return<BrowserRouter><AuthContext.Provider value={authState}><Routes>
   <Route path="/" element={<Landing/>}/><Route path="/login" element={<Auth mode="login"/>}/><Route path="/signup" element={<Auth mode="signup"/>}/><Route path="/reset-password" element={<Auth mode="reset"/>}/>
   <Route path="/app/*" element={<Protected><Shell><Routes>
     <Route path="dashboard" element={<Dashboard/>}/><Route path="generator" element={<Generator/>}/><Route path="blog" element={<BlogWriter/>}/><Route path="social" element={<SocialStudio/>}/><Route path="seo" element={<SeoAnalyzer/>}/><Route path="campaigns" element={<Campaigns/>}/><Route path="library" element={<Library/>}/><Route path="analytics" element={<Analytics/>}/><Route path="settings" element={<Settings/>}/><Route path="*" element={<Navigate to="dashboard"/>}/>
   </Routes></Shell></Protected>}/>
   <Route path="*" element={<Navigate to="/"/>}/>
 </Routes></AuthContext.Provider></BrowserRouter>
}
export default AppRoutes

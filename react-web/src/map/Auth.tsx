import {useEffect,useState} from 'react'
import {Eye,EyeOff,ArrowRight} from 'lucide-react'
import {links} from '../shared/urls'
import {Modal, Rail} from '../shared/ui'
import {auth,authRedirect,issue} from './remote'
import {Field,Problem,useJob} from './parts'

export type Gate='login'|'signup'|'forgot'|'reset'
const titles={login:'Sign in',signup:'Create an account',forgot:'Reset your password',reset:'Set a new password'}
function Google(){
  return <svg aria-hidden="true" viewBox="0 0 24 24">
    <path fill="#4285f4" d="M22.6 12.2q0-1.1-.2-2.1H12v4.1h6a5 5 0 0 1-2.2 3.4v2.8h3.6q3.2-3 3.2-8.2"/>
    <path fill="#34a853" d="M12 23c3 0 5.5-1 7.4-2.6l-3.6-2.8a6.7 6.7 0 0 1-10-3.4H2v2.9A11 11 0 0 0 12 23"/>
    <path fill="#fbbc05" d="M5.8 14.2a6.9 6.9 0 0 1 0-4.4v-3H2a11.2 11.2 0 0 0 0 10.3z"/>
    <path fill="#ea4335" d="M12 5.5a6 6 0 0 1 4.2 1.6L19.5 4A10.9 10.9 0 0 0 2 6.9l3.8 2.9C6.7 7.3 9.1 5.5 12 5.5"/>
  </svg>
}
type Props={initial:Gate,close:()=>void,onSuccess:()=>void,beforeGoogle:()=>void,reason?:string}
export function Auth({initial,close,onSuccess,beforeGoogle,reason}:Props){
  const [mode,set]=useState(initial),[mail,setMail]=useState(''),[pass,setPass]=useState(''),[show,visible]=useState(false)
  const [sent,done]=useState(false),[token,code]=useState(''),[resendAfter,cooldown]=useState(0)
  const [unconfirmed,canConfirm]=useState(false)
  const [resent,showResent]=useState(false)
  useEffect(()=>{
    if(resendAfter<=0)return
    const timer=window.setTimeout(()=>cooldown(n=>Math.max(0,n-1)),1000)
    return ()=>window.clearTimeout(timer)
  },[resendAfter])
  const job=useJob()
  const login=mode==='login',newUser=mode==='signup'
  function change(m:Gate){
    job.clear();set(m);done(false);code('');setPass('');visible(false);canConfirm(false);showResent(false);cooldown(0)
  }
  function checkMail(again=false){
    done(true);setPass('');visible(false);code('');canConfirm(false);showResent(again);cooldown(60)
  }
  const resend=()=>job.run(async()=>{
    const email=mail.trim()
    const {error}=mode==='forgot'?await auth.resetPasswordForEmail(email,{redirectTo:authRedirect}):
      await auth.resend({type:'signup',email,options:{emailRedirectTo:authRedirect}})
    if(error)throw error
    if(login)set('signup')
    checkMail(sent)
  })
  const verify=()=>job.run(async()=>{
    const reset=mode==='forgot'
    const {error,data}=await auth.verifyOtp({email:mail.trim(),token,type:reset?'recovery':'email'})
    if(error)throw error
    if(!data.session)throw issue('Request a fresh code to finish signing in.')
    if(reset)change('reset')
    else onSuccess()
  })
  const submit=()=>job.run(async()=>{
    const email=mail.trim()
    if(mode==='forgot'){
      const {error}=await auth.resetPasswordForEmail(email,{redirectTo:authRedirect})
      if(error)throw error
      checkMail()
    }else if(mode==='reset'){
      const {error}=await auth.updateUser({password:pass})
      if(error)throw error
      onSuccess()
    }else if(newUser){
      const {error,data}=await auth.signUp({email,password:pass,options:{emailRedirectTo:authRedirect}})
      if(error)throw error
      if(data.session)onSuccess()
      else checkMail()
    }else{
      const {error}=await auth.signInWithPassword({email,password:pass})
      canConfirm(error?.code==='email_not_confirmed')
      if(error)throw error
      onSuccess()
    }
  })
  const google=()=>job.run(async()=>{
    beforeGoogle()
    const {data,error}=await auth.signInWithOAuth({provider:'google',options:{redirectTo:authRedirect,skipBrowserRedirect:true,queryParams:{prompt:'select_account'}}})
    if(error||!data.url)throw issue('Google sign-in is unavailable. Use your email and password.')
    window.location.assign(data.url)
  })
  return <Modal title={sent?'Check your email':titles[mode]} onClose={close} extra="auth-sheet">
    {sent?<form className="stack verify-mail" onSubmit={event=>{event.preventDefault();verify()}}>
      <p className="mail-copy">{newUser?'Check ':'If there’s an account for '}<strong>{mail.trim()}</strong>{newUser?' for your confirmation code.':', we’ll send a password reset code.'}</p>
      <Field title="Email code" hint="8 digits"><input type="text" autoComplete="one-time-code" inputMode="numeric"
        autoFocus required pattern="[0-9]{8}" value={token} onChange={e=>{job.clear();code(e.target.value.replace(/[^0-9]/g,'').slice(0,8))}}/></Field>
      <Problem error={job.error}/>
      {resent&&<small role="status">New email requested. Use the latest code.</small>}
      <button type="submit" className="action" disabled={job.busy||token.length!==8}>
        {job.busy?'One moment…':newUser?'Confirm email':'Verify code'}<ArrowRight/></button>
      <small>You can also open the link in the email using this browser.</small>
      <div className="row between">
        <button className="text-link" type="button" disabled={job.busy} onClick={()=>change('login')}>Back to sign in</button>
        <button className="text-link" type="button" disabled={job.busy||resendAfter>0} onClick={resend}>
          {resendAfter?'Resend in '+resendAfter+'s':'Resend code'}</button>
      </div>
    </form>:<>
      {(login||newUser)&&<>
        {reason&&<p className="hint">{reason}</p>}
        <Rail<Gate> label="Account" options={[{id:'login',text:'Sign in'},{id:'signup',text:'Sign up'}]} value={mode} onChange={change}/>
        <button className="action ghost google" onClick={google} disabled={job.busy}><Google/>Continue with Google</button>
        <div className="or">or use email</div>
      </>}
      <form className="stack" onSubmit={e=>{e.preventDefault();submit()}}>
        {mode!=='reset'&&<Field title="Email"><input type="email" autoComplete="email" inputMode="email" value={mail} placeholder="you@example.com" required onChange={e=>{setMail(e.target.value);canConfirm(false);job.clear()}}/></Field>}
        {mode!=='forgot'&&<Field title={mode==='reset'?'New password':'Password'}>
          <span className="password-input">
            <input type={show?'text':'password'} autoComplete={login?'current-password':'new-password'} placeholder={login?'Your password':'At least 8 characters'}
              minLength={login?1:8} maxLength={128} required value={pass} onChange={e=>setPass(e.target.value)}/>
            <button type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>visible(!show)}>{show?<EyeOff/>:<Eye/>}</button>
          </span>
        </Field>}
        <Problem error={job.error}/>
        <button type="submit" className="action" disabled={job.busy}>{job.busy?'One moment…':mode==='forgot'?'Email a reset link':mode==='reset'?'Update password':newUser?'Create account':'Sign in with email'}<ArrowRight/></button>
      </form>
      {login&&unconfirmed&&<button className="text-link" disabled={job.busy} onClick={resend}>Send a confirmation code</button>}
      {login&&<button className="text-link" disabled={job.busy} onClick={()=>change('forgot')}>Forgot password?</button>}
      {mode==='forgot'&&<button className="text-link" onClick={()=>change('login')}>Back to sign in</button>}
      {(login||newUser)&&<p className="fine">By continuing you agree to the <a href={links.terms} target="_blank" rel="noreferrer">terms</a>. Read our <a href={links.privacy} target="_blank" rel="noreferrer">privacy notice</a>.</p>}
    </>}
  </Modal>
}

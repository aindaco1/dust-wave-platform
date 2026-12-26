import {AdminApiClient} from './api-client.js';
import {PasswordlessAdminSession} from './passwordless-session.js';
import './turnstile-browser.js';

// A background preview must not consume the single-use link.
function waitForActivation(){
  return new Promise(resolve=>{
    const check=()=>{
      if(document.prerendering||document.visibilityState==='hidden')return;
      document.removeEventListener('visibilitychange',check);
      document.removeEventListener('prerenderingchange',check);
      resolve();
    };
    document.addEventListener('visibilitychange',check);
    document.addEventListener('prerenderingchange',check);
    check();
  });
}

export async function mountPasswordlessEntry(root,{origin,home,action}){
  const remote=origin!==location.origin;
  const client=new AdminApiClient({baseUrl:origin,credentials:remote?'omit':'same-origin'});
  const auth=new PasswordlessAdminSession({client});
  const status=root.querySelector('[role="status"]');
  const submit=root.querySelector('button[type="submit"]');
  const message=text=>{status.textContent=text;};
  if(!remote&&!root.querySelector('[data-turnstile]')){
    const token=auth.tokenFromFragment();
    auth.clearFragment();
    if(!token){message('Open the link in your sign-in email.');return;}
    const exchange=async()=>{
      try{await auth.exchange(token);location.replace(home);}
      catch{message('The link has expired or was already used. Request another link.');}
    };
    if(root.hasAttribute('data-auto-exchange')){
      await waitForActivation();
      return exchange();
    }
    submit.disabled=false;
    root.onsubmit=e=>{
      e.preventDefault();
      submit.disabled=true;
      return exchange();
    };
    return;
  }
  const box=root.querySelector('[data-turnstile]');
  let proof,widget,active=false;
  const reset=()=>{proof='';submit.disabled=true;};
  root.onsubmit=async e=>{
    e.preventDefault();
    if(!proof||active)return;
    active=true;
    submit.disabled=true;
    try{
      await auth.start({email:root.elements.email.value.trim(),turnstileToken:proof});
      message('If this email has access, a sign-in link is on its way. Check your inbox and spam folder.');
    }catch{message('Could not request a link. Try again in a few minutes.');}
    finally{active=false;reset();globalThis.turnstile.reset(widget);}
  };
  try{
    const {siteKey}=await client.request('/v1/admin/auth/start');
    if(!siteKey)throw Error();
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload=resolve;script.onerror=reject;
      document.head.append(script);
    });
    const size=()=>globalThis.DustWaveAdminShellTurnstile.responsiveSize(box);
    let last;
    const render=()=>{
      if(last===size())return;
      if(widget!==undefined)globalThis.turnstile.remove(widget);
      reset();
      last=size();
      widget=globalThis.turnstile.render(box,{sitekey:siteKey,size:last,action,theme:'dark',
        callback:value=>{proof=value;submit.disabled=active;},
        'expired-callback':reset,'error-callback':()=>{reset();message('Verification failed. Refresh and try again.');}});
    };
    render();
    new ResizeObserver(render).observe(box);
  }catch{message('Verification could not load. Refresh this page to retry.');}
}

export function mountAdminAccount(root,{csrfToken,login,directory,confirmLeave=()=>true}){
  const client=new AdminApiClient({baseUrl:location.origin,credentials:'same-origin'});
  client.setCsrfToken(csrfToken);
  const auth=new PasswordlessAdminSession({client});
  const dialog=document.createElement('dialog');
  dialog.className='dw-account';
  dialog.setAttribute('aria-label','Admin account');
  dialog.innerHTML='<button type="button" data-close>Close</button><h2>Admin account</h2><p data-identity></p><div data-users hidden><h3>Manage admins</h3><ul></ul><form><label>New admin email<input name="email" autocomplete="off" required type="email" maxlength="254"></label><button>Add admin</button></form><p>Added admins can use this dashboard. Only owners can change access.</p></div><p role="status"></p><button type="button" data-logout>Sign out</button>';
  document.body.append(dialog);
  const get=selector=>dialog.querySelector(selector);
  const status=get('[role="status"]');
  let busy=false;
  async function update(body){
    if(busy)return;
    busy=true;status.textContent='';
    try{
      const result=await client.request(directory,body?{method:'POST',body}:{});
      get('[data-identity]').textContent=result.email;
      get('[data-users]').hidden=!result.owner;
      get('ul').replaceChildren();
      for(const {email,owner} of result.users||[]){
        const item=document.createElement('li');
        item.textContent=email+(owner?' · Owner':' ');
        if(!owner){
          const button=document.createElement('button');
          button.textContent='Remove';
          button.onclick=()=>{if(confirm('Remove access for '+email+'?'))update({op:'remove',email});};
          item.append(button);
        }
        get('ul').append(item);
      }
      if(body){get('form').reset();status.textContent=body.op==='remove'?'Access removed.':'Admin added. Share the sign-in page with them.';}
    }catch(error){status.textContent=error.status===401?'Sign in again.':'Check the address and try again.';}
    finally{busy=false;}
  }
  get('form').onsubmit=e=>{e.preventDefault();update({op:'add',email:get('input').value.trim()});};
  get('[data-close]').onclick=()=>dialog.close();
  get('[data-logout]').onclick=async()=>{
    if(!confirmLeave())return;
    try{await auth.logout();location.replace(login);}
    catch{status.textContent='Unable to sign out. Reload and check your session.';}
  };
  root.onclick=()=>{dialog.showModal();update();};
  return dialog;
}

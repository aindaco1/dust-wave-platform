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
    let last;
    const render=()=>{
      const options=globalThis.DustWaveAdminShellTurnstile.options(box);
      if(last===options.size)return;
      if(widget!==undefined)globalThis.turnstile.remove(widget);
      reset();
      last=options.size;
      widget=globalThis.turnstile.render(box,{sitekey:siteKey,...options,action,theme:'dark',
        callback:value=>{proof=value;submit.disabled=active;},
        'expired-callback':reset,'error-callback':()=>{reset();message('Verification failed. Refresh and try again.');}});
    };
    render();
    new ResizeObserver(render).observe(box);
  }catch{message('Verification could not load. Refresh this page to retry.');}
}

export function mountAdminAccount(root,{csrfToken,login,directory,labels={},confirmLeave=()=>true,
  client=new AdminApiClient({baseUrl:location.origin,credentials:'same-origin'}),onLogout=()=>{}}){
  client.setCsrfToken(csrfToken);
  const auth=new PasswordlessAdminSession({client});
  const dialog=document.createElement('dialog');
  dialog.className='dw-account';
  const copy={
    account:'Admin account',close:'Close',manage:'Manage admins',email:'New admin email',add:'Add admin',
    hint:'Added admins can use this dashboard. Only owners can change access.',logout:'Sign out',owner:'Owner',
    remove:'Remove',confirmRemove:'Remove access for {email}?',removed:'Access removed.',
    added:'Admin added. Share the sign-in page with them.',expired:'Sign in again.',
    retry:'Check the address and try again.',logoutError:'Unable to sign out. Reload and check your session.',
    ...labels
  };
  dialog.setAttribute('aria-label',copy.account);
  dialog.innerHTML='<button type="button" data-close></button><h2></h2><p data-identity></p><div data-users hidden><h3></h3><ul></ul><form><label><span></span><input name="email" autocomplete="off" required type="email" maxlength="254"></label><button></button></form><p></p></div><p role="status"></p><button type="button" data-logout></button>';
  document.body.append(dialog);
  const get=selector=>dialog.querySelector(selector);
  for(const [selector,key] of Object.entries({'[data-close]':'close',h2:'account',h3:'manage','label span':'email',
    'form button':'add','[data-users] p':'hint','[data-logout]':'logout'}))get(selector).textContent=copy[key];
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
        item.textContent=email+(owner?' · '+copy.owner:' ');
        if(!owner){
          const button=document.createElement('button');
          button.textContent=copy.remove;
          button.onclick=()=>{if(confirm(copy.confirmRemove.replace('{email}',()=>email)))update({op:'remove',email});};
          item.append(button);
        }
        get('ul').append(item);
      }
      if(body){get('form').reset();status.textContent=body.op==='remove'?copy.removed:copy.added;}
    }catch(error){status.textContent=error.status===401?copy.expired:copy.retry;}
    finally{busy=false;}
  }
  get('form').onsubmit=e=>{e.preventDefault();update({op:'add',email:get('input').value.trim()});};
  get('[data-close]').onclick=()=>dialog.close();
  get('[data-logout]').onclick=async()=>{
    if(!confirmLeave())return;
    try{await auth.logout();onLogout();location.replace(login);}
    catch{status.textContent=copy.logoutError;}
  };
  root.onclick=()=>{dialog.showModal();update();};
  return dialog;
}

// A static site cannot set an HttpOnly cookie for an unrelated API domain.
// Keep the credential in this tab, scoped to one explicit HTTPS API.
export function staticAdminTransport({origin,sessionToken,csrfToken,fetchImpl=globalThis.fetch}){
  function endpoint(path){
    const url=new URL(path,origin);
    if(url.protocol!=='https:'||url.origin!==origin)throw new TypeError('Unexpected dashboard API');
    return url.href;
  }
  function headers(method,initial){
    const result=new Headers(initial);
    result.set('Authorization','Bearer '+sessionToken);
    if(!['GET','HEAD'].includes(method))result.set('x-dustwave-csrf',csrfToken);
    return result;
  }
  return {
    fetch(path,options={}){
      return fetchImpl(endpoint(path),{...options,headers:headers(options.method||'GET',options.headers),
        credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    },
    openUpload(xhr,path){
      xhr.open('PUT',endpoint(path));
      for(const [key,value] of headers('PUT'))xhr.setRequestHeader(key,value);
    }
  };
}

// The static template contains public interface markup only. Private data is
// requested after a successful exchange or live session check on every load.
export async function mountStaticAdmin({origin,action,login='/admin/'}){
  if(window.self!==window.top)throw new Error('Dashboard requires a top-level window');
  const form=document.querySelector('[data-sign-in]');
  const status=form.querySelector('[role="status"]');
  const key='dw-admin:'+origin;
  const forget=()=>{try{sessionStorage.removeItem(key);}catch{}};
  const auth=new PasswordlessAdminSession({client:new AdminApiClient({baseUrl:origin,credentials:'omit'})});
  const token=auth.tokenFromFragment();
  if(token)auth.clearFragment();
  let sessionToken,csrfToken;
  try{sessionToken=sessionStorage.getItem(key);}catch{}
  if(token||sessionToken){
    status.textContent='Opening dashboard…';
    try{
      if(token){
        await waitForActivation();
        ({sessionToken,csrfToken}=await auth.exchange(token));
      }else{
        const api=staticAdminTransport({origin,sessionToken});
        const session=new PasswordlessAdminSession({client:new AdminApiClient({baseUrl:origin,fetchImpl:api.fetch})});
        ({csrfToken}=await session.restore());
      }
      if(!sessionToken||!csrfToken)throw Error();
    }catch(error){
      if(error.status===401)forget();
      status.textContent=error.status===401?'Sign-in expired. Request a new link.':'Could not verify your session. Reload or request a new link.';
      sessionToken=null;
    }
  }
  if(!sessionToken){
    form.hidden=false;
    await mountPasswordlessEntry(form,{origin,action});
    return null;
  }
  try{sessionStorage.setItem(key,sessionToken);}catch{}
  const api=staticAdminTransport({origin,sessionToken,csrfToken});
  const template=document.querySelector('template[data-dashboard]');
  document.title=template.dataset.title;
  document.querySelector('link[href="/admin/login.css"]').remove();
  document.body.replaceChildren(template.content);
  const account=document.querySelector('[data-account]');
  if(account)mountAdminAccount(account,{csrfToken,login,directory:'/v1/admin/users',
    client:new AdminApiClient({baseUrl:origin,fetchImpl:api.fetch}),onLogout:forget});
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
  const script=document.createElement('script');
  script.type='module';
  script.src=template.dataset.dashboard;
  document.head.append(script);
  return api;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {staticAdminTransport,mountPasswordlessEntry,mountAdminAccount} from '../src/passwordless-entry.js';

test('link confirmation strips the fragment before exchanging and opens the requested dashboard',async t=>{
  const {document}=parseHTML('<html><body><form><p role="status"></p><button type="submit" disabled></button></form></body></html>');
  let cleared=false,opened=false;
  const origin='https://example.test';
  for(const key of ['history','location','document','fetch']){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key];});
  }
  globalThis.document=document;
  globalThis.location={origin,hash:'#magic-link=test',pathname:'/enter/',replace:home=>{opened=home;}};
  globalThis.history={replaceState:()=>{cleared=true;}};
  globalThis.fetch=async (url,options)=>{
    assert.ok(cleared);
    if(url.endsWith('/users'))return Response.json({owner:true,email:'owner@example.test',users:[
      {owner:true,email:'owner@example.test'},{owner:false,email:'other@example.test'}]});
    assert.equal(JSON.parse(options.body).token,'test');
    return Response.json({csrfToken:'issued'});
  };
  const form=document.querySelector('form');
  await mountPasswordlessEntry(form,{origin,home:'/site'});
  assert.ok(!opened&&cleared);
  await form.onsubmit({preventDefault(){}});
  assert.equal(opened,'/site');
  const button=document.createElement('button');
  const dialog=mountAdminAccount(button,{csrfToken:'issued',directory:'/users',labels:{account:'Cuenta',close:'Cerrar <b>'}});
  assert.equal(dialog.querySelector('h2').textContent,'Cuenta');
  assert.equal(dialog.querySelector('[data-close]').textContent,'Cerrar <b>');
  assert.equal(dialog.querySelector('[data-logout]').textContent,'Sign out');
  dialog.showModal=()=>{};
  button.onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(dialog.querySelectorAll('li').length,2);
  assert.equal(dialog.querySelectorAll('li button').length,1);
});

test('direct links clear immediately and exchange once when visible, with recovery for invalid links',async t=>{
  const {document,window}=parseHTML('<html><body><div data-auto-exchange><p role="status"></p></div></body></html>');
  const root=document.querySelector('div');
  const origin='https://example.test', home='/dashboard/';
  const requests=[],opened=[];
  for(const key of ['history','location','document','fetch']){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key];});
  }
  globalThis.document=document;
  globalThis.location={origin,hash:'#magic-link=test',pathname:'/enter/',replace:path=>opened.push(path)};
  globalThis.history={replaceState:()=>{location.hash='';}};
  globalThis.fetch=async (url,options)=>{
    const token=JSON.parse(options.body).token;
    requests.push([url,options.method,token,location.hash]);
    return token==='spent'?Response.json({error:'expired'},{status:401}):Response.json({csrfToken:'issued'});
  };
  document.visibilityState='hidden';
  document.prerendering=true;
  const pending=mountPasswordlessEntry(root,{origin,home});
  assert.equal(location.hash,'');
  assert.equal(requests.length,0);
  document.visibilityState='visible';
  document.dispatchEvent(new window.Event('visibilitychange'));
  assert.equal(requests.length,0);
  document.prerendering=false;
  document.dispatchEvent(new window.Event('prerenderingchange'));
  document.dispatchEvent(new window.Event('visibilitychange'));
  await pending;
  assert.deepEqual(requests,[[origin+'/v1/admin/auth/exchange','POST','test','']]);
  assert.deepEqual(opened,[home]);
  await mountPasswordlessEntry(root,{origin,home});
  assert.match(root.textContent,/Open the link/);
  assert.equal(requests.length,1);
  location.hash='#magic-link=spent';
  await mountPasswordlessEntry(root,{origin,home});
  assert.match(root.textContent,/expired/);
  assert.equal(requests.length,2);
  assert.deepEqual(opened,[home]);
});

test('static editor sends only the API its tab identity, including upload requests',async()=>{
  const calls=[],origin='https://api.example.test';
  const transport=staticAdminTransport({origin,sessionToken:'tab-1',csrfToken:'test',fetchImpl:async(url,options)=>{
    calls.push({url,options});
    return Response.json({});
  }});
  await transport.fetch('/private',{method:'POST'});
  assert.equal(calls[0].url,origin+'/private');
  assert.equal(calls[0].options.credentials,'omit');
  assert.equal(calls[0].options.redirect,'error');
  assert.equal(calls[0].options.headers.get('Authorization'),'Bearer tab-1');
  assert.equal(calls[0].options.headers.get('x-dustwave-csrf'),'test');
  const headers=new Headers(),xhr={open:(verb,url)=>calls.push({verb,url}),setRequestHeader:(k,v)=>headers.set(k,v)};
  transport.openUpload(xhr,'/parts?q=1');
  assert.equal(calls[1].url,origin+'/parts?q=1');
  assert.equal(headers.get('Authorization'),'Bearer tab-1');
  assert.equal(headers.get('x-dustwave-csrf'),'test');
  for(const dest of ['//elsewhere.test','https://elsewhere.test/','data:,text']){
    assert.throws(()=>transport.fetch(dest));
    assert.throws(()=>transport.openUpload(xhr,dest));
  }
  assert.equal(calls.length,2);
});

test('static shell keeps the editor inert before sign-in and binds the reviewed API',async()=>{
  const {staticAdminPage}=await import('../src/static-admin-page.js');
  const login='<head></head><body><form data-sign-in></form></body>';
  const editor='<title>Website</title><link rel="stylesheet" href="/admin/style.css"><body><main>Tools</main><script src="/admin/tools.js"></script></body>';
  const origin='https://api.example.test';
  const page=staticAdminPage({login,editor,origin});
  assert.match(page,/connect-src 'self' https:\/\/api.example.test/);
  assert.match(page,/<template data-dashboard="\/admin\/tools.js".*<main>Tools<\/main><\/template>/);
  assert.doesNotMatch(page,/<script/);
  assert.throws(()=>staticAdminPage({login,editor,origin:origin+'/other'}));
  assert.throws(()=>staticAdminPage({login,editor:editor.replace('/admin/','/else/').replace('tools.js','tools.css'),origin}));
});

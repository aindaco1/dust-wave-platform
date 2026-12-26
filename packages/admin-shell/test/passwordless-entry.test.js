import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {mountPasswordlessEntry,mountAdminAccount} from '../src/passwordless-entry.js';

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
  const dialog=mountAdminAccount(button,{csrfToken:'issued',directory:'/users'});
  dialog.showModal=()=>{};
  button.onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(dialog.querySelectorAll('li').length,2);
  assert.equal(dialog.querySelectorAll('li button').length,1);
});

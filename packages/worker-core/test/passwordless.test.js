import test from 'node:test';
import assert from 'node:assert/strict';
import {serveStaticAdmin,passwordlessAdmin,adminDirectory,passwordlessResponse,siteAdmin} from '../src/passwordless.js';

test('link and session secrets are hashed and bound to the current admin list',async()=>{
  const origin='https://admin.example.test',email='admin@example.test';
  const map=new Map();
  let allowed=true,now=100;
  const auth=passwordlessAdmin({
    cookie:'__Host-test',origin,allowed:value=>allowed&&value===email,now:()=>now,
    linkSeconds:60,sessionSeconds:600,store:{
      save:(id,row)=>map.set(id,row),
      get:id=>map.get(id),
      remove:id=>{const row=map.get(id);map.delete(id);return row;}
    }
  });
  assert.equal(await auth.issue('unknown@example.test'),null);
  const link=await auth.issue(email);
  assert.ok(!map.has(link));
  assert.equal(await auth.exchange('bad'),null);
  const session=await auth.exchange(link);
  assert.equal(await auth.exchange(link),null);
  assert.match(session.cookie,/HttpOnly/);
  assert.match(session.cookie,/Secure/);
  const cookie=session.cookie.split(';')[0];
  assert.ok(!map.has(cookie.split('=')[1]));
  const request=(method='GET',headers={})=>new Request(origin+'/admin',{method,headers:{cookie,...headers}});
  assert.equal((await auth.authorize(request())).email,email);
  assert.equal(await auth.authorize(request('GET',{cookie:cookie+'; '+cookie})),null);
  const headers={origin,'x-dustwave-csrf':session.csrfToken};
  assert.equal(await auth.authorize(request('POST',{origin})),null);
  assert.equal(await auth.authorize(request('POST',{...headers,origin:'https://wrong.example'})),null);
  assert.ok(await auth.authorize(request('PUT',headers)));
  allowed=false;
  assert.equal(await auth.authorize(request()),null);
  allowed=true;
  assert.match(await auth.logout(request('POST',headers)),/Max-Age=0/);
  assert.equal(await auth.authorize(request()),null);
  const late=await auth.issue(email);
  now+=60001;
  assert.equal(await auth.exchange(late),null);
  const last=await auth.exchange(await auth.issue(email));
  now+=600001;
  assert.equal(await auth.authorize(request('GET',{cookie:last.cookie.split(';')[0]})),null);
});

test('only configured owners can change the directory, and neither can remove an owner',async()=>{
  const owners=['a@example.org','b@example.org'],set=new Set();
  const email='new@example.org';
  const call=(actor,op,target=email)=>adminDirectory(new Request('https://example.org/',op?
    {method:'POST',body:JSON.stringify({email:target,op})}:{}),{
    identity:actor&&{email:actor},owners,list:()=>[...set],add:e=>set.add(e),remove:e=>set.delete(e)});
  assert.equal((await call(null)).status,401);
  for(const actor of owners){
    assert.equal((await call(actor,'add')).status,200);
    assert.equal((await (await call(actor)).json()).users.length,3);
    assert.equal((await call(email,'remove')).status,403);
    assert.equal((await (await call(email)).json()).users,undefined);
    assert.equal((await call(actor,'remove',owners[0])).status,422);
    await call(actor,'remove');
    assert.equal(set.size,0);
  }
});
test('cross-origin login start requires a verified challenge and does not expose enrollment',async()=>{
  const origin='https://worker.example',site='https://site.example',email='owner@example.org';
  const effects=[],sent=[];
  const handles={origin,site,siteKey:'public',challenge:t=>t==='passed',limit:()=>true,dispatch:p=>effects.push(p),
    auth:{issue:e=>e===email?'token':null},send:(e,token)=>sent.push({e,token})};
  const start=(address,proof='passed',from=site)=>passwordlessResponse(new Request(origin,{method:'POST',
    headers:{origin:from,'Content-Type':'application/json'},body:JSON.stringify({email:address,turnstileToken:proof})}),'start',handles);
  assert.equal((await start(email,'bad')).status,400);
  assert.equal((await start(email,'passed',origin)).status,403);
  assert.deepEqual(await (await start(email)).json(),await (await start('unknown@example.org')).json());
  await Promise.all(effects);
  assert.deepEqual(sent,[{e:email,token:'token'}]);
});

test('site admin denies unidentified requests to directory and exposes only the configured challenge key',async()=>{
  const origin='https://admin.example.test';
  const api=siteAdmin({origin,site:origin,cookie:'__Host-admin',sessionSeconds:20,linkSeconds:10,
    siteKey:'widget',owners:[],hasGrant:()=>false});
  const get=path=>api.handle(new Request(origin+'/v1/admin/'+path,{headers:{origin}}));
  assert.deepEqual(await (await get('auth/start')).json(),{siteKey:'widget'});
  assert.equal((await get('users')).status,401);
  assert.equal((await get('session')).status,401);
  assert.equal((await get('anything')).status,404);
});

test('static dashboard requires its exact site, a tab token and CSRF, with no cookie fallback',async()=>{
  const origin='https://api.example',site='https://book.example',email='admin@example.test';
  const records=new Map(),jobs=[];
  let link;
  const api=siteAdmin({origin,site,transport:'bearer',owners:[email],hasGrant:()=>false,
    linkSeconds:60,sessionSeconds:600,cookie:'__Host-test',siteKey:'test',
    challenge:()=>true,limit:()=>true,send:(_,value)=>{link=value;},
    store:{save:(k,v)=>records.set(k,v),get:k=>records.get(k),
      remove:k=>{const row=records.get(k);records.delete(k);return row;}}});
  const call=(path,method='GET',headers={},body)=> {
    const req=new Request(origin+'/v1/admin/'+path,{method,headers:{origin:site,'Content-Type':'application/json',...headers},
      body:body&&JSON.stringify(body)});
    return serveStaticAdmin(req,{origin,site},()=>api.handle(req,p=>jobs.push(p)));
  };
  const options=await call('auth/exchange','OPTIONS');
  assert.equal(options.status,204);
  assert.equal(options.headers.get('Access-Control-Allow-Origin'),site);
  assert.equal(options.headers.get('Access-Control-Allow-Credentials'),null);
  assert.equal((await call('auth/start','OPTIONS',{origin:site+'.invalid'})).status,403);
  await call('auth/start','POST',{},{email,turnstileToken:'test'});
  await Promise.all(jobs);
  const exchange=()=>call('auth/exchange','POST',{},{token:link});
  const first=await exchange();
  assert.equal(first.headers.get('set-cookie'),null);
  const {sessionToken,csrfToken}=await first.json();
  assert.equal(sessionToken.length,43);
  assert.equal((await exchange()).status,401);
  const auth={authorization:'Bearer '+sessionToken};
  assert.equal((await call('session','GET',{cookie:'__Host-test='+sessionToken})).status,401);
  assert.equal((await call('session','GET',{...auth,origin:origin})).status,403);
  assert.equal((await call('session','GET',auth)).status,200);
  assert.equal((await call('logout','POST',auth)).status,401);
  assert.equal((await call('logout','POST',{...auth,'x-dustwave-csrf':csrfToken})).status,200);
  assert.equal((await call('session','GET',auth)).status,401);
});

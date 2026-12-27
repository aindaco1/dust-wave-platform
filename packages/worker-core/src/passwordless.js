import {randomToken, sha256Hex, timingSafeEqual} from './crypto.js';
import {createSessionCookie, clearSessionCookie, readSessionCookie} from './session-security.js';
import {readBoundedJson} from './response-body.js';

// The caller owns storage, transport, login challenges, rate limits and grants.
// remove() must atomically consume and return the record, even under contention.
export function passwordlessAdmin({cookie,origin,bearerSite,allowed,store,linkSeconds,sessionSeconds,now=Date.now}) {
  if (bearerSite!==undefined && (!bearerSite.startsWith('https://') || new URL(bearerSite).origin!==bearerSite))
    throw new TypeError('Invalid dashboard site');
  if ((!bearerSite&&!cookie?.startsWith('__Host-')) || new URL(origin).origin!==origin || !origin.startsWith('https://') ||
      ![linkSeconds,sessionSeconds].every(n=>Number.isSafeInteger(n)&&n>0)) throw new TypeError('Invalid session policy');
  const sessionKind=bearerSite?'tab':'session';
  const sessionValue=request=>bearerSite
    ? /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('Authorization'))?.[1]
    : readSessionCookie(request.headers.get('Cookie'),cookie);
  const options={secure:true,sameSite:'Lax',httpOnly:true,path:'/'};
  const key=(kind,token)=>sha256Hex(kind+':'+token);
  const valid=token=>typeof token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(token);
  async function issue(email){
    if (!await allowed(email)) return null;
    const token=randomToken();
    await store.save(await key('login',token),{email,expires:now()+1000*linkSeconds,csrf:null});
    return token;
  }
  async function revoke(token){
    if(valid(token))await store.remove(await key('login',token));
  }
  async function exchange(token){
    if(!valid(token))return null;
    const row=await store.remove(await key('login',token));
    if(!row || !(row.expires>now()) || !await allowed(row.email))return null;
    const value=randomToken(),csrfToken=randomToken();
    await store.save(await key(sessionKind,value),{email:row.email,expires:now()+1000*sessionSeconds,csrf:csrfToken});
    if(bearerSite)return {email:row.email,csrfToken,sessionToken:value};
    return {email:row.email,csrfToken,cookie:createSessionCookie(cookie,value,{...options,maxAgeSeconds:sessionSeconds})};
  }
  async function authorize(request){
    if(new URL(request.url).origin!==origin)return null;
    if(bearerSite&&request.headers.get('Origin')!==bearerSite)return null;
    const value=sessionValue(request);
    if(!valid(value))return null;
    const row=await store.get(await key(sessionKind,value));
    if(!row || !(row.expires>now()) || !valid(row.csrf) || !await allowed(row.email))return null;
    if(!['GET','HEAD'].includes(request.method) &&
       (request.headers.get('Origin')!==(bearerSite||origin) || !timingSafeEqual(request.headers.get('x-dustwave-csrf')||'',row.csrf)))return null;
    return {email:row.email,csrfToken:row.csrf};
  }
  async function logout(request){
    if(request.method!=='POST'||!await authorize(request))return null;
    await store.remove(await key(sessionKind,sessionValue(request)));
    return bearerSite?true:clearSessionCookie(cookie,options);
  }
  return {issue,exchange,authorize,logout,revoke};
}

// Cookie sessions accept remote requests only for starting sign-in.
// A static dashboard explicitly opts into tab-scoped authorization instead.
export async function passwordlessResponse(request,operation,{auth,origin,site,transport,siteKey,limit,challenge,send,dispatch}){
  const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
  const reply=(value,status=200)=>Response.json(value,{headers,status});
  const fail=(status=401)=>reply({error:'sign_in_unavailable'},status);
  if(new URL(request.url).origin!==origin)return fail(403);
  if(operation==='session'&&request.method==='GET'){
    const row=await auth.authorize(request);
    return row?reply(row):fail();
  }
  if(request.headers.get('Origin')!==(operation==='start'||transport==='bearer'?site:origin))return fail(403);
  if(operation==='start'){
    headers.set('Access-Control-Allow-Origin',site);
    headers.set('Vary','Origin');
    if(request.method==='OPTIONS'){
      headers.set('Access-Control-Allow-Methods','GET, POST');
      headers.set('Access-Control-Allow-Headers','Content-Type');
      return new Response(null,{headers,status:204});
    }
    if(!siteKey)return fail(503);
    if(request.method==='GET')return reply({siteKey});
  }
  if(request.method!=='POST')return fail(405);
  if(operation==='logout'){
    const cookie=await auth.logout(request);
    if(!cookie)return fail();
    if(typeof cookie==='string')headers.set('Set-Cookie',cookie);
    return reply({ok:true});
  }
  if(!['start','exchange'].includes(operation))return fail(404);
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return fail(415);
  if(!await limit(operation))return fail(429);
  const body=await readBoundedJson(request,4096).catch(()=>null);
  if(operation==='exchange'){
    const row=await auth.exchange(body?.token);
    if(!row)return fail();
    if(row.sessionToken)return reply(row);
    headers.set('Set-Cookie',row.cookie);
    return reply({email:row.email,csrfToken:row.csrfToken});
  }
  const email=typeof body?.email==='string'?body.email.trim().toLowerCase():'';
  const proof=body?.turnstileToken;
  if(!email||email.length>254||typeof proof!=='string'||!proof||proof.length>2048||!await challenge(proof))return fail(400);
  // Prevent account discovery through response shape or mail-provider latency.
  dispatch((async()=>{
    if(!await limit('address',email))return;
    const token=await auth.issue(email);
    if(token)try{await send(email,token);}catch{await auth.revoke(token);}
  })());
  return reply({sent:true});
}

// Ownership comes from immutable application policy, never from a client flag.
export async function adminDirectory(request,{identity,owners,list,add,remove}){
  const headers={'Cache-Control':'private, no-store'};
  const reply=(value,status=200)=>Response.json(value,{headers,status});
  if(!identity)return reply({error:'unauthorized'},401);
  const owner=owners.includes(identity.email);
  if(request.method!=='GET'){
    if(!owner)return reply({error:'forbidden'},403);
    if(request.method!=='POST')return reply({error:'method'},405);
    const body=await readBoundedJson(request,1024).catch(()=>null);
    const email=typeof body?.email==='string'?body.email.toLowerCase().trim():'';
    if(!/^[a-z0-9_+.'%-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)||email.length>254||
       owners.includes(email)||!['add','remove'].includes(body.op))return reply({error:'invalid'},422);
    if(body.op==='add')await add(email,identity.email);
    else await remove(email,identity.email);
  }
  const email=identity.email;
  if(!owner)return reply({owner,email});
  const users=[...new Set([...owners,...await list()])].map(address=>({email:address,owner:owners.includes(address)}));
  return reply({owner,email,users});
}

// Route the shared Admin Shell contract. Consumers supply each persistence
// operation, the address policy, challenge and delivery callbacks.
export function siteAdmin(options){
  const {origin,owners,hasGrant,store,linkSeconds,sessionSeconds,cookie}=options;
  if(options.transport!==undefined&&options.transport!=='bearer')throw new TypeError('Unknown session transport');
  if(options.transport==='bearer'&&!options.site)throw new TypeError('Missing dashboard site');
  const auth=passwordlessAdmin({origin,cookie,store,linkSeconds,sessionSeconds,
    bearerSite:options.transport==='bearer'?options.site:undefined,
    allowed:email=>owners.includes(email)||hasGrant(email)});
  const routes=new Map([['/v1/admin/auth/start','start'],['/v1/admin/auth/exchange','exchange'],
    ['/v1/admin/session','session'],['/v1/admin/logout','logout']]);
  return {authorize:auth.authorize,async handle(request,dispatch){
    const path=new URL(request.url).pathname;
    if(path==='/v1/admin/users')return adminDirectory(request,{...options,identity:await auth.authorize(request)});
    const operation=routes.get(path);
    if(!operation)return new Response(null,{status:404});
    return passwordlessResponse(request,operation,{...options,auth,dispatch,
      challenge:token=>options.challenge(request,token),
      limit:(kind,email)=>options.limit(request,kind,email)});
  }};
}

// Wrap only dashboard API routes. The handler must still authorize each
// private operation. Preflight never invokes it or grants credentials.
export async function serveStaticAdmin(request,{origin,site},handle){
  if(new URL(request.url).origin!==origin||!site||request.headers.get('Origin')!==site)
    return new Response(null,{status:403,headers:{'Cache-Control':'no-store'}});
  const preflight=request.method==='OPTIONS';
  const result=preflight?new Response(null,{status:204}):await handle();
  const headers=new Headers(result.headers);
  headers.set('Cache-Control','private, no-store');
  headers.set('X-Content-Type-Options','nosniff');
  headers.set('Access-Control-Allow-Origin',site);
  headers.append('Vary','Origin');
  if(preflight){
    headers.set('Access-Control-Allow-Methods','GET, POST, PUT, DELETE');
    headers.set('Access-Control-Allow-Headers','authorization, content-type, x-dustwave-csrf');
    headers.set('Access-Control-Max-Age','600');
  }
  return new Response(result.body,{status:result.status,headers});
}

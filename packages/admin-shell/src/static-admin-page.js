// Build-time only. Both documents are trusted developer-owned templates.
// Never supply draft data, credentials, configuration secrets or user markup.
export function staticAdminPage({login,editor,origin}){
  if(new URL(origin).origin!==origin||!origin.startsWith('https://'))throw new TypeError('Invalid dashboard API');
  const title=editor.match(/<title>([^<"]+)<\/title>/)?.[1];
  const script=editor.match(/<script[^>]+src="(\/admin\/[\w./-]+\.js)"/)?.[1];
  const body=editor.match(/<body>([\s\S]*?)<\/body>/)?.[1].replace(/<script\b[^>]*><\/script>/g,'');
  const styles=editor.match(/<link rel="stylesheet" href="[^"]+">/g);
  if(!body||!styles||!script||!title||/<script\b/i.test(body)||!login.includes('<form data-sign-in>'))
    throw new Error('Invalid static admin templates');
  const policy="default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; "+
    "script-src 'self' https://challenges.cloudflare.com; frame-src 'self' https://challenges.cloudflare.com; "+
    "style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' "+origin;
  return login.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+policy+'">')
    .replace('<form data-sign-in>','<form data-sign-in hidden>')
    .replace('</body>',()=>'<template data-dashboard="'+script+'" data-title="'+title+'">'+
      '<link rel="stylesheet" href="/admin/account.css">'+styles.join('')+body+'</template></body>');
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { renderNoticeHtml, renderSignInEmail } from '../src/email-notice.js';

const brand = { name:'Example & Co', canvas:'#eeeeee', surface:'#ffffff', ink:'#111111', accent:'#013456' };
const content = { heading:'Update <1>', blocks:['Your update', {label:'Name', value:'<img>\r\nOne & two'},
  {label:'View details',href:'https://example.test/?a=1&b=2'}] };

test('notice markup wraps plain data, escapes labels, preserves line breaks and links only explicit destinations', () => {
  const html = renderNoticeHtml(brand, {...content, language:'es'});
  assert.match(html, /<html lang="es"/);
  assert.match(html, /Update &lt;1&gt;/);
  assert.match(html, /Example &amp; Co/);
  assert.match(html, /&lt;img&gt;<br>One &amp; two/);
  assert.match(html, /href="https:\/\/example\.test\/\?a=1&amp;b=2"/);
  assert.doesNotMatch(html, /<img|<script|<form|<style|@import/i);
  assert.equal(renderNoticeHtml(brand, content), renderNoticeHtml(brand, content));
});

test('notice branding rejects unsafe styles, protocols and credentials', () => {
  for (const href of ['https://user@example.test/', 'javascript:x','//example.test','http://example.test','https://example.test/\nnext']) {
    assert.throws(() => renderNoticeHtml(brand, {heading:'Heading', blocks:[{label:'Link',href}]}), TypeError);
    assert.throws(() => renderNoticeHtml({...brand,logo:href},content), TypeError);
  }
  assert.throws(() => renderNoticeHtml({...brand,ink:'red;background:url(x)'},content), TypeError);
  assert.throws(() => renderNoticeHtml(brand,{...content,language:'en" dir="rtl'}),TypeError);
  assert.match(renderNoticeHtml(brand, {heading:'Review',blocks:[{label:'Local',href:'http://127.0.0.1:18806/'}]}), /href="http:\/\/127.0.0.1:18806\//);
  const html = renderNoticeHtml(brand,{heading:'Review',blocks:[{label:'<b>',value:'https://example.test/'}]});
  assert.match(html,/&lt;b&gt;/);
  assert.doesNotMatch(html,/<a /);
});

test('sign-in uses the notice theme and one direct link in each alternative', () => {
  const href='https://example.test/enter/#magic-link=unit';
  const message={href,heading:'Sign in',label:'Open & continue',note:'Expires soon.',language:'es'};
  const {html,text}=renderSignInEmail(brand,message);
  assert.equal(text,'Sign in\n\n'+href+'\n\nExpires soon.');
  assert.match(html,/<html lang="es"/);
  assert.equal(html.split('href=').length,2);
  assert.equal(html.split(href).length,2);
  assert.match(html,/background-color:#013456;color:#ffffff/);
  assert.match(html,/Open &amp; continue/);
  assert.doesNotMatch(html,/<img|<script|<form|<style|@import/i);
  assert.throws(()=>renderSignInEmail(brand,{...message,href:'javascript:x'}),TypeError);
});

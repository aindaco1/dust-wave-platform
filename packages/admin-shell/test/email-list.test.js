import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import { createEmailList } from '../src/email-list.js';

test('email list preserves unfinished and overflow text, deduplicates paste and supports removal',()=>{
  const {document,Event}=parseHTML('<html><body></body></html>');
  let current;
  const group=createEmailList(document,{id:'delivery',label:'Recipients',hint:'Enter an address',
    error:'Check addresses',removeLabel:x=>'Remove '+x,values:['a@example.org'],limit:2,
    normalize:s=>s.includes('@')?s.trim().toLowerCase():'',onChange:values=>{current=values;}});
  document.body.append(group);
  const input=group.querySelector('input');
  const event=(name,detail={})=>input.dispatchEvent(Object.assign(new Event(name,{bubbles:true,cancelable:true}),detail));
  event('paste',{clipboardData:{getData:()=> 'A@EXAMPLE.ORG; b@example.org\nc@example.org'}});
  assert.equal(input.value,'c@example.org');
  assert.equal(group.validate(),false);
  assert.equal(group.querySelector('[role=alert]').textContent,'Check addresses');
  group.querySelector('[aria-label="Remove a@example.org"]').click();
  assert.equal(group.validate(),true);
  assert.deepEqual(current,['b@example.org','c@example.org']);
  event('keydown',{key:'Backspace'});
  assert.deepEqual(current,['b@example.org']);
  input.value='unfinished';
  event('input');
  assert.equal(group.validate(),false);
  assert.equal(input.value,'unfinished');
  input.value='c@example.org';
  event('keydown',{key:'Enter'});
  assert.equal(group.validate(),true);
  assert.deepEqual(current,['b@example.org','c@example.org']);
});

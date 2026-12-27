import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveVideoLink, syncVideoField } from '../src/video-field.js';

test('preserves the exact stored codes in the four film editors', () => {
  const id = 'Ab-cd_12345';
  for (const value of [id, 'https://youtu.be/'+id+'?si=test', 'https://www.youtube.com/watch?v='+id+'&t=2',
    'https://youtube.com/shorts/'+id, 'https://www.youtube-nocookie.com/embed/'+id]) {
    assert.deepEqual(resolveVideoLink('youtube',value),{id,href:'https://www.youtube.com/watch?v='+id});
  }
  assert.equal(resolveVideoLink('vimeo','https://player.vimeo.com/video/123').id,'123');
  assert.equal(resolveVideoLink('instagram','https://www.instagram.com/reel/Ab-c_d/').id,'Ab-c_d');
  for (const value of ['javascript:alert(1)','https://youtube.com.fake/watch?v='+id,
    'https://youtu.be@evil.example/'+id,'http://youtube.com/watch?v='+id,
    'https://vimeo.com/123','https://youtu.be/'+id+'/other', 'https://evil.test/watch?v='+id, 'bad']) {
    assert.equal(resolveVideoLink('youtube',value),null);
  }
  assert.equal(resolveVideoLink('__proto__','123'),null);
});
test('typing updates validity and preview without losing a partial or optional value', () => {
  let error;
  const input={value:'https://youtu.be/Ab-cd_12345',setCustomValidity:message=>{error=message;}};
  const link={removeAttribute(name){delete this[name];}};
  const sync=()=>syncVideoField(input,link,'youtube','Check the video');
  sync();
  assert.equal(input.value,'Ab-cd_12345');
  assert.equal(link.hidden,false);
  input.value='abc';
  sync();
  assert.equal(input.value,'abc');
  assert.equal(error,'Check the video');
  assert.equal(link.hidden,true);
  assert.equal(link.href,undefined);
  input.value='';
  sync();
  assert.equal(error,'');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {renderAdminNavigation} from '../src/navigation.js';

test('each admin page has the same ordered links and one active destination',()=>{
  const links=[['/content/#films','Content'],['/forms/','Forms & <inbox>']];
  for(const [path] of links){
    const {document}=parseHTML(renderAdminNavigation(links,path));
    assert.deepEqual([...document.querySelectorAll('nav a')].map(a=>[a.getAttribute('href'),a.textContent]),links);
    assert.deepEqual([...document.querySelectorAll('[aria-current="page"]')].map(a=>a.getAttribute('href')),[path]);
  }
  for(const path of ['//other','/\\\\other','javascript:alert(1)','/bad path']){
    assert.throws(()=>renderAdminNavigation([[path,'Bad']],path));
  }
  assert.throws(()=>renderAdminNavigation(links,'/missing/'));
  assert.throws(()=>renderAdminNavigation([...links,links[0]],links[0][0]));
});

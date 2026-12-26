import test from 'node:test';
import assert from 'node:assert/strict';
import { definitionIssues, localizeForm, validateAnswers } from '../src/contract.js';

test('a consumer chooses its languages and supported types, projections strip routing',()=>{
  const copy={en:'Hello'};
  const field={id:'choice',label:copy,help:copy,placeholder:copy,type:'multi',required:false,autocomplete:'off',max:40,
    options:[{id:'one',label:copy,help:copy,private:'hidden'}]};
  const draft={schema:2,name:'Private',title:copy,submit:copy,intro:copy,privacy:copy,sent:copy,
    replyTo:'',include:[],recipients:['hidden'],fields:[field]};
  const config={languages:['en'],allowedIds:['choice'],publishing:true};
  assert.deepEqual(definitionIssues(draft,config),['invalid_fields']);
  config.extraTypes={multi:40};
  assert.deepEqual(definitionIssues(draft,config),[]);
  assert.deepEqual(definitionIssues(draft,{...config,languages:['en','es']}),['form_translations']);
  assert.deepEqual(definitionIssues({...draft,schema:1},config),['invalid_fields']);
  const view=localizeForm(draft,'en');
  assert.ok(!JSON.stringify(view).includes('hidden'));
  for(const choice of ['one',['one','one'],['two'],null])assert.deepEqual(validateAnswers(view.fields,{choice}).invalid,['choice']);
  assert.deepEqual(validateAnswers(view.fields,{choice:['one']}).values,{choice:['one']});
  assert.deepEqual(validateAnswers(view.fields,{}).values,{choice:[]});
});

test('recipient lists trim, deduplicate by mailbox and reject invalid or oversized lists as a whole',async()=>{
  const {recipientAddress,normalizeRecipients}=await import('../src/contract.js');
  assert.deepEqual(normalizeRecipients([]),[]);
  assert.deepEqual(normalizeRecipients([' First+Tag@Example.org ', 'first+tag@example.org','second@example.org']),
    ['first+tag@example.org','second@example.org']);
  for (const input of ['a@b', 'a@..org', 'a@-foo.org', 'a..b@example.org','name <name@example.org>',
    'a@example.org,b@example.org','a@example.org\r\nBcc: theft@example.org','a@example.org\n','',null,42]) {
    assert.equal(recipientAddress(input),'');
    assert.equal(normalizeRecipients(['ok@example.org',input]),null);
  }
  for(const input of [null,{},'a@example.org',Array.from({length:6},(_,i)=>i+'@example.org')])
    assert.equal(normalizeRecipients(input),null);
});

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

export const limits = Object.freeze({ text:500, email:254, textarea:5000 });
const record = value => value && typeof value==='object' && !Array.isArray(value);
export const maxFields = 32;
export function definitionIssues(draft, {languages, publishing=false, allowedIds, extraTypes={}}) {
  const issues = new Set();
  const object = record;
  const text = (value,max,required=false) => typeof value==='string' && value.length<=max &&
    !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u.test(value) && (!required || value.trim().length>0);
  const both = (value,max,required) => object(value) && languages.every(lang=>text(value[lang],max,required));
  if (!object(draft) || ![1,2].includes(draft.schema) || !Array.isArray(draft.fields) || draft.fields.length>maxFields) return ['invalid_fields'];
  if (!text(draft.name,80,true)) issues.add('form_name');
  if (publishing && !draft.fields.length) issues.add('form_empty');
  for (const [key,max] of Object.entries({title:140,intro:1000,privacy:1000,submit:60,sent:1000})) {
    if (!both(draft[key],max,publishing && (['submit','sent'].includes(key) || languages.some(l=>draft[key]?.[l]?.length)))) issues.add('form_translations');
  }
  const ids = new Set();
  for (const field of draft.fields) {
    if (!object(field) || typeof field.id!=='string' || (!allowedIds.includes(field.id) && !/^f_[a-f0-9-]{36}$/.test(field.id)) ||
      ids.has(field.id) || typeof field.type!=='string' || !(Object.hasOwn(limits,field.type) || (draft.schema===2 && ['url','select','multi','checkbox'].includes(field.type) && Object.hasOwn(extraTypes,field.type))) ||
      typeof field.required!=='boolean' || !Number.isInteger(field.max) || field.max<1 || field.max>(limits[field.type] ?? extraTypes[field.type]) ||
      !['off','name','email','organization','tel','url'].includes(field.autocomplete)) return ['invalid_fields'];
    ids.add(field.id);
    if (['select','multi'].includes(field.type)) {
      if (!Array.isArray(field.options) || field.options.length>40 || (publishing && !field.options.length)) return ['invalid_fields'];
      const keys=new Set();
      for (const option of field.options) {
        if (!object(option) || typeof option.id!=='string' || !/^[a-z][a-z0-9_-]{0,63}$/.test(option.id) ||
          keys.has(option.id)) return ['invalid_fields'];
        keys.add(option.id);
        if (!both(option.label,160,publishing) ||
          !both(option.help,400,publishing && languages.some(l=>option.help?.[l]?.length))) issues.add('form_translations');
      }
    } else if (field.options!==undefined) return ['invalid_fields'];
    for (const [key,max] of Object.entries({label:140,help:400,placeholder:160})) {
      const copy=field[key];
      if (!both(copy,max,publishing && (key==='label'||languages.some(l=>copy?.[l]?.length)))) issues.add('form_translations');
    }
  }
  if (draft.replyTo!=='' && !draft.fields.some(f=>f.id===draft.replyTo && f.type==='email')) issues.add('invalid_email');
  if (!Array.isArray(draft.include) || draft.include.some(id=>!ids.has(id)) || new Set(draft.include).size!==draft.include.length ||
    !Array.isArray(draft.recipients) || draft.recipients.length>recipientLimit || new Set(draft.recipients).size!==draft.recipients.length ||
    draft.recipients.some(value=>typeof value!=='string')) issues.add('invalid_fields');
  return [...issues];
}

// Never spread a saved definition into a public response.
export function localizeForm(draft,lang) {
  return { title:draft.title[lang], intro:draft.intro[lang], privacy:draft.privacy[lang],
    submit:draft.submit[lang], sent:draft.sent[lang],
    fields:draft.fields.map(({id,type,required,max,autocomplete,label,help,placeholder,options})=>
      ({id,type,required,max,autocomplete,label:label[lang],help:help[lang],placeholder:placeholder[lang],
        ...(options?{options:options.map(o=>({id:o.id,label:o.label[lang],help:o.help[lang]}))}:{})})) };
}

export function validateAnswers(fields, answers) {
  const values={}, invalid=[];
  if (!answers || typeof answers!=='object' || Array.isArray(answers) ||
    Object.keys(answers).some(key=>!fields.some(field=>field.id===key))) return {invalid:['unknown']};
  for (const {id,type,max,required,options} of fields) {
    if (type==='multi') {
      const raw=Object.hasOwn(answers,id)?answers[id]:[];
      if (!Array.isArray(raw) || raw.length>options.length || (required && !raw.length) ||
        new Set(raw).size!==raw.length || raw.some(key=>!options.some(o=>o.id===key))) invalid.push(id);
      else values[id]=options.filter(o=>raw.includes(o.id)).map(o=>o.id);
      continue;
    }
    const raw=Object.hasOwn(answers,id)?answers[id]:'';
    const value=typeof raw==='string'?raw.trim():'';
    if (typeof raw!=='string' || raw.length>max || (required&&!value) || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u.test(raw) ||
      (type!=='textarea' && /[\r\n]/.test(raw)) ||
      (type==='select' && raw!=='' && !options.some(o=>o.id===raw)) ||
      (type==='checkbox' && raw!=='' && raw!=='yes') ||
      (type==='url' && value && !validWebsite(value)) ||
      (value && type==='email' && !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/u.test(value))) invalid.push(id);
    else values[id]=value;
  }
  return {values,invalid};
}

function validWebsite(value) {
  if (!/^https?:\/\/[^/]/i.test(value) || /[\\\s]/u.test(value)) return false;
  try {
    const url=new URL(value);
    return Boolean(url.hostname && !url.username && !url.password);
  } catch { return false; }
}

// Routing is opt-in and private. Each entry must be one bare mailbox.
export const recipientLimit = 5;
export function recipientAddress(value) {
  if (typeof value !== 'string' || value.length > 254 || /[\x00-\x1f\x7f]/.test(value)) return '';
  const address = value.trim().toLowerCase();
  const [local, domain, extra] = address.split('@');
  if (extra !== undefined || !domain?.includes('.') || local.length > 64 ||
      !/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/.test(local) ||
      domain.split('.').some(part => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))) return '';
  return address;
}
export function normalizeRecipients(values) {
  if (!Array.isArray(values) || values.length > recipientLimit) return null;
  const addresses = new Set();
  for (const value of values) {
    const address = recipientAddress(value);
    if (!address) return null;
    addresses.add(address);
  }
  return [...addresses];
}

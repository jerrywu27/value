// Use the exact same safeText as the public write API. This is a courtesy before sending,
// not authorization or a substitute for server validation. No draft contents enter the message.
import {safeText} from './life-catalog.js';
export function textIssue(value,max,min,lang){
 if(safeText(value,max,min)!==null)return '';
 const en=lang==='en',n=typeof value==='string'?value.normalize('NFC').trim().length:0;
 if(n<min)return en?'Too short. Use at least '+min+' characters, not just spaces.':'这一项太短，请至少写 '+min+' 个字符，不能只填空格。';
 if(n>max)return en?'Too long. Shorten this field to '+max+' characters.':'这一项太长，请缩短到 '+max+' 个字符以内。';
 return en?'Remove links, contact details or hidden formatting from this field.':'请从这一项移除外链、联系方式或隐藏格式字符。';
}
let serial=0;
const pending=new WeakMap();
function clear(form){
 const old=pending.get(form);if(!old)return;
 const {field,id,note,edited,status,notice}=old;
 field.removeEventListener('input',edited);field.removeAttribute('aria-invalid');
 const rest=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(t=>t&&t!==id);
 if(rest.length)field.setAttribute('aria-describedby',rest.join(' '));else field.removeAttribute('aria-describedby');
 note.remove();if(status.textContent===notice)status.textContent='';pending.delete(form);
}
// [control, max, min]. Optional untouched fields use min=0. Do not guess a field for an opaque API error.
export function checkDraftFields(form,specs,lang,status){
 clear(form);
 for(const [field,max,min] of specs){
  const explain=textIssue(field.value,max,min,lang);if(!explain)continue;
  const doc=form.ownerDocument,note=doc.createElement('p'),id='worth-field-help-'+(++serial);
  note.id=id;note.className='draft-field-error';note.textContent=explain;
  const label=field.closest('label');(label||field).after(note);
  field.setAttribute('aria-invalid','true');
  field.setAttribute('aria-describedby',[(field.getAttribute('aria-describedby')||'').trim(),id].filter(Boolean).join(' '));
  const fieldName=label?.firstChild?.nodeType===3?label.firstChild.textContent.trim():'';
  const notice=lang==='en'?'Not sent. Check '+(fieldName||'the marked field')+'.':'尚未发送，请检查'+(fieldName?'「'+fieldName+'」':'标出的输入项')+'。';
  status.textContent=notice;
  const edited=()=>{if(!textIssue(field.value,max,min,lang))clear(form)};
  field.addEventListener('input',edited);pending.set(form,{field,id,note,edited,status,notice});
  field.focus({preventScroll:true});field.scrollIntoView({block:'center',behavior:'instant'});
  return false;
 }
 return true;
}

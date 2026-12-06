(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const endpoint = script.dataset.endpoint && new URL(script.dataset.endpoint, location.href);
  function mount() {
    if (document.querySelector('[data-pankration-widget]')) return;
    const host = document.createElement('div');
    host.dataset.pankrationWidget = '';
    document.body.append(host);
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = `<style>
      :host{all:initial;position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:2147483640;color-scheme:dark;font:16px/1.45 system-ui,sans-serif;color:#f5f1ee;direction:ltr}
      *,*:before,*:after{box-sizing:border-box}[hidden]{display:none!important}
      button,input{font:inherit}button{cursor:pointer;border:1px solid #6c515e;border-radius:22px;padding:8px 13px;background:#30222b;color:#f3dfe9}
      button:hover{background:#4b3541}button:focus-visible,input:focus-visible{outline:2px solid #e4cbd4;outline-offset:2px}
      .launch,.send{border:0;background:#e4cbd4;color:#22151d;font-weight:650}.launch{padding:12px 19px;box-shadow:0 6px 26px #0005}.launch:hover,.send:hover{background:#f4dee7}
      section{display:flex;flex-direction:column;width:min(400px,calc(100vw - 24px));height:min(585px,calc(100vh - 24px));height:min(585px,calc(100dvh - 24px));border-radius:18px;border:1px solid #59454f;background:#110e11;box-shadow:0 15px 64px #0006;overflow:hidden}
      header,form{padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid #392e36}header b,header small{display:block}small{font-size:13px;color:#c5b8bf}.log{flex:1;min-height:44px;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:9px}
      .msg{white-space:pre-line;overflow-wrap:anywhere;align-self:start;max-width:92%;background:#241d23;padding:9px 12px;border-radius:12px}.mine{align-self:end;background:#432e3c}.choices{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px;max-height:28%;overflow:auto}.choices button{font-size:14px}
      form{border-top:1px solid #392e36;border-bottom:none}input{flex:1;min-width:0;background:#181418;color:#fff;border:1px solid #63535d;border-radius:8px;padding:9px}.note{margin:0;padding:0 14px 10px}
      :host{font-family:var(--cw-font);color:var(--cw-text);color-scheme:normal}
      section,input{background:var(--cw-bg);color:var(--cw-text)}
      section,header,form,input,button{border-color:color-mix(in srgb,var(--cw-text) 28%,var(--cw-bg))}
      button,.msg{background:color-mix(in srgb,var(--cw-text) 8%,var(--cw-bg));color:var(--cw-text)}
      .mine,button:hover{background:color-mix(in srgb,var(--cw-accent) 18%,var(--cw-bg))}
      small{color:var(--cw-text)}button,.launch,.send{border-radius:var(--cw-radius)}
      .launch,.send,.launch:hover,.send:hover{background:var(--cw-accent);color:var(--cw-on)}
      button:focus-visible,input:focus-visible{outline-color:var(--cw-accent)}
      .msg a{color:inherit;text-underline-offset:3px;font-size:.88em}
    </style><button class="launch" aria-expanded="false" aria-controls="chat">Чат сайта</button>
    <section id="chat" role="region" aria-label="Чат сайта" hidden><header><div><b>Консультант</b><small>Виртуальный администратор</small></div><button class="close">Свернуть</button></header>
    <div class="log" role="log" aria-live="polite"></div><div class="choices"></div><form><input aria-label="Ваше сообщение" placeholder="Напишите сообщение…" maxlength="400"><button class="send">Отправить</button></form><small class="note"></small></section>`;
    const q = selector => root.querySelector(selector);
    const panel=q('section'), launcher=q('.launch'), entry=q('input'), log=q('.log'), choices=q('.choices');
    q('.note').textContent=endpoint?'Контакт используется для ответа на заявку.':'Демо · используйте тестовый номер.';
    function toggle(open) {
      if(open){theme();if(step==="menu")menu()}
      panel.hidden=!open; launcher.hidden=open; launcher.setAttribute('aria-expanded',String(open));
      (open?entry:launcher).focus();
    }
    launcher.onclick=()=>toggle(true); q('.close').onclick=()=>toggle(false);
    root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden) toggle(false)});
    const clean = text => (text || '').replace(/\s+/g,' ').trim();
    const skip = 'nav,form,script,style,template,noscript,[hidden],[inert],[aria-hidden="true"],[contenteditable],[data-chat-ignore],[data-pankration-widget]';
    function siteName(){
      return clean(document.querySelector('meta[property="og:site_name"]')?.content ||
        document.querySelector('header .brand,header .logo,header img[alt]')?.getAttribute('alt') ||
        document.querySelector('header .brand,header .logo')?.textContent ||
        document.title || location.hostname).slice(0,90);
    }
    function opaque(c){return c && c!=='transparent' && !/rgba\([^)]*,\s*0\)$/.test(c)}
    function contrast(color){
      const rgb=color.match(/[\d.]+/g)?.slice(0,3).map(Number);
      if(!rgb || rgb.length!==3)return '#fff';
      const [r,g,b]=rgb.map(n=>{const x=n/255;return x<=0.04045?x/12.92:((x+.055)/1.055)**2.4});
      return .2126*r+.7152*g+.0722*b>.179?'#101010':'#fff';
    }
    function theme(){
      const body=getComputedStyle(document.body);
      const button=[...document.querySelectorAll('main .btn-primary,header .btn,.button-primary,button,a.btn,a.button,[role="button"]')]
        .find(e=>e.getClientRects().length && opaque(getComputedStyle(e).backgroundColor));
      const sample=button && getComputedStyle(button);
      const accent=sample?.backgroundColor || body.color;
      const surface=[body.backgroundColor,getComputedStyle(document.documentElement).backgroundColor,'white'].find(opaque);
      host.style.setProperty('--cw-bg',surface);
      host.style.setProperty('--cw-text',body.color);
      host.style.setProperty('--cw-accent',accent);
      host.style.setProperty('--cw-on',contrast(accent));
      host.style.setProperty('--cw-font',body.fontFamily);
      host.style.setProperty('--cw-radius',sample?.borderRadius || '14px');
      q('header b').textContent=siteName();
    }
    const chunks='p,li,tr,dd,address,summary,h1,h2,h3,h4,div,article,section,a[href^="tel:"],a[href^="mailto:"]';
    function extract(doc, live){
      const records=[];let title='';
      for(const node of doc.querySelectorAll(chunks)){
        if(node.closest(skip))continue;
        if(live && (!node.getClientRects().length || getComputedStyle(node).visibility==='hidden'))continue;
        if(/^H[1-4]$/.test(node.tagName)){title=clean(node.textContent);continue}
        if(node.matches('div,article,section') && (node.querySelector(chunks) || node.querySelector(skip)))continue;
        if(node.matches('summary'))continue;
        if(node.querySelector(skip))continue;
        const text=clean(live?node.innerText:node.textContent);
        if(text.length<2||text.length>1400)continue;
        const heading=clean(node.closest('details')?.querySelector('summary')?.textContent ||
          (node.tagName==='DD' && node.previousElementSibling?.textContent) || title);
        records.push({heading,text,url:live?location.href:''});
        if(records.length>=350)break;
      }
      return records;
    }
    const publicLinks=/услуг|цен[аы]|прайс|контакт|расписан|доставк|оплат|ответы|services|prices|contacts|schedule|faq|delivery/i;
    function links(){
      const urls=new Set();
      for(const a of document.querySelectorAll('a[href]')){
        const u=new URL(a.href,location.href);
        if(!/^https?:$/.test(u.protocol)||u.origin!==location.origin||u.pathname===location.pathname||u.search||u.username||u.password||a.hasAttribute('download'))continue;
        if(!publicLinks.test(a.textContent+' '+u.pathname)||/logout|delete|remove|signout|admin|account|cart|checkout/i.test(u.pathname))continue;
        u.hash='';urls.add(u.href);if(urls.size===5)break;
      }
      return [...urls];
    }
    const cache=new Map();
    function related(url){
      if(cache.has(url))return cache.get(url);
      const promise=(async()=>{
        const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),3000);
        try{
          const r=await fetch(url,{credentials:'omit',mode:'same-origin',redirect:'error',signal:ctrl.signal});
          if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))return [];
          const html=await r.text();if(html.length>1500000)return [];
          const doc=document.implementation.createHTMLDocument('');
          const template=doc.createElement('template');template.innerHTML=html;
          return extract(template.content,false).map(row=>({...row,url}));
        }catch{return []}finally{clearTimeout(timer)}
      })();
      cache.set(url,promise);return promise;
    }
    const vocabulary=[
      ['цен','стои','прайс','ценник','руб','₽','тариф'],['адрес','находит','располож','улиц','улице','проезд'],
      ['график','расписан','открыт','работае','режим','часов'],['контакт','телефон','позвон','почт'],
      ['достав','привез'],['оплат','платить'],['услуг','предлага']
    ];
    function terms(str){
      const words=str.toLowerCase().replaceAll('ё','е').match(/[а-яa-z0-9₽]+/g)||[];
      return [...new Set(words.filter(w=>!['как','какой','какое','каком','какую','какие','какая','сколько','что','где','мне','нас','вас','есть','стоитли','ваша','ваш','это','можно','подскажите','для','про','или','время','узнать','пожалуйста'].includes(w)).filter(w=>w.length>=3||w==='₽').map(w=>{
        const i=vocabulary.findIndex(group=>group.some(prefix=>w.startsWith(prefix)));return i>=0?'@'+i:w.slice(0,5);
      }))];
    }
    function rank(question,records){
      const query=terms(question);
      return records.map(row=>{
        const body=terms(row.text), heading=terms(row.heading);
        const matches=query.filter(w=>body.includes(w)||heading.includes(w));
        const score=matches.reduce((n,w)=>n+(body.includes(w)?3:1)+(heading.includes(w)?1:0),0);
        return {row,score,valid:matches.length && matches.length>=Math.ceil(query.length*.6)};
      }).filter(h=>h.valid).sort((a,b)=>b.score-a.score);
    }
    const profileText = extract(document, true).map(row => row.heading + ' ' + row.text).join(' ');
    const profile = /кондиционер|сплит|кондиционирован/i.test(profileText) ? 'climate' :
      /самбо|бокс|спорт|трениров|единобор|панкратион/i.test(profileText) ? 'sport' : 'general';
    const sportNames = [...new Set((profileText.match(/самбо|бокс|санд[аы]|саньд[аы]|гр[эе]пплинг|панкратион|йога|фитнес|греко-римская борьба/gi) || []).map(name => name[0].toUpperCase() + name.slice(1).toLowerCase()))];
    const draftKey = 'blackcore-chat-v2:' + (endpoint?.href || location.origin);
    const fieldLabels = {service:'Услуга',trainee:'Кто будет заниматься',age:'Возраст',model:'Модель кондиционера',room:'Помещение',preferredTime:'Удобное время'};
    let step = 'menu', lead, transcript = [], busy = false, pendingPayload = null, editing = false, lastQuestion = '';
    function freshLead() {
      return {id:crypto.randomUUID(),topic:'Заявка с сайта',details:'',name:'',phone:'',fields:{},skipped:[],
        sourcePage:location.origin + location.pathname,sourceTitle:document.title.slice(0,160)};
    }
    function persist() {
      if (step === 'done') return;
      try {
        localStorage.setItem(draftKey, JSON.stringify({
          version:2,updatedAt:Date.now(),step,lead,transcript,draftInput:entry.value,
          pendingPayload,editing,lastQuestion
        }));
      } catch {}
    }
    function draw(text, mine = false) {
      const bubble=document.createElement('div');
      bubble.className=mine?'msg mine':'msg';
      bubble.textContent=text;
      log.append(bubble);
      while(log.children.length>60)log.firstChild.remove();
      log.scrollTop=log.scrollHeight;
    }
    function say(text, mine = false) {
      draw(text,mine);
      transcript.push({role:mine?'user':'assistant',content:text.slice(0,600)});
      transcript=transcript.slice(-30);
      persist();
    }
    function options(...items) {
      choices.replaceChildren();
      for(const value of [...new Set(items)].filter(Boolean)){
        const button=document.createElement('button');
        button.type='button';
        button.textContent=value;
        button.onclick=()=>answer(value);
        choices.append(button);
      }
    }
    function controls() {
      if(step==='menu')options('Оставить заявку','Попросить перезвонить','Начать заново');
      else if(step==='confirm')options('Отправить заявку','Изменить данные','Начать заново');
      else if(step==='retry')options('Повторить отправку','Начать заново');
      else if(step==='done')options('Начать заново');
      else if(step==='edit')options('Изменить запрос','Изменить услугу','Изменить время','Изменить имя','Изменить телефон',
        profile==='sport'?'Изменить возраст':null,profile==='sport'?'Изменить участника':null,
        profile==='climate'?'Изменить модель':null,profile==='climate'?'Изменить помещение':null,'Вернуться к заявке');
      else if(step==='service')options(...(profile==='sport'?sportNames.slice(0,4):[]),'Уточнить с менеджером','Начать заново');
      else if(step==='trainee')options('Для себя','Для ребёнка','Начать заново');
      else if(step==='model')options('Модель ещё не выбрана','Не знаю модель','Начать заново');
      else if(step==='preferredTime')options('В будни вечером','В выходные','Уточнить с менеджером','Начать заново');
      else if(step==='name')options('Не указывать имя','Начать заново');
      else options('Начать заново');
    }
    function menu() {step='menu';controls();persist()}
    function start() {
      lead=freshLead();transcript=[];pendingPayload=null;editing=false;lastQuestion='';entry.value='';
      log.replaceChildren();step='menu';
      say('Здравствуйте! Отвечу по информации сайта и помогу оставить заявку менеджеру. Можно сразу описать, что вам нужно.');
      controls();
    }
    function remember(value) {
      const fields=lead.fields;
      const age=value.match(/(?:^|\D)(\d{1,3})\s*(?:лет|год(?:а)?)(?=\s|[,.!?]|$)/iu);
      if(age && +age[1]>0 && +age[1]<=100){
        fields.age=age[1];
        fields.trainee=+age[1]<18?'Ребёнок':'Взрослый';
      }
      if(/сын|доч|реб[её]н/i.test(value))fields.trainee='Ребёнок';
      else if(/для себя|для меня|взросл/i.test(value))fields.trainee='Взрослый';
      const sport=sportNames.find(name=>value.toLowerCase().includes(name.toLowerCase()));
      if(sport)fields.service=sport;
      if(profile==='climate'){
        const services=[[/чист|очист|помыть/i,'Чистка кондиционера'],[/ремонт|сломал|не охлажд/i,'Ремонт кондиционера'],
          [/подбор|подобрать|выбрать кондиционер/i,'Подбор кондиционера'],[/монтаж|установ/i,'Монтаж кондиционера']];
        const match=services.find(([pattern])=>pattern.test(value));
        if(match)fields.service=match[1];
        if(/модел[ьи].*(?:не выбрана|не знаю)|ещ[её] выбира/i.test(value))fields.model='Модель ещё не выбрана';
        const model=value.match(/(?:модель|модели)\s*[:—-]?\s*([a-z][a-z0-9 /_.-]{1,60})/i);
        if(model)fields.model=model[1].trim();
        const room=value.match(/(?:спальн[яе]|гостин[а-я]+|кухн[яе]|комнат[аеуы]|офис)[^.!?\n]{0,40}\d{1,3}\s*(?:м²|м2|кв|метр)/i) ||
          value.match(/\d{1,3}\s*(?:м²|м2|кв\.?\s*м|квадратных метров)/i);
        if(room)fields.room=room[0];
      }
      const time=value.match(/(?:в|на)\s+(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье|выходные|будни)(?:\s+(?:утром|вечером|дн[её]м))?|(?:сегодня|завтра)(?:\s+(?:утром|вечером|дн[её]м))?|(?:после|до)\s+\d{1,2}(?::\d{2})?(?:\s*часов?)?|утром|вечером|дн[её]м|\d{1,2}:\d{2}/ig);
      if(time)fields.preferredTime=time.join(', ').slice(0,180);
      const phone=value.match(/(?:\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}/);
      if(phone)lead.phone='+7'+phone[0].replace(/\D/g,'').slice(-10);
      const name=value.match(/меня зовут\s+([\p{L}-]+(?:\s+[\p{L}-]+)?)/iu);
      if(name){lead.name=name[1];lead.nameAsked=true}
    }
    function ask(field,text) {
      step=field;say(text);controls();persist();
    }
    function showSummary() {
      step='confirm';editing=false;pendingPayload=null;
      const lines=['Проверьте заявку перед отправкой.',lead.topic,'Первоначальный запрос — '+lead.details];
      for(const [field,label] of Object.entries(fieldLabels)){
        if(lead.fields[field])lines.push(label+' — '+lead.fields[field]);
      }
      if(lead.name)lines.push('Имя — '+lead.name);
      lines.push('Телефон — '+lead.phone);
      say(lines.join('\n'));controls();persist();
    }
    function next() {
      if(!lead.details)return ask('details',lead.topic==='Обратный звонок'?'По какому вопросу менеджеру вам перезвонить?':'Что вы хотите заказать или уточнить?');
      const fields=lead.fields;
      const needs=field=>!fields[field]&&!lead.skipped.includes(field);
      if(lead.topic!=='Обратный звонок'){
        if(needs('service')&&profile!=='general')return ask('service',profile==='sport'?'Какое направление вас интересует?':'Какая услуга нужна — монтаж, подбор, чистка или ремонт?');
        if(profile==='sport'){
          if(needs('trainee'))return ask('trainee','Кто будет заниматься — вы или ребёнок?');
          if(needs('age'))return ask('age','Сколько лет тому, кто будет заниматься?');
        }
        if(profile==='climate'){
          if(needs('model')&&/Монтаж|Ремонт|Чистка/.test(fields.service||''))return ask('model','Какая модель кондиционера? Если ещё не выбрали или не знаете модель, так и напишите.');
          if(needs('room')&&/Монтаж|Подбор/.test(fields.service||''))return ask('room','Для какого помещения нужен кондиционер и какая у него площадь? Например, спальня, 18 м².');
        }
      }
      if(needs('preferredTime'))return ask('preferredTime',lead.topic==='Обратный звонок'?'Когда менеджеру удобно вам позвонить?':'Какой день и время вам удобны? Менеджер подтвердит возможность.');
      if(!lead.nameAsked)return ask('name','Как к вам обращаться?');
      if(!lead.phone)return ask('phone','На какой номер менеджеру связаться с вами?');
      showSummary();
    }
    async function lookup(question) {
      busy=true;entry.disabled=true;q('.send').disabled=true;choices.replaceChildren();
      try{
        const records=[...extract(document,true),...(await Promise.all(links().map(related))).flat()];
        const contextualQuestion=lead.fields.service && terms(question).every(term=>term.startsWith('@')) ? lead.fields.service+' '+question : question;
        let matches=rank(contextualQuestion,records);
        if(!matches.length&&lead.fields.service)matches=rank(lead.fields.service+' '+question,records);
        if(!matches.length){
          say('В доступной информации сайта ответа не нашлось. Могу передать ваш вопрос менеджеру вместе с перепиской.');
          return;
        }
        const seen=new Set();
        for(const {row,score} of matches){
          if(score<matches[0].score||seen.size>=3)break;
          if(seen.has(row.text))continue;
          seen.add(row.text);
          say(row.text);
          if(/^https?:/.test(row.url)){
            const link=document.createElement('a');
            link.textContent='Источник на сайте';link.href=row.url;link.target='_blank';link.rel='noopener';
            log.lastChild.append(document.createElement('br'),link);
          }
        }
      } catch {
        say('Не удалось прочитать информацию сайта. Можно повторить вопрос или оставить заявку менеджеру.');
      } finally {
        busy=false;entry.disabled=false;q('.send').disabled=false;menu();
        if(!panel.hidden)entry.focus();
      }
    }
    async function submit() {
      if(!endpoint){
        say('Демо-заявка сформирована. Для доставки менеджеру нужно подключить приёмник.');
        step='done';controls();return;
      }
      if(!pendingPayload){
        pendingPayload={id:lead.id,topic:lead.topic,details:lead.details,phone:lead.phone,name:lead.name,
          fields:{...lead.fields},transcript:transcript.map(item=>({...item})),
          sourcePage:lead.sourcePage,sourceTitle:lead.sourceTitle};
      }
      step='retry';persist();
      busy=true;entry.disabled=true;q('.send').disabled=true;choices.replaceChildren();say('Отправляю заявку…');
      try{
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},
          body:JSON.stringify(pendingPayload),signal:AbortSignal.timeout(20000),credentials:'omit'});
        if(!response.ok||(await response.json()).id!==lead.id)throw new Error('delivery');
        step='done';pendingPayload=null;
        try{localStorage.removeItem(draftKey)}catch{}
        say('Заявка принята. Менеджер получил ваш запрос и переписку и свяжется по указанному номеру.');
      } catch {
        step='retry';
        say('Не удалось подтвердить доставку. Заявка сохранена. Нажмите «Повторить отправку» — она отправится с тем же номером заявки.');
        persist();
      } finally {
        busy=false;entry.disabled=false;q('.send').disabled=false;controls();
        if(!panel.hidden)entry.focus();
      }
    }
    function answer(raw) {
      const value=raw.trim().slice(0,400);
      if(!value||busy)return;
      const text=value.toLowerCase().replaceAll('ё','е');
      if(text==='начать заново'){start();return}
      say(value,true);
      if(step==='done'){say('Для нового обращения нажмите «Начать заново».');return}
      if(step==='retry'){
        if(text==='повторить отправку')submit();
        else say('Можно повторить отправку сохранённой заявки или начать новое обращение.');
        return;
      }
      if(step==='confirm'){
        if(text==='отправить заявку'){submit();return}
        if(text==='изменить данные'){step='edit';say('Что нужно изменить?');controls();persist();return}
        say('Нажмите «Отправить заявку» или «Изменить данные».');return;
      }
      if(step==='edit'){
        const field={'изменить запрос':'details','изменить услугу':'service','изменить время':'preferredTime',
          'изменить имя':'name','изменить телефон':'phone','изменить возраст':'age','изменить участника':'trainee',
          'изменить модель':'model','изменить помещение':'room'}[text];
        if(text==='вернуться к заявке'){showSummary();return}
        if(field){editing=true;ask(field,({details:'Опишите запрос заново.',service:'Какая услуга нужна?',
          preferredTime:'Какой день и время указать?',name:'Как к вам обращаться?',phone:'Укажите номер телефона.',
          age:'Сколько лет тому, кто будет заниматься?',trainee:'Кто будет заниматься?',model:'Укажите модель кондиционера.',
          room:'Укажите помещение и площадь.'})[field]);return}
        say('Выберите поле, которое нужно изменить.');return;
      }
      if(step==='phone'){
        if(!/^\+?[\d\s()-]+$/.test(value)||!/^([78]?\d{10})$/.test(value.replace(/\D/g,''))){
          say('Введите 10 цифр или 11 цифр с 7 или 8 в начале. Например, +7 900 123-45-67.');return;
        }
        lead.phone='+7'+value.replace(/\D/g,'').slice(-10);next();return;
      }
      if(step==='name'){
        if(text==='не указывать имя'){lead.name='';lead.nameAsked=true;next();return}
        if(!/^[\p{L}][\p{L}\s.'’-]{1,79}$/u.test(value)){
          say('Введите имя буквами или выберите «Не указывать имя».');return;
        }
        lead.name=value;lead.nameAsked=true;next();return;
      }
      if(step!=='menu'){
        const field=step;
        remember(value);
        if(field==='details')lead.details=value;
        else if(text==='уточнить с менеджером')lead.skipped.push(field);
        else if(field==='age'){
          const match=value.match(/\b\d{1,3}\b/);
          if(!match||+match[0]<1||+match[0]>100){say('Укажите возраст числом от 1 до 100.');return}
          lead.fields.age=match[0];lead.fields.trainee=+match[0]<18?'Ребёнок':'Взрослый';
        } else {
          lead.fields[field]=value.slice(0,field==='preferredTime'?180:120);
          if(field==='trainee')lead.fields.trainee=/ребен|сын|доч/i.test(text)?'Ребёнок':'Взрослый';
          if(field==='service'&&editing)lead.details='Запрос на услугу — '+value.slice(0,100);
        }
        next();return;
      }
      remember(value);
      if(/перезвон|обратный звонок|связаться с менеджером/.test(text)){
        lead.topic='Обратный звонок';
        lead.details=value==='Попросить перезвонить'?(lastQuestion||lead.details):value;
        next();return;
      }
      if(/оставить заявку|оформить заявку|создать заявку|запис|хочу|заказать|нужен|нужна/.test(text)){
        lead.topic='Заявка с сайта';
        lead.details=text==='оставить заявку'?(lastQuestion||lead.details):value;
        next();return;
      }
      lastQuestion=value;persist();lookup(value);
    }
    function restore() {
      try {
        const saved=JSON.parse(localStorage.getItem(draftKey)||'null');
        if(!saved||saved.version!==2||Date.now()-saved.updatedAt>86400000||!saved.lead?.fields||
          !Array.isArray(saved.lead.skipped)||!Array.isArray(saved.transcript)||
          !['menu','details','service','trainee','age','model','room','preferredTime','name','phone','confirm','edit','retry'].includes(saved.step))return false;
        lead=saved.lead;step=saved.step;pendingPayload=saved.pendingPayload||null;editing=Boolean(saved.editing);
        lastQuestion=typeof saved.lastQuestion==='string'?saved.lastQuestion:'';
        transcript=saved.transcript.filter(item=>['user','assistant'].includes(item.role)&&typeof item.content==='string').slice(-30);
        for(const item of transcript)draw(item.content,item.role==='user');
        entry.value=typeof saved.draftInput==='string'?saved.draftInput.slice(0,400):'';
        controls();return true;
      } catch {return false}
    }
    entry.addEventListener('input',persist);
    q('form').onsubmit=event=>{
      event.preventDefault();
      if(busy)return;
      const value=entry.value;entry.value='';answer(value);
    };
    theme();
    if(!restore())start();
    window.addEventListener('load',theme,{once:true});


  }
  if(document.body)mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();

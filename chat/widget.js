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
    async function lookup(question){
      busy=true;choices.replaceChildren();let matches;
      try{
        const local=extract(document,true);
        const remote=await Promise.all(links().map(related));
        matches=rank(question,[...local,...remote.flat()]);
        if(!matches.length){say('На доступных страницах ответа не нашлось. Можно оставить вопрос для обратного звонка.');return}
        const seen=new Set();for(const {row,score} of matches){
          if(score<matches[0].score||seen.size>=3)break;
          if(seen.has(row.text))continue;seen.add(row.text);
          say(row.text);
          if(/^https?:/.test(row.url)){
            const a=document.createElement('a');a.textContent='Источник на сайте';a.href=row.url;a.target='_blank';a.rel='noopener';log.lastChild.append(document.createElement('br'),a);
          }
        }
      }finally{busy=false;menu();log.scrollTop=log.scrollHeight}
    }
    let step, lead, busy=false;
    function say(text,mine=false){
      const bubble=document.createElement('div'); bubble.className=mine?'msg mine':'msg';
      bubble.textContent=text; log.append(bubble); log.scrollTop=log.scrollHeight;
    }
    function options(...items){
      choices.replaceChildren();
      for(const value of items){const button=document.createElement('button');button.textContent=value;button.onclick=()=>answer(value);choices.append(button)}
    }
    function menu(){step='menu';options(...[...new Set(extract(document,true).map(x=>x.heading).filter(x=>x && x.length<=42))].slice(0,3),'Оставить заявку','Попросить перезвонить')}
    function start(){lead={};log.replaceChildren();say('Здравствуйте! Что вас интересует? Я найду информацию на сайте или помогу заказать обратный звонок.');menu()}
    function askPhone(){step='phone';say(endpoint?'На какой номер администратору позвонить для подтверждения?':'Выберите тестовый номер для демо-заявки.');options(...(endpoint?[]:['+7 000 000-00-00']),'Начать заново')}
    async function submit(){
      if(!endpoint){say('Демо-заявка\n'+[lead.topic,lead.group,lead.details,lead.phone].filter(Boolean).join('\n'));step='done';options('Начать заново');return}
      busy=true;entry.disabled=true;q('.send').disabled=true;options();say('Отправляю заявку…');
      const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),12000);
      try{
        const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(lead),signal:controller.signal,credentials:'omit'});
        if(!res.ok||(await res.json()).id!==lead.id)throw Error();
        say('Заявка принята. Администратор свяжется с вами по указанному номеру.');step='done';options('Начать заново');
      }catch{step='retry';say('Не удалось подтвердить доставку. Повторите отправку этой заявки.');options('Повторить отправку','Начать заново')}
      finally{clearTimeout(timer);busy=false;entry.disabled=false;q('.send').disabled=false;if(!panel.hidden)entry.focus()}
    }
    function answer(raw){
      const value=raw.trim();if(!value||busy)return;const t=value.toLowerCase();say(value,true);
      if(t==='начать заново'){start();return}
      if(step==='retry'){if(t==='повторить отправку')submit();else say('Выберите действие ниже.');return}
      if(step==='done'){say('Можно начать новый диалог.');return}
      if(step==='phone'){
        if(!/^\+?[\d\s()\-]+$/.test(value)||!/^([78]?\d{10})$/.test(value.replace(/\D/g,''))){say('Введите номер из 10 цифр или 11 цифр с 7 или 8 в начале.');return}
        lead.phone='+7'+value.replace(/\D/g,'').slice(-10);
        if(endpoint){lead.id=crypto.randomUUID();step='confirm';say('Отправить заявку администратору?\n'+[lead.topic,lead.group,lead.details,lead.phone].filter(Boolean).join('\n'));options('Отправить заявку','Начать заново')}else submit();return
      }
      if(step==='confirm'){if(t==='отправить заявку')submit();else say('Для отправки нажмите «Отправить заявку».');return}
      if(step==='details'){lead.details=value;askPhone();return}
      if(/перезвон|обратный звонок|связаться с менеджером/.test(t)){
        lead.topic='Обратный звонок';step='details';say('Какой у вас вопрос и когда удобно позвонить?');options('Начать заново');return
      }
      if(/записаться|хочу на пробное|оставить заявку|оформить заявку|создать заявку/.test(t)){lead.topic='Заявка с сайта';step='details';say('Уточните услугу и удобный день. Менеджер подтвердит детали.');options('Начать заново');return}
      lookup(value);
    }
    q('form').onsubmit=e=>{e.preventDefault();if(busy)return;const value=entry.value;entry.value='';answer(value)};
    theme();start();
    window.addEventListener("load",theme,{once:true});
  }
  if(document.body)mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();

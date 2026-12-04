'use strict';

const callStages=['Приветствие','Уточнение','Доп. вопросы','Договорённость','Прощание'];
const callQueue=()=>data.callQueue??=[];
const callLog=()=>data.callLog??=[];
const optedOut=phone=>(data.optOut||[]).includes(phoneDigits(phone));
const timeLabel=stamp=>new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Omsk',dateStyle:'short',timeStyle:'short'}).format(new Date(stamp));
let call;
const callbackItems=()=>{
  const existing=data.leads.filter(l=>isCallback(l,today())).sort((a,b)=>a.follow.localeCompare(b.follow));
  const pending=callQueue().filter(x=>x.due<=today()).map(x=>({...x,source:x.attempts?'Повтор после недозвона':x.source||'Пропущенный входящий'}));
  const items=new Map(pending.map(x=>[phoneDigits(x.phone),x]));
  for(const lead of existing){
    const number=phoneDigits(lead.phone);
    if(!items.has(number)) items.set(number,{id:lead.id,phone:lead.phone,name:lead.name,source:'Заявка CRM',due:lead.follow});
  }
  return [...items.values()].filter(item=>!optedOut(item.phone));
};
function renderCalls(){
  const queue=callbackItems();
  const next=queue[0];
  return '<div class="calls-stack">'+heading('Голосовой бот','Симуляция звонков · часовой пояс Омска','<div class="call-toolbar">'+btn('Послушать голос','voice-preview','soft')+
      btn('Входящий звонок','incoming','','phone')+'</div>')+
    '<span id="voice-preview-status" class="row-sub" role="status"></span>'+
    panel('Перезвонить',queue.length?'Номеров к обработке: '+queue.length:'Очередь на сегодня пуста.',
      next?btn('Запустить следующий','callback:'+e(next.id),'soft','phone'):'',
      listTable(['Телефон','Источник','Дата',''],queue.map(x=>[e(x.phone)+(x.name?'<small>'+e(x.name)+'</small>':''),e(x.source),displayDay(x.due),more('Перезвонить','callback:'+e(x.id))]),'Пропустите входящий звонок, чтобы добавить номер.'))+
    (callQueue().some(x=>x.due>today())?panel('Повторные попытки','После одного недозвона · на следующий день','',
      listTable(['Телефон','Дата'],callQueue().filter(x=>x.due>today()).map(x=>[e(x.phone),displayDay(x.due)]),'')):'')+
    panel('Журнал звонков','Итог, время и реплики каждого звонка','',
      listTable(['Время','Телефон','Направление','Итог',''],callLog().map(x=>[e(timeLabel(x.at)),e(x.phone),e(x.direction),e(x.result),more('Открыть','calllog:'+e(x.id))]),'Звонков пока нет.'))+
    panel('Инструкции бота','', '', '<div class="call-copy"><ol><li><b>Приветствие.</b> Представься голосовым помощником клуба. На обратном звонке назови причину и уточни, удобно ли говорить.</li><li><b>Уточнение.</b> Определи цель звонка. Для подбора группы уточни секцию и возраст участника.</li><li><b>Доп. вопросы.</b> Спроси про опыт и удобное время. Смотри расписание CRM. Вопрос о цене передай администратору.</li><li><b>Договорённость.</b> Повтори выбранную группу и время либо дату обратного звонка. Пробное передай администратору на подтверждение.</li><li><b>Прощание.</b> Назови следующий шаг, поблагодари и сохрани итог в журнале.</li></ol><p>Если абонент не ответил, назначь одну повторную попытку на завтра. После второго недозвона передай контакт администратору. По просьбе абонента исключи номер из очереди.</p></div>')+'</div>';
}
function recordCall(phone,direction,result,lines=[],next='',leadId=''){
  callLog().unshift({id:uid(),at:new Date().toISOString(),phone,direction,result,lines,next,leadId});
}
function queueNumber(phone,due,attempts=0,source='Пропущенный входящий'){
  if(optedOut(phone)) return;
  const entry=callQueue().find(x=>phoneDigits(x.phone)===phoneDigits(phone));
  if(entry) Object.assign(entry,{due,attempts,source});
  else callQueue().push({id:uid(),phone,due,attempts,source});
}
function clearCallback(phone){
  const number=phoneDigits(phone);
  data.callQueue=callQueue().filter(x=>phoneDigits(x.phone)!==number);
  for(const lead of data.leads){
    if(phoneDigits(lead.phone)===number && isCallback(lead,today())) lead.follow='';
  }
}
function incomingDialog(){
  show('Входящий звонок',field('Номер абонента',input('phone','+7 (900) 000-01-99','tel','required maxlength="25"'),true)+
    field('Событие',select('event',[['answer','Бот принял звонок'],['missed','Вызов пропущен']],'answer'),true)+actions('Смоделировать'),
    values=>{
      const phone=values.phone.trim();
      if(!/^[+\d()\s-]+$/.test(phone)||phoneDigits(phone).length<10||phoneDigits(phone).length>15) return 'Введите телефон с кодом страны или города.';
      if(values.event==='missed'){
        if(optedOut(phone)){
          recordCall(phone,'Входящий','Пропущен · абонент отказался от перезвонов');
          return save('Вызов записан в журнал');
        }
        queueNumber(phone,today());
        recordCall(phone,'Входящий','Пропущен · в очереди');
        save('Номер добавлен в «Перезвонить»');
      }else startCall(phone,'Входящий');
    });
}
function startCall(phone,direction){
  stopBotVoice(); window.speechSynthesis?.cancel();
  const greeting=direction==='Входящий'
    ? ['Здравствуйте! Я голосовой помощник клуба. Удобно сейчас говорить?','Добрый день! Это голосовой помощник клуба. Вам удобно уделить минуту?']
    : ['Здравствуйте! Я голосовой помощник клуба. Перезваниваю по вашему обращению. Удобно говорить?','Добрый день! Это голосовой помощник клуба. Вы обращались к нам. Сейчас удобно поговорить?'];
  call={phone,direction,stage:0,lines:[]};
  openStage(greeting,[['talk','Да, удобно'],['later','Перезвоните завтра'],['finish','Спасибо, уже не актуально'],...(direction==='Обратный'?[['noanswer','Нет ответа']]:[])]);
}
function callerIntent(reply){
  const words=reply.toLowerCase().replace(/ё/g,'е').match(/[а-я0-9]+/g)?.join(' ')||'';
  const afterGreeting=words.replace(/^(?:(?:здравствуйте|здравствуй|здрасьте|привет|добрый день|доброе утро|добрый вечер|алло|слушаю вас) +)+/,'');
  if(/не (?:пере)?звоните|больше не (?:звонить|беспокоить)|уберите (?:мой )?номер/.test(words)) return 'optout';
  const accepts=/(?:^| )(?:без проблем|не против|почему бы и нет|вполне|договорились|устраивает|подойдет|согласен|согласна)(?: |$)/.test(words);
  const wantsBot=/без (?:администратора|оператора)|(?:лучше|давайте) с вами|вы (?:можете|сможете) (?:сами )?(?:помочь|подсказать)/.test(words);
  if(call.choices.includes('handoff') && wantsBot) return 'resume';
  if(call.choices.includes('confirmLater') && /не завтра|завтра не|сегодня лучше/.test(words)) return;
  if(call.choices.includes('talk') && /за рулем|на совещании|не сейчас|занята|руки заняты/.test(words)) return 'later';
  if(call.choices.includes('talk') && /говорите|слушаю вас|я на связи|есть минутка/.test(words) && !/не говорите|не слушаю/.test(words)) return 'talk';
  if(call.stage<=1 && /почем|во сколько обойдется|сколько (?:будет|стоят)|абонемент.*стоит|тариф/.test(words)) return 'price';
  if(call.stage<=1 && /попробовать|первое посещение|привести (?:сына|дочь|ребенка)|расписани/.test(words)) return 'trial';
  if(call.choices.includes('handoff') && /пусть (?:мне )?(?:позвон|свяж)|передавайте|жду звонка/.test(words) && !/не передавайте|не жду/.test(words)) return 'handoff';
  if(call.choices.includes('handoff')){
    const dialogueVerb='(?:поговор|разговар|обща|пообща|продолж|обсу[дж])[а-я]*';
    const withBot='(?:с вами|с тобой|с ботом)';
    const interveningWords='(?: [а-я0-9]+){0,4} ';
    const withBotEitherOrder=new RegExp('(?:^| )(?:'+dialogueVerb+interveningWords+withBot+'|'+withBot+interveningWords+dialogueVerb+')(?: |$)');
    const ending=/закончим разговор|завершим разговор|до свидания|больше не хочу говорить/.test(words);
    const negated=/(?:^| )(?:не хочу|не буду|не стану|не надо|не нужно)(?: [а-я0-9]+){0,5} (?:поговор|разговар|обща|пообща|продолж|обсу[дж])/.test(words);
    if(ending||negated) return 'finish';
    if(withBotEitherOrder.test(words)||/(?:давайте|можем) (?:лучше |тогда )?продолжим|(?:^| )(?:вы сами|сами можете)(?: |$)/.test(words)) return 'resume';
  }
  if(/не актуаль|не интерес|не нужно|не надо/.test(words) && !/не нужно ли/.test(words)) return 'finish';
  if(/перезвон|(?:^| )не ?удобно(?: |$)|позже|сейчас не могу|не могу (?:сейчас |пока )?(?:говорить|разговаривать)|не до разговора|нет времени|я занят/.test(words)){
    return call.choices.includes('confirmLater')?'confirmLater':'later';
  }
  if(/(?:^| )(?:администратор|оператор|сотрудник)[а-я]*(?: |$)/.test(words)&&!call.choices.includes('handoff')) return 'staff';
  if(call.stage<=1){
    if(/сколько стоит|стоимост|цен[ауые]|прайс/.test(words)) return 'price';
    if(/пробн|записат|трениров|заняти/.test(words)||trialFields(reply).section) return 'trial';
  }
  if(/(?:^| )(?:можно|могу) (?:сейчас )?(?:говорить|разговаривать)(?: |$)|(?:^| )(?:сейчас удобно|мне удобно|я вас слушаю|у меня есть минут(?:[ауы]|к[ауы]))(?: |$)/.test(words)&&call.choices.includes('talk')) return 'talk';
  if(/(?:^| )не уверен[а]?|(?:^| )не знаю|(?:^| )надо подумать|(?:^| )не (?:подходит|согласен|согласна)(?: |$)/.test(words)){
    if(/не (?:подходит|согласен|согласна)/.test(words)&&call.choices.includes('finish')&&!(call.trial&&Object.keys(trialFields(reply)).length)) return 'finish';
    return;
  }
  if(accepts && !/не (?:устраивает|подойдет|согласен|согласна)|не сейчас/.test(words))
    return ['talk','confirmLater','handoff'].find(answer=>call.choices.includes(answer));
  if(/^(нет|не согласен|не подходит)( |$)/.test(afterGreeting)&&call.stage!==2){
    if(call.choices.includes('talk')) return 'later';
    if(call.choices.includes('finish')) return 'finish';
  }
  if(/^(да|ага|угу|конечно|хорошо|удобно|подходит|согласен|согласна|передайте|давайте)( |$)/.test(afterGreeting)||
     /(?:^| )(?:да удобно|да конечно|можете передать|меня устраивает)(?: |$)/.test(words)){
    return ['talk','confirmLater','handoff'].find(answer=>call.choices.includes(answer));
  }
}
function callerInput(){
  return field('Реплика абонента',input('reply','','text','required maxlength="250" autocomplete="off" placeholder="Ответьте голосом или введите реплику"'),true)+
    (Recognition?more('Ответить голосом','listen'):'<p class="row-sub">В этом браузере можно ввести реплику текстом.</p>')+
    '<p id="voice-status" class="row-sub" role="status"></p>';
}
function appendReply(phrase,reply){
  listening?.abort();
  stopBotVoice(); window.speechSynthesis?.cancel();
  call.lines.push('Бот: '+phrase,'Абонент: '+reply);
}
function openStage(phrases,answers){
  const phrase=phrases[callLog().length%phrases.length];
  const transcript=call.lines.map(x=>'<li>'+e(x)+'</li>').join('');
  call.choices=answers.map(([answer])=>answer);
  call.trialQuestion=null;
  const noAnswer=call.choices.includes('noanswer')?more('Абонент не ответил','noanswer'):'';
  show(call.direction+' звонок · '+callStages[call.stage],
    '<p class="row-sub">'+e(call.phone)+' · Шаг '+(call.stage+1)+' из 5</p>'+
    (transcript?'<details><summary>Предыдущие реплики</summary><ol>'+transcript+'</ol></details>':'')+
    '<p class="call-phrase">'+e(phrase)+'</p>'+
    more('Озвучить реплику','speak')+'<span id="playback-status" class="row-sub" role="status"></span>'+
    (answers.length?callerInput():'')+
    actions(answers.length?'Передать ответ':'Завершить звонок',noAnswer),
    values=>{
      if(!answers.length){
        call.lines.push('Бот: '+phrase);
        return advanceCall({});
      }
      const reply=values.reply.trim();
      const correction=call.stage===3&&call.trial?trialFields(reply):{};
      const isCorrection=Object.keys(correction).length>0;
      const answer=callerIntent(reply);
      if(!answer&&!isCorrection) return call.stage===0?'Удобно говорить сейчас или лучше перезвонить?':(call.stage===1?'Что вас интересует — занятие, цена или разговор с администратором?':call.choices.includes('confirmLater')?'Подойдёт звонок завтра?':'Передать ваш запрос администратору или продолжим разговор?');
      appendReply(phrase,reply);
      if(isCorrection&&!['optout','finish','staff','later','resume'].includes(answer)){
        Object.assign(call.trial,correction);
        return nextTrialQuestion();
      }
      advanceCall({answer,reply});
    });
  call.phrase=phrase;
}
function closeCall(result,phrase){
  call.stage=4;
  call.result=result;
  openStage([phrase],[]);
}
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let listening;
function readAge(text){
  const digits=text.match(/(?:^|\D)(\d{1,3})(?!\d)/);
  if(digits) return Number(digits[1]);
  const words=text.toLowerCase().replace(/ё/g,'е').match(/[а-я]+/g)||[];
  const small='ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split(' ');
  const tens='двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто'.split(' ');
  for(const [index,word] of words.entries()){
    if(tens.includes(word)) return 20+tens.indexOf(word)*10+Math.max(0,small.slice(0,10).indexOf(words[index+1]));
    if(small.includes(word)) return small.indexOf(word);
  }
  return 0;
}
function trialFields(reply,index){
  const text=reply.toLowerCase().replace(/ё/g,'е');
  const normalized=text.replace(/[^а-яa-z0-9]/g,'');
  const aliases={'Грэпплинг':/гр[эе]пп?линг/,'FitnessPlus':/фитнес(?:плюс|плас)|панкратион/,'Вольная борьба':/вольн(?:ая|ую|ой)борьб/,'Греко-римская борьба':/грекоримск/,'Дзюдо':/дзюдо/,'Саньда':/сань?д[ауе]/,'Самбо':/самбо/};
  const sections=[...new Set([...groupNames,...data.sessions.map(s=>s.section)])].filter(s=>
    normalized.includes(s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]/g,''))||aliases[s]?.test(normalized));
  const fields={};
  if(sections.length===1) fields.section=sections[0];
  const ageText=text.split(/(?:^|\s)(?:а|точнее|вернее)\s+/).at(-1);
  const markedAge=ageText.match(/([а-я -]+?|\d{1,3})\s+(?:лет|года?|годик)(?=[^а-я]|$)/u);
  const age=markedAge?readAge(markedAge[1]):index===1?readAge(ageText):0;
  if(age>=1&&age<=120) fields.age=age;
  if(/впервые|первый раз|нович|опыт|занимал|тренировал/.test(text)||(index===2&&/^(да|нет)[.!]?$/i.test(text))){
    fields.experience=reply;
  }
  const clockWords='ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать двадцать'.split(' ');
  const spokenHours='час двух трех четырех пяти шести семи восьми девяти десяти одиннадцати двенадцати'.split(' ');
  const hour=[...text.matchAll(/(?:^|[^а-я])(после|до|в|к)\s+(\d{1,2}(?::[0-5]\d)?|[а-я]+)(?![\d:а-я])/g)].map(match=>{
    const [label,minutes='00']=match[2].split(':');
    const numeral=clockWords.indexOf(label);
    const inflected=spokenHours.indexOf(label);
    const hours=/^\d+$/.test(label)?Number(label):numeral>0?numeral:inflected>=0?inflected+1:null;
    return hours===null||hours>23?null:{kind:match[1],hours,minutes,spoken:!/^\d+$/.test(label)};
  }).filter(Boolean).at(-1);
  const periods=[...text.matchAll(/вечер|после работ|утр|днем|днев|до обед|после обед|любо|без разниц|неважно|все равно/g)];
  const period=periods.at(-1)?.[0]||'';
  if(hour||period){
    fields.time=/вечер|после работ/.test(period)?'evening':/любо|без разниц|неважно|все равно/.test(period)?'any':'day';
    fields.boundary=null;
    if(hour){
      const hours=(fields.time==='evening'||(hour.spoken&&hour.hours>=5&&hour.hours<=11))&&hour.hours<12?hour.hours+12:hour.hours;
      fields.boundary={kind:hour.kind,time:String(hours).padStart(2,'0')+':'+hour.minutes};
    }
    fields.preference=reply;
  }
  return fields;
}
const trialKeys=['section','age','experience','time'];
function nextTrialQuestion(){
  const index=trialKeys.findIndex(key=>!call.trial[key]);
  if(index<0) return advanceCall({answer:'pick',...call.trial});
  call.stage=2;
  askTrial(index);
}
function askTrial(index){
  const questions=[
    ['Какая секция вас интересует?','Какое направление хотите попробовать?'],
    ['Сколько лет участнику?','Подскажите возраст того, кто будет заниматься.'],
    ['Участник уже занимался единоборствами или придёт впервые?','Есть ли у участника опыт занятий?'],
    ['Когда удобнее заниматься: днём, вечером или в любое время?','В какое время вам удобнее прийти?']
  ];
  call.choices=[];
  call.trialQuestion=index;
  const phrase=questions[index][callLog().length%2];
  show(call.direction+' звонок · Доп. вопросы',
    '<p class="row-sub">Шаг 3 из 5</p><p class="call-phrase">'+e(phrase)+'</p>'+
    more('Озвучить вопрос','speak')+'<span id="playback-status" class="row-sub" role="status"></span>'+
    callerInput()+actions('Передать ответ',more('Связь с администратором','trialstaff')),
    values=>{
      const reply=values.reply.trim();
      if(!reply) return 'Ответьте на вопрос, чтобы продолжить.';
      const answer=callerIntent(reply);
      if(['staff','optout','later','finish'].includes(answer)){
        appendReply(phrase,reply);
        if(answer==='staff') return handleCallAction('trialstaff');
        return advanceCall({answer});
      }
      const fields=trialFields(reply,index);
      if(!Object.keys(fields).length) return 'Уточните ответ на текущий вопрос или попросите администратора.';
      appendReply(phrase,reply);
      Object.assign(call.trial,fields);
      nextTrialQuestion();
    });
  call.phrase=phrase;
}
function voiceReplyReady(index,reply){
  const last=reply.toLowerCase().replace(/ё/g,'е').match(/[а-я0-9]+/g)?.at(-1);
  if(!last||/^(а|или|и|но|то|с|в|к|до|после|около|где|не|по|наверное|эм|хм+|вв+)$/.test(last)) return false;
  if(callerIntent(reply)) return true;
  if(index===null) return call.stage===3&&call.trial&&Object.keys(trialFields(reply)).length>0;
  return Boolean(trialFields(reply,index)[trialKeys[index]]);
}
function listenToCaller(){
  if(!Recognition||listening) return;
  const reply=modal.querySelector('[name=reply]');
  const status=$('#voice-status');
  const button=modal.querySelector('[data-action=listen]');
  const failures={
    'not-allowed':'Браузер заблокировал микрофон. Разрешите доступ в настройках сайта. Если открыли демо внутри Codex, попробуйте открыть его в Chrome.',
    'service-not-allowed':'В этом браузере заблокирована служба распознавания. Попробуйте открыть демо в Chrome.',
    'audio-capture':'Микрофон недоступен. Проверьте устройство ввода и разрешение на микрофон в Windows.',
    'network':'Служба распознавания не ответила. Проверьте подключение к интернету или введите реплику текстом.',
    'no-speech':'Речь не слышна. Прослушайте вопрос ещё раз и повторите ответ или введите его текстом.',
    'language-not-supported':'Браузер не поддерживает распознавание русского языка. Введите реплику текстом.'
  };
  stopBotVoice(); window.speechSynthesis?.cancel();
  const recognizer=new Recognition();
  recognizer.lang='ru-RU';
  recognizer.continuous=true;
  recognizer.interimResults=true;
  const prefix=reply.value.trim();
  const segments=[];
  const fullReply=()=>[prefix,...segments.filter(Boolean)].filter(Boolean).join(' ').trim();
  let pauseTimer;
  let speaking=false;
  let ready=false;
  let failed=false;
  function waitForPause(){
    clearTimeout(pauseTimer);
    const transcript=fullReply();
    if(!segments.some(Boolean)||speaking||segments.includes(null)) return;
    const complete=voiceReplyReady(call.trialQuestion,transcript);
    pauseTimer=setTimeout(()=>{
      reply.value=transcript;
      status.textContent=complete?'Можно дополнить ответ…':'Продолжайте ответ…';
      pauseTimer=setTimeout(()=>{
        ready=complete;
        recognizer.stop();
      },complete?650:1400);
    },complete?550:1200);
  }
  recognizer.onstart=()=>{status.textContent='Слушаю… Можно отвечать с паузами.';};
  recognizer.onspeechstart=()=>{
    speaking=true;
    clearTimeout(pauseTimer);
    status.textContent='Слушаю продолжение…';
  };
  recognizer.onspeechend=()=>{
    speaking=false;
    waitForPause();
  };
  recognizer.onresult=event=>{
    for(let i=event.resultIndex;i<event.results.length;i++){
      segments[i]=event.results[i].isFinal?event.results[i][0].transcript.trim():null;
    }
    segments.length=event.results.length;
    clearTimeout(pauseTimer);
    if(!event.results[event.results.length-1]?.isFinal) return;
    speaking=false;
    waitForPause();
  };
  recognizer.onerror=event=>{
    if(event.error==='no-speech'&&segments.some(Boolean)) return;
    failed=true;
    if(event.error!=='aborted') status.textContent=failures[event.error]||'Ошибка голосового ввода: '+event.error+'. Можно ввести реплику текстом.';
  };
  function reset(){
    clearTimeout(pauseTimer);
    if(listening===recognizer) listening=null;
    button.disabled=false;
  }
  recognizer.onend=()=>{
    const transcript=fullReply();
    reset();
    if(failed||!modal.open||!reply.isConnected) return;
    if(transcript&&(ready||(segments.some(Boolean)&&voiceReplyReady(call.trialQuestion,transcript)))){
      reply.value=transcript;
      status.textContent='';
      reply.form.requestSubmit();
    }else{
      if(transcript) reply.value=transcript;
      status.textContent='Сеанс распознавания завершился. Можно продолжить голосом или дописать реплику.';
    }
  };
  listening=recognizer;
  button.disabled=true;
  status.textContent='Запрашиваю доступ к микрофону…';
  try{
    recognizer.start();
  }catch(error){
    reset();
    status.textContent=error.name==='NotAllowedError'?failures['not-allowed']:'Не удалось запустить микрофон. Откройте демо в Chrome или введите реплику текстом.';
  }
}
function matchesRequestedTime(time,boundary){
  if(boundary.kind==='после') return time>=boundary.time;
  if(boundary.kind==='до') return time<boundary.time;
  return time===boundary.time;
}
function advanceCall(values){
  const {answer}=values;
  if(call.stage===4){
    clearCallback(call.phone);
    if(call.result==='Просьба больше не звонить'){
      data.optOut??=[];
      const number=phoneDigits(call.phone);
      if(!data.optOut.includes(number)) data.optOut.push(number);
      data.callQueue=callQueue().filter(x=>phoneDigits(x.phone)!==number);
    }
    if(call.retry) queueNumber(call.phone,shift(today(),1),0,'По просьбе абонента');
    if(call.result==='Передано администратору'){
      const matches=leadsSorted().filter(l=>phoneDigits(l.phone)===phoneDigits(call.phone));
      const lead=call.section?matches.find(l=>l.section===call.section):matches.find(l=>l.status!=='rejected');
      const note=call.task;
      if(lead){
        lead.note=[lead.note,note].filter(Boolean).join('\n').slice(-1600);
        call.leadId=lead.id;
      }
      else{
        call.leadId=uid();
        data.leads.unshift({id:call.leadId,name:'Абонент',phone:call.phone,section:call.section||'Не уточнена',status:'new',follow:'',note,created:today()});
      }
    }
    const crmLead=data.leads.find(lead=>lead.id===call.leadId);
    if(crmLead) addLeadEvent(crmLead,'Голосовой помощник передал звонок',call.task);
    recordCall(call.phone,call.direction,call.result,call.lines,call.result==='Передано администратору'?call.task:call.retry?'Перезвонить '+displayDay(shift(today(),1)):'',call.leadId);
    save('Итог звонка сохранён');
    return;
  }
  if(answer==='noanswer'){
    listening?.abort();
    stopBotVoice(); window.speechSynthesis?.cancel();
    const prior=callQueue().find(x=>phoneDigits(x.phone)===phoneDigits(call.phone));
    clearCallback(call.phone);
    if(prior?.attempts) call.task='Два недозвона. Администратору нужно проверить контакт и решить, как связаться.';
    else queueNumber(call.phone,shift(today(),1),1);
    if(call.task){
      const lead=leadsSorted().find(l=>phoneDigits(l.phone)===phoneDigits(call.phone) && l.status!=='rejected');
      if(lead) lead.note=[lead.note,call.task].filter(Boolean).join('\n').slice(-1600);
      else data.leads.unshift({id:uid(),name:'Абонент',phone:call.phone,section:'Не уточнена',status:'missed',follow:'',note:call.task,created:today()});
    }
    recordCall(call.phone,call.direction,prior?.attempts?'Нет ответа · передано администратору':'Нет ответа · повтор завтра',['Абонент не ответил.']);
    save('Недозвон сохранён');
    return;
  }
  if(answer==='optout') return closeCall('Просьба больше не звонить','Хорошо, уберу номер из очереди перезвонов. Спасибо, до свидания!');
  if(answer==='finish') return closeCall('Не актуально','Спасибо, что сообщили. Хорошего дня!');
  if(answer==='later'){
    call.stage=3;
    return openStage(['Удобно, если мы перезвоним завтра?','Давайте перенесём разговор на завтра. Подходит?'],[['confirmLater','Да, перезвоните завтра'],['finish','Спасибо, звонить больше не нужно']]);
  }
  if(answer==='confirmLater'){
    call.retry='requested';
    return closeCall('Перезвонить завтра','Договорились, перезвоним завтра. Спасибо, до свидания!');
  }
  if(answer==='talk'||answer==='resume'){
    if(answer==='resume'){
      call.trial=null;
      call.task='';
      call.slotLabel='';
      call.section='';
      call.stage=1;
      return openStage(['Хорошо, продолжим. Чем могу помочь?','Конечно, давайте продолжим. Что хотите уточнить?'],
        [['trial','Хочу подобрать пробное'],['price','Хочу узнать цену'],['staff','Хочу поговорить с администратором']]);
    }
    call.stage=1;
    return openStage(['Чем могу помочь? Хотите подобрать пробное занятие, узнать стоимость или поговорить с администратором?','Подскажите, вас интересует пробная тренировка, цены или помощь администратора?'],
      [['trial','Хочу подобрать пробное'],['price','Хочу узнать цену'],['staff','Хочу поговорить с администратором']]);
  }
  if(answer==='price'||answer==='staff'){
    call.stage=3;
    call.slotLabel='';
    call.task=answer==='price'?'Уточнить стоимость у администратора и связаться с абонентом.':(call.task||'Абонент просит поговорить с администратором.');
    return openStage([answer==='price'?'Стоимость уточнит администратор. Можно передать ему ваш номер для ответа?':'Могу передать администратору ваш номер. Вам подходит?'],
      [['handoff','Да, передайте номер'],['finish','Нет, спасибо']]);
  }
  if(answer==='trial'){
    call.stage=2;
    call.trial=trialFields(values.reply||'');
    return nextTrialQuestion();
  }
  if(answer==='pick'){
    call.section=values.section;
    const age=Number(values.age);
    const date=today();
    const day=weekDay(date);
    const now=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Omsk',timeStyle:'short'}).format(new Date());
    const slots=data.sessions.filter(s=>{
      const years=s.age.match(/\d+/g)?.map(Number);
      return s.section===call.section && years && age>=years[0] &&
        (s.age.includes('+') || age<=(years[1]??years[0])) &&
                (values.boundary ? matchesRequestedTime(s.time,values.boundary) :
          values.time==='any'||(values.time==='evening'?s.time>='17:00':s.time<'17:00'));
    }).map(s=>{
      const offset=(s.day-day+7)%7;
      return {...s,date:shift(date,!offset&&s.time<=now?7:offset)};
    }).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
    const slot=slots[0];
    const label=slot?slot.section+', '+displayDay(slot.date)+' в '+slot.time:'';
    call.slotLabel=label;
    call.slotVoice=slot;
    const details=' Возраст: '+age+'. Опыт: '+values.experience+'. Удобное время: '+values.preference+'.';
    call.task=slot?'Согласовать пробное занятие: '+label+'.'+details:'Подобрать группу: '+call.section+'.'+details;
    call.stage=3;
    return openStage(slot?['По расписанию подходит '+label+'. Передать администратору запрос на подтверждение?']:
      ['По выбранным параметрам в расписании группы нет. Администратор может уточнить варианты. Передать запрос?'],
      [['handoff',slot?'Да, время подходит':'Да, передайте запрос'],['later','Перезвоните завтра'],['finish','Нет, спасибо']]);
  }
  if(answer==='handoff') return closeCall('Передано администратору',call.slotLabel?'Передам администратору запрос на пробное: '+call.slotLabel+'. Он подтвердит время. До свидания!':'Спасибо! Передам вашу просьбу администратору. До свидания!');
}
const botVoiceClips={
  "Здравствуйте! Я голосовой помощник клуба. Удобно сейчас говорить?": "voice/greeting-1.wav",
  "Добрый день! Это голосовой помощник клуба. Вам удобно уделить минуту?": "voice/greeting-2.wav",
  "Здравствуйте! Я голосовой помощник клуба. Перезваниваю по вашему обращению. Удобно говорить?": "voice/greeting-3.wav",
  "Добрый день! Это голосовой помощник клуба. Вы обращались к нам. Сейчас удобно поговорить?": "voice/greeting-4.wav",
  "chatterbox-preview": "voice/preview-take-2.wav",
  "Удобно говорить сейчас или лучше перезвонить?": "voice/clip-005.mp3",
  "Уточните ответ или попросите связать с администратором.": "voice/clip-006.mp3",
  ":/любо|без разниц|неважно|все равно/.test(period)?": "voice/clip-007.mp3",
  "Какая секция вас интересует?": "voice/clip-008.mp3",
  "Какое направление хотите попробовать?": "voice/clip-009.mp3",
  "Сколько лет участнику?": "voice/clip-010.mp3",
  "Подскажите возраст того, кто будет заниматься.": "voice/clip-011.mp3",
  "Участник уже занимался единоборствами или придёт впервые?": "voice/clip-012.mp3",
  "Есть ли у участника опыт занятий?": "voice/clip-013.mp3",
  "Когда удобнее заниматься: днём, вечером или в любое время?": "voice/clip-014.mp3",
  "В какое время вам удобнее прийти?": "voice/clip-015.mp3",
  "Ответьте на вопрос, чтобы продолжить.": "voice/clip-016.mp3",
  "Уточните ответ на текущий вопрос или попросите администратора.": "voice/clip-017.mp3",
  "Браузер заблокировал микрофон. Разрешите доступ в настройках сайта. Если открыли демо внутри Codex, попробуйте открыть его в Chrome.": "voice/clip-018.mp3",
  "В этом браузере заблокирована служба распознавания. Попробуйте открыть демо в Chrome.": "voice/clip-019.mp3",
  "Микрофон недоступен. Проверьте устройство ввода и разрешение на микрофон в Windows.": "voice/clip-020.mp3",
  "Служба распознавания не ответила. Проверьте подключение к интернету или введите реплику текстом.": "voice/clip-021.mp3",
  "Речь не слышна. Прослушайте вопрос ещё раз и повторите ответ или введите его текстом.": "voice/clip-022.mp3",
  "Браузер не поддерживает распознавание русского языка. Введите реплику текстом.": "voice/clip-023.mp3",
  "Слушаю… Можно отвечать с паузами.": "voice/clip-024.mp3",
  ". Можно ввести реплику текстом.": "voice/clip-025.mp3",
  "Сеанс распознавания завершился. Можно продолжить голосом или дописать реплику.": "voice/clip-026.mp3",
  "Не удалось запустить микрофон. Откройте демо в Chrome или введите реплику текстом.": "voice/clip-027.mp3",
  "Два недозвона. Администратору нужно проверить контакт и решить, как связаться.": "voice/clip-028.mp3",
  "Абонент не ответил.": "voice/clip-029.mp3",
  "Хорошо, уберу номер из очереди перезвонов. Спасибо, до свидания!": "voice/clip-030.mp3",
  "Спасибо, что сообщили. Хорошего дня!": "voice/clip-031.mp3",
  "Удобно, если мы перезвоним завтра?": "voice/clip-032.mp3",
  "Давайте перенесём разговор на завтра. Подходит?": "voice/clip-033.mp3",
  "Договорились, перезвоним завтра. Спасибо, до свидания!": "voice/clip-034.mp3",
  "Хорошо, продолжим. Чем могу помочь?": "voice/clip-035.mp3",
  "Конечно, давайте продолжим. Что хотите уточнить?": "voice/clip-036.mp3",
  "Чем могу помочь? Хотите подобрать пробное занятие, узнать стоимость или поговорить с администратором?": "voice/clip-037.mp3",
  "Подскажите, вас интересует пробная тренировка, цены или помощь администратора?": "voice/clip-038.mp3",
  "Уточнить стоимость у администратора и связаться с абонентом.": "voice/clip-039.mp3",
  "Абонент просит поговорить с администратором.": "voice/clip-040.mp3",
  "Стоимость уточнит администратор. Можно передать ему ваш номер для ответа?": "voice/clip-041.mp3",
  "Могу передать администратору ваш номер. Вам подходит?": "voice/clip-042.mp3",
  ". Передать администратору запрос на подтверждение?": "voice/clip-043.mp3",
  "По выбранным параметрам в расписании группы нет. Администратор может уточнить варианты. Передать запрос?": "voice/clip-044.mp3",
  "Спасибо! Передам вашу просьбу администратору. До свидания!": "voice/clip-045.mp3",
  "slot-offer": "voice/clip-046.mp3",
  "slot-confirm": "voice/clip-047.mp3",
  "slot-check": "voice/clip-048.mp3",
  "slot-end": "voice/clip-049.mp3",
  "trial-generic": "voice/clip-050.mp3",
  "end-generic": "voice/clip-051.mp3",
  "section:Грэпплинг": "voice/clip-052.mp3",
  "section:Саньда": "voice/clip-054.mp3",
  "section:Самбо": "voice/clip-055.mp3",
  "month:1": "voice/clip-056.mp3",
  "month:2": "voice/clip-057.mp3",
  "month:3": "voice/clip-058.mp3",
  "month:4": "voice/clip-059.mp3",
  "month:5": "voice/clip-060.mp3",
  "month:6": "voice/clip-061.mp3",
  "month:7": "voice/clip-062.mp3",
  "month:8": "voice/clip-063.mp3",
  "month:9": "voice/clip-064.mp3",
  "month:10": "voice/clip-065.mp3",
  "month:11": "voice/clip-066.mp3",
  "month:12": "voice/clip-067.mp3",
  "day:1": "voice/clip-068.mp3",
  "day:2": "voice/clip-069.mp3",
  "day:3": "voice/clip-070.mp3",
  "day:4": "voice/clip-071.mp3",
  "day:5": "voice/clip-072.mp3",
  "day:6": "voice/clip-073.mp3",
  "day:7": "voice/clip-074.mp3",
  "day:8": "voice/clip-075.mp3",
  "day:9": "voice/clip-076.mp3",
  "day:10": "voice/clip-077.mp3",
  "day:11": "voice/clip-078.mp3",
  "day:12": "voice/clip-079.mp3",
  "day:13": "voice/clip-080.mp3",
  "day:14": "voice/clip-081.mp3",
  "day:15": "voice/clip-082.mp3",
  "day:16": "voice/clip-083.mp3",
  "day:17": "voice/clip-084.mp3",
  "day:18": "voice/clip-085.mp3",
  "day:19": "voice/clip-086.mp3",
  "day:20": "voice/clip-087.mp3",
  "day:21": "voice/clip-088.mp3",
  "day:22": "voice/clip-089.mp3",
  "day:23": "voice/clip-090.mp3",
  "day:24": "voice/clip-091.mp3",
  "day:25": "voice/clip-092.mp3",
  "day:26": "voice/clip-093.mp3",
  "day:27": "voice/clip-094.mp3",
  "day:28": "voice/clip-095.mp3",
  "day:29": "voice/clip-096.mp3",
  "day:30": "voice/clip-097.mp3",
  "day:31": "voice/clip-098.mp3",
  "hour:0": "voice/clip-099.mp3",
  "hour:1": "voice/clip-100.mp3",
  "hour:2": "voice/clip-101.mp3",
  "hour:3": "voice/clip-102.mp3",
  "hour:4": "voice/clip-103.mp3",
  "hour:5": "voice/clip-104.mp3",
  "hour:6": "voice/clip-105.mp3",
  "hour:7": "voice/clip-106.mp3",
  "hour:8": "voice/clip-107.mp3",
  "hour:9": "voice/clip-108.mp3",
  "hour:10": "voice/clip-109.mp3",
  "hour:11": "voice/clip-110.mp3",
  "hour:12": "voice/clip-111.mp3",
  "hour:13": "voice/clip-112.mp3",
  "hour:14": "voice/clip-113.mp3",
  "hour:15": "voice/clip-114.mp3",
  "hour:16": "voice/clip-115.mp3",
  "hour:17": "voice/clip-116.mp3",
  "hour:18": "voice/clip-117.mp3",
  "hour:19": "voice/clip-118.mp3",
  "hour:20": "voice/clip-119.mp3",
  "hour:21": "voice/clip-120.mp3",
  "hour:22": "voice/clip-121.mp3",
  "hour:23": "voice/clip-122.mp3",
  "minute:1": "voice/clip-123.mp3",
  "minute:2": "voice/clip-124.mp3",
  "minute:3": "voice/clip-125.mp3",
  "minute:4": "voice/clip-126.mp3",
  "minute:5": "voice/clip-127.mp3",
  "minute:6": "voice/clip-128.mp3",
  "minute:7": "voice/clip-129.mp3",
  "minute:8": "voice/clip-130.mp3",
  "minute:9": "voice/clip-131.mp3",
  "minute:10": "voice/clip-132.mp3",
  "minute:11": "voice/clip-133.mp3",
  "minute:12": "voice/clip-134.mp3",
  "minute:13": "voice/clip-135.mp3",
  "minute:14": "voice/clip-136.mp3",
  "minute:15": "voice/clip-137.mp3",
  "minute:16": "voice/clip-138.mp3",
  "minute:17": "voice/clip-139.mp3",
  "minute:18": "voice/clip-140.mp3",
  "minute:19": "voice/clip-141.mp3",
  "minute:20": "voice/clip-142.mp3",
  "minute:21": "voice/clip-143.mp3",
  "minute:22": "voice/clip-144.mp3",
  "minute:23": "voice/clip-145.mp3",
  "minute:24": "voice/clip-146.mp3",
  "minute:25": "voice/clip-147.mp3",
  "minute:26": "voice/clip-148.mp3",
  "minute:27": "voice/clip-149.mp3",
  "minute:28": "voice/clip-150.mp3",
  "minute:29": "voice/clip-151.mp3",
  "minute:30": "voice/clip-152.mp3",
  "minute:31": "voice/clip-153.mp3",
  "minute:32": "voice/clip-154.mp3",
  "minute:33": "voice/clip-155.mp3",
  "minute:34": "voice/clip-156.mp3",
  "minute:35": "voice/clip-157.mp3",
  "minute:36": "voice/clip-158.mp3",
  "minute:37": "voice/clip-159.mp3",
  "minute:38": "voice/clip-160.mp3",
  "minute:39": "voice/clip-161.mp3",
  "minute:40": "voice/clip-162.mp3",
  "minute:41": "voice/clip-163.mp3",
  "minute:42": "voice/clip-164.mp3",
  "minute:43": "voice/clip-165.mp3",
  "minute:44": "voice/clip-166.mp3",
  "minute:45": "voice/clip-167.mp3",
  "minute:46": "voice/clip-168.mp3",
  "minute:47": "voice/clip-169.mp3",
  "minute:48": "voice/clip-170.mp3",
  "minute:49": "voice/clip-171.mp3",
  "minute:50": "voice/clip-172.mp3",
  "minute:51": "voice/clip-173.mp3",
  "minute:52": "voice/clip-174.mp3",
  "minute:53": "voice/clip-175.mp3",
  "minute:54": "voice/clip-176.mp3",
  "minute:55": "voice/clip-177.mp3",
  "minute:56": "voice/clip-178.mp3",
  "minute:57": "voice/clip-179.mp3",
  "minute:58": "voice/clip-180.mp3",
  "minute:59": "voice/clip-181.mp3",
  "time:17:30": "voice/clip-182.mp3",
  "time:19:00": "voice/clip-183.mp3",
  "time:18:30": "voice/clip-184.mp3",
  "time:12:00": "voice/clip-185.mp3",
  "slot-full:offer:грэпплинг:12-03:17:30": "voice/clip-187.mp3"
};
let botAudio;
function stopBotVoice(){
  if(!botAudio) return;
  botAudio.pause();
  botAudio.onended=null;
  botAudio=null;
}
function botVoiceKeys(phrase){
  if(Object.hasOwn(botVoiceClips,phrase)) return [phrase];
  const offer=phrase.startsWith('По расписанию подходит ');
  const confirmation=phrase.startsWith('Передам администратору запрос на пробное: ');
  if((offer||confirmation)&&call.slotVoice){
    const {section,date,time}=call.slotVoice;
    const monthDay=date.slice(5);
    const recordedSlot='slot-full:'+(offer?'offer:':'confirm:')+section.toLowerCase()+':'+monthDay+':'+time;
    if(Object.hasOwn(botVoiceClips,recordedSlot)) return [recordedSlot];
    const [,month,day]=date.split('-').map(Number);
    const [hour,minute]=time.split(':').map(Number);
    const keys=[offer?'slot-offer':'slot-confirm','section:'+section,'day:'+day,'month:'+month];
    if(Object.hasOwn(botVoiceClips,'time:'+time)) keys.push('time:'+time);
    else {keys.push('hour:'+hour);
    if(minute) keys.push('minute:'+minute);}
    keys.push(offer?'slot-check':'slot-end');
    if(keys.every(key=>Object.hasOwn(botVoiceClips,key))) return keys;
  }
  return [];
}
function speakBot(phrase=call?.phrase,status=$('#playback-status')){
  if(!phrase) return;
  if(status) status.textContent='';
  window.speechSynthesis?.cancel();
  const keys=botVoiceKeys(phrase);
  stopBotVoice();
  listening?.abort();
  if(!keys.length){
    const synth=window.speechSynthesis;
    const voice=synth?.getVoices().find(v=>/^ru\b/i.test(v.lang)&&/pavel|павел|dmitry|дмитрий|yuri|юрий/i.test(v.name));
    if(voice&&typeof window.SpeechSynthesisUtterance==='function'){
      const utterance=new SpeechSynthesisUtterance(phrase);
      utterance.voice=voice;
      utterance.lang='ru-RU';
      utterance.rate=0.96;
      synth.speak(utterance);
    }else if(status){
      status.textContent='Эта реплика доступна текстом: мужской голос для нового названия секции не найден.';
    }
    return;
  }
  const player=new Audio();
  botAudio=player;
  function playNext(){
    if(botAudio!==player) return;
    const key=keys.shift();
    if(!key){botAudio=null;return;}
    player.src=botVoiceClips[key];
    player.play().catch(()=>{
      if(botAudio!==player) return;
      stopBotVoice();
      if(status) status.textContent='Озвучка не запустилась. Нажмите кнопку ещё раз.';
    });
  }
  player.onended=playNext;
  playNext();
}
function handleCallAction(action,id){
  if(action==='listen') listenToCaller();
  if(action==='noanswer') advanceCall({answer:'noanswer'});
  if(action==='trialstaff'){
    listening?.abort();
    call.section=call.trial.section;
    call.task='Помочь абоненту подобрать пробное занятие. '+[call.trial.section,call.trial.age&&'Возраст: '+call.trial.age,call.trial.experience,call.trial.preference].filter(Boolean).join(' · ');
    advanceCall({answer:'staff'});
  }
  if(action==='incoming') incomingDialog();
  if(action==='callback'){
    const entry=callbackItems().find(x=>x.id===id);
    if(entry) startCall(entry.phone,'Обратный');
  }
  if(action==='calllog'){
    const item=callLog().find(x=>x.id===id);
    if(item) show(item.direction+' звонок', '<p>'+e(item.phone)+' · '+e(timeLabel(item.at))+'</p><p>'+e(item.result)+'</p>'+
      (item.next?'<p>'+e(item.next)+'</p>':'')+(item.leadId&&data.leads.some(l=>l.id===item.leadId)?more('Открыть заявку','lead:'+e(item.leadId)):'')+
      '<ol>'+item.lines.map(line=>'<li>'+e(line)+'</li>').join('')+'</ol>',()=>{});
  }
  if(action==='speak'&&call?.phrase) speakBot();
  if(action==='voice-preview') speakBot('chatterbox-preview',$('#voice-preview-status'));
}

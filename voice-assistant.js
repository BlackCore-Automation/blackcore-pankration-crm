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
      if(values.event==='missed') return updateLeadData(()=>{
        refreshLeadData();
        if(optedOut(phone)){
          recordCall(phone,'Входящий','Пропущен · абонент отказался от перезвонов');
          return save('Вызов записан в журнал');
        }
        queueNumber(phone,today());
        recordCall(phone,'Входящий','Пропущен · в очереди');
        save('Номер добавлен в «Перезвонить»');
      });
      startCall(phone,'Входящий');
    });
}
function startCall(phone,direction){
  stopBotVoice(); window.speechSynthesis?.cancel();
  const greeting=direction==='Входящий'
    ? ['Здравствуйте! Я голосовой помощник клуба «FitnessPlus». Удобно сейчас говорить?','Добрый день! Это голосовой помощник клуба «FitnessPlus». Вам удобно уделить минуту?']
    : ['Здравствуйте! Я голосовой помощник клуба «FitnessPlus». Перезваниваю по вашему обращению. Удобно говорить?','Добрый день! Это голосовой помощник клуба «FitnessPlus». Вы обращались к нам. Сейчас удобно поговорить?'];
  call={phone,direction,stage:0,lines:[]};
  openStage(greeting,[['talk','Да, удобно'],['later','Перезвоните завтра'],['finish','Спасибо, уже не актуально'],...(direction==='Обратный'?[['noanswer','Нет ответа']]:[])]);
}
function callerIntent(reply){
  const words=reply.toLowerCase().replace(/ё/g,'е').match(/[а-я0-9]+/g)?.join(' ')||'';
  const afterGreeting=words.replace(/^(?:(?:здравствуйте|здравствуй|здрасьте|привет|добрый день|доброе утро|добрый вечер|алло|слушаю вас) +)+/,'');
  if(/не (?:звоните|перезванивайте|перезвоните)(?! (?:сегодня|завтра|сейчас|пока))|больше (?:мне )?не (?:пере)?звон|больше не беспоко|не (?:надо|нужно) (?:мне )?(?:больше )?(?:пере)?звонить|(?:уберите|исключите) (?:мой )?номер|отпишите меня от звонков/.test(words)) return 'optout';
  const asksConsent=call.choices.includes('handoff');
  if(asksConsent&&/(?:продолж|дальше|остаться с вами)/.test(words)&&/без передачи (?:номера|телефона)|номер передавать не нужно|сам(?:а)? посмотрю адрес|остаться с вами/.test(words)) return 'resume';
  if(asksConsent&&refusesHandoff(words)) return call.addressQuestion?'resume':'refuseHandoff';
  if(call.addressQuestion&&/^(?:нет|продолжим|продолжайте|давайте продолжим)(?: |$)/.test(afterGreeting)) return 'resume';
  const accepts=/(?:^| )(?:без проблем|не против|почему бы и нет|вполне|договорились|устраивает|подойдет|согласен|согласна)(?: |$)/.test(words);
  const wantsBot=/без (?:администратора|оператора)|(?:лучше|давайте) с вами|вы (?:можете|сможете) (?:сами )?(?:помочь|подсказать)/.test(words);
  if(asksConsent && wantsBot) return 'resume';
  if(call.choices.includes('confirmLater')){
    if(/не завтра|завтра не|сегодня|послезавтра|через (?:день|два дня|неделю)|после выходных|в (?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)/.test(words)) return;
    if(/завтра (?:удобно|нормально|подойдет|сможете (?:меня )?набрать)|завтрашний день мне подходит|до завтра буду ждать|(?:можно|давайте|наберите|позвоните) .*завтра|(?:можно|давайте) завтра|(?:да|ага) (?:жду |наберите|позвоните)/.test(words)) return 'confirmLater';
  }
  if(call.choices.includes('talk') && /за рулем|на совещании|не сейчас|занята|руки заняты|сейчас (?:у меня )?встреча|сейчас не могу|сейчас на работе|не в том месте чтобы разговаривать/.test(words)) return 'later';
  if(call.choices.includes('talk') && /(?:^| )(?:говорите|слушаю|я на связи|есть минутка|можете начинать|сейчас могу|минуту найду|готов[а]? поговорить|я весь внимание|можем поговорить)(?: |$)/.test(words) && !/не говорите|не слушаю/.test(words)) return 'talk';
  const asksAboutDirections=/(?:^| )(?:какие|каких|каким|какой|перечислите|список)(?: [а-я0-9]+){0,6} (?:тренировк|секци|направлени|заняти|групп|виды спорта)/.test(words)||
    /(?:что (?:у вас )?есть из (?:тренировок|секций|занятий)|чем (?:у вас )?можно заниматься|что (?:у вас )?можно (?:попробовать|выбрать)|что за направления|каким спортом(?: [а-я]+){0,4} занимаются)/.test(words)||
    ((call.stage===1||call.trialQuestion===0) && /^(?:а )?(?:что (?:вообще |у вас )?есть|какие (?:у вас )?(?:есть|варианты)(?: у вас есть)?)$/.test(words));
  if(call.stage<=2&&/(?:^| )(?:адрес|адресу|в каком районе|где (?:вы |клуб )?находитесь|где (?:находится )?(?:клуб|зал|тренировки)|как (?:добраться|доехать|дойти)|куда (?:к вам )?(?:ехать|идти|приехать))(?: |$)/.test(words)) return 'address';
  if(call.stage<4 && asksAboutDirections && !/цен[ауы]|стоимост|сколько стоит|почем|прайс/.test(words)) return 'catalog';
  if(call.stage<=1 && /почем|во сколько (?:мне )?(?:это )?(?:обойдется|выйдет)|сколько(?: [а-я]+){0,3} (?:будет|стоит|стоят|платить)|абонемент.*стоит|тариф|оплат[ауые]/.test(words)) return 'price';
  if(call.stage<=1 && /попробовать|первое посещение|привести (?:сына|дочь|ребенка)|расписани|прийти посмотреть|подобрать группу|записать (?:сына|дочь|ребенка|меня)/.test(words)) return 'trial';
  if(asksConsent && /пусть(?: [а-я]+){0,5} (?:позвон|свяж|подтверд|набер)|передавайте|(?:жду|ждать) звонка|даю согласие|разрешаю (?:сообщить|передать)|можно передать номер|номер можете передать|можете оставить мой номер|сообщите (?:ему |ей )?мой номер|попросите(?: [а-я]+){0,3} набрать|^можно(?: да)?$|^подтверждаю(?: |$)|запишите на это время|мне это время удобно|все устраивает/.test(words) && !/не (?:жду|разрешаю|даю|(?:все )?устраивает)/.test(words)) return 'handoff';
  if(asksConsent){
    const dialogueVerb='(?:поговор|разговар|обща|пообща|продолж|обсу[дж])[а-я]*';
    const withBot='(?:с вами|с тобой|с ботом)';
    const interveningWords='(?: [а-я0-9]+){0,4} ';
    const withBotEitherOrder=new RegExp('(?:^| )(?:'+dialogueVerb+interveningWords+withBot+'|'+withBot+interveningWords+dialogueVerb+')(?: |$)');
    const ending=/закончим разговор|завершим разговор|до свидания|больше не хочу говорить/.test(words);
    const negated=/(?:^| )(?:не хочу|не буду|не стану|не надо|не нужно)(?: [а-я0-9]+){0,5} (?:поговор|разговар|обща|пообща|продолж|обсу[дж])/.test(words);
    if(ending||negated) return 'finish';
    if(withBotEitherOrder.test(words)||/(?:давайте|можем) (?:лучше |тогда )?продолж(?:им|ить)|продолжу с вами|вернемся к разговору|(?:^| )(?:вы сами|сами можете)(?: |$)/.test(words)) return 'resume';
    if(call.trial&&/время мне не подходит|мне не подходит (?:это )?время|неудобен этот слот|не хочу подтверждать (?:это )?время/.test(words)&&!trialFields(reply).time) return 'refuseHandoff';
    if(call.slotVoice&&/мне подходит предложенный вариант|по времени все хорошо/.test(words)) return 'handoff';
  }
  if(/(?:^| )не (?:актуаль|интерес|нужно|надо)|вопрос (?:уже )?(?:реш|закрыт)|уже все выяснил/.test(words) &&
      !/не нужно ли|остальные (?:пока )?не интересуют/.test(words)) return 'finish';
  if(/перезвон|(?:^| )не ?удобно(?: |$)|позже|сейчас не могу|не могу (?:сейчас |пока )?(?:говорить|разговаривать)|не до разговора|нет времени|(?:сейчас|я) занят|(?:позвоните|наберите) в другой раз/.test(words)){
    return call.choices.includes('confirmLater')?'confirmLater':'later';
  }
  if(/(?:^| )(?:администратор|оператор|сотрудник|менеджер)[а-я]*(?: |$)|живого человека|(?:живым |поговорить с )человеком|из персонала/.test(words)&&!call.choices.includes('handoff')) return 'staff';
  if(call.stage<=1){
    if(/сколько стоит|стоимост|цен[ауые]|прайс/.test(words)) return 'price';
    if(/пробн|записат|трениров|заняти/.test(words)||trialFields(reply).section) return 'trial';
  }
  if(/(?:^| )(?:можно|могу) (?:сейчас )?(?:говорить|разговаривать)(?: |$)|(?:^| )(?:сейчас удобно|мне удобно|я вас слушаю|у меня есть минут(?:[ауы]|к[ауы]))(?: |$)/.test(words)&&call.choices.includes('talk')) return 'talk';
  if(/(?:^| )не уверен[а]?|(?:^| )не знаю|(?:^| )(?:надо|нужно) подумать|не все устраивает|(?:^| )не (?:подходит|согласен|согласна)(?: |$)/.test(words)){
    if(/не (?:подходит|согласен|согласна)/.test(words)&&call.choices.includes('finish')&&!(call.trial&&Object.keys(trialFields(reply)).length)) return 'finish';
    return;
  }
  if(accepts && !/не (?:устраивает|подойдет|согласен|согласна)|не сейчас/.test(words))
    return ['talk','confirmLater','handoff'].find(answer=>call.choices.includes(answer));
  if(/^(нет|не согласен|не подходит)( |$)/.test(afterGreeting)&&call.stage!==2){
    if(call.stage===3&&call.trial&&trialFields(reply).section) return;
    if(call.choices.includes('talk')) return 'later';
    if(call.choices.includes('finish')) return asksConsent?'refuseHandoff':'finish';
  }
  if(/^(да|ага|угу|конечно|хорошо|удобно|подходит|согласен|согласна|передайте|давайте)( |$)/.test(afterGreeting)||
     /(?:^| )(?:да удобно|да конечно|можете передать|меня устраивает)(?: |$)/.test(words)){
    return ['talk','confirmLater','handoff'].find(answer=>call.choices.includes(answer));
  }
}
function refusesHandoff(words) {
  const share=/^(?:переда|сообщ|отправ|разглаш|делит|оставля)/;
  const tokens=words.split(' ');
  return tokens.some((word,index)=>{
    if(word!=='не') return false;
    const tail=tokens.slice(index+1);
    if(share.test(tail[0])) return true;
    const refuses=/^(?:хочу|соглас[ео]?н|согласна|надо|нужно|стоит|разрешаю|даю)$/;
    return refuses.test(tail[0])&&tail.slice(1,8).some(token=>share.test(token));
  })||/(?:^| )без моего согласия(?: |$)|(?:^| )не даю согласи[ея](?: |$)|отказываюсь от передачи|против передачи|номер оставьте у себя|не хочу передавать (?:свой )?телефон|передавать не (?:разрешаю|нужно)|не делитесь (?:моими )?контактами/.test(words);
}
function asksToRepeat(reply){
  const words=reply.toLowerCase().replace(/ё/g,'е').match(/[а-яa-z0-9]+/g)||[];
  const text=words.join(' ');
  // Negative requests and callback or booking instructions belong to the dialogue.
  if(/не (?:надо |нужно |стоит )?(?:повтор|переозвуч)|(?:повторять|повторить) не (?:нужно|надо)|больше не звоните/.test(text)) return false;
  const explicit=words.some(word=>/^(?:повтори(?:те|ть|шь)?|переозвуч(?:ь|ьте|ить)|продублиру(?:й|йте)|продублировать|проговори(?:те)?)$/.test(word));
  if(explicit) return !/(?:повторить|повтори(?:те)?) (?:запись на|звонок|тренировку)/.test(text);
  const missed=/(?:не (?:очень |совсем |до конца )?(?:расслыш|услыш|разобрал|уловил)|плохо (?:слышно|слышал|слышу)|не слышу(?: вас)?|вас (?:совсем )?не слышно|пропал звук|связь прервалась)/.test(text);
  if(missed) return true;
  const again=/(?:^| )(?:еще|уж) раз(?:ок)?(?: |$)|(?:^| )заново(?: |$)/.test(text);
  if(again && /запис|позвон|перезвон|заняти|трениров|попробовать/.test(text)) return false;
  const speech=/(?:^| )(?:скажите|скажи|сказать|произнесите|озвучьте|спросите|задайте|вопрос|сказали|спросили)(?: |$)/.test(text);
  if(again && (speech||/не понял|какое время|сформулировать/.test(text))) return true;
  if(call?.slotVoice&&/^(?:на какое число|на какой день)(?: простите| извините| пожалуйста)?$/.test(text)) return true;
  // Short repairs are meaningful after removing politeness and hesitation words.
  const short=words.filter(word=>!['а','ну','ой','я','вы','ты','извините','простите','пожалуйста','можно','давайте','тогда','там','совсем'].includes(word)).join(' ');
  return /^(?:что|чего|что что|что простите|(?:что )?еще раз(?:ок)?(?: что)?|не понял[аи]?(?: вас| вопрос)?|как как|повтор вопроса)$/.test(short)||
    /(?:что|чего) (?:(?:именно|сейчас) )?(?:сказали|спросили)|какой (?:был )?вопрос|как (?:звучал|прозвучал) вопрос|как звучала (?:последняя )?фраза|(?:спросите|скажите|задайте) снова/.test(short);
}
const retryMessage='Извините, не понял ваш ответ. Повторите, пожалуйста.';
function repeatCurrentPhrase(askAgain=false){
  const input=modal.querySelector('[name=reply]');
  if(input) input.value='';
  const status=$('#voice-status');
  if(status) status.textContent='';
  const afterPlayback=askAgain&&submittingVoice?()=>{
    if(modal.open&&input?.isConnected&&!input.value.trim()) listenToCaller();
  }:undefined;
  speakBot(call.phrase,$('#playback-status'),{askAgain,afterPlayback});
  if(askAgain) return retryMessage;
}
function callerInput(required=true){
  return field('Реплика абонента',input('reply','','text',(required?'required ':'')+'maxlength="250" autocomplete="off" placeholder="Ответьте голосом или введите реплику"'),true)+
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
  const address=call.addressQuestion&&call.choices.includes('handoff');
  const noAnswer=call.choices.includes('noanswer')?more('Абонент не ответил','noanswer'):'';
  show(call.direction+' звонок · '+callStages[call.stage],
    '<p class="row-sub">'+e(call.phone)+' · Шаг '+(call.stage+1)+' из 5</p>'+
    (transcript?'<details><summary>Предыдущие реплики</summary><ol>'+transcript+'</ol></details>':'')+
    (address?'<p class="row-sub">Подтверждённого адреса пока нет. Можно продолжить без передачи номера.</p>':'')+
    '<p class="call-phrase">'+e(phrase)+'</p>'+
    more('Повторить реплику','speak')+'<span id="playback-status" class="row-sub" role="status"></span>'+
    callerInput(Boolean(answers.length))+
    actions(answers.length?'Передать ответ':'Завершить звонок',address?more('Продолжить разговор','resume-call'):noAnswer),
    values=>{
      const reply=values.reply.trim();
      if(submittingVoice&&!voiceReplyHasEnding(reply)) return repeatCurrentPhrase(true);
      const answer=answers.length?callerIntent(reply):undefined;
      if(!['optout','refuseHandoff','resume'].includes(answer)&&asksToRepeat(reply)) return repeatCurrentPhrase();
      if(!answers.length){
        if(reply&&!isFarewellReply(reply)) return repeatCurrentPhrase(true);
        call.lines.push('Бот: '+phrase);
        return advanceCall({});
      }
      const correction=call.stage===3&&call.trial&&!call.addressQuestion?trialFields(reply):{};
      const isCorrection=Object.keys(correction).length>0;
      if(!answer&&!isCorrection) return repeatCurrentPhrase(true);
      appendReply(phrase,reply);
      if(isCorrection&&!['optout','refuseHandoff','finish','staff','later','resume'].includes(answer)){
        Object.assign(call.trial,correction);
        return nextTrialQuestion();
      }
      advanceCall({answer,reply});
    });
  call.phrase=phrase;
  speakBot();
}
function closeCall(result,phrase){
  call.stage=4;
  call.result=result;
  openStage([phrase],[]);
}
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let listening;
let submittingVoice=false;
function readAge(text,strict=false){
  const digits=text.match(/(?:^|\D)(\d{1,3})(?!\d)/);
  if(digits) return Number(digits[1]);
  const words=text.toLowerCase().replace(/ё/g,'е').match(/[а-я]+/g)||[];
  const small='ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split(' ');
  const tens='двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто'.split(' ');
  if(strict&&words.some(word=>!small.includes(word)&&!tens.includes(word))) return 0;
  for(const [index,word] of words.entries()){
    if(tens.includes(word)) return 20+tens.indexOf(word)*10+Math.max(0,small.slice(0,10).indexOf(words[index+1]));
    if(small.includes(word)) return small.indexOf(word);
  }
  return 0;
}
function experienceKind(reply,question=false){
  const words=reply.toLowerCase().replace(/ё/g,'е').match(/[а-я]+/g)?.join(' ')||'';
  if(/впервые|первый раз|нович|нет опыта|никакого опыта|с нуля|ни разу|не (?:занимал|тренировал)|для начинающ|собирается начать|будет первое занятие/.test(words)) return 'beginner';
  if(/занимал|тренировал|(?:есть|был) опыт|опыт небольшой|раньше ходил|ходил[аи]? (?:год|в секцию)|ходим на тренировки|до этого был[аи]? в секции|немного умеет|уже пробовал/.test(words)) return 'experienced';
  if(question&&/^нет(?: вообще никогда)?$/.test(words)) return 'beginner';
  if(question&&/^да$/.test(words)) return 'experienced';
}
function trialFields(reply,index){
  const text=reply.toLowerCase().replace(/ё/g,'е').replace(/(?<![\d:])(\d{1,2})\.([0-5]\d)(?![\d.])/g,'$1:$2');
  const correction=/(?:^|[^а-я])(?:хотя\s+нет|ой\s+нет|нет[\s,]+(?:лучше|давайте|все[\s-]*таки)|(?:а|но|давайте)\s+лучше|точнее|вернее|передумал[а]?)(?=[^а-я]|$)|(?:,\s*|(?:^|[^а-я])но\s+)выбираю(?=[^а-я]|$)/;
  let sectionText=text.split(correction).at(-1);
  if(/(?:^|[^а-я])не\s+[^.!?]+?[,\s]+а\s+/.test(sectionText)){
    sectionText=sectionText.split(/[,\s]+а\s+/).at(-1);
  }else{
    sectionText=sectionText.split(/[,\s]+(?:а|но)\s+не\s+/)[0];
  }
  const normalized=sectionText.replace(/[^а-яa-z0-9]/g,'');
  const aliases={'Грэпплинг':/гр[эе]пп?линг/,'Вольная борьба':/вольн(?:ая|ую|ой)борьб/,'Греко-римская борьба':/грекоримск/,'Дзюдо':/дзюдо/,'Саньда':/сань?д[ауе]/,'Самбо':/самбо/};
  const sections=[...new Set([...groupNames,...data.sessions.map(s=>s.section)])].filter(s=>
    s==='Бокс'?/(?:^|[^а-яa-z])бокс(?:а|е|ом|у)?(?:$|[^а-яa-z])/.test(sectionText):
    normalized.includes(s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]/g,''))||aliases[s]?.test(normalized));
  const fields={};
  const kind=experienceKind(reply,index===2);
  const changesSection=/(?:давайте|выбираю|хочу|лучше|передумал|вместо|точнее|пробн|запис|впервые на)/.test(sectionText)||correction.test(text);
  const rejectsSection=/(?:^|[^а-я])не\s+(?:на\s+)?(?:бокс|самбо|грэп|греп|дзюдо|саньда)/.test(sectionText);
  if(sections.length===1&&!rejectsSection&&(!kind||changesSection)) fields.section=sections[0];
  const ageText=text.split(correction).at(-1).split(/(?:^|\s)а\s+|,(?=\s*(?:ему|ей|мне|сыну|дочке|ребенку)\s+)/).at(-1).replace(/^[\s,.-]+/,'');
  const markedAge=ageText.match(/([а-я -]+?|\d{1,3})\s+(?:лет|года?|годик)(?=[^а-я]|$)/u);
  const plainAge=ageText.trim()
    .replace(/^(?:(?:ну|в этом году|если точно|сейчас|мне|ему|ей|ребенку|сыну|дочери|дочке|уже|полных|исполнилось)[\s,]+)+/,'')
    .replace(/(?: с половиной| уже есть|,? да)[.!?]?$/,'')
    .match(/^(\d{1,3}|[а-я -]+)[.!?]?$/);
  const age=markedAge?readAge(markedAge[1]):index===1&&plainAge?readAge(plainAge[1],true):0;
  if(age>=1&&age<=120) fields.age=age;
  if(kind) fields.experience=reply;
  const clockWords='ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать двадцать'.split(' ');
  const spokenHours='час двух трех четырех пяти шести семи восьми девяти десяти одиннадцати двенадцати'.split(' ');
  const bareTime=index===3&&/^\s*(?:\d{1,2}:\d{2}|\d{1,2}|[а-я]+)(?:$|\s+(?:утра|вечера|дня|одиннадцать|двенадцать|тринадцать|четырнадцать|пятнадцать|шестнадцать|семнадцать|восемнадцать|девятнадцать|тридцать|сорок|пятьдесят|двадцать|ноль)(?=[^а-я]|$))/u.test(text);
  const timeText=bareTime&&!/^\s*(?:в|к|до|после)\s/.test(text)?'в '+text:text;
  const exactTime=[...timeText.matchAll(/(?:^|[^а-я])(после|до|в|к)\s+(\d{1,2}(?::[0-5]\d)?|[а-я]+)(?![\d:а-я])/g)].map(match=>{
    const [label,clockMinutes='00']=match[2].split(':');
    const numeral=clockWords.indexOf(label);
    const inflected=spokenHours.indexOf(label);
    const hours=/^\d+$/.test(label)?Number(label):numeral>0?numeral:inflected>=0?inflected+1:null;
    if(hours===null||hours>23) return null;
    const tail=timeText.slice(match.index+match[0].length);
    const spokenMinutes=label===match[2]?tail.match(/^\s+(?:час(?:а|ов)?\s+)?(?:([0-5]?\d)(?=\s+минут|\s*(?:$|[,.!?]))|(тридцать|сорок|пятьдесят|двадцать|ноль|одиннадцать|двенадцать|тринадцать|четырнадцать|пятнадцать|шестнадцать|семнадцать|восемнадцать|девятнадцать)(?:\s+(один|два|три|четыре|пять|шесть|семь|восемь|девять))?(?=\s|$|[,.!?]))/):null;
    const tens={ноль:0,двадцать:20,тридцать:30,сорок:40,пятьдесят:50};
    const minutes=spokenMinutes?String(spokenMinutes[1]??((tens[spokenMinutes[2]]??clockWords.indexOf(spokenMinutes[2]))+Math.max(0,clockWords.indexOf(spokenMinutes[3])))).padStart(2,'0'):clockMinutes;
    return {kind:match[1],hours,minutes,spoken:!/^\d+$/.test(label),index:match.index};
  }).filter(Boolean).at(-1);
  const ordinalHours='первого второго третьего четвертого пятого шестого седьмого восьмого девятого десятого одиннадцатого двенадцатого'.split(' ');
  const fraction=[...timeText.matchAll(/(?:^|[^а-я])(?:(без\s+четверти\s+)|половин[аеуы]\s+|пол)([а-я]+)(?![а-я])/g)]
    .map(match=>({kind:'в',hours:match[1]?clockWords.indexOf(match[2])-1:ordinalHours.indexOf(match[2]),
      minutes:match[1]?'45':'30',spoken:true,index:match.index})).filter(part=>part.hours>=0&&part.hours<12).at(-1);
  const hour=fraction&&(!exactTime||fraction.index>exactTime.index)?fraction:exactTime;
  const periods=[...text.matchAll(/вечер|после работ|утр|днем|днев|(?<![а-я])дня(?![а-я])|(?:до|в|к|после) обед|любо|без разниц|неважно|не принципиально|все равно|когда угодно|подстроюсь под расписание/g)];
  const period=periods.at(-1)?.[0]||'';
  if(hour||period){
    fields.time=/вечер|после работ/.test(period)?'evening':/любо|без разниц|неважно|не принципиально|все равно|когда угодно|подстроюсь/.test(period)?'any':'day';
    fields.boundary=null;
    if(hour){
      const afternoon=/вечер|после работ|днем|днев|дня|после обед/.test(period);
      const hours=(afternoon||(!period&&hour.spoken&&hour.hours>=5&&hour.hours<=11))&&hour.hours<12?hour.hours+12:hour.hours;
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
function askTrial(index,customPhrase){
  const questions=[
    ['Какая секция вас интересует?','Какое направление хотите попробовать?'],
    ['Сколько лет участнику?','Подскажите возраст того, кто будет заниматься.'],
    ['Участник уже занимался единоборствами или придёт впервые?','Есть ли у участника опыт занятий?'],
    ['Когда удобнее заниматься: днём, вечером или в любое время?','В какое время вам удобнее прийти?']
  ];
  call.choices=[];
  call.trialQuestion=index;
  const phrase=customPhrase||questions[index][callLog().length%2];
  show(call.direction+' звонок · Доп. вопросы',
    '<p class="row-sub">Шаг 3 из 5</p><p class="call-phrase">'+e(phrase)+'</p>'+
    more('Повторить вопрос','speak')+'<span id="playback-status" class="row-sub" role="status"></span>'+
    callerInput()+actions('Передать ответ',more('Связь с администратором','trialstaff')),
    values=>{
      const reply=values.reply.trim();
      if(submittingVoice&&!voiceReplyHasEnding(reply)) return repeatCurrentPhrase(true);
      if(asksToRepeat(reply)) return repeatCurrentPhrase();
      if(!reply) return 'Ответьте на вопрос, чтобы продолжить.';
      const answer=callerIntent(reply);
      if(['catalog','address','staff','optout','later','finish'].includes(answer)){
        appendReply(phrase,reply);
        if(answer==='staff') return handleCallAction('trialstaff');
        return advanceCall({answer});
      }
      const fields=trialFields(reply,index);
      if(!fields[trialKeys[index]]&&!(fields.section&&fields.section!==call.trial.section)) return repeatCurrentPhrase(true);
      appendReply(phrase,reply);
      Object.assign(call.trial,fields);
      nextTrialQuestion();
    });
  call.phrase=phrase;
  speakBot();
}
function voiceReplyHasEnding(reply){
  const last=reply.toLowerCase().replace(/ё/g,'е').match(/[а-я0-9]+/g)?.at(-1);
  return Boolean(last&&!/^(а|или|и|но|то|с|в|к|до|после|около|где|не|по|хотя|лучше|давайте|точнее|вернее|передумал[а]?|наверное|эм+|мм+|хм+|вв+)$/.test(last));
}
function isFarewellReply(reply){
  return /^(?:да|ага|угу|хорошо|ладно|понял[аи]?)[.!?]*$/i.test(reply)||
    /спасибо|благодар|до свидания|до встречи|до связи|всего (?:вам )?(?:доброго|наилучшего|хорошего)|хорошего (?:дня|вечера)|пока[.!?\s]*$|удачи|удачного дня|(?<!не )понятно|буду ждать обратной связи|вс[её] ясно|договорились|отлично|вот и все/i.test(reply);
}
function voiceReplyReady(index,reply){
  if(!voiceReplyHasEnding(reply)) return false;
  if(asksToRepeat(reply)) return true;
  if(call.stage===4) return isFarewellReply(reply);
  if(callerIntent(reply)) return true;
  if(index===null) return call.stage===3&&call.trial&&Object.keys(trialFields(reply)).length>0;
  const fields=trialFields(reply,index);
  return Boolean(fields[trialKeys[index]]||(fields.section&&fields.section!==call.trial?.section));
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
  const fullReply=()=>[prefix,...segments.map(segment=>segment?.text)].filter(Boolean).join(' ').trim();
  const hasFinalSpeech=()=>segments.some(segment=>segment?.final&&segment.text);
  const allFinal=()=>segments.length>0&&segments.every(segment=>segment?.final);
  let pauseTimer;
  let speaking=false;
  let failed=false;
  let discarded=false;
  function waitForPause(){
    clearTimeout(pauseTimer);
    const transcript=fullReply();
    if(!hasFinalSpeech()||speaking||!allFinal()) return;
    const complete=voiceReplyReady(call.trialQuestion,transcript);
    pauseTimer=setTimeout(()=>{
      reply.value=transcript;
      status.textContent=complete?'Можно дополнить ответ…':'Продолжайте ответ…';
      pauseTimer=setTimeout(()=>recognizer.stop(),complete?650:1400);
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
      segments[i]={text:event.results[i][0].transcript.trim(),final:event.results[i].isFinal};
    }
    segments.length=event.results.length;
    clearTimeout(pauseTimer);
    if(!event.results[event.results.length-1]?.isFinal) return;
    speaking=false;
    waitForPause();
  };
  recognizer.onerror=event=>{
    if(event.error==='no-speech'&&hasFinalSpeech()) return;
    failed=true;
    discarded=event.error==='aborted';
    if(!discarded) status.textContent=failures[event.error]||'Ошибка голосового ввода: '+event.error+'. Можно ввести реплику текстом.';
  };
  function reset(){
    clearTimeout(pauseTimer);
    if(listening===recognizer) listening=null;
    button.disabled=false;
  }
  recognizer.onend=()=>{
    const transcript=fullReply();
    reset();
    if(discarded||!modal.open||!reply.isConnected) return;
    if(failed){
      if(transcript) reply.value=transcript;
      return;
    }
    if(hasFinalSpeech()&&allFinal()){
      reply.value=transcript;
      status.textContent='';
      submittingVoice=true;
      try{
        reply.form.requestSubmit();
      }finally{
        submittingVoice=false;
      }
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
function storeCallHandoff(finished) {
  const {phone,section,trial,task,slotVoice,requestKind='staff'}=finished;
  const matches=leadsSorted().filter(lead=>lead.status!=='rejected'&&phoneDigits(lead.phone)===phoneDigits(phone));
  let lead=section?matches.find(item=>item.section===section)||matches.find(item=>item.section==='Не уточнена'):matches[0];
  if(!lead){
    const createdAt=Date.now();
    lead={id:uid(),name:'Абонент',phone,section:section||'Не уточнена',status:finished.leadStatus||'new',follow:'',note:'',source:'voice',createdAt,created:today(createdAt)};
    data.leads.unshift(lead);
  }
  if(section&&lead.section==='Не уточнена') lead.section=section;
  if(!lead.experience&&trial?.experience){
    const kind=experienceKind(trial.experience,true);
    if(kind) lead.experience=kind;
  }
  const request={id:uid(),kind:requestKind,at:Date.now(),summary:task,section:section||'',
    age:trial?.age,experience:trial?.experience,preference:trial?.preference,slot:slotVoice||null};
  const pending=lead.voiceRequests??=[];
  const same=pending.findIndex(item=>item.kind===request.kind&&item.section===request.section);
  if(same<0) pending.push(request);
  else pending[same]=request;
  addLeadEvent(lead,'Голосовой помощник передал звонок',task);
  return lead.id;
}
function finishCall(finished) {
  return updateLeadData(()=>{
    if(finished.saved) return;
    refreshLeadData();
    finished.saved=true;
    clearCallback(finished.phone);
    if(finished.result==='Просьба больше не звонить'){
      data.optOut??=[];
      const number=phoneDigits(finished.phone);
      if(!data.optOut.includes(number)) data.optOut.push(number);
    }
    if(finished.retry) queueNumber(finished.phone,shift(today(),1),0,'По просьбе абонента');
    const passed=finished.result==='Передано администратору';
    const leadId=passed?storeCallHandoff(finished):'';
    const next=passed?finished.task:finished.retry?'Перезвонить '+displayDay(shift(today(),1)):'';
    recordCall(finished.phone,finished.direction,finished.result,finished.lines,next,leadId);
    save('Итог звонка сохранён');
  });
}
function advanceCall(values){
  const {answer}=values;
  if(call.stage===4) return finishCall(call);
  if(answer==='noanswer'){
    listening?.abort();
    stopBotVoice(); window.speechSynthesis?.cancel();
    const missed=call;
    return updateLeadData(()=>{
      if(missed.saved) return;
      refreshLeadData();
      missed.saved=true;
      const prior=callQueue().find(item=>phoneDigits(item.phone)===phoneDigits(missed.phone));
      clearCallback(missed.phone);
      let leadId='';
      const task=prior?.attempts?'Два недозвона. Администратору нужно проверить контакт и решить, как связаться.':'';
      if(task) leadId=storeCallHandoff({...missed,task,leadStatus:'missed'});
      else queueNumber(missed.phone,shift(today(),1),1);
      recordCall(missed.phone,missed.direction,task?'Нет ответа · передано администратору':'Нет ответа · повтор завтра',['Абонент не ответил.'],task,leadId);
      save('Недозвон сохранён');
    });
  }
  if(answer==='optout') return closeCall('Просьба больше не звонить','Хорошо, уберу номер из очереди перезвонов. Спасибо, до свидания!');
  if(answer==='refuseHandoff') return closeCall('Отказ от передачи номера','Спасибо, что сообщили. Хорошего дня!');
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
      const resumeTrial=call.addressQuestion&&call.trial;
      call.addressQuestion=false;
      call.requestKind='';
      call.task='';
      if(resumeTrial) return nextTrialQuestion();
      call.trial=null;
      call.slotLabel='';
      call.slotVoice=null;
      call.section='';
      call.stage=1;
      return openStage(['Хорошо, продолжим. Чем могу помочь?','Конечно, давайте продолжим. Что хотите уточнить?'],
        [['trial','Хочу подобрать пробное'],['price','Хочу узнать цену'],['staff','Хочу поговорить с администратором']]);
    }
    call.stage=1;
    return openStage(['Чем могу помочь? Хотите подобрать пробное занятие, узнать стоимость или поговорить с администратором?','Подскажите, вас интересует пробная тренировка, цены или помощь администратора?'],
      [['trial','Хочу подобрать пробное'],['price','Хочу узнать цену'],['staff','Хочу поговорить с администратором']]);
  }
  if(answer==='address'){
    call.addressQuestion=true;
    call.requestKind='address';
    call.section=call.trial?.section;
    call.slotLabel='';
    call.slotVoice=null;
    const details=call.trial?[call.section,call.trial.age&&'Возраст: '+call.trial.age,call.trial.experience,call.trial.preference].filter(Boolean).join(' · '):'';
    call.task='Уточнить адрес клуба и связаться с абонентом.'+(details?' Подбор: '+details+'.':'');
    call.stage=3;
    return openStage(['Могу передать администратору ваш номер. Вам подходит?'],
      [['handoff','Да, передайте вопрос'],['resume','Продолжим']]);
  }
  if(answer==='price'||answer==='staff'){
    call.stage=3;
    call.slotLabel='';
    call.slotVoice=null;
    call.requestKind=answer;
    call.task=answer==='price'?'Уточнить стоимость у администратора и связаться с абонентом.':(call.task||'Абонент просит поговорить с администратором.');
    return openStage([answer==='price'?'Стоимость уточнит администратор. Можно передать ему ваш номер для ответа?':'Могу передать администратору ваш номер. Вам подходит?'],
      [['handoff','Да, передайте номер'],['finish','Нет, спасибо']]);
  }
  if(answer==='catalog') return listTrainingDirections();
  if(answer==='trial'){
    call.stage=2;
    call.trial=trialFields(values.reply||'');
    return nextTrialQuestion();
  }
  if(answer==='pick'){
    call.section=values.section;
    call.requestKind='trial';
    refreshLeadData();
    const age=Number(values.age);
    const date=today();
    const day=weekDay(date);
    const now=Date.now();
    const slots=data.sessions.filter(s=>{
      return s.section===call.section && sessionFitsAge(s,age)===true &&
        (values.boundary ? matchesRequestedTime(s.time,values.boundary) :
          values.time==='any'||(values.time==='evening'?s.time>='17:00':s.time<'17:00'));
    }).map(s=>{
      const offset=(s.day-day+7)%7;
      return {...s,date:shift(date,!offset&&slotStarted(date,s.time,now)?7:offset)};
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
  "chatterbox-preview": "voice/preview-fitnessplus.wav",
  "retry:unclear": "voice/retry-unclear.wav",
  "Здравствуйте! Я голосовой помощник клуба «FitnessPlus». Удобно сейчас говорить?": "voice/greeting-1.wav",
  "Добрый день! Это голосовой помощник клуба «FitnessPlus». Вам удобно уделить минуту?": "voice/greeting-2.wav",
  "Здравствуйте! Я голосовой помощник клуба «FitnessPlus». Перезваниваю по вашему обращению. Удобно говорить?": "voice/greeting-3.wav",
  "Добрый день! Это голосовой помощник клуба «FitnessPlus». Вы обращались к нам. Сейчас удобно поговорить?": "voice/greeting-4.wav",
  "Какая секция вас интересует?": "voice/clip-008.mp3",
  "Какое направление хотите попробовать?": "voice/clip-009.mp3",
  "Сколько лет участнику?": "voice/clip-010.mp3",
  "Подскажите возраст того, кто будет заниматься.": "voice/clip-011.mp3",
  "Участник уже занимался единоборствами или придёт впервые?": "voice/clip-012.mp3",
  "Есть ли у участника опыт занятий?": "voice/clip-013.mp3",
  "Когда удобнее заниматься: днём, вечером или в любое время?": "voice/trial-time-question.wav",
  "В какое время вам удобнее прийти?": "voice/clip-015.mp3",
  "Хорошо, уберу номер из очереди перезвонов. Спасибо, до свидания!": "voice/clip-030.mp3",
  "Спасибо, что сообщили. Хорошего дня!": "voice/clip-031.mp3",
  "Удобно, если мы перезвоним завтра?": "voice/clip-032.mp3",
  "Давайте перенесём разговор на завтра. Подходит?": "voice/clip-033.mp3",
  "Договорились, перезвоним завтра. Спасибо, до свидания!": "voice/clip-034.mp3",
  "Хорошо, продолжим. Чем могу помочь?": "voice/clip-035.mp3",
  "Конечно, давайте продолжим. Что хотите уточнить?": "voice/clip-036.mp3",
  "Чем могу помочь? Хотите подобрать пробное занятие, узнать стоимость или поговорить с администратором?": "voice/clip-037.mp3",
  "Подскажите, вас интересует пробная тренировка, цены или помощь администратора?": "voice/clip-038.mp3",
  "Стоимость уточнит администратор. Можно передать ему ваш номер для ответа?": "voice/clip-041.mp3",
  "Могу передать администратору ваш номер. Вам подходит?": "voice/clip-042.mp3",
  "По выбранным параметрам в расписании группы нет. Администратор может уточнить варианты. Передать запрос?": "voice/clip-044.mp3",
  "Спасибо! Передам вашу просьбу администратору. До свидания!": "voice/clip-045.mp3",
  "Сейчас в расписании нет тренировок. Могу передать вопрос администратору.": "voice/catalog-empty.wav",
  "catalog:intro": "voice/catalog-intro.wav",
  "catalog:choose": "voice/catalog-choose.wav",
  "catalog:list:boxing": "voice/catalog-list-boxing.wav",
  "catalog:list:grappling": "voice/catalog-list-grappling.wav",
  "catalog:list:sambo": "voice/catalog-list-sambo.wav",
  "catalog:list:sanda": "voice/catalog-list-sanda.wav",
  "catalog:list:boxing-grappling": "voice/catalog-list-boxing-grappling.wav",
  "catalog:list:boxing-sambo": "voice/catalog-list-boxing-sambo.wav",
  "catalog:list:boxing-sanda": "voice/catalog-list-boxing-sanda.wav",
  "catalog:list:grappling-sambo": "voice/catalog-list-grappling-sambo.wav",
  "catalog:list:grappling-sanda": "voice/catalog-list-grappling-sanda.wav",
  "catalog:list:sambo-sanda": "voice/catalog-list-sambo-sanda.wav",
  "catalog:list:boxing-grappling-sambo": "voice/catalog-list-boxing-grappling-sambo.wav",
  "catalog:list:boxing-grappling-sanda": "voice/catalog-list-boxing-grappling-sanda.wav",
  "catalog:list:boxing-sambo-sanda": "voice/catalog-list-boxing-sambo-sanda.wav",
  "catalog:list:grappling-sambo-sanda": "voice/catalog-list-grappling-sambo-sanda.wav",
  "catalog:list:boxing-grappling-sambo-sanda": "voice/catalog-list-boxing-grappling-sambo-sanda.wav",
  "catalog:custom": "voice/catalog-custom.wav",
  "catalog:custom-only": "voice/catalog-custom-only.wav",
  "catalog:freestyle": "voice/catalog-freestyle.wav",
  "catalog:greco-roman": "voice/catalog-greco-roman.wav",
  "catalog:grappling": "voice/catalog-grappling.wav",
  "catalog:judo": "voice/catalog-judo.wav",
  "catalog:boxing": "voice/catalog-boxing.wav",
  "catalog:sambo": "voice/catalog-sambo.wav",
  "catalog:sanda": "voice/catalog-sanda.wav",
  "schedule-offer": "voice/schedule-offer.wav",
  "schedule-confirm": "voice/schedule-confirm.wav"
};
let botAudio;
function stopBotVoice(){
  if(!botAudio) return;
  botAudio.pause();
  botAudio.onended=null;
  botAudio.onerror=null;
  botAudio=null;
}
const sectionVoice = new Map([
  ['Вольная борьба','freestyle'],['Греко-римская борьба','greco-roman'],
  ['Грэпплинг','grappling'],['Дзюдо','judo'],['Бокс','boxing'],
  ['Самбо','sambo'],['Саньда','sanda']
]);
function listTrainingDirections(){
  const sections=[...new Set(data.sessions.map(session=>session.section.trim()).filter(Boolean))]
    .sort((a,b)=>a.localeCompare(b,'ru'));
  if(!sections.length){
    call.stage=3;
    call.slotLabel='';
    call.slotVoice=null;
    call.task='Уточнить у администратора доступные тренировки и связаться с абонентом.';
    return openStage(['Сейчас в расписании нет тренировок. Могу передать вопрос администратору.'],
      [['handoff','Да, передайте'],['finish','Нет, спасибо']]);
  }
  const names=new Intl.ListFormat('ru').format(sections);
  const phrase='Сейчас в расписании есть такие тренировки: '+names+'. Какое направление вас интересует?';
  const recorded=sections.map(section=>sectionVoice.get(section)).filter(Boolean);
  const completeCatalog='catalog:list:'+recorded.join('-');
  let keys;
  if(recorded.length===sections.length&&Object.hasOwn(botVoiceClips,completeCatalog)){
    keys=[completeCatalog];
  }else{
    keys=recorded.length?['catalog:intro',...recorded.map(name=>'catalog:'+name)]:['catalog:custom-only'];
    if(recorded.length&&recorded.length<sections.length) keys.push('catalog:custom');
    keys.push('catalog:choose');
  }
  call.catalog={phrase,keys};
  call.stage=2;
  call.trial??={};
  return askTrial(0,phrase);
}
const slotVoiceClips = Object.fromEntries([
  'offer-start','confirm-start','offer-end','confirm-end','time',
  'hour-1','hour-2','hour-5','minute-1','minute-2','minute-5','number-female-1','number-female-2',
  ...[...Array.from({length:20},(_,i)=>i+1),30].map(day=>'day-'+day),
  ...Array.from({length:12},(_,i)=>'month-'+(i+1)),
  ...[...Array.from({length:21},(_,i)=>i),30,40,50].map(n=>'number-'+n)
].map(key=>['slot:'+key,'voice/slot-'+key+'.wav']));
function spokenNumber(n,feminine=false){
  if(feminine&&[1,2].includes(n%10)&&!(n>=11&&n<=12)){
    const unit='slot:number-female-'+n%10;
    return n<10?[unit]:['slot:number-'+(n-n%10),unit];
  }
  if(n<=20||n%10===0) return ['slot:number-'+n];
  return ['slot:number-'+(n-n%10),'slot:number-'+n%10];
}
function numberEnding(n){
  return n%100>=11&&n%100<=14?5:n%10===1?1:n%10>=2&&n%10<=4?2:5;
}
function slotSpeech({section,date,time},kind){
  const [,month,day]=date.split('-').map(Number);
  const [hour,minute]=time.split(':').map(Number);
  const keys=['slot:'+kind+'-start'];
  if(sectionVoice.has(section)) keys.push('catalog:'+sectionVoice.get(section));
  if(day>20&&day!==30){
    keys.push('slot:number-'+(day>30?30:20),'slot:day-'+(day%10));
  }else keys.push('slot:day-'+day);
  keys.push('slot:month-'+month,'slot:time',...spokenNumber(hour),'slot:hour-'+numberEnding(hour));
  if(minute) keys.push(...spokenNumber(minute,true),'slot:minute-'+numberEnding(minute));
  keys.push('slot:'+kind+'-end');
  return keys;
}
function botVoiceKeys(phrase){
  if(call?.catalog?.phrase===phrase) return [...call.catalog.keys];
  if(Object.hasOwn(botVoiceClips,phrase)) return [phrase];
  const offer=phrase.startsWith('По расписанию подходит ');
  const confirmation=phrase.startsWith('Передам администратору запрос на пробное: ');
  if(offer||confirmation){
    const kind=offer?'offer':'confirm';
    return call?.slotVoice?slotSpeech(call.slotVoice,kind):['schedule-'+kind];
  }
  return [];
}
function speakBot(phrase=call?.phrase,status=$('#playback-status'),{askAgain=false,afterPlayback}={}){
  if(!phrase) return;
  if(status) status.textContent='';
  window.speechSynthesis?.cancel();
  const keys=botVoiceKeys(phrase);
  stopBotVoice();
  listening?.abort();
  if(!keys.length||keys.some(key=>!(botVoiceClips[key]||slotVoiceClips[key]))){
    if(status) status.textContent='Реплика доступна в тексте.';
    return;
  }
  if(askAgain) keys.unshift('retry:unclear');
  const player=new Audio();
  botAudio=player;
  function playbackFailed(){
    if(botAudio!==player) return;
    stopBotVoice();
    if(status) status.textContent='Озвучка не запустилась. Нажмите «Повторить».';
  }
  function playNext(){
    if(botAudio!==player) return;
    const key=keys.shift();
    if(!key){
      botAudio=null;
      afterPlayback?.();
      return;
    }
    player.src=(botVoiceClips[key]||slotVoiceClips[key])+'?v=fitnessplus-catalog-20261208';
    player.play().catch(playbackFailed);
  }
  player.onended=playNext;
  player.onerror=playbackFailed;
  playNext();
}
function handleCallAction(action,id){
  if(action==='listen') listenToCaller();
  if(action==='noanswer') advanceCall({answer:'noanswer'});
  if(action==='resume-call'&&call.addressQuestion){
    appendReply(call.phrase,'Продолжим без передачи номера.');
    advanceCall({answer:'resume'});
  }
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

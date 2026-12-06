const chatApi = 'https://kjtkhnykjzbyfiftwcqv.supabase.co/functions/v1/chat-leads/inbox';
let chatKey = '', chatRows = [], chatOffset = 0, chatMore = false, chatError = '', chatRequest = 0;
let chatRefreshTimer;
function resetChatInbox() {
  clearTimeout(chatRefreshTimer);
  chatRequest++;
  chatKey=''; chatRows=[]; chatOffset=0; chatMore=false; chatError='';
}
function renderChatInbox() {
  let body;
  if (!chatKey) {
    body='<form id="chat-access" class="toolbar"><label>Ключ менеджера <input type="password" name="token" autocomplete="off" required></label><button class="btn" type="submit">Открыть заявки</button></form><label>Или загрузите файл с ключом <input id="chat-key-file" type="file" accept=".txt,text/plain"></label>';
  } else {
    const rows=chatRows.map(row=>[e(new Date(row.created).toLocaleString('ru-RU')),e(row.name || row.topic),e(row.details),e(row.phone),
      btn('Открыть заявку','chat-open:'+row.id)+' '+(row.handled?'Обработана':btn('Отметить обработанной','chat-handled:'+row.id))]);
    body='<div class="toolbar">'+btn('Обновить','chat-refresh')+btn('Закрыть доступ','chat-lock')+'</div>'+
      (chatRows.length || !chatError?listTable(['Дата','Тема','Запрос клиента','Телефон','Статус'],rows,'Заявок из чат-бота пока нет.'):'')+
      '<div class="toolbar">'+(chatOffset?btn('Назад','chat-prev'):'')+(chatMore?btn('Дальше','chat-next'):'')+'</div>';
  }
  return heading('Заявки из чат-бота','Обращения посетителей сайта')+'<section class="panel">'+body+'<p role="status">'+e(chatError)+'</p></section>';
}
function openChatLead(id) {
  const row=chatRows.find(item=>item.id===id);
  if(!row)return;
  const labels={service:'Услуга',trainee:'Кто будет заниматься',age:'Возраст',model:'Модель кондиционера',room:'Помещение',preferredTime:'Удобное время'};
  const fields=Object.entries(labels).filter(([field])=>row.fields?.[field]).map(([field,label])=>
    '<p><b>'+e(label)+'</b><br>'+e(row.fields[field])+'</p>').join('');
  let source='';
  try {
    const url=new URL(row.source_page);
    if(['https:','http:'].includes(url.protocol))source='<p><b>Страница обращения</b><br><a href="'+e(url.href)+'" target="_blank" rel="noopener noreferrer">'+e(row.source_title || url.href)+'</a></p>';
  } catch {}
  const history=(row.transcript || []).map(item=>'<li><b>'+e(item.role==='user'?'Клиент':'Бот')+'</b><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+e(item.content)+'</p></li>').join('');
  show('Заявка из чат-бота','<div class="lead-profile-grid"><section><h3>Запрос клиента</h3><p style="white-space:pre-wrap">'+e(row.details)+'</p>'+
    '<p><b>Имя</b><br>'+e(row.name || 'Не указано')+'</p><p><b>Телефон</b><br>'+e(row.phone)+'</p>'+fields+source+
    '</section><section><h3>Переписка</h3>'+(history?'<ol style="padding-left:20px">'+history+'</ol>':'<p>Переписка для этой заявки не сохранялась.</p>')+
    '</section></div><div class="dialog-actions">'+btn('Закрыть','close')+'</div>',()=>modal.close(),'lead-profile');
}
async function loadChatInbox(offset=0, handledId=null) {
  clearTimeout(chatRefreshTimer);
  if (!/^[A-Za-z0-9_-]{43}$/.test(chatKey)) {
    resetChatInbox();
    chatError='Выберите файл «Ключ менеджера BLACK core.txt» или вставьте сам ключ из него.';
    render();
    return;
  }
  const requestId=++chatRequest;
  const token=chatKey;
  const get=async(payload)=>{
    const request=()=>fetch(chatApi,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...payload,token}),credentials:'omit',signal:AbortSignal.timeout(20000)});
    let res;
    try { res=await request(); }
    catch {
      if(requestId!==chatRequest)throw new Error('cancelled');
      res=await request();
    }
    if(res.status===401) throw new Error('Проверьте ключ менеджера.');
    if(!res.ok) throw new Error('Сервис заявок временно недоступен. Повторите обновление списка.');
    return res.json();
  };
  chatError='Загрузка…';
  render();
  try {
    if(handledId)await get({action:'handled',id:handledId});
    const pageData=await get({action:'list',offset});
    if(requestId!==chatRequest)return;
    if(!Array.isArray(pageData.items))throw new Error('Сервис вернул некорректный ответ. Повторите обновление списка.');
    chatRows=pageData.items; chatOffset=offset; chatMore=pageData.more; chatError='';
  } catch(error) {
    if(requestId!==chatRequest)return;
    if(error.message==='Проверьте ключ менеджера.')resetChatInbox();
    chatError=['TypeError','TimeoutError','AbortError'].includes(error.name)?'Соединение с сервисом заявок прервалось. Повторная загрузка произойдёт автоматически.':error.message;
  }
  if(currentUser && page==='chat')render();
  if(chatKey)chatRefreshTimer=setTimeout(()=>{
    if(currentUser && page==='chat' && !document.hidden)loadChatInbox(chatOffset);
  },30000);
}
document.addEventListener('submit',event=>{
  if(event.target.id!=='chat-access' || !currentUser)return;
  event.preventDefault();
  chatKey=event.target.elements.token.value.trim();
  loadChatInbox();
});
document.addEventListener('click',event=>{
  const action=event.target.closest('button[data-action]')?.dataset.action;
  if(!currentUser || !action)return;
  if(action==='chat-refresh')loadChatInbox(chatOffset);
  if(action.startsWith('chat-open:'))openChatLead(action.slice(10));
  if(action==='chat-next')loadChatInbox(chatOffset+50);
  if(action==='chat-prev')loadChatInbox(Math.max(0,chatOffset-50));
  if(action.startsWith('chat-handled:'))loadChatInbox(chatOffset,action.slice(13));
  if(action==='chat-lock'){resetChatInbox();render()}
});

document.addEventListener('change', async event=>{
  if(event.target.id!=='chat-key-file' || !currentUser)return;
  const file=event.target.files?.[0];
  if(!file || file.size>1024)return;
  chatKey=(await file.text()).trim();
  loadChatInbox();
});

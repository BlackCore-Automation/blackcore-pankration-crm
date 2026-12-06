const chatApi = 'https://blackcore-chat-leads-maks.apthare8192.chatgpt.site/api/leads';
let chatKey = '', chatRows = [], chatOffset = 0, chatMore = false, chatError = '', chatRequest = 0;
function resetChatInbox() {
  chatRequest++;
  chatKey=''; chatRows=[]; chatOffset=0; chatMore=false; chatError='';
}
function renderChatInbox() {
  let body;
  if (!chatKey) {
    body='<form id="chat-access" class="toolbar"><label>Ключ менеджера <input type="password" name="token" autocomplete="off" required></label><button class="btn" type="submit">Открыть заявки</button></form><label>Или загрузите файл с ключом <input id="chat-key-file" type="file" accept=".txt,text/plain"></label>';
  } else {
    const rows=chatRows.map(row=>[e(new Date(row.created).toLocaleString('ru-RU')),e(row.topic),e(row.details),e(row.phone),row.handled?'Обработана':btn('Отметить обработанной','chat-handled:'+row.id)]);
    body='<div class="toolbar">'+btn('Обновить','chat-refresh')+btn('Закрыть доступ','chat-lock')+'</div>'+
      (chatError?'':listTable(['Дата','Тема','Запрос клиента','Телефон','Статус'],rows,'Заявок из чат-бота пока нет.'))+
      '<div class="toolbar">'+(chatOffset?btn('Назад','chat-prev'):'')+(chatMore?btn('Дальше','chat-next'):'')+'</div>';
  }
  return heading('Заявки из чат-бота','Обращения посетителей сайта')+'<section class="panel">'+body+'<p role="status">'+e(chatError)+'</p></section>';
}
async function loadChatInbox(offset=0, handledId=null) {
  const requestId=++chatRequest;
  const headers={Authorization:'Bearer '+chatKey};
  const get=async(url,method)=>{
    const res=await fetch(url,{headers,method,cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(res.status===401) throw new Error('Проверьте ключ менеджера.');
    if(!res.ok) throw new Error('Приёмник временно недоступен. Попробуйте обновить список.');
    return res.json();
  };
  chatError='Загрузка…';
  render();
  try {
    if(handledId)await get(chatApi+'?id='+encodeURIComponent(handledId),'PATCH');
    const pageData=await get(chatApi+'?offset='+offset,'GET');
    if(requestId!==chatRequest)return;
    chatRows=pageData.items; chatOffset=offset; chatMore=pageData.more; chatError='';
  } catch(error) {
    if(requestId!==chatRequest)return;
    if(error.message==='Проверьте ключ менеджера.')resetChatInbox();
    chatError=error.message==='Проверьте ключ менеджера.'?error.message:'Не удалось загрузить заявки. Проверьте соединение и повторите попытку.';
  }
  if(currentUser && page==='chat')render();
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
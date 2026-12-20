'use strict';
const $=s=>document.querySelector(s), app=$('#app');
const room=new URLSearchParams(location.search).get('room');
const mode=location.pathname.slice(1);
let loop, toastTimer, clockLoop, doc, rev, base, live, run, key, rehearsal=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(id,text,cls='',tip=text)=>`<button id="${id}" class="${cls}" title="${esc(tip)}">${text}</button>`;
const on=(id,fn)=>{const el=document.getElementById(id);if(el)el.onclick=fn};
const brand='<span class="brand">ClassPilot</span>';
function notify(s){const n=$('#notice');n.textContent=s;n.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.hidden=true,4200)}
window.addEventListener('unhandledrejection',e=>notify(e.reason.message||'No se pudo completar la acción'));
async function api(path,body){
 const res=await fetch('/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(res.status===401){login();throw Error('Iniciá sesión para continuar')}
 if(!res.ok)throw Error((await res.json()).error||'Error de conexión');
 return res.json()
}
function download(name,data,type='application/json'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function csv(name,rows){
 const field=v=>'"'+String(v).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"';
 download(name,'\ufeff'+rows.map(r=>r.map(field).join(',')).join('\r\n'),'text/csv')
}
async function copy(text){try{await navigator.clipboard.writeText(text);notify('Copiado')}catch{prompt('Copiá este texto',text)}}
function stop(){clearInterval(loop);clearInterval(clockLoop);document.onkeydown=null}
function login(){
 if(document.querySelector(".login"))return;
 stop();app.innerHTML=`<div class="wrap"><form class="login panel stack">${brand}<h2>Espacio docente</h2><label>Clave de administración<input type="password" autocomplete="current-password" required></label><button class="primary">Ingresar</button></form></div>`;
 $('form').onsubmit=async e=>{e.preventDefault();await api('login',{password:$('input').value});start()}
}
const blank=()=>({id:'s'+Math.random().toString(36).slice(2),title:'Nueva diapositiva',minutes:3});
async function create(d){
 const r=await api('courses',{doc:d});location.href='/?room='+r.id+'&edit=1'
}
async function start(){
 stop();
 const data=await api('courses');base=data.base||location.origin;
 if(room){
  ({doc,rev}=await api('doc/'+room));
  if(new URLSearchParams(location.search).has('edit'))return edit();
  return teach()
 }
 app.innerHTML=`<header>${brand}<span class="grow">Espacio docente</span>${btn('logout','Salir')}</header>
 <div class="wrap stack home"><h1>Mis clases</h1><div class="row">${btn('new','＋ Nueva clase','primary')}${btn('import','Importar JSON')}<input type="file" hidden id="file" accept=".json"></div>
 <p class="muted">Cada clase tiene una sala y un QR propios. Duplicala para otro grupo.</p>
 <div class="grid">${data.courses.map(x=>`<section class="panel stack"><span class="kicker">Clase</span><h2>${esc(x.title)}</h2><div class="row"><a class="button primary" href="/?room=${x.id}">Dictar</a><a class="button" href="/?room=${x.id}&edit=1">Editar</a>${btn('dup'+x.id,'Duplicar')}${btn('exp'+x.id,'Exportar')}</div></section>`).join('')}</div></div>`;
 on('logout',async()=>{await api('logout',{});login()});
 on('new',()=>create({title:'Mi clase',slides:[blank()]}));
 on('import',()=>$('#file').click());
 $('#file').onchange=async e=>{if(e.target.files.length)await create(JSON.parse(await e.target.files[0].text()))};
 for(const x of data.courses){
  on('dup'+x.id,async()=>{const {doc:d}=await api('doc/'+x.id);d.title+=' · Copia';await create(d)});
  on('exp'+x.id,async()=>download('clase-privada.json',JSON.stringify((await api('doc/'+x.id)).doc,null,2)))
 }
}
function edit(){
 let i=0,dirty=false;
 const fields={title:'Título',minutes:'Minutos',body:'Texto para proyectar',notes:'Notas privadas · un paso por línea, por ejemplo [DECÍ] o [PREGUNTÁ]',copy:'Texto para copiar durante la clase',extra:'Actividad opcional si sobra tiempo',short:'Qué abreviar si falta tiempo',question:'Pregunta de encuesta (opcional)',options:'Opciones de respuesta · una por línea',answer:'Explicación privada de la respuesta'};
 function draw(){
 const s=doc.slides[i];
 app.innerHTML=`<header>${brand}<a class="button" href="/">Mis clases</a><span class="grow">Editor</span>${btn('save','Guardar y abrir','primary')}</header><div class="wrap narrow stack"><label>Nombre de la clase<input id="title" value="${esc(doc.title)}"></label>
 <div class="row sticky"><select class="grow">${doc.slides.map((v,j)=>`<option value="${j}" ${i===j?'selected':''}>${j+1} · ${esc(v.title)}</option>`).join('')}</select>${btn('up','↑','','Mover antes')}${btn('down','↓','','Mover después')}${btn('add','＋ Agregar')}${btn('delete','Eliminar','danger')}</div>
 <div class="panel stack">${Object.entries(fields).map(([k,l])=>`<label>${l}<textarea data-key="${k}" rows="${k==='notes'?6:2}">${esc(k==='options'?s.options?.join('\n'):s[k])}</textarea></label>`).join('')}
 <label>Imagen de diapositiva (reemplaza el título y texto en pantalla)<input type="file" id="img" accept="image/png,image/jpeg,image/webp"></label>${s.image?`<img class="qr" src="${esc(s.image)}" alt="Vista previa">${btn('remove','Quitar imagen')}`:''}</div></div>`;
 $('#title').oninput=e=>{doc.title=e.target.value;dirty=true};
 $('select').onchange=e=>{i=Number(e.target.value);draw()};
 document.querySelectorAll('[data-key]').forEach(el=>el.oninput=()=>{
  let k=el.dataset.key,v=el.value;dirty=true;
  if(!v.trim())delete s[k];else s[k]=k==='minutes'?Number(v):k==='options'?v.split('\n').map(t=>t.trim()).filter(Boolean):v
 });
 function move(n){if(doc.slides[i+n]){doc.slides.splice(i,1);doc.slides.splice(i+=n,0,s);dirty=true;draw()}}
 on('up',()=>move(-1));on('down',()=>move(1));
 on('add',()=>{doc.slides.splice(++i,0,blank());dirty=true;draw()});
 on('delete',()=>{if(doc.slides.length>1&&confirm('¿Eliminar esta diapositiva?')){doc.slides.splice(i,1);i=Math.max(0,i-1);dirty=true;draw()}});
 $('#img').onchange=e=>{const reader=new FileReader();reader.onload=()=>{s.image=reader.result;dirty=true;draw()};if(e.target.files[0])reader.readAsDataURL(e.target.files[0])};
 on('remove',()=>{delete s.image;dirty=true;draw()});
 on('save',async()=>{await api('control/'+room,{action:'save',rev,doc});dirty=false;location.href='/?room='+room});
 }
 window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}};draw()
}
function slide(s){return s.image?`<section class="slide picture"><img src="${esc(s.image)}" alt="${esc(s.title)}"></section>`:`<section class="slide"><h2>${esc(s.title)}</h2><p>${esc(s.body)}</p></section>`}
function bars(x){return x.options.map((o,i)=>{
 const pct=x.total?Math.round(x.counts[i]*100/x.total):0;
 return `<div class="bar"><div class="row"><b class="grow">${esc(o)}</b>${x.counts[i]} · ${pct}%</div><progress max="100" value="${pct}"></progress></div>`
}).join('')}
const mm=t=>{const n=Math.floor(Math.abs(t)/1000);return (t<0?'−':'')+String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};
const time=t=>new Date(t).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const full=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
const qr=()=>`<img class="qr" alt="QR para votar" src="/api/qr/${room}">`;
async function audience(){
 let last='',busy=false,offset=0,seen='';
 async function update(){
  if(busy)return;busy=true;
  try{
   const x=await api(mode+'/'+room+seen);
   if(x.unchanged)return;
   seen=mode==='screen'&&x.view==='slide'?'?seen='+x.rev+'-'+x.slide:'';
   offset=Date.now()-x.now;
   const fingerprint=JSON.stringify({...x,now:0});
   if(last===fingerprint)return;last=fingerprint;
   clearInterval(clockLoop);
   if(mode==='screen'&&x.view==='slide'){app.innerHTML='<div class="project">'+slide(x.content)+'</div>';return}
   if(mode==='screen'&&x.view==='break'){
    app.innerHTML=`<div class="project"><div class="slide"><h2>${esc(x.message)}</h2><b class="big"></b><p></p></div></div>`;
    const tick=()=>{const n=x.until?Math.max(0,x.until-Date.now()+offset):x.remaining;$('.big').textContent=mm(n);$('p').textContent=!n?'¡Volvemos!':x.until?'Regresamos a las '+time(x.until+offset):'Temporizador en pausa'};
    tick();clockLoop=setInterval(tick,250);return
   }
   const screen=mode==='screen';
   app.innerHTML=`<div class="center ${screen?'project':''}"><section class="stack ${screen?'poll':'ballot panel'}">${brand}
   <h2>${esc(x.question||'Esperando la próxima encuesta')}</h2>
   ${x.phase==='results'?bars(x):screen?`<div class="row"><div class="stack grow">${(x.options||[]).map((o,i)=>'<p>'+(i+1)+'. '+esc(o)+'</p>').join('')}</div>${qr()}</div>`:x.phase==='open'&&!x.voted?x.options.map((o,i)=>btn('opt'+i,esc(o))).join(''):''}
   <p class="muted">${x.phase==='idle'?'Esta pantalla se actualiza sola.':x.phase==='closed'?'Votación cerrada':screen||x.phase==='results'?x.total+' votos':x.voted?'Voto registrado. Gracias por participar.':'Elegí una opción.'}</p></section></div>`;
   if(!screen&&x.phase==='open'&&!x.voted)x.options.forEach((_,i)=>on('opt'+i,async()=>{await api('vote/'+room,{poll:x.poll,choice:i});await update()}))
  }catch(e){notify(e.message)}finally{busy=false}
 }
 if(mode==='screen')document.onkeydown=e=>{if(e.key==='f')full()};
 await update();loop=setInterval(update,1800)
}
async function teach(){
 stop();live=await api('control/'+room);
 const slides=doc.slides,total=slides.reduce((n,s)=>n+s.minutes*60000,0);
 key='aula-'+room+'-'+rev+(rehearsal?'-test':'');
 run=JSON.parse(localStorage.getItem(key)||'null')||{i:0,times:slides.map(()=>0),done:{},since:0,start:0};
 const store=()=>localStorage.setItem(key,JSON.stringify(run));
 const elapsed=()=>run.since?Date.now()-run.since:0;
 function commit(){run.times[run.i]+=elapsed();run.since=0;store()}
 function play(){if(!run.since){run.since=Date.now();run.start ||= run.since;store()}}
 function reset(){if(confirm('¿Reiniciar el tiempo de esta diapositiva?')){commit();run.times[run.i]=0;play()}}
 let chain=Promise.resolve();
 function send(action,extra={}){
  if(rehearsal){notify('Ensayo privado. La sala sigue sin cambios.');return}
  chain=chain.catch(()=>{}).then(async()=>{
   live=await api('control/'+room,{action,rev,...extra});status()
  });
  chain.catch(e=>notify(e.message));return chain
 }
 function go(i){
  if(!slides[i]||i===run.i)return;
  commit();run.i=i;play();draw();send('slide',{index:i})
 }
 function tick(){
  if(!$('#timer'))return;
  const s=slides[run.i], spent=run.times.reduce((a,b)=>a+b,0)+elapsed();
  const delta=slides.slice(0,run.i).reduce((n,v)=>n+v.minutes*60000,0)-spent+run.times[run.i]+elapsed();
  const remaining=s.minutes*60000-run.times[run.i]-elapsed();
  const gap=delta+Math.min(remaining,0);
  $('#timer').textContent=mm(remaining);
  $('#clock').textContent=time(Date.now())+' · Clase '+mm(spent)+' / '+mm(total)+' · Restan '+mm(total-spent);
  $('#plan').textContent=run.start?'Inicio '+time(run.start)+' · Fin previsto '+time(run.start+total):'El reloj arranca al avanzar o pulsar ↑';
  $('#play').textContent=run.since?'Pausar':'Iniciar';
  const hint=$('#hint');hint.hidden=Math.abs(gap)<60000;
  hint.textContent=gap>0?'Adelanto de '+mm(gap)+' · '+(s.extra||'Pedí un ejemplo al grupo y contrastalo con el concepto actual.'):'Demora de '+mm(gap)+' · '+(s.short||'Omití la actividad opcional y pasá a la idea principal.');
  if($('#breakTime'))$('#breakTime').textContent=mm(live.until?Math.max(0,live.until-Date.now()+(live.offset||0)):live.remaining);
 }
 function status(){
  if(!$('#status'))return;
  live.offset=Date.now()-live.now;
  $('#status').textContent='Proyección · '+({poll:'Encuesta',slide:'Diapositiva '+(live.slide+1),break:'Descanso'}[live.view]);
  $('#results').innerHTML=live.poll?`<b>${esc(live.question)}</b><small>${({open:'Abierta',closed:'Cerrada',results:'Resultados visibles'})[live.phase]} · ${live.total} votos</small>${bars(live)}`:'Sin encuesta activa';
  ['closed','resultsBtn','resetVotes'].forEach(id=>$('#'+id).disabled=!live.poll)
 }
 function draw(){
 const i=run.i,s=slides[i],link=base+'/vote?room='+room;
 const list=slides.filter(v=>v.question);
 app.innerHTML=`<header>${brand}<a class="button" href="/">Clases</a>${btn('prev','←','','Anterior · Re Pág / ←')}
 <select id="jump" aria-label="Diapositiva">${slides.map((v,j)=>`<option value="${j}" ${j===i?'selected':''}>${j+1} · ${esc(v.title)}</option>`).join('')}</select>
 ${btn('next','→','','Siguiente · Av Pág / →')}${btn('play','Iniciar','','Iniciar ↑ · Pausar o continuar con Espacio')}${btn('reset','↺','','Reiniciar ↓')}<span class="time" id="timer"></span>
 ${btn('fs','⛶','','Pantalla completa · F')}</header>
 <div class="wrap stack"><div class="row"><b class="grow">${esc(doc.title)} · ${i+1}/${slides.length}</b>${btn('test',rehearsal?'Ensayo · volver a clase':'Ensayar',rehearsal?'danger':'')}
 <a class="button" href="/?room=${room}&edit=1">Editar</a>
 ${btn('project','Abrir proyección','primary')}</div>
 <div class="row"><span id="clock"></span><small class="grow" id="plan"></small><span class="kicker" id="status"></span></div>
 <div id="hint" class="hint" hidden></div>
 <div class="grid"><div class="stack">${slide(s)}
 <div class="row">${btn('show','Proyectar diapositiva')}${btn('admin','Administrar encuestas')}${btn('copyLink','Copiar enlace de voto')}</div>
 ${s.question?`<div class="panel stack"><span class="kicker">Encuesta de esta diapositiva</span><b>${esc(s.question)}</b><div class="row">${btn('openNow','Abrir votación','primary')}${btn('endNow','Cerrar')}${btn('reveal','Mostrar resultados')}</div><p>${esc(s.answer)}</p></div>`:''}
 <details id="adminBox"><summary>Encuestas y resultados</summary>
 <div class="stack"><div class="row">${qr()}<div class="stack grow"><a class="button" href="/api/qr/${room}" download="votacion.svg">Descargar QR</a><a class="button" href="${esc(link)}" target="_blank" rel="noopener">Ver como participante</a></div></div>
 ${/localhost|127\.0\.0\.1/.test(base)?'<small>Estás en modo local. Para votar desde otro dispositivo configurá PUBLIC_URL.</small>':''}
 <select id="polls" aria-label="Encuestas">${list.map(v=>`<option value="${v.id}" ${s.id===v.id?'selected':''}>${esc(v.question)}</option>`).join('')}</select>
 <div class="row">${btn('open','Abrir seleccionada','primary')}${btn('projectPoll','Proyectar encuesta activa')}</div>
 <div class="stack" id="results"></div><div class="row">${btn('closed','Cerrar')}${btn('resultsBtn','Mostrar resultados')}${btn('resetVotes','Borrar votos','danger')}${btn('votesCSV','Exportar CSV')}</div>
 </div></details>
 <details><summary>Descanso · <span id="breakTime"></span></summary><div class="stack">
 <label>Mensaje<input id="message" value="Pausa" maxlength="120"></label>
 <label>Minutos<input id="minutes" type="number" min="1" max="240" value="10"></label>
 <div class="row">${[5,10,15].map(n=>btn('b'+n,n+' min')).join('')}${btn('begin','Iniciar y proyectar','primary')}${btn('pause','Pausar')}${btn('resume','Continuar')}${btn('return','Volver a clase')}</div></div></details>
 </div><div class="stack"><section class="panel stack"><span class="kicker">Guía privada · ${s.minutes} min</span><h2>${esc(s.title)}</h2>
 ${(s.notes||'Sin notas. Podés agregarlas desde el editor.').split('\n').filter(Boolean).map((line,j)=>{
 const tag=line.match(/^\[([^\]]+)\]\s*/);
 return `<button class="note ${/PREGUNT|NADIE|ESPER/.test(tag?.[1])?'ask':/ACCIÓN|MOSTR/.test(tag?.[1])?'act':''} ${run.done[i+'-'+j]?'done':''}" data-step="${i}-${j}"><b>${esc(tag?.[1]||'DECÍ')}</b>${esc(line.slice(tag?.[0].length||0))}</button>`
 }).join('')}
 ${s.copy?'<p>'+esc(s.copy)+'</p>'+btn('copy','Copiar consigna'):''}
 ${s.extra?'<details><summary>Actividad opcional</summary><p>'+esc(s.extra)+'</p></details>':''}
 </section><p class="muted">A continuación · ${esc(slides[i+1]?.title||'Fin de la clase')}</p>
 <div class="row">${btn('csv','Exportar tiempos')}${btn('clear','Nuevo registro')}${btn('advance',i===slides.length-1?'Finalizar reloj':'Siguiente →','primary')}</div>
 <small>Compartí por Zoom solo la ventana de proyección. Av Pág / Re Pág · ↑ iniciar · ↓ reiniciar · Espacio pausar · F pantalla completa.</small>
 </div></div></div>`;
 $('#jump').onchange=e=>go(Number(e.target.value));
 on('prev',()=>go(i-1));on('next',()=>go(i+1));on('advance',()=>i===slides.length-1?commit():go(i+1));
 on('play',()=>{run.since?commit():play();tick()});on('reset',reset);on('fs',full);
 on('test',()=>{commit();rehearsal=!rehearsal;teach()});
 on('clear',()=>{if(confirm('¿Empezar un registro de tiempos nuevo?')){localStorage.removeItem(key);teach()}});
 on('copy',()=>copy(s.copy));on('copyLink',()=>copy(link));
 document.querySelectorAll('.note').forEach(el=>el.onclick=()=>{run.done[el.dataset.step]=el.classList.toggle('done');store()});
 const project=()=>rehearsal?notify('El ensayo no controla la proyección en vivo.'):window.open('/screen?room='+room,'aula'+room);
 on('project',()=>{project();if(!rehearsal&&live.view==='slide')send('slide',{index:i})});on('show',()=>send('slide',{index:i}));
 on('admin',()=>{$('#adminBox').open=true;$('#adminBox').scrollIntoView({behavior:'smooth'})});
 on('projectPoll',()=>{if(rehearsal)return;project();send('view',{view:'poll'})});
 on('open',()=>$('#polls').value&&send('open',{poll:$('#polls').value}));
 on('openNow',()=>send('open',{poll:s.id}));
 for(const [id,action] of Object.entries({endNow:'closed',reveal:'results',closed:'closed',resultsBtn:'results',resetVotes:'reset'})){
  on(id,()=>{
   if(['endNow','reveal'].includes(id)&&live.poll!==s.id)return notify('Primero abrí esta votación');
   if(action==='reset'&&!confirm('¿Borrar todos los votos de la encuesta activa?'))return;
   send(action,{poll:live.poll})
  })
 }
 for(const n of [5,10,15])on('b'+n,()=>$('#minutes').value=n);
 on('begin',()=>send('break',{message:$('#message').value,seconds:Number($('#minutes').value)*60}));
 on('pause',()=>send('pause'));on('resume',()=>send('resume'));on('return',()=>send('slide',{index:i}));
 on('csv',()=>csv('tiempos.csv',[['Diapositiva','Título','Segundos previstos','Segundos reales'],...slides.map((v,j)=>[j+1,v.title,v.minutes*60,Math.round((run.times[j]+(i===j?elapsed():0))/1000)])]));
 on('votesCSV',async()=>{const rows=await api('report/'+room);csv('encuestas.csv',[['Pregunta','Opción','Votos'],...list.flatMap(p=>p.options.map((v,j)=>[p.question,v,rows.find(r=>r.poll===p.id&&r.choice===j)?.n||0]))])});
 status();tick()
 }
 document.onkeydown=e=>{
 if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.ctrlKey||e.altKey||e.metaKey)return;
 const act={PageDown:()=>go(run.i+1),ArrowRight:()=>go(run.i+1),PageUp:()=>go(run.i-1),ArrowLeft:()=>go(run.i-1),ArrowUp:play,ArrowDown:reset,' ':()=>$('#play').click(),f:full}[e.key];
 if(act){e.preventDefault();if(!e.repeat)act()}
 };
 draw();clockLoop=setInterval(tick,300);
 loop=setInterval(async()=>{
  const x=await api('control/'+room);
  if(x.rev!==rev){stop();notify('La clase cambió. Recargá para continuar.');return}
  live=x;status()
 },2200)
}
if(mode==='vote'||mode==='screen')audience();else start()

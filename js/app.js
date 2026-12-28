'use strict';

const REBOOT = (() => {
  const KEY = 'reboot-state-v1';
  const defaults = {
    onboardingDone:false, onboarding:{}, theme:matchMedia('(prefers-color-scheme: light)').matches?'light':'dark',
    habits:[
      {id:'h1',name:'Avoid social media in the morning',done:false},
      {id:'h2',name:'Read for 15 minutes',done:false},
      {id:'h3',name:'Exercise or walk',done:false},
      {id:'h4',name:'Meditate',done:false},
      {id:'h5',name:'Journal',done:false},
      {id:'h6',name:'Spend time outdoors',done:false},
      {id:'h7',name:'Avoid unnecessary scrolling',done:false}
    ],
    completions:{}, focusSessions:[], challenge:null, journal:[]
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  function load(){
    try{
      const stored=JSON.parse(localStorage.getItem(KEY)||'null');
      if(!stored || typeof stored !== 'object') return clone(defaults);
      return {...clone(defaults),...stored, habits:Array.isArray(stored.habits)?stored.habits:clone(defaults.habits)};
    }catch{return clone(defaults)}
  }
  let state=load();
  const save=()=>localStorage.setItem(KEY,JSON.stringify(state));
  const today=()=>new Date().toISOString().slice(0,10);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toast=(message)=>{const region=document.querySelector('#toast-region');const el=document.createElement('div');el.className='toast';el.textContent=message;region.append(el);setTimeout(()=>el.remove(),3200)};
  function applyTheme(theme){
    state.theme=theme;document.documentElement.dataset.theme=theme;
    document.querySelector('meta[name="theme-color"]').setAttribute('content',theme==='dark'?'#101311':'#F3F4EE');
    document.querySelectorAll('#theme-toggle,#app-theme-toggle').forEach(btn=>{btn.textContent=theme==='dark'?'☾':'☀';});
  }

  const UI={
    shell:null,content:null,current:'dashboard',
    init(){
      applyTheme(state.theme||'dark'); save();
      document.querySelector('#theme-toggle').addEventListener('click',()=>{applyTheme(state.theme==='dark'?'light':'dark');save()});
      document.querySelector('#app-theme-toggle').addEventListener('click',()=>{applyTheme(state.theme==='dark'?'light':'dark');save()});
      document.querySelector('#start-reset').addEventListener('click',()=>App.open());
      document.querySelector('#header-start').addEventListener('click',()=>App.open());
      document.querySelector('#bottom-start').addEventListener('click',()=>App.open());
      document.querySelector('#exit-app').addEventListener('click',()=>App.close());
      const shell=document.querySelector('#app-shell');
      const sidebar=document.querySelector('.sidebar');
      const backdrop=document.querySelector('#sidebar-backdrop');
      const isMobile=()=>matchMedia('(max-width: 900px)').matches;
      const closeSidebar=()=>{
        if(isMobile()){
          sidebar.classList.remove('open');
          backdrop.hidden=true;
        }else{
          shell.classList.add('sidebar-collapsed');
        }
      };
      const openSidebar=()=>{
        if(isMobile()){
          sidebar.classList.add('open');
          backdrop.hidden=false;
        }else{
          shell.classList.remove('sidebar-collapsed');
        }
      };
      document.querySelector('#mobile-menu').addEventListener('click',()=>{
        if(isMobile()) sidebar.classList.contains('open')?closeSidebar():openSidebar();
        else shell.classList.contains('sidebar-collapsed')?openSidebar():closeSidebar();
      });
      document.querySelector('#sidebar-close').addEventListener('click',closeSidebar);
      backdrop.addEventListener('click',closeSidebar);
      document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{
        App.navigate(btn.dataset.view);
        if(isMobile()) closeSidebar();
      }));
      window.addEventListener('resize',()=>{
        if(!isMobile()){
          sidebar.classList.remove('open');
          backdrop.hidden=true;
        }
      });
      document.querySelector('#app-date').textContent=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'}).format(new Date());
      if('Notification' in window && Notification.permission==='default'){} // Permission is requested only for timer completion.
    }
  };

  const App={
    open(){
      if(!state.onboardingDone){Onboarding.open(()=>this.enter())}else this.enter();
    },
    enter(){
      const header=document.querySelector('#site-header');
      const main=document.querySelector('main');
      const footer=document.querySelector('.site-footer');
      [header,main,footer].forEach(element=>{element.hidden=true;element.style.display='none';});
      document.querySelector('#app-shell').hidden=false;document.querySelector('#app-shell').style.display='grid';window.scrollTo(0,0);
      this.navigate(state.lastView||'dashboard');
    },
    close(){
      const header=document.querySelector('#site-header');
      const main=document.querySelector('main');
      const footer=document.querySelector('.site-footer');
      [header,main,footer].forEach(element=>{element.hidden=false;element.style.display='';});
      header.style.display='';
      document.querySelector('#app-shell').hidden=true;document.querySelector('#app-shell').style.display='none';
    },
    navigate(view){
      const views=['dashboard','habits','focus','challenges','progress','journal','settings']; if(!views.includes(view))view='dashboard';
      UI.current=view;state.lastView=view;save();
      document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
      document.querySelector('#app-title').textContent=({dashboard:'Dashboard',habits:'Habit tracker',focus:'Focus timer',challenges:'Detox challenges',progress:'Progress',journal:'Daily journal',settings:'Settings'})[view];
      const content=document.querySelector('#app-content');content.focus({preventScroll:true});
      ({dashboard:Views.dashboard,habits:Views.habits,focus:Views.focus,challenges:Views.challenges,progress:Views.progress,journal:Views.journal,settings:Views.settings}[view])(content);
    }
  };

  const Onboarding={
    step:0,answers:{},open(done){this.step=0;this.done=done;this.render();document.querySelector('#onboarding').hidden=false;document.querySelector('#onboarding-close').onclick=()=>{document.querySelector('#onboarding').hidden=true;done()}},
    close(){document.querySelector('#onboarding').hidden=true},
    questions:[
      {key:'distracts',title:'What distracts you most?',options:['Social media','Streaming','News','Gaming','Notifications']},
      {key:'scrolling',title:'How much time do you spend scrolling?',options:['Under 1 hour','1–2 hours','3–4 hours','More than 4 hours']},
      {key:'habits',title:'Which habits would you like to improve?',options:['Sleep','Movement','Reading','Presence','Deep work'],multi:true},
      {key:'goal',title:'What would you like to feel more of?',options:['Focus','Calm','Energy','Connection','Control']}
    ],
    render(){
      const q=this.questions[this.step];if(!q){this.finish();return}
      const selected=this.answers[q.key]||[];const values=Array.isArray(selected)?selected:[selected];
      document.querySelector('#onboarding-content').innerHTML=`<p class="eyebrow">Personal reset · ${this.step+1} of ${this.questions.length}</p><div class="onboarding-progress"><i style="width:${(this.step+1)/this.questions.length*100}%"></i></div><h2 id="onboarding-title">${esc(q.title)}</h2><div class="choice-list">${q.options.map(o=>`<button type="button" class="choice ${values.includes(o)?'selected':''}" data-choice="${esc(o)}">${esc(o)}</button>`).join('')}</div><div class="onboarding-actions"><button type="button" class="skip-onboarding-button" id="skip-onboarding">Skip for now</button><button type="button" class="btn btn-primary" id="onboarding-next">${this.step===this.questions.length-1?'Create my plan':'Continue'} →</button></div>`;
      document.querySelectorAll('[data-choice]').forEach(btn=>btn.onclick=()=>{
        if(q.multi){const key=q.key;this.answers[key]=this.answers[key]||[];const i=this.answers[key].indexOf(btn.dataset.choice);i>=0?this.answers[key].splice(i,1):this.answers[key].push(btn.dataset.choice)}
        else this.answers[q.key]=btn.dataset.choice;
        this.render();
      });
      document.querySelector('#onboarding-next').onclick=()=>{if(!this.answers[q.key] || (Array.isArray(this.answers[q.key])&& !this.answers[q.key].length)){toast('Choose an option to continue');return}this.step++;this.render()};
      document.querySelector('#skip-onboarding').onclick=()=>{state.onboardingDone=true;save();this.close();this.done()};
    },
    finish(){
      state.onboardingDone=true;state.onboarding=this.answers;save();
      document.querySelector('#onboarding').hidden=false;
      document.querySelector('#onboarding-content').innerHTML=`<p class="eyebrow">Your reset plan</p><h2 id="onboarding-title">A calmer starting point</h2><p>Based on your answers, begin with one 25-minute focus session, keep notifications off during it, and choose two habits that make tomorrow easier.</p><div class="card"><b>Today</b><ul><li>One 25-minute focus block</li><li>One screen-free outdoor or movement break</li><li>A two-minute evening journal note</li></ul></div><div class="onboarding-actions"><span></span><button type="button" class="btn btn-primary" id="plan-open">Open dashboard →</button></div>`;
      document.querySelector('#plan-open').onclick=()=>{this.close();this.done()};
    }
  };

  const Views={
    dashboard(el){
      const day=today(),done=(state.completions[day]||[]).length,total=state.habits.length,pct=total?Math.round(done/total*100):0;
      const streak=Progress.streak();
      el.innerHTML=`<div class="dashboard-grid">
        <section class="card dashboard-welcome">
          <div class="dashboard-welcome-copy">
            <p class="eyebrow">Today's reset</p>
            <h2>Welcome back.</h2>
            <p>${esc(Onboarding.answers.goal||state.onboarding.goal||'One intentional choice at a time.')}</p>
          </div>
          <div class="progress-ring" style="--p:${pct}% " data-value="${pct}%"></div>
        </section>
        <section class="dashboard-metrics">
          <article class="card metric-card"><p>Focus today</p><b>${Views.focusMinutes(day)}m</b><p>intentional minutes</p></article>
          <article class="card metric-card"><p>Streak</p><b>${streak}</b><p>active days</p></article>
        </section>
        <section class="card dashboard-habits">
          <div class="card-heading"><h3>Today's habits</h3><span>${done} of ${total} complete</span></div>
          <div class="habits-list">${state.habits.slice(0,5).map(h=>`<div class="habit-row ${state.completions[day]?.includes(h.id)?'done':''}"><button class="habit-check" data-dash-habit="${h.id}" type="button" aria-label="Toggle ${esc(h.name)}">✓</button><span class="habit-name">${esc(h.name)}</span></div>`).join('')}</div>
        </section>
        <section class="card dashboard-challenge">
          <div class="card-heading"><h3>Active challenge</h3></div>
          <p>${state.challenge?`${esc(state.challenge.name)} · Day ${Math.min(state.challenge.day,state.challenge.days)} of ${state.challenge.days}`:'No active challenge. Choose a reset that fits the time you want to protect.'}</p>
          <button class="btn btn-primary" data-go="challenges">${state.challenge?'View challenge':'Choose challenge'}</button>
        </section>
        <section class="card dashboard-actions">
          <h3>Quick actions</h3>
          <div class="quick-actions"><button class="btn" data-go="focus">Start focus</button><button class="btn" data-go="habits">Manage habits</button><button class="btn" data-go="journal">Write reflection</button></div>
        </section>
      </div>`;
      el.querySelectorAll('[data-dash-habit]').forEach(b=>b.onclick=()=>{Views.toggleHabit(b.dataset.dashHabit);this(el)});
      el.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>App.navigate(b.dataset.go));
    },
    focusMinutes(day){
      return state.focusSessions.filter(s=>s.date===day).reduce((n,s)=>n+Number(s.minutes||0),0);
    },
    toggleHabit(id){
      const day=today();state.completions[day]=state.completions[day]||[];const i=state.completions[day].indexOf(id);i>=0?state.completions[day].splice(i,1):state.completions[day].push(id);save();
    },
    habits(el){
      el.innerHTML=`<div class="view-grid"><section class="card span-8"><h3>Daily habits</h3><div class="habits-list">${state.habits.map(h=>`<div class="habit-row ${state.completions[today()]?.includes(h.id)?'done':''}" data-habit="${h.id}"><button class="habit-check" type="button" aria-label="Complete ${esc(h.name)}">✓</button><span class="habit-name">${esc(h.name)}</span><div class="row-actions"><button class="small-icon edit-habit" title="Edit habit" type="button">✎</button><button class="small-icon delete-habit" title="Delete habit" type="button">×</button></div></div>`).join('')||'<p>No habits yet.</p>'}</div></section><section class="card span-4"><h3>Add a habit</h3><form id="habit-form" class="form-grid"><label>Habit name<input name="name" required maxlength="70" placeholder="e.g. Phone-free breakfast"></label><button class="btn btn-primary" type="submit">Add habit</button></form></section><section class="card span-12"><h3>Previous 7 days</h3><div class="bar-chart">${Progress.lastSeven().map(d=>`<div style="height:${d.pct}%" title="${d.label}: ${d.pct}%"><span>${d.label}</span></div>`).join('')}</div></section></div>`;
      el.querySelectorAll('.habit-row').forEach(row=>row.querySelector('.habit-check').onclick=()=>{Views.toggleHabit(row.dataset.habit);Views.habits(el)});
      el.querySelectorAll('.delete-habit').forEach(b=>b.onclick=e=>{const id=e.target.closest('.habit-row').dataset.habit;if(confirm('Delete this habit?')){state.habits=state.habits.filter(h=>h.id!==id);save();Views.habits(el)}});
      el.querySelectorAll('.edit-habit').forEach(b=>b.onclick=e=>{const row=e.target.closest('.habit-row'),habit=state.habits.find(h=>h.id===row.dataset.habit),name=prompt('Edit habit',habit.name);if(name?.trim()){habit.name=name.trim();save();Views.habits(el)}});
      el.querySelector('#habit-form').onsubmit=e=>{e.preventDefault();const name=new FormData(e.target).get('name').trim();if(!name)return;state.habits.push({id:'h'+Date.now(),name,done:false});save();Views.habits(el)};
    },
    focus(el){
      el.innerHTML=`<div class="view-grid"><section class="card span-7 timer-wrap"><div class="preset-row"><button type="button" data-minutes="25" class="active">25 min</button><button type="button" data-minutes="45">45 min</button><button type="button" data-minutes="60">60 min</button><button type="button" id="custom-timer">Custom</button></div><div class="timer-display" id="timer-display">25:00</div><div class="timer-controls"><button class="btn btn-primary" id="timer-start" type="button">Start</button><button class="btn" id="timer-pause" type="button">Pause</button><button class="btn" id="timer-reset" type="button">Reset</button></div></section><section class="card span-5"><h3>Focus history</h3><ul class="history-list">${state.focusSessions.slice(-8).reverse().map(s=>`<li><span>${esc(s.date)}</span><b>${esc(s.minutes)} min</b></li>`).join('')||'<li><span>No sessions yet</span></li>'}</ul></section></div>`;
      Timer.mount(el);
    },
    challenges(el){
      const options=[{days:1,name:'24-hour reset',description:'One full day with intentional digital boundaries.'},{days:3,name:'3-day reset',description:'Notice patterns and build three calmer days.'},{days:7,name:'7-day reset',description:'A week of more conscious device use.'},{days:14,name:'14-day reset',description:'Give a new rhythm time to settle.'},{days:30,name:'30-day reset',description:'A month of deliberate, sustainable change.'}];
      el.innerHTML=`<div class="view-grid"><section class="card span-12"><h3>Choose a detox challenge</h3><div class="challenge-grid">${options.map(o=>`<button class="challenge-option ${state.challenge?.days===o.days?'active':''}" data-challenge="${o.days}" type="button"><b>${esc(o.name)}</b><p>${esc(o.description)}</p></button>`).join('')}</div></section><section class="card span-12">${state.challenge?`<h3>${esc(state.challenge.name)}</h3><p>Day ${Math.min(state.challenge.day+1,state.challenge.days)} of ${state.challenge.days}</p><progress max="${state.challenge.days}" value="${state.challenge.day}" style="width:100%"></progress><form id="challenge-task" class="form-grid"><label><input type="checkbox" ${state.challenge.todayDone?'checked':''}> Today's task complete: keep one intentional offline block.</label><button class="btn btn-primary" type="submit">Save today's progress</button></form><button class="btn danger" id="challenge-restart" type="button">Restart / change challenge</button>`:'<p>Select a challenge above to begin.</p>'}</section></div>`;
      el.querySelectorAll('[data-challenge]').forEach(b=>b.onclick=()=>{const o=options.find(x=>x.days===Number(b.dataset.challenge));state.challenge={...o,start:today(),day:0,todayDone:false};save();Views.challenges(el)});
      const task=el.querySelector('#challenge-task');
      if(task){
        task.onsubmit=e=>{
          e.preventDefault();
          state.challenge.todayDone=e.target.querySelector('input').checked;
          if(state.challenge.todayDone){
            state.challenge.day=Math.min(state.challenge.days,state.challenge.day+1);
            toast(state.challenge.day>=state.challenge.days?'Challenge complete — take a moment to celebrate.':"Today's task saved.");
          }
          save();
          Views.challenges(el);
        };
      }
      el.querySelector('#challenge-restart')?.addEventListener('click',()=>{if(confirm('Restart or change this challenge?')){state.challenge=null;save();Views.challenges(el)}});
    },
    progress(el){
      const days=Progress.lastSeven(),focus=state.focusSessions.reduce((n,s)=>n+Number(s.minutes),0),habitActive=Object.keys(state.completions).length;
      el.innerHTML=`<div class="view-grid"><section class="card span-3 metric-card"><p>Total focus</p><b>${focus}m</b></section><section class="card span-3 metric-card"><p>Active days</p><b>${habitActive}</b></section><section class="card span-3 metric-card"><p>Current streak</p><b>${Progress.streak()}</b></section><section class="card span-3 metric-card"><p>Challenge</p><b>${state.challenge?state.challenge.day+'/'+state.challenge.days:'—'}</b></section><section class="card span-8"><h3>Weekly habit completion</h3><div class="bar-chart">${days.map(d=>`<div style="height:${d.pct}%" title="${d.label}: ${d.pct}%"><span>${d.label}</span></div>`).join('')}</div></section><section class="card span-4"><h3>Focus history</h3><ul class="history-list">${state.focusSessions.slice(-5).reverse().map(s=>`<li><span>${esc(s.date)}</span><b>${s.minutes} min</b></li>`).join('')||'<li>No sessions</li>'}</ul></section></div>`;
    },
    journal(el){
      el.innerHTML=`<div class="view-grid"><section class="card span-5"><h3>Daily reflection</h3><form id="journal-form" class="form-grid"><label>Reflections<textarea name="reflection" required maxlength="3000"></textarea></label><label>Distractions<textarea name="distractions" maxlength="3000"></textarea></label><label>Achievements<textarea name="achievements" maxlength="3000"></textarea></label><label>Intentions for tomorrow<textarea name="intentions" maxlength="3000"></textarea></label><button class="btn btn-primary" type="submit">Save entry</button></form></section><section class="card span-7"><h3>Previous entries</h3><div class="journal-list">${state.journal.slice().reverse().map(j=>`<article class="journal-entry"><time>${esc(j.date)}</time><p><b>Reflection:</b> ${esc(j.reflection)}</p>${j.achievements?`<p><b>Achievements:</b> ${esc(j.achievements)}</p>`:''}${j.intentions?`<p><b>Tomorrow:</b> ${esc(j.intentions)}</p>`:''}</article>`).join('')||'<p>No journal entries yet.</p>'}</div></section></div>`;
      el.querySelector('#journal-form').onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target);const entry={date:new Date().toLocaleDateString(),reflection:fd.get('reflection').trim(),distractions:fd.get('distractions').trim(),achievements:fd.get('achievements').trim(),intentions:fd.get('intentions').trim()};if(!entry.reflection)return;state.journal.push(entry);save();toast('Journal entry saved');Views.journal(el)};
    },
    settings(el){
      el.innerHTML=`<section class="card"><h3>Data & privacy</h3><p>Data is stored in this browser/device and does not automatically sync across devices.</p><div class="settings-row"><div><b>Export data</b><br><small>Download a JSON backup.</small></div><button class="btn" id="export-data" type="button">Export</button></div><div class="settings-row"><div><b>Import data</b><br><small>Restore a REBOOT backup.</small></div><label class="btn">Import<input id="import-data" type="file" accept="application/json" hidden></label></div><div class="settings-row"><div><b>Clear all data</b><br><small>Remove all saved REBOOT data from this browser.</small></div><button class="btn danger" id="clear-data" type="button">Clear</button></div></section>`;
      el.querySelector('#export-data').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`reboot-${today()}.json`;a.click();URL.revokeObjectURL(url)};
      el.querySelector('#import-data').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const incoming=JSON.parse(await file.text());if(!incoming || typeof incoming!== 'object'||!Array.isArray(incoming.habits))throw new Error('Invalid backup');state={...clone(defaults),...incoming};save();toast('Backup imported');Views.settings(el)}catch(error){toast(error.message||'Could not import backup')}};
      el.querySelector('#clear-data').onclick=()=>{if(confirm('Clear all REBOOT data from this browser?')){localStorage.removeItem(KEY);state=clone(defaults);save();applyTheme(state.theme);toast('All local data cleared');App.navigate('dashboard')}};
    }
  };

  const Progress={
    lastSeven(){
      return Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const key=d.toISOString().slice(0,10),count=(state.completions[key]||[]).length,pct=state.habits.length?Math.round(count/state.habits.length*100):0;return{key,label:d.toLocaleDateString(undefined,{weekday:'narrow'}),pct}});
    },
    streak(){
      let streak=0,d=new Date();for(let i=0;i<365;i++){const key=d.toISOString().slice(0,10);if(!Object.keys(state.completions).includes(key)||!(state.completions[key]?.length))break;streak++;d.setDate(d.getDate()-1)}return streak;
    }
  };

  const Timer={
    mount(el){
      let duration=25*60,remaining=duration,endAt=null,id=null,running=false;
      const display=el.querySelector('#timer-display');
      const paint=()=>{const m=Math.floor(remaining/60),s=remaining%60;display.textContent=`${m}:${String(s).padStart(2,'0')}`;document.title=running?`${display.textContent} — REBOOT`:'REBOOT'};
      const stop=()=>{clearInterval(id);id=null;running=false;paint()};
      const tick=()=>{remaining=Math.max(0,Math.ceil((endAt-Date.now())/1000));paint();if(remaining<=0){stop();Timer.complete(duration/60)}};
      el.querySelector('#timer-start').onclick=async()=>{if(running)return;if(remaining<=0)remaining=duration;running=true;endAt=Date.now()+remaining*1000;id=setInterval(tick,250);if('Notification' in window&&Notification.permission==='default')try{await Notification.requestPermission()}catch{}};
      el.querySelector('#timer-pause').onclick=()=>{if(!running)return;remaining=Math.max(0,Math.ceil((endAt-Date.now())/1000));stop()};
      el.querySelector('#timer-reset').onclick=()=>{stop();remaining=duration;paint()};
      el.querySelectorAll('[data-minutes]').forEach(b=>b.onclick=()=>{stop();duration=Number(b.dataset.minutes)*60;remaining=duration;el.querySelectorAll('[data-minutes]').forEach(x=>x.classList.toggle('active',x===b));paint()});
      el.querySelector('#custom-timer').onclick=()=>{const value=prompt('Minutes (1–180)',String(duration/60));const minutes=Number(value);if(Number.isFinite(minutes)&&minutes>=1&&minutes<=180){stop();duration=Math.round(minutes)*60;remaining=duration;el.querySelectorAll('[data-minutes]').forEach(x=>x.classList.remove('active'));paint()}else if(value!==null)toast('Enter a number from 1 to 180')};
      paint();
    },
    complete(minutes){state.focusSessions.push({date:today(),minutes:Number(minutes),completedAt:new Date().toISOString()});save();toast('Focus session complete');if('Notification' in window&&Notification.permission==='granted')new Notification('REBOOT focus complete',{body:`${minutes} focused minutes recorded.`})}
  };

  // Wrap timer completion so it is recorded once and dashboard/history refresh naturally.
  const originalComplete=Timer.complete;
  Timer.complete=function(minutes){originalComplete(minutes)};

  window.REBOOT={state,save};
  document.addEventListener('DOMContentLoaded',()=>{
    UI.init();
    if('serviceWorker' in navigator){
      const isStandalone=matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
      const isMobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      let waitingWorker=null;
      let refreshing=false;
      const banner=document.querySelector('#update-banner');
      const activateUpdate=()=>{
        if(waitingWorker) waitingWorker.postMessage({type:'SKIP_WAITING'});
      };
      const showUpdate=(worker)=>{
        waitingWorker=worker;
        banner.hidden=false;
        if(isStandalone && isMobile){
          banner.querySelector('span').textContent='Installing and refreshing automatically…';
          setTimeout(activateUpdate,900);
        }
      };
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(refreshing) return;
        refreshing=true;
        window.location.reload();
      });
      document.querySelector('#update-app').addEventListener('click',activateUpdate);
      navigator.serviceWorker.register('./service-worker.js').then(registration=>{
        if(registration.waiting) showUpdate(registration.waiting);
        registration.addEventListener('updatefound',()=>{
          const worker=registration.installing;
          if(!worker) return;
          worker.addEventListener('statechange',()=>{
            if(worker.state==='installed' && navigator.serviceWorker.controller) showUpdate(worker);
          });
        });
        const checkForUpdate=()=>registration.update().catch(()=>{});
        document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible') checkForUpdate();});
        window.addEventListener('focus',checkForUpdate);
        setInterval(checkForUpdate,15*60*1000);
      }).catch(()=>toast('Offline support could not be enabled'));
    }
  });
  return {App,Views,UI,state,save};
})();

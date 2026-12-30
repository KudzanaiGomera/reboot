'use strict';

const REBOOT = (() => {
  const KEY = 'reboot-state-v1';
  const defaults = {
    onboardingDone:false, onboarding:{}, theme:matchMedia('(prefers-color-scheme: light)').matches?'light':'dark',
    notificationsEnabled:false,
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
      const habits=Array.isArray(stored.habits)?stored.habits:clone(defaults.habits);
      return {...clone(defaults),...stored, habits:habits.map(h=>({...h,frequency:h.frequency||'daily'}))};
    }catch{return clone(defaults)}
  }
  let state=load();
  const today=()=>new Date().toISOString().slice(0,10);
  const periodKey=(frequency)=>{
    const date=new Date();
    if(frequency==='monthly') return `month-${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
    if(frequency==='weekly'){
      const start=new Date(date);
      start.setDate(date.getDate()-((date.getDay()+6)%7));
      return `week-${start.toISOString().slice(0,10)}`;
    }
    return today();
  };
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toast=(message)=>{const region=document.querySelector('#toast-region');region.replaceChildren();const el=document.createElement('div');el.className='toast';el.textContent=message;region.append(el);setTimeout(()=>el.remove(),3200)};
  async function showNotification(title, body){
    if(!state.notificationsEnabled || !('Notification' in window) || Notification.permission!=='granted') return;
    const options={
      body,
      icon:'./assets/icon-192.png',
      badge:'./assets/icon-192.png',
      tag:`reboot-${title.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,
      renotify:true,
      requireInteraction:false
    };
    try{
      if(navigator.serviceWorker?.controller){
        const registration=await navigator.serviceWorker.ready;
        await registration.showNotification(title,options);
      }else{
        new Notification(title,options);
      }
    }catch{
      try{new Notification(title,options)}catch{}
    }
  }
  const Auth={
    mode:'local',user:null,saveTimer:null,service:null,signUp:false,ready:null,syncStatus:'Local mode',
    async init(){
      if(!window.firebase?.initializeApp){
        this.ready=Promise.resolve();
        this.updateUi();
        return;
      }
      if(this.ready) return this.ready;
      this.ready=new Promise(resolve=>{
        this.resolveReady=resolve;
      });
      if(!this.service){
        const firebaseConfig={
          apiKey:'AIzaSyBmvc9OFSOv8rnzRXz_WHnWqnh810Fgfu8',
          authDomain:'reboot-82a94.firebaseapp.com',
          projectId:'reboot-82a94',
          storageBucket:'reboot-82a94.firebasestorage.app',
          messagingSenderId:'223486417046',
          appId:'1:223486417046:web:1e62b35bc201cc8173cab7',
          measurementId:'G-PHMFFQVY44'
        };
        firebase.initializeApp(firebaseConfig);
        this.service=firebase.auth();
        this.mode='cloud';
        if(location.hash.startsWith('#app/')){
          document.body.classList.add('auth-restoring');
          document.querySelector('#site-header').hidden=true;
          document.querySelector('main').hidden=true;
          document.querySelector('.site-footer').hidden=true;
          document.querySelector('#app-shell').hidden=false;
          document.querySelector('#app-shell').style.display='grid';
        }
        this.service.onAuthStateChanged(async user=>{
          this.user=user;
          this.mode=user?'cloud':'local';
          try{
            if(user) await this.load();
            this.syncStatus=user?'Cloud sync active':'Local mode';
          }catch{
            this.syncStatus='Cloud sync unavailable';
          }finally{
            this.updateUi();
            this.resolveReady();
            document.body.classList.remove('auth-restoring');
            if(user && location.hash.startsWith('#app/')){
              const header=document.querySelector('#site-header');
              const main=document.querySelector('main');
              const footer=document.querySelector('.site-footer');
              [header,main,footer].forEach(element=>{element.hidden=true;element.style.display='none';});
              document.querySelector('#app-shell').hidden=false;
              document.querySelector('#app-shell').style.display='grid';
              App.navigate(state.lastView||'dashboard');
            }
          }
        });
      }
      this.bindModal();
      this.updateUi();
      return this.ready;
    },
    bindModal(){
      const modal=document.querySelector('#auth-modal');
      if(modal.dataset.bound) return;
      modal.dataset.bound='true';
      document.querySelector('#auth-close').onclick=()=>this.close();
      document.querySelector('#auth-switch').onclick=()=>{
        this.signUp=!this.signUp;
        document.querySelector('#auth-title').textContent=this.signUp?'Create account':'Sign in';
        document.querySelector('#auth-submit').textContent=this.signUp?'Create account':'Sign in';
        document.querySelector('#auth-switch-copy').textContent=this.signUp?'Already have an account?':'New to REBOOT?';
        document.querySelector('#auth-switch').textContent=this.signUp?'Sign in':'Create an account';
      };
      document.querySelector('#auth-form').onsubmit=async event=>{
        event.preventDefault();
        const email=document.querySelector('#auth-email').value.trim();
        const password=document.querySelector('#auth-password').value;
        const error=document.querySelector('#auth-error');
        error.textContent='';
        try{
          if(this.signUp) await this.service.createUserWithEmailAndPassword(email,password);
          else await this.service.signInWithEmailAndPassword(email,password);
          this.close();
          App.enter();
        }catch(e){error.textContent=this.message(e)}
      };
      document.querySelector('#google-sign-in').onclick=async()=>{
        const error=document.querySelector('#auth-error');
        error.textContent='';
        try{
          await this.service.signInWithPopup(new firebase.auth.GoogleAuthProvider());
          this.close();
          App.enter();
        }catch(e){error.textContent=this.message(e)}
      };
    },
    message(error){
      return ({
        'auth/email-already-in-use':'That email already has an account.',
        'auth/invalid-credential':'Email or password is incorrect.',
        'auth/invalid-email':'Enter a valid email address.',
        'auth/popup-blocked':'Google sign-in was blocked. Allow popups and try again.',
        'auth/popup-closed-by-user':'Google sign-in was cancelled.',
        'auth/weak-password':'Use a password with at least 6 characters.'
      })[error.code] || 'Could not sign in. Please try again.';
    },
    open(){this.bindModal();document.querySelector('#auth-modal').hidden=false;document.querySelector('#auth-email').focus()},
    close(){document.querySelector('#auth-modal').hidden=true;document.querySelector('#auth-error').textContent=''},
    async load(){
      const token=await this.token();
      if(!token) return;
      const response=await fetch('./api/state',{headers:{Accept:'application/json',Authorization:`Bearer ${token}`}});
      if(!response.ok) throw new Error('Cloud state could not be loaded');
      const saved=await response.json();
      if(saved.state && typeof saved.state==='object'){
        state={...clone(defaults),...saved.state};
        localStorage.setItem(KEY,JSON.stringify(state));
      }
    },
    async token(){
      return this.user ? this.user.getIdToken() : null;
    },
    updateUi(){
      const headerAuth=document.querySelector('#header-auth');
      const appAuthLogin=document.querySelector('#app-auth-login');
      const appLogout=document.querySelector('#app-logout');
      const accountName=document.querySelector('#account-name');
      headerAuth.hidden=false;
      headerAuth.textContent=this.user?'Log out':'Sign in';
      headerAuth.onclick=()=>this.user?this.logout():this.open();
      appAuthLogin.hidden=Boolean(this.user);
      appAuthLogin.onclick=()=>this.open();
      if(this.mode==='cloud'){
        appLogout.textContent='Log out';
        appLogout.hidden=!this.user;
        appLogout.onclick=()=>this.logout();
        accountName.textContent=this.user?.email||'';
      }else{
        appLogout.textContent='Log out';
        appLogout.hidden=true;
        accountName.textContent='';
      }
    },
    async logout(){
      clearTimeout(this.saveTimer);
      if(this.service) await this.service.signOut();
      App.close();
      toast('Signed out');
    },
    queueSave(){
      if(this.mode!=='cloud' || !this.user) return;
      clearTimeout(this.saveTimer);
      this.saveTimer=setTimeout(()=>this.persist(),500);
    },
    async persist(){
      try{
        const token=await this.token();
        if(!token) return;
        const response=await fetch('./api/state',{
          method:'PUT',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
          body:JSON.stringify({state})
        });
        if(!response.ok) throw new Error();
        this.syncStatus='Cloud sync active';
      }catch{
        this.syncStatus='Cloud sync unavailable';
      }
    }
  };
  const save=()=>{localStorage.setItem(KEY,JSON.stringify(state));Auth.queueSave()};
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
    async open(){
      await Auth.init();
      if(!Auth.user){
        Auth.open();
        return;
      }
      if(!state.onboardingDone){Onboarding.open(()=>this.enter())}else this.enter();
    },
    restoreView(){
      const match=location.hash.match(/^#app\/(dashboard|habits|focus|challenges|progress|journal|settings)$/);
      if(match) state.lastView=match[1];
    },
    enter(){
      document.body.classList.remove('auth-restoring');
      const header=document.querySelector('#site-header');
      const main=document.querySelector('main');
      const footer=document.querySelector('.site-footer');
      [header,main,footer].forEach(element=>{element.hidden=true;element.style.display='none';});
      document.querySelector('#app-shell').hidden=false;document.querySelector('#app-shell').style.display='grid';window.scrollTo(0,0);
      this.navigate(state.lastView||'dashboard');
    },
    close(){
      document.body.classList.remove('auth-restoring');
      const header=document.querySelector('#site-header');
      const main=document.querySelector('main');
      const footer=document.querySelector('.site-footer');
      [header,main,footer].forEach(element=>{element.hidden=false;element.style.display='';});
      header.style.display='';
      document.querySelector('#app-shell').hidden=true;document.querySelector('#app-shell').style.display='none';
    },
    navigate(view){
      if(!Auth.user){
        Auth.open();
        return;
      }
      const views=['dashboard','habits','focus','challenges','progress','journal','settings']; if(!views.includes(view))view='dashboard';
      UI.current=view;state.lastView=view;save();
      if(location.hash!==`#app/${view}`) history.replaceState({view},'',`#app/${view}`);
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
    toggleHabit(id,frequency='daily'){
      const key=periodKey(frequency);
      state.completions[key]=state.completions[key]||[];
      const i=state.completions[key].indexOf(id);
      i>=0?state.completions[key].splice(i,1):state.completions[key].push(id);
      save();
    },
    habits(el){
      const frequency=el.dataset.habitFrequency||'daily';
      const key=periodKey(frequency);
      const periodLabel={daily:'today',weekly:'this week',monthly:'this month'}[frequency];
      el.dataset.habitFrequency=frequency;
      el.innerHTML=`<div class="view-grid"><section class="card span-8"><div class="habit-view-heading"><div><p class="eyebrow">Habit rhythm</p><h3>My habits</h3></div><div class="frequency-tabs" aria-label="Habit frequency">${['daily','weekly','monthly'].map(value=>`<button type="button" data-frequency="${value}" class="${frequency===value?'active':''}">${value[0].toUpperCase()+value.slice(1)}</button>`).join('')}</div></div><p class="habit-period-copy">Showing ${periodLabel}. Complete a habit once for each selected period.</p><div class="habits-list">${state.habits.filter(h=>h.frequency===frequency).map(h=>`<div class="habit-row ${state.completions[key]?.includes(h.id)?'done':''}" data-habit="${h.id}" data-frequency="${frequency}"><button class="habit-check" type="button" aria-label="Complete ${esc(h.name)}">✓</button><span class="habit-name">${esc(h.name)}</span><div class="row-actions"><button class="small-icon edit-habit" title="Edit habit" type="button">✎</button><button class="small-icon delete-habit" title="Delete habit" type="button">×</button></div></div>`).join('')||`<p>No ${frequency} habits yet.</p>`}</div></section><section class="card span-4"><h3>Add a habit</h3><form id="habit-form" class="form-grid"><label>Habit name<input name="name" required maxlength="70" placeholder="e.g. Phone-free breakfast"></label><label>Frequency<select name="frequency"><option value="daily" ${frequency==='daily'?'selected':''}>Daily</option><option value="weekly" ${frequency==='weekly'?'selected':''}>Weekly</option><option value="monthly" ${frequency==='monthly'?'selected':''}>Monthly</option></select></label><button class="btn btn-primary" type="submit">Add habit</button></form></section><section class="card span-12"><h3>Previous 7 days</h3><div class="bar-chart">${Progress.lastSeven().map(d=>`<div style="height:${d.pct}%" title="${d.label}: ${d.pct}%"><span>${d.label}</span></div>`).join('')}</div></section></div>`;
      el.querySelectorAll('[data-frequency]').forEach(button=>button.onclick=()=>{el.dataset.habitFrequency=button.dataset.frequency;Views.habits(el)});
      el.querySelectorAll('.habit-row').forEach(row=>row.querySelector('.habit-check').onclick=()=>{Views.toggleHabit(row.dataset.habit,row.dataset.frequency);Views.habits(el)});
      el.querySelectorAll('.delete-habit').forEach(b=>b.onclick=e=>{const id=e.target.closest('.habit-row').dataset.habit;if(confirm('Delete this habit?')){state.habits=state.habits.filter(h=>h.id!==id);save();Views.habits(el)}});
      el.querySelectorAll('.edit-habit').forEach(b=>b.onclick=e=>{const row=e.target.closest('.habit-row'),habit=state.habits.find(h=>h.id===row.dataset.habit),name=prompt('Edit habit',habit.name);if(name?.trim()){habit.name=name.trim();save();Views.habits(el)}});
      el.querySelector('#habit-form').onsubmit=e=>{e.preventDefault();const data=new FormData(e.target),name=data.get('name').trim(),frequency=data.get('frequency');if(!name)return;state.habits.push({id:'h'+Date.now(),name,frequency,done:false});save();el.dataset.habitFrequency=frequency;Views.habits(el)};
    },
    focus(el){
      el.innerHTML=`<div class="view-grid"><section class="card span-7 timer-wrap"><div class="preset-row"><button type="button" data-minutes="25" class="active">25 min</button><button type="button" data-minutes="45">45 min</button><button type="button" data-minutes="60">60 min</button><button type="button" id="custom-timer">Custom</button></div><div class="timer-display" id="timer-display">25:00</div><div class="timer-controls"><button class="btn btn-primary" id="timer-start" type="button">Start</button><button class="btn" id="timer-pause" type="button">Pause</button><button class="btn" id="timer-reset" type="button">Reset</button></div></section><section class="card span-5"><h3>Focus history</h3><ul class="history-list">${state.focusSessions.slice(-8).reverse().map(s=>`<li><span>${esc(s.date)}</span><b>${esc(s.minutes)} min</b></li>`).join('')||'<li><span>No sessions yet</span></li>'}</ul></section></div>`;
      Timer.mount(el);
    },
    challenges(el){
      const options=[{days:1,name:'24-hour reset',description:'One full day with intentional digital boundaries.'},{days:3,name:'3-day reset',description:'Notice patterns and build three calmer days.'},{days:7,name:'7-day reset',description:'A week of more conscious device use.'},{days:14,name:'14-day reset',description:'Give a new rhythm time to settle.'},{days:30,name:'30-day reset',description:'A month of deliberate, sustainable change.'}];
      el.innerHTML=`<div class="view-grid"><section class="card span-12 challenge-picker"><p class="eyebrow">Choose your reset</p><h3>What do you want to challenge yourself to?</h3><p class="challenge-intro">Choose a time period, then write the specific boundary or habit you want to keep.</p><div class="challenge-grid">${options.map(o=>`<button class="challenge-option ${state.challenge?.days===o.days&&!state.challenge.open?'active':''}" data-challenge="${o.days}" type="button"><b>${esc(o.name)}</b><p>${esc(o.description)}</p></button>`).join('')}<button class="challenge-option open-challenge ${state.challenge?.open?'active':''}" id="open-challenge" type="button"><b>Open challenge</b><p>Choose your own goal and duration.</p></button></div></section><section class="card span-12 challenge-active">${state.challenge?.open?`<p class="eyebrow">Open challenge</p><h3>${esc(state.challenge.name||'My challenge')}</h3>${state.challenge.goal?`<div class="challenge-goal"><span>My challenge</span><b>${esc(state.challenge.goal)}</b></div><p>Day ${Math.min(state.challenge.day+1,state.challenge.days)} of ${state.challenge.days}</p><progress max="${state.challenge.days}" value="${state.challenge.day}" style="width:100%"></progress><form id="challenge-task" class="form-grid"><label class="challenge-check"><input type="checkbox" ${state.challenge.todayDone?'checked':''}> Today's task complete: keep this challenge for today.</label><button class="btn btn-primary" type="submit">Save today's progress</button></form>`:`<form id="open-challenge-form" class="form-grid challenge-form"><label>What am I challenging myself to?<textarea name="goal" required maxlength="300" placeholder="For example: No alcohol for 30 days."></textarea></label><label>Challenge duration (days)<input name="days" type="number" min="1" max="365" value="24" required></label><button class="btn btn-primary" type="submit">Start open challenge</button></form>`}<button class="btn danger challenge-restart" id="challenge-restart" type="button">Restart / change challenge</button>`:state.challenge?`<p class="eyebrow">Active challenge</p><h3>${esc(state.challenge.name)}</h3><div class="challenge-goal"><span>My challenge</span><b>${esc(state.challenge.goal||'No goal added yet.')}</b></div><p>Day ${Math.min(state.challenge.day+1,state.challenge.days)} of ${state.challenge.days}</p><progress max="${state.challenge.days}" value="${state.challenge.day}" style="width:100%"></progress>${state.challenge.goal?`<form id="challenge-task" class="form-grid"><label class="challenge-check"><input type="checkbox" ${state.challenge.todayDone?'checked':''}> Today's task complete: keep this challenge for today.</label><button class="btn btn-primary" type="submit">Save today's progress</button></form>`:`<form id="challenge-goal-form" class="form-grid challenge-form"><label>What am I challenging myself to?<textarea name="goal" required maxlength="300" placeholder="For example: No alcohol for 24 hours."></textarea></label><button class="btn btn-primary" type="submit">Start challenge</button></form>`}<button class="btn danger challenge-restart" id="challenge-restart" type="button">Restart / change challenge</button>`:'<p>Select a challenge above to begin.</p>'}</section></div>`;
      el.querySelectorAll('[data-challenge]').forEach(b=>b.onclick=()=>{const o=options.find(x=>x.days===Number(b.dataset.challenge));state.challenge={...o,start:today(),day:0,todayDone:false,goal:''};save();Views.challenges(el)});
      el.querySelector('#open-challenge')?.addEventListener('click',()=>{
        state.challenge={name:'Open challenge',open:true,start:today(),day:0,todayDone:false,goal:'',days:24};
        save();Views.challenges(el);
      });
      const openForm=el.querySelector('#open-challenge-form');
      if(openForm){
        openForm.onsubmit=e=>{
          e.preventDefault();
          const data=new FormData(e.target),goal=data.get('goal').trim(),days=Math.round(Number(data.get('days')));
          if(!goal||!Number.isFinite(days)||days<1||days>365)return;
          state.challenge.goal=goal;
          state.challenge.days=days;
          state.challenge.name='Open challenge';
          save();Views.challenges(el);
        };
      }
      const goalForm=el.querySelector('#challenge-goal-form');
      if(goalForm){
        goalForm.onsubmit=e=>{
          e.preventDefault();
          const goal=new FormData(e.target).get('goal').trim();
          if(!goal)return;
          state.challenge.goal=goal;
          save();
          Views.challenges(el);
        };
      }
      const task=el.querySelector('#challenge-task');
      if(task){
        task.onsubmit=e=>{
          e.preventDefault();
          state.challenge.todayDone=e.target.querySelector('input').checked;
          if(state.challenge.todayDone){
            state.challenge.day=Math.min(state.challenge.days,state.challenge.day+1);
            const complete=state.challenge.day>=state.challenge.days;
            toast(complete?'Challenge complete — take a moment to celebrate.':"Today's task saved.");
            if(complete){
                showNotification('REBOOT challenge complete','Take a moment to celebrate your reset.');
            }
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
      const syncCopy=Auth.mode==='cloud'
        ? (Auth.user?(Auth.syncStatus==='Cloud sync active'?'Signed in and synced with Cloudflare D1.':'Signed in. Cloud sync is temporarily unavailable.'):'Sign in to sync this account across devices.')
        : 'Local mode: data is stored in this browser/device.';
      el.innerHTML=`<section class="card"><h3>Account & sync</h3><p>${esc(syncCopy)}</p><p class="sync-status">${Auth.user?`Signed in as ${esc(Auth.user.email)}`:''}</p>${Auth.mode==='cloud'?`<div class="settings-row"><div><b>Firebase account</b><br><small>${Auth.user?'Manage this account using the sign-out controls.':'Authentication is required to sync.'}</small></div><button class="btn" id="account-action" type="button">${Auth.user?'Log out':'Sign in'}</button></div>`:''}</section><section class="card"><h3>Notifications</h3><p>Receive a browser notification when focus sessions and challenges finish.</p><div class="settings-row"><div><b>Focus & completion notifications</b><br><small>${state.notificationsEnabled?'Enabled':'Optional — only used after you allow them.'}</small></div><button class="btn" id="notification-toggle" type="button">${state.notificationsEnabled?'Disable':'Enable'}</button></div></section><section class="card"><h3>Data & privacy</h3><p>${Auth.mode==='cloud'?'Your account data is synced to Cloudflare D1 and remains available as a local backup in this browser.':'Data is stored in this browser/device and does not automatically sync across devices.'}</p><div class="settings-row"><div><b>Export data</b><br><small>Download a JSON backup.</small></div><button class="btn" id="export-data" type="button">Export</button></div><div class="settings-row"><div><b>Import data</b><br><small>Restore a REBOOT backup.</small></div><label class="btn">Import<input id="import-data" type="file" accept="application/json" hidden></label></div><div class="settings-row"><div><b>Clear all data</b><br><small>Remove all saved REBOOT data from this browser.</small></div><button class="btn danger" id="clear-data" type="button">Clear</button></div></section>`;
      el.querySelector('#account-action')?.addEventListener('click',()=>Auth.user?Auth.logout():Auth.open());
      el.querySelector('#notification-toggle').onclick=async()=>{
        if(state.notificationsEnabled){state.notificationsEnabled=false;save();Views.settings(el);return;}
        if(!('Notification' in window)){toast('Browser notifications are not supported');return;}
        try{
          const permission=await Notification.requestPermission();
          if(permission!=='granted'){toast('Notification permission was not granted');return;}
          state.notificationsEnabled=true;save();
          await showNotification('REBOOT notifications enabled','You will receive notifications when focus sessions and challenges finish.');
          toast('Notifications enabled');Views.settings(el);
        }catch{toast('Could not enable notifications')}
      };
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
    wakeLock:null,
    async requestWakeLock(){
      if(!('wakeLock' in navigator)) return;
      try{
        this.wakeLock=await navigator.wakeLock.request('screen');
      }catch{}
    },
    async releaseWakeLock(){
      try{
        await this.wakeLock?.release();
      }catch{}
      this.wakeLock=null;
    },
    mount(el){
      let duration=25*60,remaining=duration,endAt=null,id=null,running=false;
      const display=el.querySelector('#timer-display');
      const paint=()=>{const m=Math.floor(remaining/60),s=remaining%60;display.textContent=`${m}:${String(s).padStart(2,'0')}`;document.title=running?`${display.textContent} — REBOOT`:'REBOOT'};
      const stop=()=>{clearInterval(id);id=null;running=false;Timer.releaseWakeLock();paint()};
      const tick=()=>{remaining=Math.max(0,Math.ceil((endAt-Date.now())/1000));paint();if(remaining<=0){stop();Timer.complete(duration/60)}};
      el.querySelector('#timer-start').onclick=()=>{if(running)return;if(remaining<=0)remaining=duration;running=true;endAt=Date.now()+remaining*1000;id=setInterval(tick,250);Timer.requestWakeLock()};
      el.querySelector('#timer-pause').onclick=()=>{if(!running)return;remaining=Math.max(0,Math.ceil((endAt-Date.now())/1000));stop()};
      el.querySelector('#timer-reset').onclick=()=>{stop();remaining=duration;paint()};
      el.querySelectorAll('[data-minutes]').forEach(b=>b.onclick=()=>{stop();duration=Number(b.dataset.minutes)*60;remaining=duration;el.querySelectorAll('[data-minutes]').forEach(x=>x.classList.toggle('active',x===b));paint()});
      el.querySelector('#custom-timer').onclick=()=>{const value=prompt('Minutes (1–180)',String(duration/60));const minutes=Number(value);if(Number.isFinite(minutes)&&minutes>=1&&minutes<=180){stop();duration=Math.round(minutes)*60;remaining=duration;el.querySelectorAll('[data-minutes]').forEach(x=>x.classList.remove('active'));paint()}else if(value!==null)toast('Enter a number from 1 to 180')};
      document.addEventListener('visibilitychange',()=>{
        if(document.visibilityState==='visible' && running) Timer.requestWakeLock();
      });
      paint();
    },
    complete(minutes){state.focusSessions.push({date:today(),minutes:Number(minutes),completedAt:new Date().toISOString()});save();toast('Focus session complete');showNotification('REBOOT focus complete',`${minutes} focused minutes recorded.`)}
  };

  // Wrap timer completion so it is recorded once and dashboard/history refresh naturally.
  const originalComplete=Timer.complete;
  Timer.complete=function(minutes){originalComplete(minutes)};

  window.REBOOT={state,save};
  document.addEventListener('DOMContentLoaded',()=>{
    UI.init();
    Auth.init();
    App.restoreView();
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

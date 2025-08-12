const { Plugin, ItemView } = require('obsidian');
const VIEW_TYPE = 'druids-magic-little-adhd-helper-view';

class DruidHelperPlugin extends Plugin {
  constructor(app, manifest){ super(app, manifest);
    this.state = { score:0, tasks:[], habits:[], settings:{ confetti:true, sounds:true, theme:'light' } };
  }
  async onload(){
    await this.loadState();
    this.addRibbonIcon('checkbox','Open Druid’s Helper',()=>this.activateView());
    this.addCommand({ id:'open-druid-helper', name:'Open Druid’s Helper', callback:()=>this.activateView() });
    this.registerView(VIEW_TYPE, leaf => new DruidHelperView(leaf, this));
    if(this.app.workspace.getLeavesOfType(VIEW_TYPE).length===0){
      await this.app.workspace.getRightLeaf(false).setViewState({ type: VIEW_TYPE, active: true });
    }
  }
  onunload(){ this.app.workspace.detachLeavesOfType(VIEW_TYPE); }
  async activateView(){
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE);
    if(leaves.length) this.app.workspace.revealLeaf(leaves[0]);
    else await this.app.workspace.getRightLeaf(false).setViewState({ type: VIEW_TYPE, active: true });
  }
  async loadState(){ const data = await this.loadData(); if(data) Object.assign(this.state, data); }
  async saveState(){ await this.saveData(this.state); }
}

class DruidHelperView extends ItemView{
  constructor(leaf, plugin){ super(leaf); this.plugin=plugin; this.sprintTimer=null; this.sprintRemaining=0; }
  getViewType(){ return VIEW_TYPE; }
  getDisplayText(){ return "Druid’s Magic Little ADHD Helper"; }
  async onOpen(){ this.render(); }
  async onClose(){}

  render(){
    const root=this.containerEl; root.empty();
    document.body.toggleClass('mli-dark', this.plugin.state.settings.theme==='dark');
    const wrap=root.createDiv({cls:'mli-wrap'});

    const today=wrap.createDiv({cls:'mli-card'});
    today.createEl('h2',{text:'Vandaag'});
    const row=today.createDiv({cls:'mli-row'});
    const btnSprint=row.createEl('button',{cls:'mli-btn primary',text:'Start 2‑minuten sprint'}); btnSprint.onclick=()=>this.startSprint(today);
    const btnTiny=row.createEl('button',{cls:'mli-btn',text:'Geef me 1 piepklein stapje'}); btnTiny.onclick=()=>this.showTinyStep(today);
    const tiny=today.createEl('p',{cls:'mli-hint',text:''});
    const timerRow=today.createDiv({cls:'mli-row'}); timerRow.style.display='none';
    const timerText=timerRow.createEl('span',{text:'02:00'});
    const btnStop=timerRow.createEl('button',{cls:'mli-btn ghost',text:'Stop'}); btnStop.onclick=()=>{ clearInterval(this.sprintTimer); timerRow.style.display='none'; };

    const habits=wrap.createDiv({cls:'mli-card'}); habits.createEl('h3',{text:'Mijn vaste ronden'});
    const habitList=habits.createEl('ul',{cls:'mli-list'});
    this.plugin.state.habits.forEach((h,i)=>this.renderRow(habitList,h,()=>this.toggleHabit(i),()=>this.delHabit(i)));
    const hRow=habits.createDiv({cls:'mli-row'});
    const hInput=hRow.createEl('input',{type:'text',placeholder:'Nieuwe vaste ronde…'});
    const hAdd=hRow.createEl('button',{cls:'mli-btn',text:'+'}); hAdd.onclick=()=>{ const t=hInput.value.trim(); if(!t) return; this.plugin.state.habits.push({title:t,done:false}); hInput.value=''; this.saveAndRerender(); };

    const tasks=wrap.createDiv({cls:'mli-card'}); tasks.createEl('h3',{text:'Taken'});
    const taskList=tasks.createEl('ul',{cls:'mli-list'});
    this.plugin.state.tasks.forEach((t,i)=>this.renderRow(taskList,t,()=>this.toggleTask(i),()=>this.delTask(i)));
    const tRow=tasks.createDiv({cls:'mli-row'});
    const tInput=tRow.createEl('input',{type:'text',placeholder:'Nieuwe taak…'});
    const tAdd=tRow.createEl('button',{cls:'mli-btn',text:'+'}); tAdd.onclick=()=>{ const t=tInput.value.trim(); if(!t) return; this.plugin.state.tasks.push({title:t,done:false}); tInput.value=''; this.saveAndRerender(); };

    const pet=wrap.createDiv({cls:'mli-card'}); pet.createEl('h3',{text:'Je uiltje'});
    const score=pet.createEl('p',{cls:'mli-big',text:this.plugin.state.score+' punten'});
    const petFace=pet.createEl('div',{cls:'mli-pet',text:this.petEmoji(this.plugin.state.score)});
    const mood=pet.createEl('p',{cls:'mli-hint',text:this.petMood(this.plugin.state.score)});

    const settings=wrap.createDiv({cls:'mli-card'});
    const det=settings.createEl('details'); det.createEl('summary',{text:'Instellingen & uitleg'});
    const sDiv=det.createDiv();
    const confLbl=sDiv.createEl('label'); const conf=confLbl.createEl('input',{type:'checkbox'}); conf.checked=this.plugin.state.settings.confetti; conf.onchange=()=>{ this.plugin.state.settings.confetti=conf.checked; this.saveOnly(); }; confLbl.appendText(' Confetti na afronden');
    const sndLbl=sDiv.createEl('label'); const snd=sndLbl.createEl('input',{type:'checkbox'}); snd.checked=this.plugin.state.settings.sounds; snd.onchange=()=>{ this.plugin.state.settings.sounds=snd.checked; this.saveOnly(); }; sndLbl.appendText(' Vogelgeluid bij beloning');
    const themeLbl=sDiv.createEl('label'); themeLbl.appendText(' Thema: ');
    const sel=themeLbl.createEl('select'); ['light','dark'].forEach(v=>{ const o=sel.createEl('option',{value:v,text:(v==='light'?'Licht':'Donker')}); if(this.plugin.state.settings.theme===v) o.selected=true; });
    sel.onchange=()=>{ this.plugin.state.settings.theme=sel.value; this.render(); this.saveOnly(); };
    sDiv.createEl('p',{text:'Tip: maak taken mini. Elk vinkje = punt. Je uiltje groeit mee!'});
    const exportBtn=sDiv.createEl('button',{cls:'mli-btn secondary',text:'Exporteer data'}); exportBtn.onclick=()=>this.exportData();
    const importInput=sDiv.createEl('input',{type:'file',accept:'.json'});
    importInput.onchange=async()=>{ const f=importInput.files?.[0]; if(!f) return; const txt=await f.text(); try{ const data=JSON.parse(txt); Object.assign(this.plugin.state,data); this.saveAndRerender(); }catch{ new this.app.Notice('Ongeldig JSON-bestand'); } importInput.value=''; };

    this.refs={ tiny, timerRow, timerText, score, petFace, mood };
  }

  renderRow(listEl,item,onToggle,onDelete){
    const li=listEl.createEl('li');
    const chk=li.createEl('input',{type:'checkbox'}); chk.checked=!!item.done; chk.onclick=onToggle;
    li.createEl('span',{text:item.title});
    const del=li.createEl('button',{cls:'mli-btn ghost',text:'×'}); del.onclick=onDelete;
  }

  petEmoji(s){ if(s>=30) return '🦉💫'; if(s>=15) return '🦉🌙'; if(s>=5) return '🦉✨'; return '🦉'; }
  petMood(s){ if(s>=30) return 'Je uil ziet alles met wijze ogen'; if(s>=15) return 'Je uiltje spreidt zijn vleugels'; if(s>=5) return 'Je uiltje fladdert zacht'; return 'Je uiltje kijkt nieuwsgierig…'; }
  randomMood(){ return ['blij','trots','kalm','ondeugend','dapper'][Math.floor(Math.random()*5)]; }

  toggleTask(i){ const t=this.plugin.state.tasks[i]; if(!t) return;
    if(!t.done){ t.done=true; this.award(2,'Taak afgerond – +2 punten'); }
    else { t.done=false; this.plugin.state.score=Math.max(0,this.plugin.state.score-2); }
    this.saveAndRerender();
  }
  delTask(i){ this.plugin.state.tasks.splice(i,1); this.saveAndRerender(); }

  toggleHabit(i){ const h=this.plugin.state.habits[i]; if(!h) return;
    if(!h.done){ h.done=true; this.award(1,'Ronde gezet – +1 punt'); }
    else { h.done=false; }
    this.saveAndRerender();
  }
  delHabit(i){ this.plugin.state.habits.splice(i,1); this.saveAndRerender(); }

  showTinyStep(){
    const pool=[
      "Raak alleen het {item} even aan",
      "Loop erheen en adem 3× rustig",
      "Zet 2 minuten op de klok en begin",
      "Doe enkel het eerste hoekje",
      "Leg het klaar voor straks",
      "Schrijf 1 zinnetje: wat is de allereerste stap?",
      "Stuur 1 appje om hulp",
      "Zet muziek/podcast aan en doe 30 seconden",
      "Kies de makkelijkste variant",
      "3–2–1… ga 20 seconden"
    ];
    const all=this.plugin.state.tasks.concat(this.plugin.state.habits);
    const item=all.length?all[Math.floor(Math.random()*all.length)].title.split(/\s+/)[0]:'taak';
    this.refs.tiny.setText('🪄 '+pool[Math.floor(Math.random()*pool.length)].replace('{item}',item));
  }

  startSprint(){
    this.refs.timerRow.style.display='';
    this.sprintRemaining=120;
    this.refs.timerText.setText('02:00');
    clearInterval(this.sprintTimer);
    this.sprintTimer=setInterval(()=>{
      this.sprintRemaining--;
      const m=String(Math.floor(this.sprintRemaining/60)).padStart(2,'0');
      const s=String(this.sprintRemaining%60).padStart(2,'0');
      this.refs.timerText.setText(`${m}:${s}`);
      if(this.sprintRemaining<=0){
        clearInterval(this.sprintTimer);
        this.refs.timerRow.style.display='none';
        this.award(1,'Sprint gehaald – +1 punt');
        this.saveAndRerender();
      }
    },1000);
  }

  award(points,msg){
    this.plugin.state.score+=points;
    this.toast(msg);
    if(this.plugin.state.settings.confetti) this.confetti();
    if(this.plugin.state.settings.sounds) this.birdTweet();
    this.refs.score?.setText(this.plugin.state.score+' punten');
    this.refs.petFace?.setText(this.petEmoji(this.plugin.state.score));
    this.refs.mood?.setText('Je uiltje voelt zich '+this.randomMood()+'.');
  }

  toast(text){
    const n=this.containerEl.createDiv();
    n.setAttr('style','position:fixed;left:50%;bottom:1.4rem;transform:translateX(-50%);padding:10px 14px;background:rgba(0,0,0,.75);color:#fff;border-radius:12px;font-size:14px;z-index:9999');
    n.setText(text); setTimeout(()=>n.remove(),1500);
  }

  birdTweet(){
    try{
      const ctx=new (window.AudioContext||window.webkitAudioContext)();
      const osc=ctx.createOscillator();
      const gain=ctx.createGain();
      osc.type='sine';
      osc.frequency.setValueAtTime(1200,ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(2400,ctx.currentTime+0.08);
      gain.gain.setValueAtTime(0.0001,ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08,ctx.currentTime+0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+0.2);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime+0.22);
    }catch{}
  }

  confetti(){
    for(let i=0;i<60;i++){
      const s=this.containerEl.createDiv();
      s.setAttr('style',`position:fixed;left:${window.innerWidth/2}px;bottom:10px;width:4px;height:6px;background:${getComputedStyle(document.documentElement).getPropertyValue('--confetti')||'#9be7aa'};opacity:.9;z-index:9998;transform:translate(-50%,0)`);
      const vx=(Math.random()-.5)*6, vy=-Math.random()*8-4;
      let x=window.innerWidth/2, y=window.innerHeight-30, life=70+Math.random()*30;
      const step=()=>{ if(--life<=0) return s.remove(); x+=vx; y+=vy; vy+=.18; s.style.left=x+'px'; s.style.top=y+'px'; requestAnimationFrame(step); }; step();
    }
  }

  exportData(){
    const data=JSON.stringify(this.plugin.state,null,2);
    const blob=new Blob([data],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download='druid-helper-data.json'; a.click();
    URL.revokeObjectURL(url);
  }

  async saveOnly(){ await this.plugin.saveState(); }
  async saveAndRerender(){ await this.plugin.saveState(); this.render(); }
}
module.exports = DruidHelperPlugin;

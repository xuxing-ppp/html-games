// Short wooden clicks and metallic partials. Limit simultaneous impacts in dense battles.
(function(){
  const button=document.getElementById('btnSound');
  let context,master,enabled=true;
  const cooldown={};
  function refresh(){
    button.textContent=enabled?'音效 开':'音效 关';
    button.setAttribute('aria-pressed',String(enabled));
    if(master)master.gain.setTargetAtTime(enabled ? .58 : 0,context.currentTime,.01);
  }
  function unlock(){
    if(!enabled||!window.AudioContext)return;
    try{
      if(!context){
        context=new window.AudioContext();
        master=context.createGain();master.connect(context.destination);refresh();
      }
      if(context.state==='suspended')context.resume().catch(()=>{});
    }catch{enabled=false;refresh();}
  }
  function note(f,end,duration,volume,delay=0,type='sine'){
    if(!enabled||!master)return;
    const t=context.currentTime+delay,node=context.createOscillator(),gain=context.createGain();
    node.type=type;
    node.frequency.setValueAtTime(f,t);node.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(volume,t+.004);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    node.connect(gain);gain.connect(master);node.start(t);node.stop(t+duration+.01);
  }
  function cue(kind){
    if(!enabled||!master||context.state!=='running'||cooldown[kind]>context.currentTime)return;
    cooldown[kind]=context.currentTime+(kind==='strike' ? .067 : .13);
    if(kind==='possess'){
      note(392,523,.16,.09);note(784,784,.25,.07,.085,'triangle');
    }else if(kind==='swing')note(340,95,.16,.09,0,'triangle');
    else if(kind==='cast'){
      note(350,700,.18,.13,0,'triangle');note(700,1050,.25,.055,.075);
    }else if(kind==='strike'){
      note(265,77,.08,.17,0,'triangle');note(951,863,.09,.036);
    }else if(kind==='clash'){
      note(1284,1211,.16,.035);note(1742,1720,.13,.018);
    }else if(kind==='shot')note(660,210,.13,.056,0,'triangle');
    else if(kind==='blast'){note(142,34,.38,.3,0,'triangle');note(315,55,.18,.1);}
  }
  function start(){
    unlock();
    [196,294,392].forEach((frequency,i)=>note(frequency,frequency,.3,.13,.105*i,'triangle'));
  }
  function finish(winner){
    const chord=winner==='draw'||(W.Campaign.active&&winner==='blue')?[330,294,220]:[392,494,587,784];
    chord.forEach((frequency,i)=>note(frequency,frequency,.52,.11,.13*i,'triangle'));
  }
  try{enabled=localStorage.getItem('war-sound')!=='off';}catch{}
  button.onclick=()=>{
    enabled=!enabled;unlock();refresh();note(460,360,.1,.1);
    try{localStorage.setItem('war-sound',enabled?'on':'off');}catch{}
  };
  refresh();
  W.Sound={cue,start,finish};
})();

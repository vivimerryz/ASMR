import {sounds} from './sounds.js';
import {load,save,clear,samples} from './storage.js';
import {videoChoices,gameChoices} from './resources.js';
const $=id=>document.getElementById(id);
let state=load();
const validChoice=id=>sounds.some(item=>item.id===id)||videoChoices.some(item=>item.id===id);
let recommendation=validChoice(state.recommendation)?state.recommendation:validChoice(state.sound)?state.sound:null;
let sound=validChoice(state.selectedSound)?state.selectedSound:(recommendation||sounds[0].id), ctx, master, voices=[], last=0;
let recording=null;
const saved=()=>{$('saved').textContent=save(state)?'Saved in this browser • on this computer only':'Saving is unavailable in this browser. You can still play.';};
function show(){ $('start').hidden=true;$('studio').hidden=false;$('echo').textContent=state.message;$('reply').textContent=state.reply;showRecommendation(); }
if(typeof state.message==='string'&&typeof state.reply==='string')show();
for(const text of samples){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{$('feeling').value=text;};$('samples').append(b);}
$('form').onsubmit=async e=>{e.preventDefault();const message=$('feeling').value.trim();if(!message)return;$('next').disabled=true;$('next').textContent='Thinking…';$('error').textContent='';try{const choices=[...sounds.map(({id,name,category})=>({id,name,type:'sound',category})),...videoChoices];const r=await fetch('/api/calm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,choices})});const data=await r.json();if(!r.ok){const detail=data.error||{};throw Error(detail.message||'The AI could not answer just now.');}recommendation=data.recommendation;sound=recommendation;state={message,reply:data.reply,sound:recommendation,selectedSound:recommendation};saved();show();select();}catch(e){$('error').textContent=e.message.includes('fetch')?'Could not connect to the app. Please check that it is running, then try again.':e.message;}finally{$('next').disabled=false;$('next').textContent='Next →';}};
for(const item of sounds){const b=document.createElement('button');b.type='button';b.dataset.sound=item.id;b.textContent=item.icon+' '+item.name;b.title=item.category;document.querySelector('.sounds').append(b);}
function select(){$('peel-game').hidden=sound!=='peel';$('pad').hidden=sound==='peel'||videoChoices.some(x=>x.id===sound);document.querySelectorAll('[data-sound]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sound===sound)));}
function addResourceLink(container,item){const a=document.createElement('a');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=item.name+' ↗';container.append(a);}
function showRecommendation(){const chosen=sounds.find(x=>x.id===recommendation);const video=videoChoices.find(x=>x.id===recommendation);$('recommendation').replaceChildren();const label=document.createElement('strong');label.textContent=video?'AI pick: '+video.name:'AI pick: '+(chosen?.name||'a gentle sound');$('recommendation').append(label);if(video){const a=document.createElement('a');a.href=video.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Play recommended video ↗';$('recommendation').append(a);}else if(chosen){const b=document.createElement('button');b.type='button';b.className='primary';b.textContent='Play '+chosen.name;b.onclick=()=>play(recommendation);$('recommendation').append(b);}const videos=$('other-videos');videos.replaceChildren();for(const item of videoChoices.filter(x=>x.id!==recommendation))addResourceLink(videos,item);const games=$('other-games');games.replaceChildren();for(const item of gameChoices)addResourceLink(games,item);}
select();document.querySelectorAll('[data-sound]').forEach(b=>b.onclick=()=>{stop();sound=b.dataset.sound;state.selectedSound=sound;if(state.reply)saved();select();});
async function play(soundId=sound){try{const chosen=sounds.find(item=>item.id===soundId);if(!chosen){$('sound-status').textContent='Open the recommended video with the link above.';return;}if(chosen.src){if(recording)return;const audio=new Audio(chosen.src);recording=audio;audio.volume=Math.min(1,Number($('volume').value)/100*(chosen.volumeBoost||1));audio.onended=()=>{if(recording===audio){recording=null;$('sound-status').textContent='Recording finished. Tap to play again.';}};audio.onerror=()=>{if(recording===audio){recording=null;$('sound-status').textContent='This recording could not play. Please try another sound.';}};$('sound-status').textContent='Loading '+chosen.name+'…';await audio.play();if(recording===audio)$('sound-status').textContent='Playing '+chosen.name+' • '+chosen.credit;return;}ctx ||= new AudioContext();await ctx.resume();if(!master){master=ctx.createGain();master.gain.value=Number($('volume').value)/100;master.connect(ctx.destination);}const now=ctx.currentTime;if(now-last<.10)return;last=now;const item=chosen;const duration=item.duration;const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate);const arr=buffer.getChannelData(0);let smooth=0;for(let i=0;i<arr.length;i++){const noise=Math.random()*2-1;smooth=.96*smooth+.04*noise;arr[i]=item.texture==='tap'?smooth*3:item.texture==='noise'?noise*.18:smooth*2;}const src=ctx.createBufferSource();src.buffer=buffer;const gain=ctx.createGain();gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.7,now+.025);gain.gain.exponentialRampToValueAtTime(.001,now+duration);src.connect(gain).connect(master);src.start();voices.push(src);src.onended=()=>{voices=voices.filter(v=>v!==src);src.disconnect();gain.disconnect();};$('sound-status').textContent='Making '+chosen.name+' • tap again or move across the pad.';}catch{$('sound-status').textContent='Sound could not start. Try another browser or check your device sound.';}}
let makerPointer=null,lastMadeNote=0;
const makerPad=$('sound-maker-pad');
let makerTexture='needoh';
const texturePreviews={
  needoh:{title:'NeeDoh-style squishy',image:'/images/needoh-squishy.png'},
  'coconut-oil':{title:'Coconut oil ball',image:'/images/coconut-oil-ball.png'},
  'crunchy-butter':{title:'Crunchy butter',image:'/images/butter-squishy.png'},
  dumplings:{title:'Dumpling squishy',image:'/images/dumpling-squishy.png'}
};
const texturePreview=$('texture-preview');
function closeTexturePreview(){texturePreview.close();}
document.querySelectorAll('[data-maker-texture]').forEach(button=>button.onclick=()=>{
  makerTexture=button.dataset.makerTexture;
  document.querySelectorAll('[data-maker-texture]').forEach(option=>option.setAttribute('aria-pressed',String(option===button)));
  const preview=texturePreviews[button.dataset.preview];
  if(preview){
    $('texture-preview-title').textContent=preview.title;
    $('texture-preview-image').src=preview.image;
    $('texture-preview-image').alt=preview.title;
    $('texture-preview-status').textContent='Tap the picture to hear its squish sound.';
    texturePreview.showModal();
    $('maker-status').textContent=`Showing ${preview.title}. Tap the picture to play its squish sound.`;
  }else if(makerTexture==='sound-pad'){
    $('maker-status').textContent='Sound pad selected. Tap or glide across the pad to make gentle notes.';
  }else{
    $('maker-status').textContent=`${button.textContent.trim()} selected. Tap or glide across the pad to make a sound.`;
  }
});
$('texture-preview-close').onclick=closeTexturePreview;
 $('texture-preview-play').onclick=()=>{
  const rect=makerPad.getBoundingClientRect();
  $('texture-preview-status').textContent=`Playing the ${texturePreviews[makerTexture]?.title||'squishy'} sound.`;
  makeSound({preventDefault:()=>{},clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});
};
texturePreview.addEventListener('click',e=>{if(e.target===texturePreview)closeTexturePreview();});
function playMakerTone(frequency,type,start,duration,peak,slide=0,attack=.025){
  const oscillator=ctx.createOscillator();
  const envelope=ctx.createGain();
  oscillator.type=type;
  oscillator.frequency.setValueAtTime(frequency,start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(35,frequency*Math.pow(2,slide/12)),start+duration*.6);
  envelope.gain.setValueAtTime(.0001,start);
  envelope.gain.linearRampToValueAtTime(peak,start+Math.min(attack,duration*.45));
  envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
  oscillator.connect(envelope).connect(master);
  oscillator.start(start);
  oscillator.stop(start+duration+.01);
  voices.push(oscillator);
  oscillator.onended=()=>{voices=voices.filter(voice=>voice!==oscillator);oscillator.disconnect();envelope.disconnect();};
}
function playMakerNoise(start,duration,cutoff,peak){
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  const source=ctx.createBufferSource();
  const filter=ctx.createBiquadFilter();
  const envelope=ctx.createGain();
  filter.type='lowpass';filter.frequency.value=cutoff;
  source.buffer=buffer;
  envelope.gain.setValueAtTime(.0001,start);
  envelope.gain.linearRampToValueAtTime(peak,start+.004);
  envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
  source.connect(filter).connect(envelope).connect(master);
  source.start(start);source.stop(start+duration+.01);
  voices.push(source);
  source.onended=()=>{voices=voices.filter(voice=>voice!==source);source.disconnect();filter.disconnect();envelope.disconnect();};
}
function playMakerTexture(frequency,now){
  switch(makerTexture){
    case 'coconut-oil':
      playMakerTone(frequency*.58,'sine',now,.82,.42,-1.5);
      playMakerNoise(now,.36,620,.12);
      break;
    case 'slime':
      playMakerTone(frequency,'triangle',now,.72,.28,3);
      playMakerTone(frequency*1.5,'sine',now,.34,.12,-5);
      break;
    case 'water-beads':
      for(let i=0;i<3;i++)playMakerTone(frequency*(1.5+i*.22),'sine',now+i*.1,.24,.22,-3);
      break;
    case 'crunchy-butter':
      playMakerTone(frequency*.52,'sine',now,.34,.2,-3);
      for(const offset of [0,.045,.11,.18,.27])playMakerNoise(now+offset,.045,2100,.18);
      break;
    case 'dumplings':
      playMakerTone(frequency*.7,'triangle',now,.62,.34,-2);
      playMakerNoise(now+.04,.24,900,.1);
      playMakerTone(frequency*1.05,'sine',now+.1,.36,.11,-1);
      break;
    case 'soft-taps':
      playMakerNoise(now,.055,1900,.16);
      playMakerTone(frequency*2,'sine',now,.12,.13,-7);
      break;
    case 'clickers':
      playMakerNoise(now,.025,3600,.22);
      playMakerTone(frequency*3,'sine',now,.07,.2,-12);
      playMakerNoise(now+.055,.018,2800,.14);
      break;
    case 'slow-rising':
      playMakerTone(frequency*.72,'sine',now,1.35,.4,2.5,.48);
      playMakerTone(frequency*1.08,'triangle',now+.12,1.05,.11,1.5,.34);
      playMakerNoise(now+.18,.48,520,.045);
      break;
    case 'taba':
      playMakerTone(frequency*.72,'sine',now,.8,.38,-4,.08);
      playMakerNoise(now+.05,.28,700,.11);
      playMakerTone(frequency*1.04,'triangle',now+.14,.44,.09,-2,.05);
      break;
    case 'sand-squishy':
      playMakerTone(frequency*.5,'triangle',now,.42,.22,-5,.035);
      for(const offset of [0,.03,.07,.1,.14,.18,.22])playMakerNoise(now+offset,.025,850+Math.random()*800,.08);
      break;
    default:
      playMakerTone(frequency,'sine',now,.72,.42,-2);
      playMakerTone(frequency*1.5,'triangle',now,.4,.1,-1);
  }
}
async function makeSound(e){
  e.preventDefault();
  const stamp=performance.now();
  if(stamp-lastMadeNote<95)return;
  lastMadeNote=stamp;
  try{
    ctx ||= new AudioContext();
    await ctx.resume();
    if(!master){master=ctx.createGain();master.gain.value=Number($('volume').value)/100;master.connect(ctx.destination);}
    const rect=makerPad.getBoundingClientRect();
    const x=Math.max(0,Math.min(0.999,(e.clientX-rect.left)/rect.width));
    const y=Math.max(0,Math.min(0.999,(e.clientY-rect.top)/rect.height));
    const notes=[0,2,4,7,9,12];
    const note=notes[Math.floor(x*notes.length)];
    const row=Math.floor(y*3);
    const frequency=220*Math.pow(2,(note+(2-row)*12)/12);
    const now=ctx.currentTime;
    playMakerTexture(frequency,now);
    const textureName=document.querySelector(`[data-maker-texture="${makerTexture}"]`)?.textContent||'Sound pad';
    $('maker-status').textContent=`${textureName}: ${row===0?'high':row===1?'middle':'low'} note. Tap another spot or glide to make a tune.`;
  }catch{$('maker-status').textContent='Sound could not start. Try tapping again or check your device sound.';}
}
makerPad.onpointerdown=e=>{makerPointer=e.pointerId;makerPad.setPointerCapture(e.pointerId);makeSound(e);};
makerPad.onpointermove=e=>{if(makerPointer===e.pointerId)makeSound(e);};
makerPad.onpointerup=makerPad.onpointercancel=()=>{makerPointer=null;};
makerPad.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){const rect=makerPad.getBoundingClientRect();makeSound({preventDefault:()=>{},clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});}};function stop(){makerPointer=null;if(recording){recording.pause();recording.currentTime=0;recording=null;}voices.forEach(v=>{try{v.stop();}catch{}});voices=[];$('sound-status').textContent='Sound stopped. Start again whenever you like.';}
$('pad').onpointerdown=play;$('pad').onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)play();};$('pad').onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();play();}};
$('volume').oninput=()=>{if(recording)recording.volume=Number($('volume').value)/100;if(master)master.gain.setTargetAtTime(Number($('volume').value)/100,ctx.currentTime,.025);};$('stop').onclick=stop;
$('again').onclick=()=>{stop();$('studio').hidden=true;$('start').hidden=false;$('feeling').value='';$('feeling').focus();};
$('forget').onclick=()=>{if(clear()){state={};stop();$('studio').hidden=true;$('start').hidden=false;$('feeling').value='';$('saved').textContent='Saved check-in cleared.';}else $('saved').textContent='Could not clear browser storage.';};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});



// One small peel activity: movement reveals the surface and makes a short sound.
let peeled=0, peelDrag=null, peelStopped=false;
const film=$('peel-film'), surface=$('peel-surface');
function renderPeel(){
  film.style.clipPath=`polygon(${peeled}% 0,100% 0,100% 100%,${peeled}% 100%)`;
  $('peel-status').textContent=peeled>=100?'All peeled! Start again whenever you like.':`${Math.round(peeled)}% peeled • move slowly and enjoy the sound.`;
  $('peel-step').disabled=peeled>=100;
}
function advancePeel(value){if(peeled>=100)return;const next=Math.min(100,Math.max(peeled,value));if(next>peeled){peeled=next;renderPeel();play();}}
surface.onpointerdown=e=>{if(sound!=='peel'||peeled>=100)return;peelStopped=false;peelDrag={id:e.pointerId,x:e.clientX,start:peeled};surface.setPointerCapture(e.pointerId);};
surface.onpointermove=e=>{if(!peelDrag||e.pointerId!==peelDrag.id||peelStopped)return;advancePeel(peelDrag.start+Math.max(0,e.clientX-peelDrag.x)/surface.getBoundingClientRect().width*100);};
surface.onpointerup=surface.onpointercancel=()=>{peelDrag=null;};
$('peel-step').onclick=()=>{peelStopped=false;advancePeel(peeled+10);};
$('peel-reset').onclick=()=>{stop();peeled=0;renderPeel();};
const previousStop=$('stop').onclick;
$('stop').onclick=()=>{peelDrag=null;peelStopped=true;previousStop();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)peelDrag=null;});



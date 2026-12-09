import {sounds} from './sounds.js';
import {load,save,samples} from './storage.js';
import {videoChoices,gameChoices} from './resources.js';
const $=id=>document.getElementById(id);
let state=load();
const validChoice=id=>sounds.some(item=>item.id===id)||videoChoices.some(item=>item.id===id);
const fallbackSound=sounds.find(item=>item.id==='taps')||sounds[0];
let recommendation=validChoice(state.recommendation)?state.recommendation:validChoice(state.sound)?state.sound:fallbackSound.id;
let sound=validChoice(state.selectedSound)?state.selectedSound:(recommendation||sounds[0].id), ctx, master, voices=[], last=0;
const activePlayers=new Map(),sessionSoundIds=new Set();
let sessionHadSound=false,timerTimeout=null,timerTicker=null,timerDeadline=0,breathingTimer=null;
state.favorites=Array.isArray(state.favorites)?state.favorites:[];
state.ratings=Array.isArray(state.ratings)?state.ratings:[];
state.soundRatings=Array.isArray(state.soundRatings)?state.soundRatings:[];
const saved=()=>{$('saved').textContent=save(state)?'Saved in this browser • on this computer only':'Saving is unavailable in this browser. You can still play.';};
function show(){ $('start').hidden=true;$('studio').hidden=false;$('echo').textContent=state.message;$('reply').textContent=state.reply;showStudioPage('sounds',{focus:false});showRecommendation();renderFavorites();renderWeeklySummary();window.scrollTo({top:0,behavior:'smooth'}); }
function showStudioPage(page,{focus=true}={}){const target=page==='tools'?'tools-page':page==='breathing'?'breathing-page':'sound-page';for(const id of ['sound-page','tools-page','breathing-page'])$(id).hidden=id!==target;if(focus){const heading=page==='tools'?'tools-heading':page==='breathing'?'breathing-heading':null;if(heading)$(heading).focus();window.scrollTo({top:0,behavior:'smooth'});}}
if(typeof state.message==='string'&&typeof state.reply==='string')show();
for(const text of samples){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{$('feeling').value=text;};$('samples').append(b);}
const languages=[['Afrikaans','af'],['Albanian','sq'],['Amharic','am'],['Arabic','ar'],['Armenian','hy'],['Assamese','as'],['Aymara','ay'],['Azerbaijani','az'],['Bambara','bm'],['Basque','eu'],['Belarusian','be'],['Bengali','bn'],['Bhojpuri','bho'],['Bosnian','bs'],['Bulgarian','bg'],['Burmese','my'],['Catalan','ca'],['Cebuano','ceb'],['Chinese (Simplified)','zh-CN'],['Chinese (Traditional)','zh-TW'],['Corsican','co'],['Croatian','hr'],['Czech','cs'],['Danish','da'],['Dhivehi','dv'],['Dogri','doi'],['Dutch','nl'],['English','en'],['Esperanto','eo'],['Estonian','et'],['Ewe','ee'],['Filipino','fil'],['Finnish','fi'],['French','fr'],['Frisian','fy'],['Galician','gl'],['Georgian','ka'],['German','de'],['Greek','el'],['Guarani','gn'],['Gujarati','gu'],['Haitian Creole','ht'],['Hausa','ha'],['Hawaiian','haw'],['Hebrew','he'],['Hindi','hi'],['Hmong','hmn'],['Hungarian','hu'],['Icelandic','is'],['Igbo','ig'],['Ilocano','ilo'],['Indonesian','id'],['Irish','ga'],['Italian','it'],['Japanese','ja'],['Javanese','jv'],['Kannada','kn'],['Kazakh','kk'],['Khmer','km'],['Kinyarwanda','rw'],['Konkani','gom'],['Korean','ko'],['Krio','kri'],['Kurdish (Kurmanji)','ku'],['Kurdish (Sorani)','ckb'],['Kyrgyz','ky'],['Lao','lo'],['Latin','la'],['Latvian','lv'],['Lingala','ln'],['Lithuanian','lt'],['Luganda','lg'],['Luxembourgish','lb'],['Macedonian','mk'],['Maithili','mai'],['Malagasy','mg'],['Malay','ms'],['Malayalam','ml'],['Maltese','mt'],['Maori','mi'],['Marathi','mr'],['Meiteilon (Manipuri)','mni-Mtei'],['Mizo','lus'],['Mongolian','mn'],['Nepali','ne'],['Norwegian','no'],['Odia','or'],['Oromo','om'],['Pashto','ps'],['Persian','fa'],['Polish','pl'],['Portuguese','pt'],['Punjabi','pa'],['Quechua','qu'],['Romanian','ro'],['Russian','ru'],['Samoan','sm'],['Sanskrit','sa'],['Scots Gaelic','gd'],['Sepedi','nso'],['Serbian','sr'],['Sesotho','st'],['Shona','sn'],['Sindhi','sd'],['Sinhala','si'],['Slovak','sk'],['Slovenian','sl'],['Somali','so'],['Spanish','es'],['Sundanese','su'],['Swahili','sw'],['Swedish','sv'],['Tajik','tg'],['Tamil','ta'],['Tatar','tt'],['Telugu','te'],['Thai','th'],['Tigrinya','ti'],['Tsonga','ts'],['Turkish','tr'],['Turkmen','tk'],['Twi','tw'],['Ukrainian','uk'],['Urdu','ur'],['Uyghur','ug'],['Uzbek','uz'],['Vietnamese','vi'],['Welsh','cy'],['Xhosa','xh'],['Yiddish','yi'],['Yoruba','yo'],['Zulu','zu']];
for(const [name,code] of languages)$('language-select').append(new Option(name,code));
const sourceTextNodes=[];
const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode(node){return node.parentElement?.closest('select,script,style,#echo')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}});
while(walker.nextNode()){const node=walker.currentNode;if(node.nodeValue.trim())sourceTextNodes.push([node,node.nodeValue]);}
const sourceAttrs=[];
for(const element of document.querySelectorAll('[placeholder],[title],[aria-label]'))for(const attr of ['placeholder','title','aria-label'])if(element.hasAttribute(attr)&&!(element.id==='language-select'&&attr==='aria-label'))sourceAttrs.push([element,attr,element.getAttribute(attr)]);
let translations={};
const phraseList=[...new Set([...sourceTextNodes.map(([,text])=>text),...sourceAttrs.map(([, ,text])=>text),...sounds.flatMap(item=>[item.name,item.category]),...videoChoices.map(item=>item.name),...gameChoices.map(item=>item.name),'AI pick: ','a gentle sound','Play recommended video ↗','Play ','Choose a sound'])];
function localize(text){return translations[text]||text;}
function applyTranslations(){for(const [node,text] of sourceTextNodes)node.nodeValue=localize(text);for(const [element,attr,text] of sourceAttrs)element.setAttribute(attr,localize(text));for(const option of document.querySelectorAll('#mix-a option,#mix-b option,#report-sound option'))option.textContent=localize(sounds.find(item=>item.id===option.value)?.name||option.textContent);document.querySelectorAll('.sound-choice').forEach(button=>{const item=sounds.find(sound=>sound.id===button.dataset.sound);if(item)button.textContent=item.icon+' '+localize(item.name);});document.documentElement.lang=$('language-select').value||'en';}
$('translate-page').onclick=async()=>{const select=$('language-select');const code=select.value;const language=select.selectedOptions[0]?.textContent;if(!code){$('language-status').textContent='Choose a language first.';return;}if(code==='en'){translations={};applyTranslations();$('language-status').textContent='English selected.';return;}$('translate-page').disabled=true;$('language-status').textContent='Translating this page with AI…';try{const cached=localStorage.getItem('asmr-translation-'+code);if(cached)translations=JSON.parse(cached);else{const response=await fetch('/api/translate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({language,phrases:phraseList})});const result=await response.json();if(!response.ok)throw Error(result.error||'Translation is temporarily unavailable.');translations=result.translations||{};localStorage.setItem('asmr-translation-'+code,JSON.stringify(translations));}applyTranslations();$('language-status').textContent='Page translated. Your check-in stays in this app.';}catch(error){translations={};applyTranslations();$('language-status').textContent=error.message+' The page is still usable in English.';}finally{$('translate-page').disabled=false;}};
$('form').onsubmit=async e=>{e.preventDefault();const message=$('feeling').value.trim();if(!message)return;$('next').disabled=true;$('next').firstChild.nodeValue=localize('Thinking…');$('error').textContent='';try{const choices=sounds.map(({id,name,category})=>({id,name,type:'sound',category}));const previousRecommendation=recommendation;const language=$('language-select').selectedOptions[0]?.textContent||'English';const r=await fetch('/api/calm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,choices,previousRecommendation,language})});const data=await r.json();if(!r.ok){const detail=data.error||{};throw Error(detail.message||'The AI could not answer just now.');}recommendation=validChoice(data.recommendation)&&sounds.some(item=>item.id===data.recommendation)?data.recommendation:fallbackSound.id;sound=recommendation;sessionSoundIds.clear();sessionHadSound=false;$('rating-panel').hidden=true;state={...state,message,reply:data.reply,sound:recommendation,recommendation,selectedSound:recommendation};saved();show();select();}catch(e){$('error').textContent=e.message.includes('fetch')?'Could not connect to the app. Please check that it is running, then try again.':e.message;}finally{$('next').disabled=false;$('next').firstChild.nodeValue=localize('Next ');}};
function makeSoundCard(item,favoriteOnly=false){const card=document.createElement('div');card.className='sound-card';const button=document.createElement('button');button.type='button';button.className='sound-choice';button.dataset.sound=item.id;if(favoriteOnly)button.dataset.favoritePlay='true';button.textContent=item.icon+' '+localize(item.name);button.title=localize(item.category);button.onclick=()=>{stop({offerRating:false});sound=item.id;state.selectedSound=sound;if(state.reply)saved();select();if(favoriteOnly)play(sound);};card.append(button);if(!favoriteOnly){const favorite=document.createElement('button');favorite.type='button';favorite.className='favorite-toggle';favorite.dataset.favorite=item.id;favorite.setAttribute('aria-label','Save '+localize(item.name)+' as a favorite');favorite.onclick=()=>toggleFavorite(item.id);card.append(favorite);}return card;}
const selectableSounds=sounds.filter(item=>item.id!=='peel');
for(const item of selectableSounds){$('sound-list').append(makeSoundCard(item));for(const id of ['mix-a','mix-b','report-sound']){const option=document.createElement('option');option.value=item.id;option.textContent=localize(item.name);$(id).append(option);}}
$('mix-a').value=sounds.some(item=>item.id==='rain')?'rain':selectableSounds[0]?.id;
$('mix-b').value=sounds.some(item=>item.id==='taps')?'taps':selectableSounds[1]?.id;
function select(){$('peel-game').hidden=sound!=='peel';$('pad').hidden=sound==='peel'||videoChoices.some(x=>x.id===sound);document.querySelectorAll('[data-sound]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sound===sound)));}
function toggleFavorite(id){state.favorites=state.favorites.includes(id)?state.favorites.filter(item=>item!==id):[...state.favorites,id];saved();renderFavorites();}
function renderFavorites(){const favorites=sounds.filter(item=>state.favorites.includes(item.id));$('favorites-panel').hidden=!favorites.length;$('favorite-list').replaceChildren(...favorites.map(item=>makeSoundCard(item,true)));document.querySelectorAll('[data-favorite]').forEach(button=>{const active=state.favorites.includes(button.dataset.favorite);button.textContent=active?'★':'☆';button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',(active?'Remove ':'Save ')+(sounds.find(item=>item.id===button.dataset.favorite)?.name||'sound')+(active?' from':' as')+' favorites');});}
function addResourceLink(container,item){const a=document.createElement('a');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=item.name+' ↗';container.append(a);}
function showRecommendation(){const chosen=sounds.find(x=>x.id===recommendation);const video=videoChoices.find(x=>x.id===recommendation);$('recommendation').replaceChildren();const label=document.createElement('strong');label.textContent=video?'AI pick: '+video.name:'AI pick: '+(chosen?.name||'a gentle sound');$('recommendation').append(label);if(video){const a=document.createElement('a');a.href=video.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Play recommended video ↗';$('recommendation').append(a);}else if(chosen){const b=document.createElement('button');b.type='button';b.className='primary';b.textContent='Play '+chosen.name;b.onclick=()=>play(recommendation);$('recommendation').append(b);}const videos=$('other-videos');videos.replaceChildren();for(const item of videoChoices.filter(x=>x.id!==recommendation))addResourceLink(videos,item);const games=$('other-games');games.replaceChildren();for(const item of gameChoices)addResourceLink(games,item);}
select();document.querySelectorAll('[data-sound]').forEach(b=>b.onclick=()=>{stop({offerRating:false});sound=b.dataset.sound;state.selectedSound=sound;if(state.reply)saved();select();if(b.dataset.favoritePlay)play(sound);});
function markListened(soundId){sessionHadSound=true;sessionSoundIds.add(soundId);$('rating-panel').hidden=true;}
function finishPlayer(key,player){if(activePlayers.get(key)!==player)return;activePlayers.delete(key);if(activePlayers.size===0&&sessionHadSound)showSoundRatings();}
function stopPlayer(key){const player=activePlayers.get(key);if(!player)return;activePlayers.delete(key);if(player.audio){player.audio.onended=null;player.audio.onerror=null;player.audio.pause();player.audio.currentTime=0;}if(player.source){player.source.onended=null;try{player.source.stop();}catch{}try{player.source.disconnect();}catch{}}if(player.nodes)player.nodes.forEach(node=>{try{node.disconnect();}catch{}});}
async function play(soundId=sound,{key='main',volume=100,loop=$('loop-sound').checked}={}){try{const chosen=sounds.find(item=>item.id===soundId);if(!chosen){$('sound-status').textContent='Open the recommended video with the link above.';return;}if(activePlayers.has(key))return;if(chosen.src){const audio=new Audio(chosen.src);const player={audio,volume,volumeBoost:chosen.volumeBoost||1};audio.loop=loop;audio.volume=Math.min(1,Number($('volume').value)/100*(volume/100)*(chosen.volumeBoost||1));audio.onended=()=>finishPlayer(key,player);audio.onerror=()=>{finishPlayer(key,player);$('sound-status').textContent='This recording could not play. Please try another sound.';};activePlayers.set(key,player);$('sound-status').textContent='Loading '+chosen.name+'…';await audio.play();markListened(soundId);$('sound-status').textContent='Playing '+chosen.name+(loop?' on loop':'')+'.';return;}ctx ||= new AudioContext();await ctx.resume();if(!master){master=ctx.createGain();master.gain.value=Number($('volume').value)/100;master.connect(ctx.destination);}const now=ctx.currentTime;const duration=chosen.duration;const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate);const arr=buffer.getChannelData(0);if(chosen.texture==='crunch'){arr.fill(0);const rate=ctx.sampleRate;for(let burst=0;burst<Math.ceil(duration*24);burst++){const start=Math.floor(Math.random()*(arr.length-rate*.015));const length=Math.floor(rate*(.002+Math.random()*.01));for(let j=0;j<length&&start+j<arr.length;j++)arr[start+j]+=(Math.random()*2-1)*.22*Math.exp(-j/(length*.3));}}else{let smooth=0;for(let i=0;i<arr.length;i++){const noise=Math.random()*2-1;smooth=.96*smooth+.04*noise;arr[i]=chosen.texture==='tap'?smooth*3:chosen.texture==='noise'?noise*.18:smooth*2;}}const source=ctx.createBufferSource();source.buffer=buffer;source.loop=loop;const envelope=ctx.createGain();const layer=ctx.createGain();layer.gain.value=volume/100;envelope.gain.setValueAtTime(0,now);envelope.gain.linearRampToValueAtTime(.7,now+.025);if(loop)envelope.gain.setValueAtTime(.7,now+.025);else envelope.gain.exponentialRampToValueAtTime(.001,now+duration);source.connect(envelope).connect(layer).connect(master);const player={source,nodes:[envelope,layer],layer,volume};activePlayers.set(key,player);source.onended=()=>finishPlayer(key,player);source.start();markListened(soundId);$('sound-status').textContent='Playing '+chosen.name+(loop?' on loop':'')+'.';}catch{$('sound-status').textContent='Sound could not start. Try another browser or check your device sound.';}}
function cancelTimer(){if(timerTimeout)clearTimeout(timerTimeout);if(timerTicker)clearInterval(timerTicker);timerTimeout=timerTicker=null;timerDeadline=0;}
function stop({offerRating=true}={}){makerPointer=null;for(const key of [...activePlayers.keys()])stopPlayer(key);voices.forEach(voice=>{try{voice.stop();}catch{}});voices=[];cancelTimer();if(offerRating&&sessionHadSound)showSoundRatings();$('sound-status').textContent='Sound stopped. Start again whenever you like.';}
function startTimer(){const input=$('sound-timer');const minutes=Number(input.value);if(!Number.isInteger(minutes)||minutes<1||minutes>1440){$('timer-status').textContent='Enter a whole number from 1 to 1440 minutes.';input.focus();return;}cancelTimer();timerDeadline=Date.now()+minutes*60000;$('timer-status').textContent='Stops in '+minutes+':00.';timerTicker=setInterval(()=>{const seconds=Math.max(0,Math.ceil((timerDeadline-Date.now())/1000));$('timer-status').textContent='Stops in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+'.';},1000);timerTimeout=setTimeout(()=>{stop();$('timer-status').textContent='Timer finished. Sound stopped.';},minutes*60000);}
let makerPointer=null,lastMadeNote=0;
const makerPad=$('sound-maker-pad');
let makerTexture='sound-pad';
document.querySelectorAll('[data-maker-texture]').forEach(button=>button.onclick=()=>{
  makerTexture=button.dataset.makerTexture;
  const opening=makerPad.hidden;
  makerPad.hidden=!opening;
  button.setAttribute('aria-pressed',String(opening));
  button.setAttribute('aria-expanded',String(opening));
  $('maker-status').textContent=opening?'Sound Pad is open. Tap or glide across it to make gentle notes.':'Sound Pad is closed.';
});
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
makerPad.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){const rect=makerPad.getBoundingClientRect();makeSound({preventDefault:()=>{},clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});}};
function syncPlayerVolume(player){if(player.audio)player.audio.volume=Math.min(1,Number($('volume').value)/100*(player.volume/100)*(player.volumeBoost||1));else if(player.layer&&ctx)player.layer.gain.setTargetAtTime(player.volume/100,ctx.currentTime,.025);}
function syncOutputVolume(){if(master&&ctx)master.gain.setTargetAtTime(Number($('volume').value)/100,ctx.currentTime,.025);activePlayers.forEach(syncPlayerVolume);}
$('pad').onpointerdown=e=>{e.preventDefault();play(sound,{key:'main',volume:100});};$('pad').onpointermove=e=>{if((e.pointerType==='mouse'||e.buttons)&&!activePlayers.has('main'))play(sound,{key:'main',volume:100});};$('pad').onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();play(sound,{key:'main',volume:100});}};
$('volume').oninput=syncOutputVolume;$('stop').onclick=stop;
$('loop-sound').onchange=()=>activePlayers.forEach(player=>{if(player.audio)player.audio.loop=$('loop-sound').checked;if(player.source)player.source.loop=$('loop-sound').checked;});
$('start-timer').onclick=startTimer;
$('open-tools').onclick=()=>showStudioPage('tools');$('back-to-sounds').onclick=()=>showStudioPage('sounds');$('open-breathing').onclick=()=>showStudioPage('breathing');$('tools-to-breathing').onclick=()=>showStudioPage('breathing');$('breathing-back').onclick=()=>showStudioPage('sounds');
$('mix-volume-a').oninput=()=>{$('mix-value-a').textContent=$('mix-volume-a').value+'%';const player=activePlayers.get('mix-a');if(player){player.volume=Number($('mix-volume-a').value);syncPlayerVolume(player);}};
$('mix-volume-b').oninput=()=>{$('mix-value-b').textContent=$('mix-volume-b').value+'%';const player=activePlayers.get('mix-b');if(player){player.volume=Number($('mix-volume-b').value);syncPlayerVolume(player);}};
$('play-mix').onclick=()=>{const first=$('mix-a').value,second=$('mix-b').value;if(!first||!second||first===second){$('sound-status').textContent='Choose two different sounds to mix.';return;}stop({offerRating:false});$('rating-panel').hidden=true;play(first,{key:'mix-a',volume:Number($('mix-volume-a').value)});play(second,{key:'mix-b',volume:Number($('mix-volume-b').value)});};
$('start-breathing').onclick=()=>{if(breathingTimer)clearInterval(breathingTimer);$('stop-breathing').disabled=false;const started=Date.now();const update=()=>{const elapsed=Math.floor((Date.now()-started)/1000);if(elapsed>=60){clearInterval(breathingTimer);breathingTimer=null;$('stop-breathing').disabled=true;$('breathing-status').textContent='One minute complete. Return to your normal breathing.';return;}const phase=elapsed%10;$('breathing-status').textContent=phase<4?'Breathe in gently…':`Breathe out slowly… ${10-phase}s`;};update();breathingTimer=setInterval(update,1000);};$('stop-breathing').onclick=()=>{if(breathingTimer)clearInterval(breathingTimer);breathingTimer=null;$('stop-breathing').disabled=true;$('breathing-status').textContent='Guide stopped. Return to your normal breathing.';};
function showSoundRatings(){const pending=[...sessionSoundIds];const controls=$('rating-controls');controls.replaceChildren();for(const id of pending){const item=sounds.find(entry=>entry.id===id);if(!item)continue;const row=document.createElement('div');row.className='sound-rating-row';const label=document.createElement('strong');label.textContent=(item.icon||'')+' '+localize(item.name);row.append(label);const buttons=document.createElement('div');buttons.className='rating-buttons';buttons.setAttribute('role','group');buttons.setAttribute('aria-label','Rate '+item.name+' from 1 to 10');for(let score=1;score<=10;score++){const button=document.createElement('button');button.type='button';button.textContent=String(score);button.setAttribute('aria-label',score+' out of 10');button.onclick=()=>recordSoundRating(id,score);buttons.append(button);}row.append(buttons);controls.append(row);} $('rating-panel').hidden=!controls.childElementCount;}
function recordSoundRating(soundId,rating){const now=new Date().toISOString();state.soundRatings.push({soundId,rating:Number(rating),date:now});state.soundRatings=state.soundRatings.filter(item=>Date.now()-Date.parse(item.date)<90*86400000);sessionSoundIds.delete(soundId);saved();renderWeeklySummary();$('rating-status').textContent='Thanks—your sound rating is saved on this device.';if(!sessionSoundIds.size){sessionHadSound=false;$('rating-panel').hidden=true;}else showSoundRatings();}
function renderWeeklySummary(){const since=Date.now()-7*86400000;const recent=(state.soundRatings||[]).filter(item=>Date.parse(item.date)>=since&&Date.parse(item.date)<=Date.now());if(!recent.length){$('weekly-status').textContent='Your sound ratings from the last 7 days will appear here.';return;}const scores=new Map();for(const rating of recent){const score=scores.get(rating.soundId)||{total:0,count:0};score.total+=Number(rating.rating);score.count++;scores.set(rating.soundId,score);}const ranked=[...scores.entries()].sort((a,b)=>b[1].total/b[1].count-a[1].total/a[1].count||b[1].count-a[1].count);const [bestId,best]=ranked[0];const bestName=localize(sounds.find(item=>item.id===bestId)?.name||'your sound');const details=ranked.map(([id,score])=>`${localize(sounds.find(item=>item.id===id)?.name||'Sound')}: ${(score.total/score.count).toFixed(1)}/10 (${score.count})`).join(' · ');$('weekly-status').textContent=`Highest-rated sound: ${bestName} (${(best.total/best.count).toFixed(1)}/10). ${details}`;}
$('report-sound-button').onclick=()=>{const item=sounds.find(entry=>entry.id===$('report-sound').value);if(!item)return;const title=encodeURIComponent('Sound report: '+item.name);const body=encodeURIComponent(`Sound: ${item.name} (${item.id})\nProblem: ${$('report-issue').value}\n\nNo personal details included.`);window.open(`https://github.com/vivimerryz/ASMR/issues/new?title=${title}&body=${body}`,'_blank','noopener,noreferrer');};
$('again').onclick=()=>{stop({offerRating:false});$('studio').hidden=true;$('start').hidden=false;$('feeling').value='';$('feeling').focus();window.scrollTo({top:0,behavior:'smooth'});};

document.addEventListener('visibilitychange',()=>{if(document.hidden)stop({offerRating:false});});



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



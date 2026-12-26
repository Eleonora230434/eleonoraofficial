'use strict';
const SUPABASE_URL='https://gfibzjurpeiibruxpxtc.supabase.co';
const SUPABASE_KEY='sb_publishable_Rgb1a9RORIc5r2odqj751w_4N1v9iND';
const API=SUPABASE_URL+'/rest/v1/';
const headers={apikey:SUPABASE_KEY};
const $=id=>document.getElementById(id);
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fallbackTracks=[
{title:'Ты не ценил мою любовь',audio_url:SUPABASE_URL+'/storage/v1/object/public/music/01_Ty_ne_cenil_moyu_lyubov.mp3'},
{title:'Сердце моё',audio_url:SUPABASE_URL+'/storage/v1/object/public/music/02_Serdtse_moe.mp3'},
{title:'Между нами стены',audio_url:SUPABASE_URL+'/storage/v1/object/public/music/03_Mezhdu_nami_steny.mp3'},
{title:'Не зови меня вновь',audio_url:SUPABASE_URL+'/storage/v1/object/public/music/04_Ne_zovi_menya_vnov.mp3'},
{title:'Соңғы рет',audio_url:SUPABASE_URL+'/storage/v1/object/public/music/05_Songy_ret.mp3'}];
let tracks=[...fallbackTracks],albums=[],current=-1,lang='ru',activeAlbumLinks={};const audio=$('siteAudio');
const words={ru:{choose:'Выберите композицию',play:'Слушать альбом',count:n=>`${n} КОМПОЗИЦИЙ`},kz:{choose:'Әнді таңдаңыз',play:'Альбомды тыңдау',count:n=>`${n} ӘН`},en:{choose:'Choose a track',play:'Listen to album',count:n=>`${n} TRACKS`}};
function fmt(v){return Number.isFinite(v)?`${Math.floor(v/60)}:${String(Math.floor(v%60)).padStart(2,'0')}`:'0:00'}
function renderTracks(){ $('trackList').innerHTML=tracks.map((t,i)=>`<li><span class="num">${String(i+1).padStart(2,'0')}</span><button class="track-play" type="button" data-track="${i}"><span class="track-name">${escapeHtml(t.title)}</span><span class="play-symbol">${i===current&&!audio.paused?'Ⅱ':'♫'}</span></button></li>`).join('');$('heroMeta').textContent=words[lang].count(tracks.length); }
function renderAlbums(){const el=$('albumCards');if(!el)return;el.innerHTML=albums.map((a,i)=>`<button class="album-card ${i===0?'selected':''}" type="button" data-album="${i}"><div class="album-art" ${a.cover_url?`style="background-image:url('${escapeHtml(a.cover_url)}');background-size:cover;background-position:center"`:''}>${a.cover_url?'':escapeHtml(a.title)}</div><span>${escapeHtml(a.title)}</span></button>`).join('');}
async function get(path){const r=await fetch(API+path,{headers});if(!r.ok)throw Error('Database '+r.status);return r.json()}
async function loadAlbum(a){
 if(!a)return;
 $('heroAlbum').textContent=a.title||'ÉLEÓNÓRA';
 $('heroMeta').textContent=words[lang].count(0);
 if(a.cover_url)$('mainCover').src=a.cover_url;
 else $('mainCover').src='assets/eleonora-hero.jpeg';
 activeAlbumLinks=a.links||{};
 applyLinks(activeAlbumLinks);
 document.querySelectorAll('[data-album]').forEach((b,i)=>b.classList.toggle('selected',albums[i]?.id===a.id));
 const ts=await get('tracks?select=id,title,audio_url,sort_order,links&album_id=eq.'+encodeURIComponent(a.id)+'&published=eq.true&order=sort_order.asc');
 tracks=ts;
 current=-1; audio.pause(); audio.removeAttribute('src');
 renderTracks();
 if(!ts.length)$('nowPlaying').textContent='В этом альбоме пока нет опубликованных песен';
}
function applyLinks(obj){
 document.querySelectorAll('[data-platform]').forEach(el=>{
  const url=obj[urlKey(el.dataset.platform)]||obj[el.dataset.platform];
  if(url&&/^https?:\/\//i.test(url)){el.href=url;el.target='_blank';el.rel='noopener noreferrer';el.classList.remove('platform-disabled');el.removeAttribute('aria-disabled');el.removeAttribute('tabindex')}
  else{el.removeAttribute('href');el.classList.add('platform-disabled');el.setAttribute('aria-disabled','true');el.setAttribute('tabindex','-1')}
 });
}
function urlKey(k){return k}
async function load(){
 const status=$('dataStatus');
 if(status)status.textContent='Загружаю опубликованные материалы…';
 try{
  albums=await get('albums?select=id,title,description,cover_url,sort_order,published,links&published=eq.true&order=sort_order.asc');
  if(albums.length){
   renderAlbums();
   await loadAlbum(albums[0]);
  }else{
   tracks=[];current=-1;renderAlbums();renderTracks();applyLinks({});
   $('heroAlbum').textContent='Новые релизы скоро';
   $('heroMeta').textContent=words[lang].count(0);
   $('mainCover').src='assets/eleonora-hero.jpeg';
  }
  const news=await get('news?select=title,content,created_at&published=eq.true&order=created_at.desc');
  $('newsList').innerHTML=news.length?news.map(n=>`<article class="news-card"><h3>${escapeHtml(n.title)}</h3><p>${escapeHtml(n.content)}</p></article>`).join(''):'<article class="news-card"><h3>Новости скоро появятся</h3><p>Следите за обновлениями ÉLEÓNÓRA.</p></article>';
  if(status)status.textContent='Сайт обновлён: данные загружены из кабинета.';
 }catch(e){
  console.error('Ошибка загрузки Supabase:',e);
  if(status)status.textContent='Не удалось загрузить обновления из базы. Проверьте подключение и публикацию записей.';
  tracks=[...fallbackTracks];renderTracks();applyLinks({});
 }
}
async function play(i){if(!tracks.length)return;current=(i+tracks.length)%tracks.length;const t=tracks[current];$('nowPlaying').textContent=t.title;applyLinks(t.links&&Object.keys(t.links).length?t.links:activeAlbumLinks);audio.src=t.audio_url;try{await audio.play()}catch(e){$('nowPlaying').textContent='Не удалось воспроизвести файл. Проверьте ссылку на аудио.'}updatePlayer()}
function updatePlayer(){ $('togglePlay').textContent=audio.paused?'▶':'Ⅱ';$('playerTime').textContent=fmt(audio.currentTime);$('playerDuration').textContent=fmt(audio.duration);if(Number.isFinite(audio.duration)&&audio.duration>0)$('seekBar').value=Math.round(audio.currentTime/audio.duration*1000);document.querySelectorAll('[data-track]').forEach(b=>{const on=Number(b.dataset.track)===current&&!audio.paused;b.classList.toggle('is-playing',on);b.querySelector('.play-symbol').textContent=on?'Ⅱ':'♫'});}
$('trackList').addEventListener('click',e=>{const b=e.target.closest('[data-track]');if(b)play(Number(b.dataset.track))});$('albumCards').addEventListener('click',e=>{const b=e.target.closest('[data-album]');if(b)loadAlbum(albums[Number(b.dataset.album)])});$('listenAlbum').addEventListener('click',()=>play(0));$('togglePlay').addEventListener('click',()=>{if(current<0)play(0);else if(audio.paused)audio.play().catch(()=>{});else audio.pause();updatePlayer()});$('prevTrack').addEventListener('click',()=>play(current<=0?tracks.length-1:current-1));$('nextTrack').addEventListener('click',()=>play(current<0?0:(current+1)%tracks.length));audio.addEventListener('timeupdate',updatePlayer);audio.addEventListener('loadedmetadata',updatePlayer);audio.addEventListener('play',updatePlayer);audio.addEventListener('pause',updatePlayer);audio.addEventListener('ended',()=>play((current+1)%tracks.length));$('seekBar').addEventListener('input',e=>{if(audio.duration)audio.currentTime=Number(e.target.value)/1000*audio.duration});$('lang').addEventListener('change',e=>{lang=e.target.value;renderTracks()});
renderTracks();load();

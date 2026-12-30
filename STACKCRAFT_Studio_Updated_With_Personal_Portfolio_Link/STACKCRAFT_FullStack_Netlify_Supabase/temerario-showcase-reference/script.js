const nav=document.getElementById('nav');
document.getElementById('menuToggle').addEventListener('click',()=>nav.classList.toggle('show'));
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>nav.classList.remove('show')));
document.getElementById('year').textContent=new Date().getFullYear();

// Booklet: cover opens, then the right-hand pages turn one at a time.
const cover=document.getElementById('bookCover');
const pages=[...document.querySelectorAll('.book-page')];
let current=0;
const counter=document.getElementById('pageCounter');
const prev=document.getElementById('prevPage');
const next=document.getElementById('nextPage');
function renderBook(){
  cover.classList.toggle('open',current>0);
  pages.forEach((p,i)=>p.classList.toggle('flipped',i<current-1));
  prev.disabled=current===0;
  next.textContent=current===5?'Back to cover ↺':'Next page →';
  counter.textContent=current===0?'Cover · 00 / 05':`Page ${String(current).padStart(2,'0')} / 05`;
}
next.addEventListener('click',()=>{current=current===5?0:current+1;renderBook()});
prev.addEventListener('click',()=>{current=Math.max(0,current-1);renderBook()});
renderBook();

// Local media preview only. Selected files are not uploaded to the public site.
const input=document.getElementById('mediaInput'), zone=document.getElementById('dropZone'), preview=document.getElementById('mediaPreview');
let objectUrls=[];
function addFiles(files){
  [...files].forEach(file=>{
    if(!file.type.startsWith('image/')&&!file.type.startsWith('video/'))return;
    const url=URL.createObjectURL(file);objectUrls.push(url);
    const card=document.createElement('article');card.className='media-item';
    const media=file.type.startsWith('image/')?document.createElement('img'):document.createElement('video');
    media.src=url;if(media.tagName==='VIDEO'){media.controls=true;media.muted=true}
    const name=document.createElement('p');name.textContent=file.name;
    const remove=document.createElement('button');remove.textContent='Remove';
    remove.addEventListener('click',()=>{URL.revokeObjectURL(url);objectUrls=objectUrls.filter(x=>x!==url);card.remove()});
    card.append(media,name,remove);preview.append(card);
  });
}
input.addEventListener('change',e=>addFiles(e.target.files));
['dragenter','dragover'].forEach(ev=>zone.addEventListener(ev,e=>{e.preventDefault();zone.classList.add('drag')}));
['dragleave','drop'].forEach(ev=>zone.addEventListener(ev,e=>{e.preventDefault();zone.classList.remove('drag')}));
zone.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
window.addEventListener('beforeunload',()=>objectUrls.forEach(URL.revokeObjectURL));

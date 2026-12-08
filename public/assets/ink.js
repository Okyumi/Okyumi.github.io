(() => {
 const d=document,w=window,body=d.body,root=d.documentElement;
 if(w!==w.top||!body.matches('.personal-page,.reading-page'))return;
 const reading=body.classList.contains('reading-page');
 const css=d.createElement('style');css.textContent=`
 html{background:var(--paper)}body.personal-page,body.reading-page{isolation:isolate;min-height:100vh}
 #tide{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;mix-blend-mode:difference}
 .personal-page .timeline{background:transparent!important}
 .personal-page .post-card:before{transition:opacity .2s}
 .personal-page .post-card:hover:before{background:transparent}
 .personal-page .say-box{background:var(--paper)}
 .article-body,.personal-page .post-card{touch-action:pan-y pinch-zoom}
 .tide-hint{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);font:12px Menu,monospace;pointer-events:none;background:var(--paper);color:var(--ink);border:1px solid var(--rule-strong);padding:9px 14px;border-radius:30px;z-index:32;transition:opacity .4s;white-space:nowrap}
 @media(max-width:740px){.tide-hint{bottom:64px}}
 
 .theme-dock{display:flex;align-items:center;gap:6px;z-index:65}
 .ink-switch{display:flex;align-items:center;gap:7px;font:inherit;color:var(--ink);background:var(--paper);border:1px solid var(--rule-strong);padding:10px 13px;border-radius:24px;white-space:nowrap}
 .ink-switch span{width:23px;height:13px;border-radius:12px;background:var(--muted);position:relative}
 .ink-switch span:after{content:"";position:absolute;top:2px;left:2px;width:9px;height:9px;border-radius:50%;background:var(--paper)}
 .ink-switch[aria-checked=true] span{background:var(--ink)}
 .ink-switch[aria-checked=true] span:after{left:12px}
 .ink-switch:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
 @media(max-width:760px){.ink-switch,.theme-toggle{padding:8px 9px;font-size:12px}.personal-page .theme-dock{bottom:0;left:0;right:0;padding:7px 10px calc(7px + env(safe-area-inset-bottom));background:var(--paper);border-top:1px solid var(--rule)}.personal-page .controls-hud{bottom:55px}}
 @media print{#tide,.theme-dock,.theme-samples{display:none!important}}
 `;d.head.append(css);
 const canvas=d.createElement('canvas');canvas.id='tide';canvas.ariaHidden='true';body.append(canvas);
 const ctx=canvas.getContext('2d'),cards=[...d.querySelectorAll('.post-card')];
 const hint=d.createElement('div');hint.className='tide-hint';hint.textContent=w.matchMedia('(hover:hover)').matches?'Move to draw. Pause to let the ink spread.':'Hold a story.';
 const reduced=w.matchMedia('(prefers-reduced-motion:reduce)');
 
 let layers=[],active=null,raf=0,last=0,hold=false;
 const now=()=>performance.now();

 let image,field,scale,inverted=false;
 function syncBase(){
  root.style.removeProperty('--pointer');
  if(!inverted)return;
  const pointer=getComputedStyle(root).getPropertyValue('--pointer');
  const flipped=pointer.replace(/base64,([a-zA-Z0-9+/=]+)/,(_,data)=>{
   const svg=atob(data).replace(/#[0-9a-f]{6}/gi,c=>'#'+(0xffffff^parseInt(c.slice(1),16)).toString(16).padStart(6,'0'));
   return 'base64,'+btoa(svg)
  });
  if(flipped)root.style.setProperty('--pointer',flipped);
 }
 new MutationObserver(syncBase).observe(root,{attributes:true,attributeFilter:['data-d']});
 function paintBase(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(inverted){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)}
 }

 function resize(){
  scale=Math.min(1,Math.sqrt(1250000/(w.innerWidth*w.innerHeight)));
  const W=canvas.width=Math.round(w.innerWidth*scale),H=canvas.height=Math.round(w.innerHeight*scale);
  paintBase();
  image=ctx.createImageData(W,H);field=new Float32Array(W*H);
  for(let i=0;i<W*H;i++){image.data.fill(255,i*4,i*4+3);field[i]=1}
  // A fixed, multiscale paper texture determines local absorption.
  for(const [size,amp] of [[210,.62],[91,.39],[45,.23],[19,.145],[8,.085],[3,.047],[1,.03]]){
   const step=Math.max(1,size*scale),cols=Math.ceil(W/step)+2;
   const grid=Float32Array.from({length:cols*(Math.ceil(H/step)+2)},()=>Math.random()-.5);
   for(let y=0;y<H;y++){
    const row=Math.floor(y/step)*cols,v=y/step%1,fy=v*v*(3-2*v);
    for(let x=0;x<W;x++){
     const i=row+Math.floor(x/step),u=x/step%1,fx=u*u*(3-2*u);
     field[y*W+x]+=amp*((grid[i]*(1-fx)+grid[i+1]*fx)*(1-fy)+(grid[i+cols]*(1-fx)+grid[i+cols+1]*fx)*fy)
    }
   }
  }
 }
 const dock=d.querySelector('.theme-dock');
 const toggle=dock.querySelector('.theme-toggle');
 toggle.lastChild.textContent='Change theme';
 const ink=d.createElement('button');
 ink.type='button';ink.className='ink-switch';ink.setAttribute('role','switch');ink.setAttribute('aria-label','Ink effect');
 dock.append(ink);
 let enabled=true;
 try{enabled=localStorage.getItem('yumi-ink')!=='off'}catch{}
 function updateInk(){
  ink.setAttribute('aria-checked',String(enabled));
  ink.innerHTML='<span aria-hidden="true"></span>Ink '+(enabled?'on':'off');
  canvas.hidden=!enabled;
  if(enabled)resize();else{inverted=false;syncBase();clearInk();hold=false}
 }
 ink.onclick=()=>{enabled=!enabled;updateInk();try{localStorage.setItem('yumi-ink',enabled?'on':'off')}catch{}};
 updateInk();
 w.addEventListener('resize',()=>{if(enabled)resize()});
 let waiting=false,restTimer;
 function rest(card,x,y,touch){
  clearTimeout(restTimer);
  restTimer=w.setTimeout(()=>{
   if(!enabled||!waiting)return;
   waiting=false;begin(card,x,y,touch)
  },3000);
 }
 function stop(){clearTimeout(restTimer);if(active){const t=now();for(const part of layers)if(!part.end){part.end=t;part.frozen=part.radius}active=null;if(!raf)raf=requestAnimationFrame(draw)}}
 function begin(card,x,y,touch=false){
  if(!enabled||active?.card===card)return;
  if(waiting){rest(card,x,y,touch);return}
  stop();active={card,x,y,t:now(),touch};
  layers.push(active);layers=layers.slice(-900);if(!raf)raf=requestAnimationFrame(draw)
 }

 function draw(){
  const t=now();raf=0;
  if(t-last<30){raf=requestAnimationFrame(draw);return}last=t;
  const W=canvas.width,H=canvas.height,buf=image.data;
  layers=layers.filter(a=>!a.end||t-a.end<3200);
  for(let k=3;k<buf.length;k+=4)buf[k]=0;
  for(const a of layers){
   const age=Math.max(0,((a.end||t)-a.t)/1000);
   if(age>.38){hint.style.opacity=0;if(a.touch&&!a.end)hold=true}
   const elapsed=a.end?(t-a.end)/3200:0;
   const dry=elapsed*(1.65-.65*elapsed);
   const pool=reduced.matches?0:Math.min(1,age/.45);
   const fade=(1-pool)*(1-dry)+pool*(1-Math.pow(elapsed,5));
   const X=a.x*scale,Y=a.y*scale;
   const max=Math.min(W,H)*.75;

   // After the pointer moves to a wet edge, keep the old front advancing slowly.
   const growth=.8*(a.slowAt==null?age:a.slowAt+.24*Math.max(0,age-a.slowAt));
   const seed=a.seed??(a.touch?36:13);
   const spreadDistance=a.touch
    ? max*(1-Math.exp(-growth*.22))+Math.hypot(W,H)*.006*growth*growth
    : max*(1-Math.exp(-growth*.088))+Math.hypot(W,H)*.006*growth*growth;
   const r=a.frozen??(reduced.matches?15*scale:scale*seed+spreadDistance);
   if(!a.end && !reduced.matches)a.radius=r;
   const spread=r*1.92,edge=1.1+r*.009;
   const x0=Math.max(0,Math.floor(X-spread)),x1=Math.min(W,Math.ceil(X+spread));
   for(let y=Math.max(0,Math.floor(Y-spread));y<Math.min(H,Y+spread);y++){
    const dy=(y-Y)**2;
    for(let x=x0;x<x1;x++){
     const i=y*W+x,k=i*4+3,dist=Math.sqrt((x-X)**2+dy);
     const depth=r-dist*(1+(field[i]-1)*Math.min(.8,125/(dist+1)));
     // Fibres draw the rim inward at different rates. Leave small wet islands.
     const grain=field[(i+W*37+17)%field.length]-1;
     const loss=pool*dry*r*(1.14+.42*(field[i]-1)+.14*grain);
     const opacity=Math.min(1,Math.max(0,.5+(depth-loss)/(edge+pool*dry*3)));
     buf[k]=Math.max(buf[k],255*fade*opacity)
    }
   }
  }
  // The settled background is independent of each wet layer's lifetime.
  let full=!!active&&!reduced.matches;
  for(let k=3;full&&k<buf.length;k+=4)if(buf[k]<255)full=false;
  if(inverted)for(let k=3;k<buf.length;k+=4)buf[k]=255-buf[k];
  ctx.putImageData(image,0,0);
  if(full){
   inverted=!inverted;syncBase();
   const a=active;
   active=null;layers=[];waiting=true;
   rest(a.card,a.px??a.x,a.py??a.y,a.touch);
  }
  if(layers.some(a=>a.end||!reduced.matches||t-a.t<900))raf=requestAnimationFrame(draw)
 }
 let movedAt=0;
 function clearInk(){
  clearTimeout(restTimer);if(!enabled)waiting=false;
  cancelAnimationFrame(raf);raf=0;layers=[];active=null;
  paintBase();
 }
 w.addEventListener('pagehide',clearInk);
 if(reading){
  d.addEventListener('selectionchange',()=>{if(!w.getSelection().isCollapsed)clearInk()});

 }
 const excluded='.theme-dock, .theme-samples, .controls-hud, button, input, nav, .site-header';
 let finger=null;
 d.addEventListener('pointerdown',e=>{
  hold=false;
  if(!enabled)return;
  if(e.pointerType!=='touch'){if(reading)clearInk();return}
  if(!e.isPrimary||e.target.closest(excluded))return;
  finger=e.pointerId;
  stop();begin(body,e.clientX,e.clientY,true)
 },{passive:true});
 function release(e){
  if(e.pointerId===finger){finger=null;stop()}
 }
 d.addEventListener('pointermove',e=>{
  if(!enabled)return;
  if(reading&&((e.buttons&&e.pointerType==='mouse')||!w.getSelection().isCollapsed)){clearInk();return}
  const x=e.clientX,y=e.clientY;
  const touch=e.pointerType==='touch';if(touch&&finger!==e.pointerId)return;
  if(e.target.closest(excluded)){stop();return}
  if(!movedAt){movedAt=now();w.setTimeout(()=>hint.style.opacity=0,1200)}
  if(!active){begin(body,x,y,touch);return}
  const ox=active.px??active.x,oy=active.py??active.y,dist=Math.hypot(x-ox,y-oy);
  const W=canvas.width,H=canvas.height;
  function inside(u,v){
   const ix=Math.floor(u*scale),iy=Math.floor(v*scale);
   if(ix<0||ix>=W||iy<0||iy>=H)return false;
   for(let n=layers.length-1;n>=0;n--){
    const a=layers[n];if(a.end)continue;
    const delta=Math.hypot(u-a.x,v-a.y)*scale;
    if(delta*(1+(field[iy*W+ix]-1)*Math.min(.8,125/(delta+1))) <= (a.radius??(touch?36:13)*scale))return true;
   }
   return false;
  }
  if(!reduced.matches && inside(x,y)){
   active.px=x;active.py=y;
   const large=layers.some(a=>!a.end&&a.radius>=55*scale);
   if(!touch&&large&&Math.hypot(x-active.x,y-active.y)>22){
    const near=Array.from({length:12},(_,i)=>i*Math.PI/6).some(angle=>{
     const u=x+22*Math.cos(angle),v=y+22*Math.sin(angle);
     return u>=0&&v>=0&&u<w.innerWidth&&v<w.innerHeight&&!inside(u,v)
    });
    if(near){
     active.slowAt=Math.max(0,(now()-active.t)/1000);
     active={card:body,x,y,t:now(),seed:20};
     layers.push(active);
    }
   }
   return
  }
  if(dist<.25)return;
  const count=dist>140?1:Math.ceil(dist/6);
  stop();
  if(!reduced.matches){
   const t=now();
   for(let i=1;i<count;i++)layers.push({x:ox+(x-ox)*i/count,y:oy+(y-oy)*i/count,t:t-1,end:t});
  }else layers=[];
  begin(body,x,y,touch)
 });
 d.documentElement.addEventListener('pointerleave',stop);
 for(const card of cards){
  card.addEventListener('contextmenu',e=>{if(active?.touch)e.preventDefault()});
  card.addEventListener('click',e=>{if(hold){e.preventDefault();hold=false}},true);
  card.addEventListener('focusin',e=>{if(!active&&e.target.matches(':focus-visible')){const r=card.getBoundingClientRect();begin(card,r.left+r.width/2,r.top+50)}});
  card.addEventListener('focusout',stop)
 }
 w.addEventListener('pointerup',release);
 w.addEventListener('pointercancel',release);w.addEventListener('scroll',()=>{if(active?.touch){finger=null;stop()}},{passive:true});w.addEventListener('blur',stop)

})();

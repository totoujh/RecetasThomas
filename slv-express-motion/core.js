/* Motor compartido de las pantallas de Siga la Vaca Express.
   Cada pantalla llama a SLV.start({ data, title, build, render }).
   Todo se dibuja como funcion pura del tiempo t (segundos) para poder renderizar cuadro por cuadro. */
(function(){
const DUR=20, NS='http://www.w3.org/2000/svg', TAU=Math.PI*2;
const $=s=>document.querySelector(s);
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const prog=(t,a,d)=>clamp((t-a)/d);
const lerp=(a,b,p)=>a+(b-a)*p;
const eOut=p=>1-Math.pow(1-p,3);
const eOut5=p=>1-Math.pow(1-p,5);
const eInOut=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
const eBack=p=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(p-1,3)+c1*Math.pow(p-1,2)};
function svgEl(tag,attrs={},parent){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);parent&&parent.appendChild(e);return e}
function h(tag,cls,html){const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
let uid=0;

/* mancha de vaca: contorno suave con lobulos redondos (radio base 100) */
function blob(seed,irr=.42,stretch=.35){
  const r=rng(seed), k=irr/.42;
  const hs=[[2,.20+r()*.10],[3,.10+r()*.09],[4,.03+r()*.05]].map(([f,amp])=>[f,amp*k,r()*TAU]);
  const sx=1+(r()-.5)*stretch, N=40, pts=[];
  for(let i=0;i<N;i++){
    const a=i/N*TAU; let rad=1; for(const [f,amp,ph] of hs)rad+=amp*Math.cos(f*a+ph);
    pts.push([Math.cos(a)*rad*100*sx,Math.sin(a)*rad*100/sx]);
  }
  let d='';
  for(let i=0;i<N;i++){
    const p0=pts[(i-1+N)%N],p1=pts[i],p2=pts[(i+1)%N],p3=pts[(i+2)%N];
    if(i===0)d+=`M${p1[0].toFixed(1)},${p1[1].toFixed(1)}`;
    const c1=[p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6],c2=[p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6];
    d+=`C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d+'Z';
}

/* campo de manchas: grandes primero, medianas y chicas rellenando huecos, con margen parejo */
function spotField(seed,sizes,W,H,gap){
  const r=rng(seed),out=[],radii=[];
  for(const [n,a,b] of sizes)for(let i=0;i<n;i++)radii.push(lerp(a,b,r()));
  radii.sort((x,y)=>y-x);
  for(const R of radii){
    for(let tries=0;tries<600;tries++){
      const x=-R*.4+r()*(W+R*.8), y=-R*.4+r()*(H+R*.8);
      if(out.every(o=>Math.hypot(o.x-x,o.y-y)>o.R+R+gap)){
        out.push({x,y,R,s:R/128,rot:r()*360,seed:Math.floor(r()*1e6),ph:r()*TAU,ax:4+r()*8,ay:4+r()*6,k:1+Math.floor(r()*2),depth:.6+r()*.6});
        break;
      }
    }
  }
  return out;
}
function mountSpots(g,field,fill){field.forEach(s=>{s.nodes=s.nodes||[];s.nodes.push(svgEl('path',{d:blob(s.seed),fill},g))})}
function drawSpots(field,t,par=1){
  for(const s of field){
    const a=t/DUR*TAU;
    const x=s.x+Math.sin(a*s.k+s.ph)*s.ax*s.depth*par, y=s.y+Math.cos(a+s.ph*1.7)*s.ay*s.depth*par;
    const rot=s.rot+Math.sin(a+s.ph)*5, sc=s.s*(1+Math.sin(a*2+s.ph)*.04);
    const tr=`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rot.toFixed(2)}) scale(${sc.toFixed(4)})`;
    for(const n of s.nodes)n.setAttribute('transform',tr);
  }
}
const BIG=[[5,185,240],[9,115,165],[22,48,95]];

/* barridos: manchas que crecen hasta cubrir la pantalla */
function mountWipe(id,seed){
  const r=rng(seed),list=[];
  const centers=[[960,540],[330,250],[1560,270],[380,840],[1540,820],[960,150],[960,930],[90,540],[1830,540]];
  centers.forEach((c,i)=>{list.push({x:c[0],y:c[1],delay:i===0?0:.08+r()*.22,max:i===0?22:9+r()*4,rot:r()*360,
    node:svgEl('path',{d:blob(100+seed*7+i,.35)},$(id))})});
  return list;
}
function drawWipe(list,p){
  for(const b of list){
    const q=eInOut(clamp((p-b.delay)/(1-b.delay)));
    b.node.setAttribute('transform',`translate(${b.x} ${b.y}) rotate(${b.rot+q*40}) scale(${(q*b.max).toFixed(4)})`);
  }
}

/* ---------- precios ---------- */
function price(str,cls=''){
  const w=h('div','pr '+cls),digs=[];
  [...str].forEach(ch=>{
    if(/\d/.test(ch)){const c=h('span','dg'),a=h('b'),b=h('b');c.append(a,b);w.append(c);digs.push({a,b,v:+ch})}
    else{const s=h('span','sy');s.textContent=ch;w.append(s)}
  });
  return {w,digs};
}
function drawPrice(p,off){ // off = pasos que faltan para llegar al valor final
  p.digs.forEach((d,i)=>{
    const o=off*(1+i*.35), pos=d.v-o, f=Math.floor(pos), fr=pos-f;
    d.a.textContent=((f%10)+10)%10; d.b.textContent=(((f+1)%10)+10)%10;
    d.a.style.transform=`translateY(${(-fr*100).toFixed(2)}%)`; d.b.style.transform=`translateY(${((1-fr)*100).toFixed(2)}%)`;
  });
}

/* ---------- foto dentro de mancha, con capas 2.5D ---------- */
function photoBlob(parent,o){
  const {x,y,r,seed=4242,irr=.17,src,fit='cover',green=true,box=.8,stretch=.35}=o;
  const id='pb'+(uid++), R=r*1.5, d=blob(seed,irr,stretch);
  const svg=svgEl('svg',{class:'layer',viewBox:'0 0 1920 1080'},parent);
  const g=green?svgEl('path',{d:blob(seed+777,.3),fill:'#a5cb33'},svg):null;
  const w=svgEl('path',{d,fill:'#fff'},svg);
  const defs=svgEl('defs',{},svg), cp=svgEl('clipPath',{id,clipPathUnits:'userSpaceOnUse'},defs), cpp=svgEl('path',{d},cp);
  const div=h('div','pb');div.style.cssText=`left:${x-R}px;top:${y-R}px;width:${2*R}px;height:${2*R}px;clip-path:url(#${id})`;
  const img=h('img');img.src=src;
  if(fit==='cover')img.style.cssText=`left:${R-r*1.36}px;top:${R-r*1.36}px;width:${r*2.72}px;height:${r*2.72}px;object-fit:cover`;
  else img.style.cssText=`left:${R-r*box}px;top:${R-r*box}px;width:${r*2*box}px;height:${r*2*box}px;object-fit:contain`;
  div.append(img);parent.append(div);
  const ph=(seed%97)/97*TAU, k=r/265;
  return {draw(t,p){
    const pp=Math.max(0,eBack(clamp(p))), a=t/DUR*TAU+ph;
    const px=Math.sin(a)*10*k, py=Math.cos(a*2)*7*k, rot=Math.sin(a)*4, sc=pp*r/100;
    cpp.setAttribute('transform',`translate(${R+px*.6} ${R+py*.6}) rotate(${rot}) scale(${sc})`);
    w.setAttribute('transform',`translate(${x+px*.6} ${y+py*.6}) rotate(${rot}) scale(${sc*1.055})`);
    if(g)g.setAttribute('transform',`translate(${x+r*.13-px*1.6} ${y+r*.11-py*1.6}) rotate(${-rot*2+20}) scale(${sc*1.115})`);
    img.style.transform=`translate(${-px*1.4}px,${-py*1.4}px) scale(${fit==='cover'?1.08+Math.sin(a)*.05:1+Math.sin(a)*.03})`;
  }};
}

/* ---------- tabla con selector verde que invierte colores (mascara) ---------- */
function table(parent,o){
  const {left,top,width,items,rowH,nameSize=37,priceSize=50,head,headH=60}=o;
  const N=items.length, TH=(head?headH:0)+N*rowH, y0=head?headH:0, rows=[], heads=[];
  const els=['','inv'].map(cls=>{
    const T=h('div','table '+cls);T.style.cssText=`left:${left}px;top:${top}px;width:${width}px;height:${TH}px`;
    if(head){const hd=h('div','head',`<span>${head}</span>`);T.append(hd);heads.push(hd.firstChild)}
    items.forEach((it,i)=>{
      const r=h('div','r');r.style.cssText=`top:${y0+i*rowH}px;height:${rowH}px`;
      const nm=h('div','nm',`<span>${it.nombre}</span>`);nm.style.fontSize=nameSize+'px';r.append(nm);
      let ld=null,p=null;
      if(it.precio){ld=h('div','ld','<i></i>');p=price(it.precio);p.w.style.fontSize=priceSize+'px';r.append(ld,p.w)}
      T.append(r);rows[i]=rows[i]||[];rows[i].push({nm:nm.firstChild,ld:ld&&ld.firstChild,p});
    });
    parent.append(T);return T;
  });
  return {draw(t,{t0,hl0,hl1,stagger=.14}){
    const slot=(hl1-hl0)/N;
    heads.forEach(s=>{s.style.transform=`translateY(${(1-eOut(prog(t,t0-.15,.5)))*120}%)`});
    rows.forEach((copies,i)=>{
      const r0=t0+i*stagger, hs=hl0+i*slot;
      const act=eOut(prog(t,hs,.4))*(1-eOut(prog(t,hs+slot-.1,.4)));
      const intro=1-eOut5(prog(t,r0+.2,1.2)), re=(t>hs&&t<hs+1)?1-eOut5(prog(t,hs+.1,.75)):0;
      for(const c of copies){
        c.nm.style.transform=`translateX(${(-(1-eOut5(prog(t,r0,.7)))*105).toFixed(2)}%) translateX(${act*14}px)`;
        if(c.ld)c.ld.style.transform=`scaleX(${eOut(prog(t,r0+.25,.7))})`;
        if(c.p){
          c.p.w.style.visibility=t>=r0+.2?'visible':'hidden';
          c.p.w.style.transform=`scale(${1+act*.08})`;c.p.w.style.transformOrigin='100% 50%';
          drawPrice(c.p,intro*14+re*10);
        }
      }
    });
    const B=els[1];
    if(t<hl0||t>hl1+.5)B.style.clipPath='inset(0 100% 0 0)';
    else{
      const k=Math.min(N-1,Math.floor((t-hl0)/slot)), q=prog(t,hl0+k*slot,.5);
      const from=Math.max(0,k-1), lead=eOut5(q), lag=eInOut(q);
      const a=y0+lerp(from,k,lag)*rowH+Math.min(7,rowH*.06), b=y0+lerp(from,k,lead)*rowH+rowH-Math.min(7,rowH*.06);
      const Rr=(1-eOut5(prog(t,hl0,.5)))*width, L=eInOut(prog(t,hl1,.45))*width;
      B.style.clipPath=`inset(${a}px ${Rr}px ${TH-b}px ${L}px round ${Math.min(22,rowH*.3)}px)`;
    }
  }};
}

/* ---------- tarjeta blanca con manchas (titulo / bajada / precio) ---------- */
function spotCard(parent,o){
  const {left,top,width,height,seed=5,title,titleSize=74,detail,precio,priceSize=70,row=false,from='bottom'}=o;
  const c=h('div','card spot'+(row?' row':''));c.style.cssText=`left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
  const svg=svgEl('svg',{viewBox:`0 0 ${width} ${height}`},c), g=svgEl('g',{},svg);
  const k=Math.sqrt(width*height/88200);
  const field=spotField(seed,[[2,60*k,74*k],[3,34*k,46*k],[6,14*k,26*k]],width,height,12);
  mountSpots(g,field,'#0a0a0a');
  const inn=h('div','in');c.append(inn);
  if(title){const t=h('div','t',title);t.style.fontSize=titleSize+'px';inn.append(t)}
  if(detail)inn.append(h('div','d',detail));
  let p=null,pill=null;
  if(precio){pill=h('div','p');p=price(precio);p.w.style.fontSize=priceSize+'px';p.w.style.height=priceSize*1.5+'px';pill.style.height=priceSize*1.55+'px';pill.append(p.w);inn.append(pill)}
  parent.append(c);
  return {draw(t,{t0,pulses=[]}){
    drawSpots(field,t,.25);
    const pc=eOut5(prog(t,t0,.8)); let pulse=0,re=0;
    for(const s of pulses){const q=prog(t,s,.7); if(q>0&&q<1){pulse=Math.sin(q*Math.PI);re=1-eOut5(q)}}
    c.style.clipPath=from==='bottom'?`inset(${(1-pc)*100}% 0 0 0 round 28px)`:`inset(0 0 ${(1-pc)*100}% 0 round 28px)`;
    c.style.transform=`translateY(${(from==='bottom'?-1:1)*(1-pc)*40}px) scale(${1+pulse*.035})`;
    if(p){pill.style.transform=`scale(${1+pulse*.07}) rotate(${-pulse*2}deg)`;drawPrice(p,(1-eOut5(prog(t,t0+.5,1.1)))*14+re*10)}
  }};
}

/* ---------- tarjeta con lista de opciones y precios en pastilla verde ---------- */
function listCard(parent,o){
  const {left,top,width,rowH=108,items}=o;
  const c=h('div','card list');c.style.cssText=`left:${left}px;top:${top}px;width:${width}px;height:${items.length*rowH+26}px`;
  const ps=items.map(a=>{
    const r=h('div','ar',`<div class="n">${a.nombre}${a.detalle?`<small>${a.detalle}</small>`:''}</div><div class="pill"></div>`);r.style.height=rowH+'px';
    const p=price(a.precio);r.lastChild.append(p.w);c.append(r);return {p,pill:r.lastChild};
  });
  parent.append(c);
  return {draw(t,{t0,pulses=[]}){
    const pa=eOut5(prog(t,t0,.8));
    c.style.clipPath=`inset(0 0 ${(1-pa)*100}% 0 round 28px)`;c.style.transform=`translateY(${(1-pa)*40}px)`;
    ps.forEach((e,i)=>{
      let off=(1-eOut5(prog(t,t0+.6+i*.14,1.1)))*14, pl=0;
      for(const s of pulses){const s2=s+i*.12; if(t>s2&&t<s2+.8){off+=(1-eOut5(prog(t,s2,.7)))*10;pl=Math.sin(prog(t,s2,.7)*Math.PI)}}
      drawPrice(e.p,off);e.pill.style.transform=`scale(${1+pl*.12})`;
    });
  }};
}

/* ---------- armado de la pantalla ---------- */
const OUT0=18.4;
async function start(cfg){
  const stage=$('#stage');
  stage.innerHTML=`
    <svg id="base" class="layer" viewBox="0 0 1920 1080"><g class="spots"></g></svg>
    <div id="scene" class="layer">
      <svg class="layer" viewBox="0 0 1920 1080"><g id="darkSpots"></g></svg>
      <div id="content" class="layer"></div>
      <div id="title"><div class="row" id="titleRow"></div><div class="row" id="titleGreen"></div></div>
      <div id="rule"></div>
    </div>
    <svg id="cover" class="layer" viewBox="0 0 1920 1080"><g class="spots"></g></svg>
    <div id="logo"><img src="assets/logo-positivo.png" alt="Siga la Vaca Express"></div>
    <svg width="0" height="0" style="position:absolute"><defs>
      <clipPath id="wipeIn" clipPathUnits="userSpaceOnUse"></clipPath>
      <clipPath id="wipeOut" clipPathUnits="userSpaceOnUse"></clipPath>
    </defs></svg>`;
  const whiteField=spotField(11,BIG,1920,1080,26), darkField=spotField(29,BIG,1920,1080,26);
  document.querySelectorAll('.spots').forEach(g=>mountSpots(g,whiteField,'#0a0a0a'));
  mountSpots($('#darkSpots'),darkField,'#050505');
  const wipeIn=mountWipe('#wipeIn',3), wipeOut=mountWipe('#wipeOut',8);

  const data=await (await fetch(cfg.data)).json();
  const titleCh=[],titleChG=[];
  if(cfg.titleSize)$('#title').style.fontSize=cfg.titleSize+'px';
  for(const [row,store] of [[$('#titleRow'),titleCh],[$('#titleGreen'),titleChG]])
    [...data.titulo].forEach(c=>{const s=h('span','ch');s.textContent=c;row.append(s);store.push(s)});
  cfg.build($('#content'),data);
  await document.fonts.load('700 50px Poppins'); await document.fonts.ready;
  await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));

  function render(t){
    t=((t%DUR)+DUR)%DUR;
    drawSpots(whiteField,t); drawSpots(darkField,t,1.3);
    const pin=prog(t,.55,1.25), pout=prog(t,OUT0,1.2);
    drawWipe(wipeIn,pin); $('#scene').style.clipPath=pin>=1?'none':'url(#wipeIn)';
    $('#scene').style.visibility=pin<=0?'hidden':'visible';
    drawWipe(wipeOut,pout); $('#cover').style.display=pout<=0?'none':'block'; $('#cover').style.clipPath='url(#wipeOut)';
    const lp=eInOut(prog(t,.65,1.1))*(1-eInOut(prog(t,OUT0+.1,1.1)));
    const size=lerp(560,205,lp), cx=lerp(960,150,lp), cy=lerp(540,140,lp);
    const beat=1+Math.sin(prog(t,0,.6)*Math.PI)*.04*(t<.6?1:0), bob=Math.sin(t/DUR*TAU*4)*4*lp;
    $('#logo').style.transform=`translate(${cx-size*beat/2}px,${cy-size*beat/2+bob}px) scale(${size*beat/560})`;
    titleCh.forEach((c,i)=>{c.style.transform=`translateY(${(1-eOut5(prog(t,1.6+i*.05,.75)))*115}%)`});
    let sh=-1; for(const s of [8.2,13.6]){const q=prog(t,s,1.3); if(q>0&&q<1)sh=q}
    const TG=$('#titleGreen');
    if(sh<0)TG.style.clipPath='inset(0 100% 0 0)';
    else{const c=lerp(-20,120,eInOut(sh));TG.style.clipPath=`polygon(${c-14}% 0,${c+6}% 0,${c-2}% 100%,${c-22}% 100%)`}
    $('#rule').style.transform=`scaleX(${eInOut(prog(t,2.1,.9))})`;
    cfg.render(t);
  }
  window.renderAt=render;
  render(0);
  if(!new URLSearchParams(location.search).has('render')){
    const fit=()=>{const s=Math.min(innerWidth/1920,innerHeight/1080);stage.style.transform=`scale(${s})`};
    addEventListener('resize',fit);fit();
    const t0=performance.now();(function loop(){render((performance.now()-t0)/1000);requestAnimationFrame(loop)})();
  }
}

window.SLV={DUR,TAU,start,h,svgEl,blob,prog,clamp,lerp,eOut,eOut5,eInOut,eBack,price,drawPrice,photoBlob,table,spotCard,listCard};
})();

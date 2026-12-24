(() => {
  const search = document.querySelector('#search');
  if (search) {
    const topic = document.querySelector('#topic'), kind = document.querySelector('#kind');
    const rows = [...document.querySelectorAll('#outputs .output')], count = document.querySelector('#count');
    const simplify = text => text.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    const filter = () => {
      const q = simplify(search.value.trim());
      let visible = 0;
      for (const row of rows) {
        const match = (!topic.value || row.dataset.topic === topic.value) &&
          (!kind.value || row.dataset.kind === kind.value) &&
          (!q || simplify(row.textContent).includes(q));
        row.hidden = !match; visible += Number(match);
      }
      count.textContent = visible ? visible + ' output' + (visible === 1 ? '' : 's') : 'No matching outputs. Try a different search or reset the filters.';
    };
    search.addEventListener('input', filter);
    topic.addEventListener('change', filter);
    kind.addEventListener('change', filter);
    document.querySelector('#reset').addEventListener('click', () => {
      search.value = topic.value = kind.value = ''; filter(); search.focus();
    });
  }
  const citation = document.querySelector('#citation-data');
  if (citation) {
    const data = JSON.parse(citation.textContent), citeText = document.querySelector('#cite-text');
    const status = document.querySelector('#citation-status');
    const buttons = [...document.querySelectorAll('[data-format]')];
    for (const button of buttons) {
      button.addEventListener('click', () => {
        citeText.textContent = data[button.dataset.format];
        for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
        status.textContent = '';
      });
    }
    document.querySelector('#copy-citation').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(citeText.textContent); status.textContent = 'Copied to clipboard.'; }
      catch {
        const range = document.createRange(); range.selectNodeContents(citeText);
        const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
        status.textContent = 'Selected. Copy using your keyboard or device menu.';
      }
    });
    document.querySelector('#download-bib').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([data.bibtex], {type:'application/x-bibtex;charset=utf-8'}));
      const a = document.createElement('a'); a.href = url; a.download = 'ng-' + location.pathname.split('/').pop().replace('.html','') + '.bib';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = 'BibTeX citation downloaded.';
    });
  }
})();

// A shallow perspective mesh for one photograph. Depth is illustrative.
(() => {
  const viewer = document.querySelector('[data-viewer]');
  if (!viewer) return;
  const frame = viewer.querySelector('.pan-frame'), image = frame.querySelector('img');
  const canvas = frame.querySelector('canvas'), level = viewer.querySelector('output');
  const button = name => viewer.querySelector('[data-move="' + name + '"]');
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  let x = 0, y = 0, zoom = 1.21, scale = 1.21, render3D, scheduled = false;
  const pointers = new Map();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function mesh() {
    const gl = canvas.getContext('webgl', {alpha:false, antialias:true, preserveDrawingBuffer:true});
    if (!gl) return null;
    const program = gl.createProgram();
    function shader(type, source) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, source); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program, sh);
    }
    shader(gl.VERTEX_SHADER, `
      attribute vec2 uv;
      varying vec2 tex;
      uniform vec2 pan, angle;
      uniform float scale;
      void main(){
        tex = uv;
        vec2 q = uv - .5;
        float coast = smoothstep(.36, .95, uv.y);
        float rightBank = smoothstep(.425,.57,uv.x);
        float leftBank = 1. - smoothstep(.18,.42,uv.x);
        float roof = (.12*leftBank + .16*rightBank) * smoothstep(.43,.61,uv.y);
        float nearRoof = .10*smoothstep(.67,.88,uv.y) * rightBank;
        float relief = coast*.66 + roof + nearRoof;
        float z = 1. - (.09*relief);
        vec3 pos = vec3(2.*q*z, z);
        vec2 shift = angle * (relief-.38)*.059;
        vec2 projected = (pos.xy + shift) * scale + 2.*pan*pos.z;
        gl_Position = vec4(projected.x,-projected.y,0.,pos.z);
      }`);
    shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying vec2 tex;
      uniform sampler2D photo;
      void main(){gl_FragColor = texture2D(photo,tex);}`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Mesh unavailable');
    gl.useProgram(program);
    const cols=64, rows=48, vertices=[], indices=[];
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
      vertices.push(i/cols,j/rows);
      if(i<cols && j<rows){
        const a=j*(cols+1)+i, b=a+cols+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
    const buf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    const uv=gl.getAttribLocation(program,'uv');
    gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    const pan=gl.getUniformLocation(program,'pan'), angle=gl.getUniformLocation(program,'angle'), mag=gl.getUniformLocation(program,'scale');
    if(gl.getError()!==gl.NO_ERROR) return null;
    return (ax,ay)=>{
      const w=Math.max(1,Math.round(Math.min(1600,frame.clientWidth*devicePixelRatio)));
      if(canvas.width!==w){canvas.width=w;canvas.height=Math.round(w*440/589)}
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(pan,x,y);gl.uniform2f(angle,ax,ay);gl.uniform1f(mag,scale);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      canvas.hidden=false;
    };
  }
  // Keep depth cues when a browser has disabled WebGL.
  function softwareView(){
    const layer=document.createElement('canvas');
    const ctx=layer.getContext('2d');
    if(!ctx)return null;
    canvas.hidden=true;layer.setAttribute('aria-hidden','true');canvas.after(layer);
    return (ax,ay)=>{
      const w=Math.max(1,Math.round(Math.min(1280,frame.clientWidth*devicePixelRatio)));
      if(layer.width!==w){layer.width=w;layer.height=Math.round(w*440/589)}
      const h=layer.height;
      const project=v=>{
        const k=clamp((v-.37)/.61,0,1);
        const relief=k*k*(3-2*k)-.40;
        return [(x+.5-.5*scale+.036*ax*relief*scale)*w,(y+.5+(v-.5+.027*ay*relief)*scale)*h];
      };
      let pt=project(0);
      for(let i=0;i<220;i++){
        const end=project((i+1)/220);
        ctx.drawImage(image,0,i*2,589,2,pt[0],Math.floor(pt[1]),w*scale,Math.ceil(end[1])-Math.floor(pt[1])+.2);
        pt=end;
      }
    };
  }
  function draw() {
    scheduled=false;
    const bound=(scale-1)*.42;
    x=clamp(x,-bound,bound);y=clamp(y,-bound,bound);
    const normal=Math.max(bound,.072);
    const ax=motion.matches?0:x/normal, ay=motion.matches?0:y/normal;
    if(render3D) render3D(ax,ay);
    else image.style.transform='translate('+100*x+'%,'+100*y+'%) scale('+scale+') perspective(1400px) rotateY('+ax*2+'deg) rotateX('+(-ay*2)+'deg)';
    const value=Math.round(zoom*100)+'%';
    if(level.value!==value)level.value=value;
    button('in').disabled=zoom>=3;
    button('out').disabled=zoom<=1;
  }
  function paint(){if(!scheduled){scheduled=true;requestAnimationFrame(draw)}}
  function magnify(factor,px=0,py=0){
    const next=clamp(zoom*factor,1,3), ratio=next/zoom;
    x=px-(px-x)*ratio;y=py-(py-y)*ratio;
    zoom=scale=next;paint();
  }
  function expand(){
    const active=viewer.classList.toggle('expanded');
    button('expand').textContent=active?'Close':'Expand';
    button('expand').setAttribute('aria-pressed',String(active));
    for(let ancestor=viewer;ancestor && ancestor!==document.body;ancestor=ancestor.parentElement){
      for(const other of ancestor.parentElement.children) if(other!==ancestor && !['SCRIPT','STYLE'].includes(other.tagName)){
        if(active && !other.inert){other.inert=true;other.dataset.viewInert='';}
        else if(!active && other.hasAttribute('data-view-inert')){other.inert=false;delete other.dataset.viewInert}
      }
    }
    button('expand').focus({preventScroll:true});paint();
  }
  const move = {
    left:()=>{if(zoom<=1)magnify(1.21);x+=.070;paint()},right:()=>{if(zoom<=1)magnify(1.21);x-=.070;paint()},
    up:()=>{y+=.058;paint()},down:()=>{y-=.058;paint()},
    in:()=>magnify(1.25),out:()=>magnify(.8),expand,
    reset:()=>{x=y=0;zoom=scale=1.21;paint()}
  };
  for(const el of viewer.querySelectorAll('[data-move]')) el.addEventListener('click',()=>move[el.dataset.move]());
  viewer.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey) return;
    if(e.key==='Escape' && viewer.classList.contains('expanded')){expand();return}
    const fn=({ArrowLeft:move.left,ArrowRight:move.right,ArrowUp:move.up,ArrowDown:move.down,'+':move.in,'=':move.in,'-':move.out,'0':move.reset,Home:move.reset})[e.key];
    if(typeof fn==='function'){e.preventDefault();fn()}
  });
  const loc=e=>({x:e.clientX,y:e.clientY});
  function gesture(){
    const [a,b]=pointers.values();
    if(!b)return {...a,d:0};
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  let origin=null,tappable=false;
  frame.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||e.button!==0||pointers.size>=2)return;
    frame.focus({preventScroll:true});
    frame.setPointerCapture(e.pointerId);pointers.set(e.pointerId,loc(e));
    tappable=pointers.size===1;origin=loc(e);frame.classList.add('moving');
  });
  frame.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    if(zoom===1 && pointers.size===1 && Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>4)magnify(1.21);
    const before=gesture();pointers.set(e.pointerId,loc(e));const now=gesture();
    if(Math.hypot(now.x-origin.x,now.y-origin.y)>4)tappable=false;
    const r=frame.getBoundingClientRect();
    if(before.d>2 && now.d>2)magnify(now.d/before.d,(before.x-r.left)/r.width-.5,(before.y-r.top)/r.height-.5);
    x+=(now.x-before.x)/r.width;y+=(now.y-before.y)/r.height;paint();
  });
  function release(e){
    if(!pointers.delete(e.pointerId))return;
    if(tappable && e.type==='pointerup'){
      const r=frame.getBoundingClientRect(), t=(e.clientX-r.left)/r.width;
      if(t<.34)move.left();else if(t>.66)move.right();
    }
    tappable=false;if(!pointers.size)frame.classList.remove('moving');
  }
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(ev,release);
  frame.addEventListener('wheel',e=>{
    if(!viewer.contains(document.activeElement) && !viewer.classList.contains('expanded'))return;
    if(e.ctrlKey || e.metaKey)return;
    if((zoom<=1 && e.deltaY>0)||(zoom>=3 && e.deltaY<0))return;
    e.preventDefault();
    const r=frame.getBoundingClientRect();
    magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-100,100)*.0025),(e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5);
  },{passive:false});
  canvas.addEventListener('webglcontextlost',()=>{canvas.hidden=true;render3D=softwareView();paint()});
  function start(){
    if(!image.naturalWidth)return;
    try{render3D=mesh()}catch{render3D=null}
    if(!render3D)render3D=softwareView();
    viewer.classList.add('ready');draw();
    if('ResizeObserver' in window)new ResizeObserver(paint).observe(frame);
    else window.addEventListener('resize',paint);
  }
  if(image.complete)start();else image.addEventListener('load',start,{once:true});
})();

(()=>{
 const el=document.querySelector('#relief'),photo=el.querySelector('img'),c=el.querySelector('canvas'),label=el.querySelector('output')
 let gl=c.getContext('webgl',{antialias:true}),yaw=0,pitch=0,scale=1,source=7222,drag,paint
 function refresh(){
  scale=Math.max(1,Math.min(scale,3));yaw=Math.max(-.42,Math.min(.42,yaw));pitch=Math.max(-.28,Math.min(.28,pitch))
  label.textContent=Math.round(scale*100)+'%'
  if(paint)paint()
  else photo.style.transform='scale('+scale+')'
 }
 function setup(){
  if(!gl)return
  const p=gl.createProgram()
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)}
  shader(gl.VERTEX_SHADER,`attribute vec3 pos;varying vec2 uv;uniform vec3 cam;
  void main(){
    uv=pos.xy;
    float z=pos.z;
    vec2 xy=(uv-.5)*vec2(1.477,-.831)*z;
    float a=cam.x,b=cam.y;
    float x=cos(a)*xy.x+sin(a)*(z-1.);
    float d=cos(a)*(z-1.)-sin(a)*xy.x;
    float y=cos(b)*xy.y-sin(b)*d;
    float w=1.+sin(b)*xy.y+cos(b)*d;
    gl_Position=vec4(vec2(x/.7385,y/.4155)*cam.z,w-.65,w);
  }`)
  shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 uv;uniform sampler2D tex;void main(){gl_FragColor=texture2D(tex,uv);}')
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('link');gl.useProgram(p)
  gl.enable(gl.DEPTH_TEST);gl.clearColor(.04,.13,.13,1)
  const buf=gl.createBuffer(),v=gl.getAttribLocation(p,'pos'),cam=gl.getUniformLocation(p,'cam'),tex=gl.createTexture()
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,3,gl.FLOAT,false,0,0)
  gl.bindTexture(gl.TEXTURE_2D,tex)
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  let prev
  paint=()=>{
    if(prev!==source){
     if(!photo.complete||!photo.naturalWidth)return
     const z=atob(window['z'+source]),verts=[]
     for(let j=0;j<81;j++)for(let i=0;i<144;i++){
      let n=j*145+i
      for(const r of [n,n+1,n+145,n+145,n+1,n+146])verts.push(r%145/144,Math.floor(r/145)/81,Math.min(3,(source===7222?198:134)/z.charCodeAt(r)))
     }
     gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW)
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo)
     prev=source
    }
    gl.uniform3f(cam,yaw,pitch,scale);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,144*81*6);c.style.opacity=1
  }
 }
 function fallback(){paint=null;c.hidden=true;el.querySelector('small').textContent='Still image mode · Use + and − to zoom.'}
 try{if(gl&&location.protocol!=="file:")setup();else fallback()}catch(e){fallback()}
 photo.onload=refresh;refresh()
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]}
 c.onpointermove=e=>{if(drag){yaw=drag[2]+(e.clientX-drag[0])/c.clientWidth;pitch=drag[3]+(e.clientY-drag[1])/c.clientHeight;refresh()}}
 c.onlostpointercapture=()=>drag=null
 c.onwheel=e=>{e.preventDefault();scale*=Math.exp(-e.deltaY*.001);refresh()}
 c.onkeydown=e=>{if(!e.key.startsWith('Arrow'))return;e.preventDefault();yaw+=({ArrowRight:.05,ArrowLeft:-.05}[e.key]||0);pitch+=({ArrowUp:-.05,ArrowDown:.05}[e.key]||0);refresh()}
 el.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{
  const k=btn.value
  if(k==='+'||k==='-')scale*=k==='+'?1.2:1/1.2
  else{scale=1;yaw=pitch=0;if(k!=='reset'){source=+k;photo.src='rock'+k+'.webp';el.querySelectorAll('[aria-pressed]').forEach(x=>x.setAttribute('aria-pressed',x===btn))}}
  refresh()
 })
})()

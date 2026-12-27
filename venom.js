/* Venom-style goo button, adapted for plain HTML/CSS/JS.
   The liquid surface is one WebGL SDF; its colour is sampled from the cosmic
   smoke texture in smoke.js. Pointer feelers reach, latch and snap back. */
(() => {
  const stage = document.getElementById('venomStage');
  const btn = document.getElementById('buyFixed');
  const glc = document.getElementById('venomGL');
  const hc = document.getElementById('venomOverlay');
  if (!stage || !btn || !glc || !hc) return;
  const hx = hc.getContext('2d');
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MS = 7, NP = 12, MSPK = 8, MDROP = 6;

  const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const FRAG = `precision highp float;
  uniform vec2 uRes; uniform float uDpr; uniform float uTime;
  uniform vec4 uPill; uniform vec4 uPts[${MS * NP}]; uniform vec4 uBox[${MS}];
  uniform float uCount; uniform vec4 uSpk[${MSPK}]; uniform vec4 uSpkR[${MSPK}];
  uniform vec4 uDrop[${MDROP}]; uniform vec4 uMound; uniform vec2 uMoundR;
  uniform float uLean; uniform vec3 uBase; uniform vec3 uShine;
  uniform float uRim; uniform float uGlint; uniform float uShadow;
  uniform sampler2D uSmoke;
  vec2 smin(vec2 a, vec2 b, float k){
    float h = clamp(0.5 + 0.5 * (b.x - a.x) / k, 0.0, 1.0);
    return vec2(mix(b.x, a.x, h) - k * h * (1.0 - h), mix(b.y, a.y, h));
  }
  float cone(vec2 p, vec2 a, vec2 b, float ra, float rb, out float r){
    vec2 pb = b - a; p -= a;
    float h = dot(pb, pb);
    float t = clamp(dot(p, pb) / (h + 1e-4), 0.0, 1.0);
    r = mix(ra, rb, t);
    float bb = ra - rb;
    if (h <= bb * bb + 1e-3) return ra > rb ? length(p) - ra : length(p - pb) - rb;
    vec2 q = vec2(dot(p, vec2(pb.y, -pb.x)), dot(p, pb)) / h;
    q.x = abs(q.x);
    vec2 c = vec2(sqrt(h - bb * bb), bb);
    float k = c.x * q.y - c.y * q.x;
    float m = dot(c, q), n = dot(q, q);
    if (k < 0.0) return sqrt(h * n) - ra;
    if (k > c.x) return sqrt(h * (n + 1.0 - 2.0 * q.y)) - rb;
    return m - ra;
  }
  vec2 field(vec2 p){
    float rr = uPill.w * 0.5;
    vec2 c = vec2(uPill.x + uPill.z * 0.5, uPill.y + rr);
    float a = max(0.0, uPill.z * 0.5 - rr);
    vec2 q = p - c;
    vec2 body = vec2(length(q - vec2(clamp(q.x, -a, a), 0.0)) - rr, rr);
    float r;
    if (uMoundR.x > 0.01) {
      float dm = cone(p, uMound.xy, uMound.zw, uMoundR.x, uMoundR.y, r);
      body = smin(body, vec2(dm, rr), 14.0);
    }
    vec2 st = vec2(1e5, 2.0);
    for (int s = 0; s < ${MS}; s++) {
      if (float(s) >= uCount) break;
      vec4 bx = uBox[s];
      vec2 ob = max(max(bx.xy - p, p - bx.zw), 0.0);
      if (dot(ob, ob) > 400.0) continue;
      vec2 one = vec2(1e5, 2.0);
      for (int i = 0; i < ${NP - 1}; i++) {
        vec4 A = uPts[s * ${NP} + i]; vec4 B = uPts[s * ${NP} + i + 1];
        if (length(p - (A.xy + B.xy) * 0.5) - 0.5 * length(B.xy - A.xy) - max(A.z, B.z) > one.x) continue;
        float d = cone(p, A.xy, B.xy, A.z, B.z, r);
        if (d < one.x) one = vec2(d, r + 0.3);
      }
      st = smin(st, one, 3.5);
    }
    for (int k = 0; k < ${MSPK}; k++) {
      if (uSpkR[k].y < 0.5) continue;
      float d = cone(p, uSpk[k].xy, uSpk[k].zw, uSpkR[k].x, 0.35, r);
      st = smin(st, vec2(d, r + 1.0), 3.0);
    }
    for (int k = 0; k < ${MDROP}; k++) {
      if (uDrop[k].w < 0.5) continue;
      st = smin(st, vec2(length(p - uDrop[k].xy) - uDrop[k].z, uDrop[k].z), 5.0);
    }
    vec2 res = smin(body, st, 11.0);
    res.y = max(res.y, body.y * clamp(-body.x / 6.0, 0.0, 1.0));
    return res;
  }
  float dist(vec2 p){ return field(p).x; }
  float env(vec3 R){
    R.x += uLean * 0.18;
    float up = -R.y, e = 0.015;
    e += smoothstep(0.3, 0.5, up) * smoothstep(0.75, 0.55, up) * smoothstep(0.8, 0.5, abs(R.x)) * 2.6;
    e += smoothstep(0.8, 0.95, up) * 0.6;
    e += smoothstep(-0.5, -0.7, R.x) * smoothstep(0.5, 0.25, abs(R.y)) * 1.1;
    e += smoothstep(0.6, 0.85, R.x) * smoothstep(0.6, 0.2, abs(R.y)) * 0.5;
    e += smoothstep(0.25, 0.7, R.y) * 1.25;
    return e;
  }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
    vec2 f = field(p);
    float d = f.x;
    float aa = clamp(0.5 - d * uDpr, 0.0, 1.0);
    float sh = 0.0;
    if (aa < 1.0 && uShadow > 0.0 && d < 30.0) {
      float ds = dist(p - vec2(2.0, 9.0));
      sh = (1.0 - smoothstep(-4.0, 16.0, ds)) * uShadow;
    }
    vec3 col = vec3(0.0);
    if (aa > 0.0) {
      float B = max(f.y, 0.8);
      float s = clamp(-d, 0.0, B);
      float z = sqrt(max(1e-3, s * (2.0 * B - s)));
      float slope = min((B - s) / z, 6.0);
      float e = 0.5;
      vec2 g = vec2(dist(p + vec2(e, 0.0)) - d, dist(p + vec2(0.0, e)) - d);
      g = length(g) > 1e-6 ? normalize(g) : vec2(0.0);
      vec3 n = normalize(vec3(g * slope, 1.0));
      vec3 R = reflect(vec3(0.0, 0.0, -1.0), n);
      float fres = 0.05 + 0.95 * pow(1.0 - max(n.z, 0.0), 3.0);
      vec2 base = (p - uPill.xy) / max(vec2(uPill.z, uPill.w), vec2(1.0));
      vec2 uv = fract(vec2(0.50, 0.30) + base * vec2(0.22, 0.20)
                    + vec2(uTime * 0.006, -uTime * 0.004));
      vec3 smoke = texture2D(uSmoke, uv).rgb;
      float sl = dot(smoke, vec3(0.299, 0.587, 0.114));
      vec3 greenSmoke = vec3(sl * 0.42, sl * 1.18, sl * 0.82) + vec3(0.0, 0.05, 0.02);
      float q1 = sin(p.x * 0.075 + uTime * 0.22) * sin(p.y * 0.11 - uTime * 0.16);
      float q2 = sin(p.x * 0.032 - p.y * 0.055 + uTime * 0.1);
      float f = smoothstep(-0.45, 0.65, q1 + 0.45 * q2);
      vec3 neb = mix(vec3(0.02, 0.16, 0.10), vec3(0.10, 0.66, 0.46), f);
      neb += vec3(0.05, 0.55, 0.30) * pow(max(q2, 0.0), 4.0);
      vec3 tint = mix(neb, greenSmoke * 1.7, 0.55);
      col = tint * (0.82 + min(env(R) * fres * uRim, 1.0) * 1.1);
      col += pow(max(dot(R, normalize(vec3(-0.35, -0.75, 0.56))), 0.0), 70.0) * 1.15 * uGlint;
      col += pow(max(dot(R, normalize(vec3(0.55, -0.35, 0.76))), 0.0), 140.0) * 0.6 * uGlint;
    }
    float alpha = aa + (1.0 - aa) * sh;
    gl_FragColor = vec4(col * aa, alpha);
  }`;

  const gl = glc.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
  let prog = null;
  const shaders = [];
  if (gl) {
    const sh = (t, src) => { const s = gl.createShader(t); if (!s) return null; shaders.push(s); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    const p = gl.createProgram();
    if (p && vs && fs) {
      gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
      if (gl.getProgramParameter(p, gl.LINK_STATUS)) prog = p; else gl.deleteProgram(p);
    }
  }
  if (!gl || !prog) {
    btn.classList.add('goo-fallback');
    return;
  }
  gl.useProgram(prog);
  const U = {};
  ['uRes','uDpr','uTime','uPill','uPts[0]','uBox[0]','uCount','uSpk[0]','uSpkR[0]','uDrop[0]',
   'uMound','uMoundR','uLean','uBase','uShine','uRim','uGlint','uShadow','uSmoke']
    .forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  const aLoc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(aLoc);
  gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
  const quadData = new Float32Array(8);

  // Cosmic smoke texture
  const smokeTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, smokeTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([80,120,160,255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (window.COSMIC_SMOKE) {
    const img = new Image();
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, smokeTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    };
    img.src = window.COSMIC_SMOKE;
  }

  const pts = new Float32Array(MS * NP * 4), box = new Float32Array(MS * 4);
  const spk = new Float32Array(MSPK * 4), spkR = new Float32Array(MSPK * 4), drp = new Float32Array(MDROP * 4);
  const GRIPS = [[0,0],[5,7],[-4,6],[8,13],[-2,12],[3,3],[6,18],[0,16]];
  const GHOST = [[0.5,0.8,1.1],[0.36,0.74,1.0],[0.6,0.82,0.9],[0.8,0.64,0.55],[0.98,0.97,1.4],
                 [0.86,0.28,1.1],[0.7,0.18,1.0],[0.5,0.12,1.0],[0.3,0.2,0.55],[0.03,0.04,1.4],
                 [0.16,0.58,1.1],[0.32,0.86,1.0]];
  const ghostTotal = GHOST.reduce((a,p) => a + p[2], 0);
  function ghostAt(t) {
    let u = (t * 0.72) % ghostTotal, i = 0;
    while (u > GHOST[i][2]) { u -= GHOST[i][2]; i++; }
    const f = u / GHOST[i][2], p = k => GHOST[(k + GHOST.length) % GHOST.length];
    const p0=p(i-1), p1=p(i), p2=p(i+1), p3=p(i+2), e=f*f*(3-2*f);
    const cr=(a,b,c,d)=>0.5*(2*b+(-a+c)*e+(2*a-5*b+4*c-d)*e*e+(-a+3*b-3*c+d)*e*e*e);
    const gw = Math.min(w, 460), gh = Math.min(h, 220);
    return { x: (w-gw)/2 + cr(p0[0],p1[0],p2[0],p3[0])*gw, y: (h-gh)/2 + cr(p0[1],p1[1],p2[1],p3[1])*gh };
  }

  let w=0, h=0, dpr=1;
  const pill = { x:0,y:0,w:0,h:0,r:0,ls:0,P:1 };
  const ptr = { x:-999,y:-999, inside:false, last:0, touch:false, down:false, upAt:0 };
  let touched=false, pressed=false, press=1, pressV=0;
  let mode='idle', violentSnap=false, grow=0, seekF=0, list=[], webs=[], spikes=[], drops=[];
  let near={s:0,dist:999}, hand={x:-999,y:-999}, lean=0;
  let mound=0, moundV=0, moundS=0, moundDir={x:0,y:1};

  function fit() {
    dpr = Math.min(2, devicePixelRatio || 1);
    w = stage.offsetWidth; h = stage.offsetHeight;
    hc.width = Math.max(1, Math.round(w*dpr)); hc.height = Math.max(1, Math.round(h*dpr));
    glc.width = hc.width; glc.height = hc.height;
    gl.viewport(0,0,glc.width,glc.height);
    measure();
  }
  function measure() {
    const bw = btn.offsetWidth, bh = btn.offsetHeight;
    pill.w = bw*press; pill.h = bh*press;
    pill.x = btn.offsetLeft + (bw-pill.w)/2; pill.y = btn.offsetTop + (bh-pill.h)/2;
    pill.r = pill.h/2; pill.ls = Math.max(0, pill.w-pill.h);
    pill.P = 2*pill.ls + 2*Math.PI*pill.r || 1;
  }
  function at(s) {
    const {x,y,w:W,h:H,r,ls,P}=pill;
    s = ((s%P)+P)%P;
    if (s<ls) return {x:x+r+s,y,nx:0,ny:-1};
    s-=ls;
    if (s<Math.PI*r) { const a=-Math.PI/2+s/r; return {x:x+W-r+Math.cos(a)*r,y:y+r+Math.sin(a)*r,nx:Math.cos(a),ny:Math.sin(a)}; }
    s-=Math.PI*r;
    if (s<ls) return {x:x+W-r-s,y:y+H,nx:0,ny:1};
    s-=ls;
    const a=Math.PI/2+s/r;
    return {x:x+r+Math.cos(a)*r,y:y+r+Math.sin(a)*r,nx:Math.cos(a),ny:Math.sin(a)};
  }
  function nearest(qx,qy) {
    const {x,w:W,r,ls}=pill, cy=pill.y+r;
    const cx=Math.max(x+r,Math.min(x+W-r,qx));
    const dist=Math.hypot(qx-cx,qy-cy)-r;
    let s;
    if (qx>x+W-r) s=ls+(Math.atan2(qy-cy,qx-cx)+Math.PI/2)*r;
    else if (qx<x+r) { let a=Math.atan2(qy-cy,qx-cx); if (a<-Math.PI/2) a+=Math.PI*2; s=2*ls+Math.PI*r+(a-Math.PI/2)*r; }
    else s = qy<cy ? qx-(x+r) : ls+Math.PI*r+(x+W-r-qx);
    return {s,dist};
  }
  const loopDiff=(a,b)=>{ const P=pill.P; let d=(b-a)%P; if(d>P/2)d-=P; if(d<-P/2)d+=P; return d; };

  function spawn() {
    list=[];
    const main=7, total=main*2-1, root=at(near.s);
    for (let k=0;k<total;k++) {
      const hair=k%2===1, mi=Math.floor(k/2);
      const g=GRIPS[(mi + (hair?1:0))%GRIPS.length];
      list.push({
        x:new Float32Array(NP).fill(root.x), y:new Float32Array(NP).fill(root.y),
        px:new Float32Array(NP).fill(root.x), py:new Float32Array(NP).fill(root.y),
        spread:(k/(total-1))*2-1+(Math.random()-0.5)*0.15, s:near.s,
        slack:1.02+Math.random()*(hair?0.2:0.12), width:hair?0.5:0.8+Math.random()*0.45,
        grip:g, gi:mi%GRIPS.length, reachK:hair?0.35:0.55+Math.random()*0.4,
        ex:root.x, ey:root.y, follow:9+Math.random()*8, seg:0, phase:Math.random()*10, hair
      });
    }
    webs=[];
    for (let k=0;k<list.length-1;k++) for(let c=0;c<1+Math.floor(Math.random()*2);c++){
      const i=3+Math.floor(Math.random()*(NP-5));
      const j=Math.max(2,Math.min(NP-2,i+Math.round((Math.random()-0.5)*3)));
      webs.push([k,k+1,i,j,(Math.random()-0.5)*5]);
    }
    grow=0; mode='seek';
  }
  function snap(violent) {
    if (mode==='idle'||mode==='snap') return;
    mode='snap'; violentSnap=violent;
    if (!violent) return;
    moundV-=90;
    const seen=new Set();
    for (const st of list) {
      if (st.hair) continue;
      const key=Math.round(st.s/8);
      if (seen.has(key)||spikes.length>=MSPK) continue;
      seen.add(key);
      spikes.push({s:st.s,tilt:(Math.random()-0.5)*0.8,len:10+Math.random()*16,age:0,life:1.1+Math.random()*0.6});
      if (Math.random()<0.2 && drops.length<MDROP) {
        const i=4+Math.floor(Math.random()*4), root=at(st.s);
        drops.push({x:st.x[i],y:st.y[i],vx:(root.x-st.x[i])*2,vy:(root.y-st.y[i])*2-40,r:2+Math.random()*2.2,age:0});
      }
    }
  }

  function place(e) {
    let x,y;
    if (e.target===btn) { const k=pill.w/(btn.offsetWidth||1); x=pill.x+e.offsetX*k; y=pill.y+e.offsetY*k; }
    else if (e.target===stage) { x=e.offsetX; y=e.offsetY; } else return;
    ptr.x=x; ptr.y=y;
    ptr.inside = x>=0&&y>=0&&x<=w&&y<=h;
    if (ptr.inside) { touched=true; ptr.last=performance.now(); }
  }
  stage.addEventListener('pointermove',e=>{ if(e.pointerType==='touch'&&!ptr.down)return; if(e.pointerType!=='touch')ptr.touch=false; place(e); },{passive:true});
  stage.addEventListener('pointerdown',e=>{ if(e.target===btn&&!reduced)pressed=true; if(e.pointerType==='touch'&&e.isPrimary){ptr.touch=true;ptr.down=true;place(e);} },{passive:true});
  stage.addEventListener('pointerleave',()=>{ if(!ptr.touch)ptr.inside=false; });
  window.addEventListener('pointerup',e=>{ pressed=false; if(e.pointerType==='touch'&&ptr.down){ptr.down=false;ptr.upAt=performance.now();} },{passive:true});
  window.addEventListener('pointercancel',()=>{ pressed=false; ptr.inside=false; ptr.down=false; },{passive:true});
  btn.addEventListener('keydown',e=>{ if((e.key===' '||e.key==='Enter')&&!reduced)pressed=true; });
  btn.addEventListener('keyup',()=>{ pressed=false; });
  btn.addEventListener('blur',()=>{ pressed=false; });
  btn.addEventListener('click',()=>{ if (window.buy) buy(); else if (window.toast) toast('BUY $DUST · PUMP.FUN / SOLANA'); });
  new ResizeObserver(fit).observe(stage);
  new ResizeObserver(fit).observe(btn);
  fit();

  let prev=-1,t0=-1;
  function draw(now) {
    const dt=prev<0?0:Math.min(0.033,(now-prev)/1000); prev=now;
    if(t0<0)t0=now;
    if(!w||!h)return;
    for(let i=0;i<4;i++){ const q=dt/4; pressV+=(420*((pressed?0.96:1)-press)-18*pressV)*q; press+=pressV*q; }
    if(Math.abs(press-1)<1e-4&&Math.abs(pressV)<1e-3){press=1;pressV=0;}
    const tr=press===1?'':`scale(${press})`;
    if(btn.style.transform!==tr)btn.style.transform=tr;
    measure();
    const time=(now-t0)/1000;
    if(ptr.touch&&!ptr.down&&ptr.inside&&now-ptr.upAt>1700){ptr.inside=false;}
    const ghost=!reduced&&!ptr.down&&(!touched||(!ptr.inside&&now-ptr.last>3500));
    let present=ptr.inside;
    if(ghost){hand=ghostAt(time);present=true;} else hand={x:ptr.x,y:ptr.y-(ptr.touch?52:0)};
    near=nearest(hand.x,hand.y);
    const D=Math.max(0,near.dist);
    const sn=220,rc=105,rl=170;
    const cx=pill.x+pill.w/2;
    lean+=(((present?Math.max(-1,Math.min(1,(hand.x-cx)/(pill.w*1.5))):0))-lean)*Math.min(1,dt*4);
    if(!reduced){
      if(mode==='idle'&&present&&D<sn)spawn();
      else if(mode==='snap'&&!violentSnap&&present&&D<sn)mode='seek';
      else if(mode==='seek'&&(!present||D>sn+25))snap(false);
      else if(mode==='seek'&&D<rc){mode='grow';grow=0;}
      else if((mode==='grow'||mode==='hold')&&(!present||D>rl))snap(true);
    }
    const holding=mode==='hold'||mode==='grow', seeking=mode==='seek';
    const fT=seeking?Math.max(0,Math.min(1,(sn-D)/Math.max(1,sn-rc))):holding?1:0;
    seekF+=(fT-seekF)*Math.min(1,dt*5);
    if(mode==='grow'){grow=Math.min(1,grow+dt/0.3);if(grow>=1)mode='hold';}
    const spreadPx=Math.max(14,Math.min(pill.w*0.3,D*0.4+14))*(seeking?0.65:1);
    let alive=0;
    for(const st of list){
      const target=near.s+st.spread*spreadPx;
      st.s+=loopDiff(st.s,target)*Math.min(1,dt*(mode==='snap'?1.5:6));
      const root=at(st.s), rx=root.x-root.nx*3, ry=root.y-root.ny*3;
      let pinTip=false;
      const gx=hand.x+st.grip[0], gy=hand.y+st.grip[1];
      if(seeking){
        const vx=gx-rx, vy=gy-ry, vl=Math.hypot(vx,vy)||1;
        const ease=seekF*seekF*(3-2*seekF);
        const dart=Math.pow(Math.max(0,Math.sin(time*1.9+st.phase*3.1)),10)*0.28;
        const len=Math.max(3,vl*st.reachK*0.85*ease*(1+dart));
        const sway=Math.sin(time*2.7+st.phase)*(3+9*ease)+Math.sin(time*5.3+st.phase*2)*2*ease;
        const tx=rx+(vx/vl)*len-(vy/vl)*sway, ty=ry+(vy/vl)*len+(vx/vl)*sway;
        const k=1-Math.exp(-dt*6); st.ex+=(tx-st.ex)*k; st.ey+=(ty-st.ey)*k;
        pinTip=true; st.seg=(Math.hypot(st.ex-rx,st.ey-ry)*(st.slack+0.06))/(NP-1);
      } else if(holding){
        let ax=gx, ay=gy;
        if(mode==='grow'){ const coil=Math.pow(1-grow,1.6)*13, a=st.phase+grow*(468*Math.PI/180); ax+=Math.cos(a)*coil; ay+=Math.sin(a)*coil*0.8; }
        const k=1-Math.exp(-dt*(mode==='grow'?20+st.follow:st.follow*1.4));
        st.ex+=(ax-st.ex)*k; st.ey+=(ay-st.ey)*k;
        pinTip=true; st.seg=(Math.hypot(st.ex-rx,st.ey-ry)*st.slack)/(NP-1);
      } else {
        st.seg*=Math.exp(-dt*5.5);
        if(st.seg*(NP-1)>1.5)alive++;
      }
      const damp=mode==='snap'?0.86:0.92;
      for(let i=1;i<NP;i++){
        const vx=(st.x[i]-st.px[i])*damp, vy=(st.y[i]-st.py[i])*damp;
        st.px[i]=st.x[i]; st.py[i]=st.y[i];
        const mid=Math.sin((i/(NP-1))*Math.PI);
        st.x[i]+=vx+Math.sin(time*1.6+st.phase+i*0.55)*14*mid*dt*dt;
        st.y[i]+=vy+(260+Math.cos(time*1.3+st.phase*1.3+i*0.45)*14*mid)*dt*dt;
      }
      st.x[0]=st.px[0]=rx; st.y[0]=st.py[0]=ry;
      if(pinTip){st.x[NP-1]=st.ex;st.y[NP-1]=st.ey;}
      const len=Math.max(0.01,st.seg);
      for(let it=0;it<14;it++)for(let i=0;i<NP-1;i++){
        const dx=st.x[i+1]-st.x[i], dy=st.y[i+1]-st.y[i], d=Math.hypot(dx,dy)||0.0001;
        const diff=(d-len)/d, a=i===0?0:0.5, b=pinTip&&i+1===NP-1?0:i===0?1:0.5, m=a+b||1;
        st.x[i]+=dx*diff*(a/m); st.y[i]+=dy*diff*(a/m);
        st.x[i+1]-=dx*diff*(b/m); st.y[i+1]-=dy*diff*(b/m);
      }
      for(let pass=0;pass<2;pass++)for(let i=1;i<NP-1;i++){
        if(pinTip&&i===NP-1)continue;
        st.x[i]+=((st.x[i-1]+st.x[i+1])/2-st.x[i])*0.22;
        st.y[i]+=((st.y[i-1]+st.y[i+1])/2-st.y[i])*0.22;
      }
      if(!Number.isFinite(st.x[NP-1])){st.x.fill(rx);st.y.fill(ry);st.px.fill(rx);st.py.fill(ry);}
    }
    if(mode==='snap'&&alive===0){mode='idle';list=[];webs=[];}
    const moundTarget=(holding?5+16*(holding?Math.min(1,D/215):0):seeking?3+9*seekF:0);
    moundV+=((moundTarget-mound)*150-moundV*9)*dt; mound+=moundV*dt;
    if(holding||seeking){
      moundS+=loopDiff(moundS,near.s)*Math.min(1,dt*6);
      const e=at(moundS), tx=hand.x-e.x, ty=hand.y-e.y, tl=Math.hypot(tx,ty)||1;
      moundDir={x:e.nx*0.55+(tx/tl)*0.45,y:e.ny*0.55+(ty/tl)*0.45};
    }
    for(let k=spikes.length-1;k>=0;k--){spikes[k].age+=dt;if(spikes[k].age>spikes[k].life)spikes.splice(k,1);}
    for(let k=drops.length-1;k>=0;k--){
      const d=drops[k]; d.age+=dt; d.vy+=520*dt; d.vx*=Math.exp(-dt*2); d.vy*=Math.exp(-dt);
      d.x+=d.vx*dt; d.y+=d.vy*dt; d.r*=Math.exp(-dt*1.5);
      if(d.age>0.9||nearest(d.x,d.y).dist<-d.r)drops.splice(k,1);
    }
    const mains=list.filter(s=>!s.hair).slice(0,MS);
    let minX=pill.x,minY=pill.y,maxX=pill.x+pill.w,maxY=pill.y+pill.h;
    const thin=1-0.5*(holding?Math.min(1,D/215):0), grow2=seeking?0.55+0.45*seekF:1;
    mains.forEach((st,si)=>{
      let bx0=Infinity,by0=Infinity,bx1=-Infinity,by1=-Infinity;
      for(let i=0;i<NP;i++){
        const f=i/(NP-1);
        let r=st.width*(3.0-1.9*f)*thin*grow2;
        if(holding)r*=1+0.24*Math.sin(f*9-time*6+st.phase)*Math.sin(f*Math.PI);
        if(mode==='snap')r*=1.15;
        const o=(si*NP+i)*4, rr=Math.max(0.55,r);
        pts[o]=st.x[i];pts[o+1]=st.y[i];pts[o+2]=rr;pts[o+3]=1;
        bx0=Math.min(bx0,st.x[i]-rr);bx1=Math.max(bx1,st.x[i]+rr);
        by0=Math.min(by0,st.y[i]-rr);by1=Math.max(by1,st.y[i]+rr);
      }
      box[si*4]=bx0;box[si*4+1]=by0;box[si*4+2]=bx1;box[si*4+3]=by1;
      minX=Math.min(minX,bx0);maxX=Math.max(maxX,bx1);minY=Math.min(minY,by0);maxY=Math.max(maxY,by1);
    });
    spk.fill(0);spkR.fill(0);
    spikes.forEach((sp,k)=>{
      const age=sp.age/sp.life;
      const up=age<0.15?1-Math.pow(1-age/0.15,3):age>0.45?Math.max(0,1-(age-0.45)/0.55):1;
      const len=sp.len*(age>0.45?up*up*(3-2*up):up), b=at(sp.s);
      const ang=Math.atan2(b.ny,b.nx)+sp.tilt+Math.sin(sp.age*14)*Math.exp(-sp.age*3)*0.35;
      spk[k*4]=b.x-b.nx*2;spk[k*4+1]=b.y-b.ny*2;spk[k*4+2]=b.x+Math.cos(ang)*len;spk[k*4+3]=b.y+Math.sin(ang)*len;
      spkR[k*4]=2.6*Math.min(1,up+0.2);spkR[k*4+1]=len>0.6?1:0;
    });
    drp.fill(0);
    drops.forEach((d,k)=>{drp[k*4]=d.x;drp[k*4+1]=d.y;drp[k*4+2]=d.r;drp[k*4+3]=1;});
    const me=at(moundS), mlen=Math.max(0,mound);
    const mr=mound>0.3?(9+spreadPx*0.32)*Math.min(1,mound/6):0;
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U['uRes'],glc.width,glc.height);
    gl.uniform1f(U['uDpr'],dpr);
    gl.uniform1f(U['uTime'],time);
    gl.uniform4f(U['uPill'],pill.x,pill.y,pill.w,pill.h);
    gl.uniform4fv(U['uPts[0]'],pts);
    gl.uniform4fv(U['uBox[0]'],box);
    gl.uniform1f(U['uCount'],mains.length);
    gl.uniform4fv(U['uSpk[0]'],spk);
    gl.uniform4fv(U['uSpkR[0]'],spkR);
    gl.uniform4fv(U['uDrop[0]'],drp);
    gl.uniform4f(U['uMound'],me.x-me.nx*6,me.y-me.ny*6,me.x+moundDir.x*mlen,me.y+moundDir.y*mlen);
    gl.uniform2f(U['uMoundR'],mr,mr*0.45);
    gl.uniform1f(U['uLean'],lean);
    gl.uniform3f(U['uBase'],0.01,0.04,0.03);
    gl.uniform3f(U['uShine'],0.86,1.0,0.92);
    gl.uniform1f(U['uRim'],1);
    gl.uniform1f(U['uGlint'],1);
    gl.uniform1f(U['uShadow'],0);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,smokeTex);gl.uniform1i(U['uSmoke'],0);
    const pad=34, x0=Math.max(0,minX-pad), x1=Math.min(w,maxX+pad), y0=Math.max(0,minY-pad), y1=Math.min(h,maxY+pad+10);
    const X=v=>(v/w)*2-1, Y=v=>1-(v/h)*2;
    quadData.set([X(x0),Y(y0),X(x1),Y(y0),X(x0),Y(y1),X(x1),Y(y1)]);
    gl.bindBuffer(gl.ARRAY_BUFFER,quad);
    gl.bufferData(gl.ARRAY_BUFFER,quadData,gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);

    // overlay: fine hairs and web threads between strands
    const ovDraw=list.length>0;
    hx.setTransform(dpr,0,0,dpr,0,0);hx.clearRect(0,0,w,h);
    if(ovDraw&&(holding||mode==='snap')){
      hx.lineCap='round';hx.lineJoin='round';
      hx.strokeStyle='rgba(150,190,225,.3)';
      for(const st of list){
        if(!st.hair)continue;
        hx.lineWidth=0.7*thin;
        hx.beginPath();hx.moveTo(st.x[0],st.y[0]);
        for(let i=1;i<NP-1;i++)hx.quadraticCurveTo(st.x[i],st.y[i],(st.x[i]+st.x[i+1])/2,(st.y[i]+st.y[i+1])/2);
        hx.lineTo(st.x[NP-1],st.y[NP-1]);hx.stroke();
      }
      if(mode==='hold'){
        hx.strokeStyle='rgba(180,205,235,.4)';hx.lineWidth=0.5;
        for(const [a,b,i,j,kink] of webs){
          const A=list[a],B=list[b];if(!A||!B)continue;
          hx.beginPath();hx.moveTo(A.x[i],A.y[i]);
          hx.lineTo((A.x[i]+B.x[j])/2+kink,(A.y[i]+B.y[j])/2-Math.abs(kink)*0.4);
          hx.lineTo(B.x[j],B.y[j]);hx.stroke();
        }
      }
    }
  }
  function frame(now){requestAnimationFrame(frame);if(!reduced)draw(now);}
  if(reduced){btn.classList.add('goo-fallback');}else requestAnimationFrame(frame);
})();

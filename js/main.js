import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
{
const $=s=>document.querySelector(s);
const rand=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
let seed=7331;const srand=()=>(seed=(seed*16807)%2147483647)/2147483647;
function hash(i,j){let h=(Math.imul(i,374761393)+Math.imul(j,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
function noise(x,z){const i=Math.floor(x),j=Math.floor(z),fx=x-i,fz=z-j,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz),a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
const fbm=(x,z)=>noise(x,z)*.5+noise(x*2.1+7,z*2.1)*.3+noise(x*4.3,z*4.3+3)*.2;

/* ---------- Renderer, Szene, Licht ---------- */
const canvas=$('#c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
let Q='high';try{Q=localStorage.getItem('limes-q')||''}catch(e){}
if(Q!=='high'&&Q!=='low')Q=(matchMedia('(pointer:coarse)').matches||(navigator.hardwareConcurrency||8)<=4)?'low':'high';
const QS={high:{pr:2,shadow:2048,bloom:1},low:{pr:1.5,shadow:1024,bloom:.5}};
renderer.setPixelRatio(Math.min(devicePixelRatio,QS[Q].pr));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
const scene=new THREE.Scene();
scene.fog=new THREE.Fog('#e6cda4',70,170);
const camera=new THREE.PerspectiveCamera(40,1,.5,600);
const hemi=new THREE.HemisphereLight('#d2e2ff','#7a6440',1.15);scene.add(hemi);
const sun=new THREE.DirectionalLight('#ffdcaa',3.1);
sun.position.set(-42,44,-14);sun.castShadow=true;sun.shadow.mapSize.set(QS[Q].shadow,QS[Q].shadow);
Object.assign(sun.shadow.camera,{left:-48,right:48,top:38,bottom:-38,near:1,far:160});
sun.shadow.bias=-.0004;sun.shadow.normalBias=.045;scene.add(sun,sun.target);
const sky=new THREE.Mesh(new THREE.SphereGeometry(400,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
 uniforms:{top:{value:new THREE.Color('#3f78c0')},hor:{value:new THREE.Color('#f4d2a0')},sd:{value:sun.position.clone().normalize()}},
 vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 top,hor,sd;varying vec3 vP;void main(){float h=max(vP.y,0.);vec3 c=mix(hor,top,pow(h,.5));float s=max(dot(vP,sd),0.);c+=vec3(1.,.75,.45)*(pow(s,6.)*.35+pow(s,300.)*2.);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
scene.add(sky);
{const pm=new THREE.PMREMGenerator(renderer),es=new THREE.Scene();es.add(new THREE.Mesh(sky.geometry,sky.material));
 const gr=new THREE.Mesh(new THREE.CircleGeometry(300,16).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#6d7f3a'}));gr.position.y=-2;es.add(gr);
 scene.environment=pm.fromScene(es,.04).texture;scene.environmentIntensity=.55;pm.dispose();hemi.intensity=.75}
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.42,.5,1.55);composer.addPass(bloom);composer.addPass(new OutputPass());
const windU={value:0};
function windMat(k){const m=VC.clone();m.customProgramCacheKey=()=>'wind'+k;m.onBeforeCompile=sh=>{sh.uniforms.uWind=windU;
 sh.vertexShader='uniform float uWind;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
 float wh=max(position.y,0.);vec3 ip=instanceMatrix[3].xyz;float ph=uWind*1.6+ip.x*.35+ip.z*.27;
 transformed.x+=(sin(ph)+.3*sin(ph*2.7))*wh*${k.toFixed(3)};transformed.z+=cos(ph*.8)*wh*${(k*.6).toFixed(3)};
#endif`)};return m}

/* ---------- Geometrie-Helfer: alles prozedural, flach schattiert ---------- */
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_v=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color();
function P(g,color,p=[0,0,0],r=[0,0,0],s=[1,1,1]){
 if(g.index)g=g.toNonIndexed();g.deleteAttribute('uv');
 g.applyMatrix4(_m.compose(_v.set(...p),_q.setFromEuler(_e.set(...r)),_s.set(...s)));
 const c=new THREE.Color(color),n=g.attributes.position.count,a=new Float32Array(n*3);
 for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}
 g.setAttribute('color',new THREE.BufferAttribute(a,3));
 const id=MID[c.getHexString()]||0;g.setAttribute('mid',new THREE.BufferAttribute(new Float32Array(n).fill(id),1));return g}
/* Materialkennung je Farbe: 1 Stein, 2 Holz, 3 Dachziegel, 4 Putz (Detailtexturen aus FLUX.2) */
const MID={};for(const [id,l] of [[1,'a3967e d1c2a2 bba988 cbbd9f b9ab8f c4b493 a99c84 9c9078 9f927b b8a37a bdb39f 8d8a7c 9a9584'],[2,'7b5634 55391f 7a5636 5a3d24 6a4a2e 523822 6e4b2f 77553a 6b4b33 8b6440 5c4426 8a6a3a 4a301b a5874f 6b4a2a 5b3d26 64452b'],[3,'b4512f'],[4,'e4d8bf d9cbb0 e2d6bd efe6d2 d8cfbb']])for(const h of l.split(' '))MID[new THREE.Color('#'+h).getHexString()]=id;
const texL=new THREE.TextureLoader();
function ltex(url,srgb,rep=true){const cv=document.createElement('canvas');cv.width=cv.height=2;const cx=cv.getContext('2d');cx.fillStyle=srgb?'#8a8478':'#808080';cx.fillRect(0,0,2,2);const t=new THREE.Texture(cv);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.needsUpdate=true;
 texL.load(url,img=>{t.image=img.image;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true});
 if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
const TX={atlas:ltex('tex/atlas.webp',false,false),grass:ltex('tex/grass.webp',false),dirt:ltex('tex/dirt.webp',false),paving:ltex('tex/paving.webp',true)};
const VC=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.86});
VC.customProgramCacheKey=()=>'vc-detail';
VC.onBeforeCompile=sh=>{sh.uniforms.uAtlas={value:TX.atlas};
 sh.vertexShader='attribute float mid;varying float vMid;varying vec3 vWP;varying vec3 vWN;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 vMid=mid;vec4 dwp=vec4(transformed,1.);mat3 nm=mat3(modelMatrix);
 #ifdef USE_INSTANCING
 dwp=instanceMatrix*dwp;nm=nm*mat3(instanceMatrix);
 #endif
 vWP=(modelMatrix*dwp).xyz;vWN=normalize(nm*objectNormal);`);
 sh.fragmentShader='uniform sampler2D uAtlas;varying float vMid;varying vec3 vWP;varying vec3 vWN;\nvec3 atl(vec2 uv,vec2 o,vec2 gx,vec2 gy){vec2 f=fract(uv);return textureGrad(uAtlas,o+.5*(.015+.97*f),gx*.485,gy*.485).rgb;}\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 {float id=max(floor(vMid+.5)-1.,0.);vec2 o=vec2(mod(id,2.),1.-floor(id*.5+.01))*.5;float sc=id<.5?.42:id<1.5?.55:id<2.5?.34:.5;
  vec3 dx=dFdx(vWP)*sc,dy=dFdy(vWP)*sc;
  vec3 fn=cross(dFdx(vWP),dFdy(vWP));fn=dot(fn,fn)>1e-12?normalize(fn):normalize(vWN);
  vec3 w=pow(abs(fn),vec3(6.));w/=w.x+w.y+w.z;vec3 p=vWP*sc;
  vec3 d=atl(p.zy,o,dx.zy,dy.zy)*w.x+atl(p.xz,o,dx.xz,dy.xz)*w.y+atl(p.xy,o,dx.xy,dy.xy)*w.z;
  vec3 rt=vec3(-fn.z,0.,fn.x);rt=dot(rt,rt)>1e-4?normalize(rt):vec3(1.,0.,0.);vec3 rb=normalize(cross(fn,rt));
  vec3 dr=atl(vec2(dot(p,rt),dot(p,rb)),o,vec2(dot(dx,rt),dot(dx,rb)),vec2(dot(dy,rt),dot(dy,rb)));
  float isR=step(1.5,id)*step(id,2.5);d=mix(d,clamp((dr-.5)*1.6+.5,0.,1.),isR);
  diffuseColor.rgb*=mix(vec3(1.),d*2.,step(.5,vMid));}`)};
const GHOST=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,transparent:true,opacity:.5,depthWrite:false});
function M(parts,shadow=true){const m=new THREE.Mesh(mergeGeometries(parts),VC);m.castShadow=shadow;m.receiveShadow=true;return m}
const Box=(w,h,d)=>new THREE.BoxGeometry(w,h,d),Cyl=(a,b,h,s=8)=>new THREE.CylinderGeometry(a,b,h,s),Cone=(r,h,s=8)=>new THREE.ConeGeometry(r,h,s),Ico=(r,d=0)=>new THREE.IcosahedronGeometry(r,d);
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}

/* ---------- Karte: Straße, Fluss, Gelände ---------- */
const WP=[[-40,-8],[-27,-8],[-15,-8],[-11,-4.5],[-11,5],[-7,9],[-1,9],[2,5],[2,-5],[6,-9],[12,-9],[15,-5],[15,3.5],[18,6],[22,6]];
const curve=new THREE.CatmullRomCurve3(WP.map(([x,z])=>new THREE.Vector3(x,0,z)),false,'centripetal');
curve.arcLengthDivisions=1200;
const PLEN=curve.getLength(),PS=curve.getSpacedPoints(420);
function pathDist(x,z){let b=1e9;for(let i=0;i<PS.length-1;i++){const a=PS[i],c=PS[i+1],dx=c.x-a.x,dz=c.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1),ex=a.x+dx*t-x,ez=a.z+dz*t-z,d=ex*ex+ez*ez;if(d<b)b=d}return Math.sqrt(b)}
const riverX=z=>-19+Math.sin(z*.15)*.8;
const FX=27,FZ=6;
function H(x,z,dp=pathDist(x,z)){
 const ex=Math.max(0,Math.abs(x)-23.5),ez=Math.max(0,Math.abs(z)-15.5),e=Math.hypot(ex,ez);
 let h=e*.34+(fbm(x*.07,z*.07)-.35)*Math.min(e,9)*1.1;
 h*=sstep(2.8,8,dp);h*=sstep(7.5,12,Math.max(Math.abs(x-FX),Math.abs(z-FZ)));h=Math.max(h,0);
 const dr=Math.abs(x-riverX(z));return h*sstep(2.4,4.5,dr)-1.5*(1-sstep(1.0,2.7,dr))}
const roadY=(x,z)=>Math.abs(x-riverX(z))<3.9?.3:0;

{ // Gelände
 const g=new THREE.PlaneGeometry(150,110,200,146);g.rotateX(-Math.PI/2);
 const p=g.attributes.position,col=new Float32Array(p.count*3);
 const C=k=>new THREE.Color(k),g1=C('#62832f'),g2=C('#8aa645'),dry=C('#b0a25c'),dark=C('#4a6528'),dirt=C('#8f7048'),sand=C('#bba878'),mud=C('#5c5038'),rock=C('#8a826c'),c=new THREE.Color();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),dp=pathDist(x,z),h=H(x,z,dp);p.setY(i,h);
  c.copy(g1).lerp(g2,clamp(fbm(x*.11,z*.11)*1.4-.3,0,1)).lerp(dry,clamp((noise(x*.35+9,z*.35)-.6)*2.2,0,.7));
  if(x<-21)c.lerp(dark,sstep(-21,-30,x)*.8);
  c.lerp(dirt,(1-sstep(1.4,2.9,dp))*.75);
  if(h>2.5)c.lerp(rock,clamp((h-2.5)*.25,0,.6)*noise(x*.5,z*.5));
  const dr=Math.abs(x-riverX(z));if(dr<3.6)c.lerp(sand,(1-sstep(2.4,3.6,dr))*.8);if(h<-.35)c.lerp(mud,.85);
  col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b}
 g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeVertexNormals();
 const tm=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.95});
 tm.onBeforeCompile=sh=>{sh.uniforms.uG={value:TX.grass};sh.uniforms.uD={value:TX.dirt};
  sh.vertexShader='varying vec2 vTP;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vTP=(modelMatrix*vec4(transformed,1.)).xz;');
  sh.fragmentShader='uniform sampler2D uG,uD;varying vec2 vTP;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float gm=clamp((vColor.g-vColor.r)*9.,0.,1.);vec3 dg=texture2D(uG,vTP*.07).rgb,dd=texture2D(uD,vTP*.09).rgb;diffuseColor.rgb*=mix(dd,dg,gm)*2.;`)};
 const t=new THREE.Mesh(g,tm);t.receiveShadow=true;scene.add(t);
}
// Wasser
const water=new THREE.Mesh((()=>{const g=new THREE.PlaneGeometry(6.4,110,8,140);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+riverX(p.getZ(i)));return g})(),
 new THREE.MeshStandardMaterial({color:'#2e6f7c',roughness:.06,metalness:.25,transparent:true,opacity:.88,flatShading:true,envMapIntensity:1.6}));
water.position.y=-.42;water.receiveShadow=true;scene.add(water);const wBase=water.geometry.attributes.position.array.slice();

// Straße: gepflasterte Via auf römischer Seite, Trampelpfad im Barbaricum
const roadTex=canvasTex(256,256,(x,S)=>{x.fillStyle='#5a5044';x.fillRect(0,0,S,S);const R=6,rh=S/R;
 for(let r=0;r<R;r++){let px=-(r%2)*rh*.55;while(px<S){const w=rh*(.9+srand()*.8),l=48+srand()*16,hu=28+srand()*16;
  for(const o of [-S,0,S]){x.fillStyle=`hsl(${hu},${8+srand()*10}%,${l}%)`;x.beginPath();x.roundRect(px+o+2.5,r*rh+2.5,w-5,rh-5,7);x.fill();x.fillStyle='rgba(255,240,220,.12)';x.fillRect(px+o+5,r*rh+4,w-12,3)}px+=w}}});
roadTex.wrapS=roadTex.wrapT=THREE.RepeatWrapping;
function ribbon(pts,w,y,mat,uvs=1){const pos=[],uv=[],idx=[];let L=0;
 for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[Math.min(i+1,pts.length-1)],o=pts[Math.max(i-1,0)],tx=q.x-o.x,tz=q.z-o.z,l=Math.hypot(tx,tz)||1,nx=-tz/l,nz=tx/l;
  if(i)L+=p.distanceTo(pts[i-1]);pos.push(p.x+nx*w/2,y,p.z+nz*w/2,p.x-nx*w/2,y,p.z-nz*w/2);uv.push(0,L/w*uvs,1,L/w*uvs);
  if(i){const a=(i-1)*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m}
{const dense=curve.getSpacedPoints(900);
 ribbon(dense.filter(p=>p.x>-15.8),2.7,.045,new THREE.MeshStandardMaterial({map:TX.paving,roughness:.9,color:'#fff0d8'}));
 ribbon(dense.filter(p=>p.x>-15.8),3.3,.03,new THREE.MeshStandardMaterial({color:'#6f6250',roughness:1}));
 ribbon(dense.filter(p=>p.x<-22.6),2.4,.03,new THREE.MeshStandardMaterial({color:'#7d6443',roughness:1}));}

const BLOCK=[];
/* ---------- Landschaft: Bäume, Gras, Felsen, Palisade, Brücke ---------- */
function inst(geo,list,shadow=true,mat=VC){const m=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((o,i)=>{_m.compose(_v.set(o.x,o.y,o.z),_q.setFromEuler(_e.set(o.rx||0,o.r||0,o.rz||0)),_s.setScalar(o.s||1));if(o.sy)_s.y*=o.sy;m.setMatrixAt(i,_m);m.setColorAt(i,_c.setHSL(o.hue??0,0,1).multiplyScalar(o.b||1))});m.castShadow=shadow;m.receiveShadow=true;scene.add(m);return m}
const G=a=>mergeGeometries(a);
const TREES={
 pine:G([P(Cyl(.12,.18,1.3),'#5b3d26',[0,.65,0]),P(Cone(1.15,1.7,7),'#2c5530',[0,1.7,0]),P(Cone(.9,1.5,7),'#34623a',[0,2.5,0]),P(Cone(.58,1.3,7),'#3e7040',[0,3.25,0])]),
 cypress:G([P(Cyl(.1,.14,.8),'#5b3d26',[0,.4,0]),P(Ico(1,1),'#36592a',[0,2.6,0],[0,0,0],[.55,2.3,.55])]),
 oak:G([P(Cyl(.14,.22,1.7),'#64452b',[0,.85,0]),P(Ico(1.05),'#5d8a33',[0,2.2,0]),P(Ico(.78),'#6c9a3c',[.62,1.9,.3]),P(Ico(.72),'#527c2e',[-.55,2.0,-.35])])};
{const L={pine:[],cypress:[],oak:[]},rocks=[],grass=[],flowers=[];
 for(let k=0;k<2600&&(L.pine.length+L.cypress.length+L.oak.length)<420;k++){
  const x=-62+srand()*124,z=-46+srand()*92;const inPlay=Math.abs(x)<23.5&&Math.abs(z)<15.6;
  const west=x<-22.5;if(inPlay&&!west)continue;if(!west&&srand()<.45)continue;
  const dp=pathDist(x,z);if(dp<3.6||Math.abs(x-riverX(z))<3.4||Math.max(Math.abs(x-FX),Math.abs(z-FZ))<8.5)continue;
  const t=west?(srand()<.82?'pine':'oak'):(srand()<.5?'cypress':srand()<.75?'oak':'pine');
  const o={x,y:H(x,z,dp)-.05,z,r:srand()*6.28,s:.8+srand()*.7,b:.8+srand()*.35};L[t].push(o);BLOCK.push({x,z,r:o.s*{pine:1.15,oak:1.3,cypress:.55}[t]})}
 const treeMat=windMat(.022);window.__treeMat=treeMat;for(const t in L)inst(TREES[t],L[t],true,treeMat);
 // ein paar Zypressen und Felsen im Spielfeld als Hindernisse
 for(let k=0;k<400&&rocks.length<70;k++){const x=-60+srand()*120,z=-44+srand()*88,dp=pathDist(x,z);if(dp<2.4||(Math.abs(x)<23&&Math.abs(z)<15)||Math.max(Math.abs(x-FX),Math.abs(z-FZ))<7.5)continue;rocks.push({x,y:H(x,z,dp),z,r:srand()*6,s:.4+srand()*1.1,b:.8+srand()*.3})}
 inst(P(new THREE.DodecahedronGeometry(1),'#8d8a7c',[0,0,0],[0,0,0],[1,.7,1]),rocks);for(const o of rocks)BLOCK.push({x:o.x,z:o.z,r:o.s});
 const tuft=G([P(Cone(.07,.55,3),'#6f9a3a',[0,.27,0],[0,0,.15]),P(Cone(.07,.45,3),'#82ab45',[.08,.22,.05],[.2,0,-.3]),P(Cone(.06,.5,3),'#5e8a32',[-.07,.25,-.04],[-.2,0,.3])]);
 for(let k=0;k<7000&&grass.length<1800;k++){const x=-50+srand()*100,z=-38+srand()*76,dp=pathDist(x,z);if(dp<1.8||Math.abs(x-riverX(z))<2.6||Math.max(Math.abs(x-FX),Math.abs(z-FZ))<6)continue;grass.push({x,y:H(x,z,dp),z,r:srand()*6,s:.7+srand()*.8,b:.75+srand()*.4})}
 inst(tuft,grass,false,windMat(.16));
 for(let k=0;k<3000&&flowers.length<500;k++){const x=-30+srand()*62,z=-22+srand()*44,dp=pathDist(x,z);if(dp<2||Math.abs(x-riverX(z))<3||Math.max(Math.abs(x-FX),Math.abs(z-FZ))<8)continue;flowers.push({x,y:H(x,z,dp)+.14,z,s:.45+srand()*.4,b:1})}
 const fl=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.08,0),new THREE.MeshStandardMaterial({flatShading:true,roughness:1}),flowers.length);
 const fc=['#d8352a','#f2efe2','#f0c84a','#c66bd0'].map(c=>new THREE.Color(c));
 flowers.forEach((o,i)=>{fl.setMatrixAt(i,_m.compose(_v.set(o.x,o.y,o.z),_q.identity(),_s.setScalar(o.s)));fl.setColorAt(i,fc[Math.floor(srand()*4)])});scene.add(fl);
 // Palisade am Fluss: der Limes, an der Furt durchbrochen
 const pal=[];for(let z=-24;z<=24;z+=.42){if(Math.abs(z+8)<2.4)continue;const x=riverX(z)+2.9;pal.push({x,y:-.1,z,r:srand(),s:1,sy:.85+srand()*.3,b:.85+srand()*.3})}
 inst(G([P(Cyl(.2,.2,2.2,6),'#77553a',[0,1.1,0]),P(Cone(.2,.4,6),'#77553a',[0,2.4,0])]),pal);
 // zerstörte Pfähle an der Bresche
 const broken=[];for(let i=0;i<7;i++)broken.push({x:riverX(-8)+3.5+srand()*2,y:.15,z:-8+(srand()-.5)*5,r:srand()*6,rz:Math.PI/2,s:.9});
 inst(G([P(Cyl(.2,.2,2.0,6),'#6b4b33',[0,0,0])]),broken);
 // Wachtürme am Limes
 for(const z of [-20,4,20]){const x=riverX(z)+3.4;const g=M([P(Box(1.8,.5,1.8),'#9c9078',[0,.25,0]),P(Box(1.5,3.2,1.5),'#cbbd9f',[0,2,0]),P(Box(1.9,.2,1.9),'#6e4b2f',[0,3.7,0]),P(Cone(1.5,1.1,4),'#b4512f',[0,4.4,0],[0,Math.PI/4,0]),P(Box(.3,.45,.05),'#2a1d14',[0,2.6,.76])]);g.position.set(x,H(x,z),z);scene.add(g)}
 // Brücke
 const bx=riverX(-8),bp=[];
 bp.push(P(Box(8.4,.22,2.9),'#7a5636',[0,.2,0]));for(let i=-4;i<=4;i+=.5)bp.push(P(Box(.06,.05,2.9),'#5a3d24',[i,.33,0]));
 for(const s of [-1,1]){bp.push(P(Box(8.4,.12,.12),'#6a4a2e',[0,.95,s*1.4]));for(let i=-4;i<=4;i+=2){bp.push(P(Box(.14,.8,.14),'#6a4a2e',[i,.6,s*1.4]),P(Cyl(.16,.16,2.2,6),'#523822',[i,-.9,s*1.15]))}}
 const br=M(bp);br.position.set(bx,0,-8);scene.add(br);
 // Meilenstein
 const ms=M([P(Cyl(.25,.3,1.2,8),'#d8cfbb',[0,.6,0]),P(Box(.7,.15,.7),'#bdb39f',[0,.07,0])]);ms.position.set(-12.9,0,-7.5);scene.add(ms);
}

/* ---------- Kastell ---------- */
const fires=[],banners=[];
const drawBan=(x)=>{x.clearRect(0,0,64,96);x.fillStyle='#9a1f17';x.fillRect(0,0,64,96);x.strokeStyle='#e3b95e';x.lineWidth=3;x.strokeRect(6,6,52,70);x.fillStyle='#e3b95e';x.font="700 15px Cinzel, serif";x.textAlign='center';x.fillText('SPQR',32,40);x.beginPath();x.arc(32,58,8,0,7);x.fill();x.fillStyle='#9a1f17';x.clearRect(0,80,64,16);x.beginPath();for(let i=0;i<4;i++){x.moveTo(i*16,80);x.lineTo(i*16+8,95);x.lineTo(i*16+16,80)}x.fill()};
const banTex=canvasTex(64,96,drawBan);document.fonts?.load('700 16px Cinzel').then(()=>{drawBan(banTex.image.getContext('2d'));banTex.needsUpdate=true}).catch(()=>{});
const banMat=new THREE.MeshStandardMaterial({map:banTex,side:THREE.DoubleSide,transparent:true,alphaTest:.5,roughness:.8});
function banner(parent,x,y,z,s=1,ry=0){const pole=M([P(Cyl(.04,.04,2.2*s,5),'#5a3d24',[0,1.1*s,0]),P(Box(.9*s,.05,.05),'#5a3d24',[0,2.1*s,0]),P(Ico(.08*s),'#e3b95e',[0,2.25*s,0])]);pole.position.set(x,y,z);pole.rotation.y=ry;parent.add(pole);
 const b=new THREE.Mesh(new THREE.PlaneGeometry(.85*s,1.27*s),banMat);b.position.set(0,2.1*s-.65*s,.02);b.castShadow=true;pole.add(b);banners.push(b);return pole}
{const g=new THREE.Group();g.position.set(FX,0,FZ);const S=10,wh=2.7,wt=.8,st='#d1c2a2',st2='#bba988',roof='#b4512f',p=[];
 p.push(P(Box(S+1,.12,S+1),'#b8a37a',[0,.06,0]));
 p.push(P(Box(S,wh,wt),st,[0,wh/2,-S/2]),P(Box(S,wh,wt),st,[0,wh/2,S/2]),P(Box(wt,wh,S),st,[S/2,wh/2,0]));
 const hl=S/2-1.3;p.push(P(Box(wt,wh,hl),st,[-S/2,wh/2,-(1.3+hl/2)]),P(Box(wt,wh,hl),st,[-S/2,wh/2,1.3+hl/2]));
 for(let i=-S/2+.6;i<=S/2-.5;i+=.9){p.push(P(Box(.45,.45,wt+.05),st2,[i,wh+.22,-S/2]),P(Box(.45,.45,wt+.05),st2,[i,wh+.22,S/2]),P(Box(wt+.05,.45,.45),st2,[S/2,wh+.22,i]));if(Math.abs(i)>2.6)p.push(P(Box(wt+.05,.45,.45),st2,[-S/2,wh+.22,i]))}
 for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]]){p.push(P(Box(2.3,4.2,2.3),st2,[x*S/2,2.1,z*S/2]),P(Box(2.5,.25,2.5),st,[x*S/2,4.2,z*S/2]),P(Cone(2.0,1.6,4),roof,[x*S/2,5.1,z*S/2],[0,Math.PI/4,0]),P(Box(.32,.5,.06),'#2a1d14',[x*S/2,3,z*S/2+z*1.16]),P(Box(.06,.5,.32),'#2a1d14',[x*S/2+x*1.16,3,z*S/2]))}
 for(const z of [-1.9,1.9]){p.push(P(Box(1.9,3.8,1.9),st2,[-S/2,1.9,z]),P(Cone(1.6,1.3,4),roof,[-S/2,4.45,z],[0,Math.PI/4,0]),P(Box(.06,.5,.3),'#2a1d14',[-S/2-.96,2.8,z]))}
 p.push(P(Box(1.2,.9,2.4),st2,[-S/2,3.1,0]),P(Box(.12,2.5,1.1),'#4a301b',[-S/2-.15,1.25,-.62],[0,.5,0]),P(Box(.12,2.5,1.1),'#4a301b',[-S/2-.15,1.25,.62],[0,-.5,0]));
 p.push(P(Cyl(.35,.45,.9,8),'#6a5a48',[-S/2-1.3,.45,-2.1]),P(Cyl(.35,.45,.9,8),'#6a5a48',[-S/2-1.3,.45,2.1]));
 const gab=(w,h,d,col,pos,ry=0)=>{const sh=new THREE.Shape([new THREE.Vector2(-w/2,0),new THREE.Vector2(w/2,0),new THREE.Vector2(0,h)]);const ge=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false});ge.translate(0,0,-d/2);ge.deleteAttribute('uv');return P(ge,col,pos,[0,ry,0])};
 const house=(x,z,l,wd,hh,ry,wall)=>{const c=Math.cos(ry),s2=Math.sin(ry),R=(a,b)=>[x+a*c+b*s2,z-a*s2+b*c];
  p.push(P(Box(l,hh,wd),wall,[x,hh/2,z],[0,ry,0]),gab(wd+.1,.62,l-.02,wall,[x,hh,z],ry+Math.PI/2));
  const rh=.62,ang=Math.atan2(rh,wd/2),sl=Math.hypot(rh,wd/2)+.2;
  for(const sd of [-1,1]){const [px,pz]=R(0,sd*(wd/4+.05));p.push(P(Box(l+.3,.09,sl),roof,[px,hh+rh/2+.02,pz],[sd*ang,ry,0,'YXZ']))}
  for(let i=-l/2+.6;i<l/2-.3;i+=.9){const [px,pz]=R(i,wd/2+.01);p.push(P(Box(.26,.36,.04),'#2a1d14',[px,hh*.6,pz],[0,ry,0]))}};
 house(.7,-3.05,5.4,1.6,1.35,0,'#e2d6bd');house(.7,3.05,5.4,1.6,1.35,Math.PI,'#e2d6bd');
 house(3.05,0,2.6,1.9,1.7,-Math.PI/2,'#efe6d2');
 p.push(P(Box(.5,.36,.5),'#6e4b2f',[-1.7,.18,-1.9],[0,.3,0]),P(Box(.42,.3,.42),'#8a6a3a',[-1.25,.15,-2.05],[0,-.2,0]),P(Cyl(.2,.2,.5,8),'#6b4b33',[-1.5,.25,1.95]),P(Cyl(.2,.2,.5,8),'#6b4b33',[-1.05,.25,2.05]));
 p.push(P(Cyl(.45,.5,.45,10),'#bdb39f',[.6,.22,0]),P(Box(.06,.9,.06),'#5a3d24',[.2,.67,0]),P(Box(.06,.9,.06),'#5a3d24',[1,.67,0]),P(Box(.9,.06,.08),'#5a3d24',[.6,1.1,0]));
 g.add(M(p));scene.add(g);
 fires.push(new THREE.Vector3(FX-S/2-1.3,1.0,FZ-2.1),new THREE.Vector3(FX-S/2-1.3,1.0,FZ+2.1));
 banner(g,-S/2-.95,3.8,-1.9,1,-Math.PI/2);banner(g,-S/2-.95,3.8,1.9,1,-Math.PI/2);banner(g,S/2,4.3,-S/2,1.1,-Math.PI/2);
}

/* ---------- Modelle: Legionär, Türme, Germanen ---------- */
const SKIN='#d9a77c',STEEL='#9aa1a6',WOOD='#7b5634',DWOOD='#55391f',ROOF='#b4512f';
function soldierParts(y=0,bow=true){const p=[P(Box(.12,.38,.12),'#5a4030',[-.08,y+.19,0]),P(Box(.12,.38,.12),'#5a4030',[.08,y+.19,0]),P(Box(.36,.3,.24),'#a52a1c',[0,y+.5,0]),P(Box(.38,.2,.26),'#a9a59a',[0,y+.72,0]),P(Box(.2,.2,.2),SKIN,[0,y+.93,0]),P(Cyl(.13,.14,.13,8),STEEL,[0,y+1.06,0]),P(Box(.04,.1,.24),'#c3302a',[0,y+1.16,0]),P(Box(.08,.3,.08),SKIN,[.22,y+.62,.08],[-.6,0,0]),P(Box(.08,.3,.08),SKIN,[-.22,y+.62,.08],[-.6,0,0])];
 if(bow)p.push(P(new THREE.TorusGeometry(.38,.025,4,10,Math.PI),'#4a2f19',[0,y+.66,.34],[0,0,Math.PI/2]));return p}
const TW={
 archer:{name:'Sagittarii',desc:'Schneller Bogenturm',cost:60,key:'1',lv:[{range:7.5,dmg:9,rate:1.5},{range:8.5,dmg:15,rate:1.9},{range:9.8,dmg:24,rate:2.4}]},
 ballista:{name:'Scorpio',desc:'Durchschlagende Bolzen',cost:110,key:'2',lv:[{range:10.5,dmg:42,rate:.55,pierce:2},{range:12,dmg:72,rate:.65,pierce:3},{range:13.5,dmg:118,rate:.78,pierce:4}]},
 onager:{name:'Onager',desc:'Brandgeschosse, Flächenschaden',cost:160,key:'3',lv:[{range:10,dmg:46,rate:.34,splash:2.6,min:2.5},{range:11,dmg:78,rate:.4,splash:3,min:2.5},{range:12.5,dmg:125,rate:.48,splash:3.4,min:2.5}]},
 aquila:{name:'Aquila',desc:'Standarte: stärkt Türme in der Nähe',cost:90,key:'4',aura:1,lv:[{range:4.5,buff:.2},{range:5,buff:.3},{range:5.6,buff:.4}]}};
const upCost=(t)=>Math.round(TW[t.type].cost*(t.L===1?.8:1.3));
function mkArcher(L){const g=new THREE.Group(),h=2.1+L*.5,p=[P(Box(2,.45,2),'#a3967e',[0,.22,0])];
 for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]])p.push(P(Box(.22,h,.22),WOOD,[x*.72,h/2+.4,z*.72]));
 for(const s of [-1,1]){p.push(P(Box(1.6,.11,.11),DWOOD,[0,h*.5+.4,s*.72],[0,0,.7*s]),P(Box(.11,.11,1.6),DWOOD,[s*.72,h*.5+.4,0],[.7*s,0,0]))}
 p.push(P(Box(2.1,.18,2.1),WOOD,[0,h+.45,0]));
 for(const s of [-1,1]){p.push(P(Box(2.1,.5,.1),DWOOD,[0,h+.8,s*1]),P(Box(.1,.5,2.1),DWOOD,[s*1,h+.8,0]))}
 for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]])p.push(P(Box(.12,1.4,.12),WOOD,[x*.92,h+1.2,z*.92]));
 p.push(P(Cone(1.75,1.05,4),L>1?ROOF:'#a5874f',[0,h+2.4,0],[0,Math.PI/4,0]));
 if(L===3)p.push(P(Ico(.16),'#e3b95e',[0,h+3.0,0]),P(Box(2.1,.12,2.1),'#e3b95e',[0,h+1.9,0]));
 g.add(M(p));const head=new THREE.Group();head.position.y=h+.54;head.add(M(soldierParts()));g.add(head);
 if(L>1)banner(g,.95,h+.5,.95,.6);return{g,head,top:h+1.3}}
function mkBallista(L){const g=new THREE.Group(),bh=.9+L*.4,p=[P(Box(2.1,bh,2.1),'#b9ab8f',[0,bh/2,0]),P(Box(2.3,.2,2.3),'#d1c2a2',[0,bh+.1,0])];
 for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]])p.push(P(Box(.42,.4,.42),'#c4b493',[x*.94,bh+.4,z*.94]));
 if(L===3)p.push(P(Box(2.32,.12,2.32),'#e3b95e',[0,bh-.1,0]));
 g.add(M(p));const head=new THREE.Group();head.position.y=bh+.2;
 const hp=[P(Cyl(.16,.22,.5,6),DWOOD,[0,.25,0]),P(Box(.3,.22,2.3),WOOD,[0,.55,.1]),P(Cyl(.14,.14,.7,8),'#3a2a1c',[.36,.6,.55]),P(Cyl(.14,.14,.7,8),'#3a2a1c',[-.36,.6,.55]),P(Box(.75,.1,.1),WOOD,[.75,.62,.35],[0,.55,0]),P(Box(.75,.1,.1),WOOD,[-.75,.62,.35],[0,-.55,0]),P(Box(2.1,.03,.03),'#d8cfb8',[0,.62,-.1]),P(Box(.07,.07,1.3),'#5a4030',[0,.7,.4]),P(Cone(.07,.2,4),STEEL,[0,.7,1.12],[Math.PI/2,0,0]),P(Box(1.05,.55,.08),'#8e2a1f',[0,.52,1.0]),P(Box(1.1,.08,.1),'#e3b95e',[0,.8,1.0])];
 head.add(M(hp));const crew=M(soldierParts(0,false));crew.position.set(.55,0,-.9);head.add(crew);g.add(head);
 if(L>1)banner(g,-.9,bh+.2,-.9,.6);return{g,head,top:bh+.9}}
function mkOnager(L){const g=new THREE.Group(),bh=.55+L*.25,p=[P(Box(2.3,bh,2.3),'#a99c84',[0,bh/2,0])];
 if(L===3)p.push(P(Box(2.42,.12,2.42),'#e3b95e',[0,bh-.05,0]));g.add(M(p));
 const head=new THREE.Group();head.position.y=bh;
 const hp=[];for(const s of [-1,1]){hp.push(P(Box(.2,.24,2.3),WOOD,[s*.6,.12,0]),P(Box(.16,1.5,.16),WOOD,[s*.6,.85,.55],[-.25,0,0]),P(Cyl(.16,.2,.18,8),'#3a2a1c',[s*.6,.12,-.95],[0,0,Math.PI/2]))}
 hp.push(P(Box(1.4,.2,.2),WOOD,[0,.12,.95]),P(Box(1.4,.2,.2),WOOD,[0,.12,-.95]),P(Box(1.4,.22,.26),DWOOD,[0,1.5,.73]),P(Box(1.0,.3,.3),'#8a6a3a',[0,1.5,.62]),P(Cyl(.22,.22,1.05,8),'#5c4426',[0,.32,-.45],[0,0,Math.PI/2]));
 head.add(M(hp));const arm=new THREE.Group();arm.position.set(0,.32,-.45);
 arm.add(M([P(Box(.15,1.9,.15),'#8b6440',[0,.95,0]),P(Cyl(.2,.12,.16,8),DWOOD,[0,1.9,0]),P(Ico(.16),'#77756a',[0,2.0,0])]));arm.rotation.x=-1.2;head.add(arm);g.add(head);
 if(L>1)banner(g,1.05,bh,1.05,.6);return{g,head,arm,top:bh+1.3}}
function mkAquila(L){const g=new THREE.Group(),bh=.55+L*.15,p=[P(Box(1.7,.35,1.7),'#a3967e',[0,.17,0]),P(Box(1.1,bh,1.1),'#d1c2a2',[0,.35+bh/2,0]),P(Box(1.25,.12,1.25),'#e3b95e',[0,.35+bh,0])];
 g.add(M(p));const s=1.25+L*.15,base=.35+bh;banner(g,0,base,0,s);
 const ey=base+2.25*s+.12,gold='#e3b95e',head=new THREE.Group();head.position.y=ey;
 head.add(M([P(Ico(.2),gold,[0,0,0],[0,0,0],[1,.85,1.3]),P(Ico(.1),gold,[0,.14,.24]),P(Cone(.04,.1,4),'#c98a2a',[0,.12,.34],[Math.PI/2,0,0]),P(Box(.7,.05,.26),gold,[.36,.16,-.02],[0,0,.55]),P(Box(.7,.05,.26),gold,[-.36,.16,-.02],[0,0,-.55]),P(new THREE.TorusGeometry(.2,.045,5,12),L===3?'#6a9a3a':gold,[0,-.16,0],[Math.PI/2,0,0])]));
 g.add(head);const am=new THREE.MeshBasicMaterial({color:'#ffd36a',transparent:true,opacity:.18,depthWrite:false});const aura=new THREE.Mesh(new THREE.RingGeometry(.86,1,64).rotateX(-Math.PI/2),am);
 const r=TW.aquila.lv[L-1].range;aura.scale.set(r,1,r);aura.position.y=.09;g.add(aura);return{g,head,top:ey,aura}}
const MK={archer:mkArcher,ballista:mkBallista,onager:mkOnager,aquila:mkAquila};

const ET={
 warrior:{name:'Krieger',hp:52,speed:2.1,gold:5,lives:1,scale:1,armor:0,tunic:['#5f6e3a','#6d5a3a','#3f5a6a','#7a6a3a']},
 runner:{name:'Berserker',hp:34,speed:3.5,gold:4,lives:1,scale:.96,armor:0,tunic:['#7a3b2a']},
 shield:{name:'Schildwall',hp:150,speed:1.45,gold:10,lives:2,scale:1.08,armor:.55,tunic:['#4a4a5a','#3c5248','#5a4a3a']},
 rider:{name:'Reiter',hp:80,speed:2.8,gold:8,lives:1,scale:1,armor:.15,tunic:[]},
 chief:{name:"Häuptling",hp:760,speed:1.15,gold:60,lives:5,scale:1.55,armor:.3,tunic:['#6a2a4a','#2a3a6a']}};
const HAIR=['#c9a04a','#a5552a','#6b4a2a','#dcc38a','#8a4a1a'];
function mkBar(y){const bar=new THREE.Group();bar.position.y=y;bar.visible=false;
 const bg=new THREE.Mesh(new THREE.PlaneGeometry(1.0,.13),new THREE.MeshBasicMaterial({color:'#1a0d08',depthTest:false,transparent:true,opacity:.75}));
 const fgG=new THREE.PlaneGeometry(.94,.08);fgG.translate(.47,0,0);const fgM=new THREE.MeshBasicMaterial({color:'#7bd34a',depthTest:false,transparent:true});const fg=new THREE.Mesh(fgG,fgM);fg.position.set(-.47,0,.001);
 bg.renderOrder=10;fg.renderOrder=11;bar.add(bg,fg);return{bar,fg,fgM}}
function mkRider(){const root=new THREE.Group(),body=new THREE.Group();root.add(body);
 const coat=pick(['#6b4a2e','#3d2f25','#8a7a66','#5a3a22','#c9b89a']),tun=pick(['#5f6e3a','#3f5a6a','#6a2a2a']),hair=pick(HAIR),dk='#2a1d14';
 body.add(M([P(Box(.6,.6,1.5),coat,[0,1.15,0]),P(Box(.36,.55,.42),coat,[0,1.55,.8],[-.6,0,0]),P(Box(.28,.28,.58),coat,[0,1.82,1.12],[.3,0,0]),P(Box(.07,.5,.45),dk,[0,1.78,.66],[-.6,0,0]),P(Box(.1,.55,.12),dk,[0,1.05,-.82],[.45,0,0]),
  P(Box(.66,.1,.62),'#8e5a2a',[0,1.47,-.05]),P(Box(.42,.5,.26),tun,[0,1.88,-.05]),P(Box(.26,.26,.26),SKIN,[0,2.3,-.05]),P(Box(.3,.1,.3),hair,[0,2.47,-.06]),P(Box(.3,.26,.07),hair,[0,2.34,-.2]),P(Box(.22,.14,.07),hair,[0,2.19,.09]),
  P(Box(.14,.45,.16),'#5b4a36',[-.33,1.45,.05]),P(Box(.14,.45,.16),'#5b4a36',[.33,1.45,.05]),P(Box(.12,.4,.14),SKIN,[.28,1.85,.12],[-.9,0,0]),P(Box(.04,.04,2.3),'#6b4a2a',[.32,1.98,.5],[-.12,0,0]),P(Cone(.06,.24,4),STEEL,[.32,2.12,1.7],[Math.PI/2-.12,0,0]),
  P(Cyl(.3,.3,.06,10),pick(['#8a5a2a','#2f4a6a']),[-.32,1.85,0],[0,0,Math.PI/2])]));
 const legs=[];for(const [x,z] of [[-.2,.55],[.2,.55],[-.2,-.55],[.2,-.55]]){const lg=new THREE.Group();lg.position.set(x,1.0,z);lg.add(M([P(Box(.14,.92,.16),coat,[0,-.46,0]),P(Box(.16,.1,.2),dk,[0,-.93,.02])]));body.add(lg);legs.push(lg)}
 const b=mkBar(2.85);root.add(b.bar);return{root,body,legs,arms:[new THREE.Group(),new THREE.Group()],...b}}
function flashify(o){const fm=VC.clone();o.root.traverse(m=>{if(m.isMesh&&m.material===VC)m.material=fm});o.fm=fm;return o}
function mkEnemy(type){if(type==='rider')return flashify(mkRider());return flashify(mkFoot(type))}
function mkFoot(type){const T=ET[type],root=new THREE.Group(),body=new THREE.Group();root.add(body);
 const tun=pick(T.tunic),hair=pick(HAIR),trou=pick(['#5b4a36','#4d5a3a','#6a5a48','#55483e']),torso=type==='runner'?SKIN:tun;
 const bp=[P(Box(.5,.6,.3),torso,[0,1.05,0]),P(Box(.54,.09,.34),'#4a3320',[0,.8,0]),P(Box(.3,.3,.3),SKIN,[0,1.52,0]),P(Box(.34,.12,.34),hair,[0,1.71,-.01]),P(Box(.34,.32,.08),hair,[0,1.56,-.16]),P(Box(.26,.17,.08),hair,[0,1.4,.15]),P(Box(.05,.04,.02),'#222',[-.07,1.56,.155]),P(Box(.05,.04,.02),'#222',[.07,1.56,.155])];
 if(type==='runner')bp.push(P(Box(.62,.55,.12),'#6e6257',[0,1.12,-.2]),P(Box(.3,.22,.34),'#6e6257',[0,1.8,-.03]),P(Box(.06,.08,.05),'#6e6257',[-.1,1.95,0]),P(Box(.06,.08,.05),'#6e6257',[.1,1.95,0]),P(Box(.52,.06,.31),'#4a8acb',[0,1.15,0]));
 if(type==='shield')bp.push(P(Cone(.21,.24,6),'#7d8388',[0,1.82,0]),P(Box(.52,.36,.32),'#6b6c66',[0,1.05,0]));
 if(type==='chief')bp.push(P(Box(.72,.95,.1),'#5a3e36',[0,1.0,-.2]),P(Box(.64,.18,.4),'#8a7a66',[0,1.32,0]),P(Cyl(.18,.18,.1,8),STEEL,[0,1.74,0]),P(Cone(.06,.32,5),'#efe6d2',[-.22,1.88,0],[0,0,.8]),P(Cone(.06,.32,5),'#efe6d2',[.22,1.88,0],[0,0,-.8]),P(Box(.3,.05,.05),'#e3b95e',[0,1.36,.16]));
 body.add(M(bp));const legs=[],arms=[];
 for(const s of [-1,1]){const lg=new THREE.Group();lg.position.set(s*.13,.75,0);lg.add(M([P(Box(.18,.6,.2),trou,[0,-.3,0]),P(Box(.2,.12,.28),'#3d2a1a',[0,-.68,.04])]));body.add(lg);legs.push(lg);
  const ag=new THREE.Group();ag.position.set(s*.33,1.3,0);const ap=[P(Box(.14,.55,.16),type==='shield'?tun:SKIN,[0,-.27,0])];
  if(s>0){if(type==='shield')ap.push(P(Box(.04,.04,1.9),'#6b4a2a',[0,-.55,.35]),P(Cone(.06,.22,4),STEEL,[0,-.55,1.38],[Math.PI/2,0,0]));
   else if(type==='chief')ap.push(P(Box(.06,.06,.25),'#5a3d24',[0,-.55,.1]),P(Box(.05,.12,1.0),'#c9ced2',[0,-.55,.7]),P(Box(.2,.05,.05),'#e3b95e',[0,-.55,.22]));
   else ap.push(P(Box(.05,.05,.8),'#6b4a2a',[0,-.55,.25]),P(Box(.03,.26,.2),'#a3a8ab',[0,-.45,.58]))}
  else{if(type==='shield')ap.push(P(Cyl(.46,.46,.07,12),pick(['#7a2f22','#2f4a6a','#a07a2a']),[.12,-.25,.32],[Math.PI/2,0,0],[1,1,1.35]),P(Ico(.1),STEEL,[.12,-.25,.37]));
   else if(type==='warrior')ap.push(P(Cyl(.32,.32,.06,10),pick(['#8a5a2a','#5a6a3a','#7a3a2a']),[-.05,-.3,.2],[Math.PI/2,0,0]),P(Ico(.08),STEEL,[-.05,-.3,.24]));
   else if(type==='runner')ap.push(P(Box(.05,.05,.7),'#6b4a2a',[0,-.55,.22]),P(Box(.03,.24,.2),'#a3a8ab',[0,-.45,.5]))}
  ag.add(M(ap));body.add(ag);arms.push(ag)}
 const {bar,fg,fgM}=mkBar(2.25);root.add(bar);root.scale.setScalar(T.scale);
 return{root,body,legs,arms,bar,fg,fgM}}

/* ---------- Partikel ---------- */
class Pool{constructor(n,mat,geo,hdr=1){this.hdr=hdr;this.n=n;this.p=[];this.m=new THREE.InstancedMesh(geo,mat,n);this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.m.frustumCulled=false;this.m.setColorAt(0,_c.set(1,1,1));this.m.count=0;scene.add(this.m)}
 add(x,y,z,vx,vy,vz,life,size,color,grav=-9,drag=1.2){if(this.p.length>=this.n)this.p.shift();this.p.push({x,y,z,vx,vy,vz,life,ml:life,size,c:new THREE.Color(color).multiplyScalar(this.hdr),grav,drag,r:Math.random()*6})}
 update(dt){let k=0;const a=this.p;for(let i=0;i<a.length;i++){const p=a[i];p.life-=dt;if(p.life<=0)continue;
  const f=Math.exp(-p.drag*dt);p.vx*=f;p.vz*=f;p.vy=p.vy*f+p.grav*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.05&&p.grav<0){p.y=.05;p.vy*=-.3;p.vx*=.5;p.vz*=.5}
  p.r+=dt*3;const s=p.size*Math.sqrt(p.life/p.ml);this.m.setMatrixAt(k,_m.compose(_v.set(p.x,p.y,p.z),_q.setFromEuler(_e.set(p.r,p.r*.7,0)),_s.setScalar(s)));this.m.setColorAt(k,p.c);a[k++]=p}
  a.length=k;this.m.count=k;this.m.instanceMatrix.needsUpdate=true;if(this.m.instanceColor)this.m.instanceColor.needsUpdate=true}}
const dust=new Pool(900,new THREE.MeshStandardMaterial({flatShading:true,roughness:1}),new THREE.IcosahedronGeometry(.5,0));
const glow=new Pool(900,new THREE.MeshBasicMaterial({toneMapped:false}),new THREE.IcosahedronGeometry(.5,0),2.6);
dust.m.castShadow=false;
function puff(x,y,z,n,col,spd=2,size=.35,life=.9,up=1.5){for(let i=0;i<n;i++)dust.add(x,y,z,rand(-spd,spd),rand(.3,up)*spd,rand(-spd,spd),life*rand(.6,1.2),size*rand(.6,1.3),col,1.2,2.2)}
function sparks(x,y,z,n,cols,spd=4,size=.12,life=.5,grav=-9){for(let i=0;i<n;i++)glow.add(x,y,z,rand(-spd,spd),rand(.4,1.4)*spd,rand(-spd,spd),life*rand(.5,1.2),size*rand(.6,1.4),pick(cols),grav,1)}

/* ---------- Ton (WebAudio, synthetisch) ---------- */
let AC=null,muted=false;const lastS={};
function ac(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){AC=null}}return AC}
function tone({f=440,f2=0,t=.15,type='sine',v=.12,noise=false,lp=0,delay=0,att=0}){if(muted)return;const a=ac();if(!a||a.state!=='running')return;const now=a.currentTime+delay,g=a.createGain();
 if(att){g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(v,now+att)}else g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(.0001,now+t);let src;
 if(noise){const b=a.createBuffer(1,Math.ceil(a.sampleRate*t),a.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;src=a.createBufferSource();src.buffer=b}
 else{src=a.createOscillator();src.type=type;src.frequency.setValueAtTime(f,now);if(f2)src.frequency.exponentialRampToValueAtTime(f2,now+t)}
 let node=src;if(lp){const fl=a.createBiquadFilter();fl.type='lowpass';fl.frequency.value=lp;src.connect(fl);node=fl}node.connect(g);g.connect(a.destination);src.start(now);src.stop(now+t+.05)}
function sfx(k){const n=performance.now();if(lastS[k]&&n-lastS[k]<60)return;lastS[k]=n;({
 arrow:()=>tone({f:rand(700,900),f2:250,t:.09,type:'triangle',v:.04}),
 bolt:()=>{tone({f:160,f2:55,t:.22,type:'sawtooth',v:.07,lp:900});tone({noise:true,t:.08,v:.06,lp:2500})},
 launch:()=>tone({noise:true,t:.35,v:.1,lp:450}),
 boom:()=>{tone({noise:true,t:.55,v:.22,lp:320});tone({f:85,f2:35,t:.45,v:.22})},
 hit:()=>tone({noise:true,t:.05,v:.05,lp:1800}),
 coin:()=>{tone({f:1320,t:.07,v:.035,type:'square',lp:3500});tone({f:1760,t:.12,v:.035,type:'square',lp:3500,delay:.06})},
 build:()=>{tone({noise:true,t:.25,v:.12,lp:700});tone({f:220,f2:110,t:.2,v:.08,type:'triangle'})},
 hurt:()=>tone({f:110,f2:55,t:.5,type:'sawtooth',v:.12,lp:500}),
 horn:()=>{for(const [f,d] of [[196,0],[247,.45],[294,.9]])tone({f,f2:f*1.01,t:.9,type:'sawtooth',v:.08,lp:1100,delay:d,att:.08})},
 win:()=>{for(const [f,d] of [[262,0],[330,.25],[392,.5],[523,.8]])tone({f,t:1.1,type:'sawtooth',v:.07,lp:1500,delay:d,att:.05})}})[k]?.()}

/* ---------- Spielfeld-Raster ---------- */
const GX0=-22,GZ0=-14,NX=21,NZ=14,TS=2,tiles=[];
for(let i=0;i<NX;i++)for(let j=0;j<NZ;j++){const x=GX0+TS*(i+.5),z=GZ0+TS*(j+.5);tiles.push({i,j,x,z,ok:pathDist(x,z)>2.3&&Math.abs(x-riverX(z))>3.0&&Math.hypot(x-riverX(4)-3.4,z-4)>2.2,tower:null})}
let nBlk=0;for(const b of BLOCK)for(const t of tiles){if(!t.ok)continue;const dx=Math.max(Math.abs(b.x-t.x)-1,0),dz=Math.max(Math.abs(b.z-t.z)-1,0);if(Math.hypot(dx,dz)<b.r){t.ok=false;nBlk++}}
const tileAt=(x,z)=>{const i=Math.floor((x-GX0)/TS),j=Math.floor((z-GZ0)/TS);return i>=0&&j>=0&&i<NX&&j<NZ?tiles[i*NZ+j]:null};
// Zypressen-Gruppen und Felsen als Hindernisse im Feld
{const obs=[];seed=99;for(let k=0;k<60&&obs.length<9;k++){const t=tiles[Math.floor(srand()*tiles.length)];if(!t.ok||pathDist(t.x,t.z)<3.4||t.x<-14)continue;t.ok=false;obs.push(t)}
 const cy=[],rk=[];obs.forEach((t,n)=>{if(n%2){for(let q=0;q<3;q++)cy.push({x:t.x+rand(-.3,.3),y:0,z:t.z+rand(-.3,.3),r:rand(0,6),s:rand(.65,.9),b:rand(.85,1.1)})}else{rk.push({x:t.x,y:0,z:t.z,r:rand(0,6),s:.8,b:1},{x:t.x+.6,y:0,z:t.z+.4,r:1,s:.45,b:.9})}});
 for(const c of cy)for(const t of tiles){if(t.ok&&Math.max(Math.abs(c.x-t.x),Math.abs(c.z-t.z))<1+c.s*.6)t.ok=false}
 inst(TREES.cypress,cy,true,window.__treeMat);inst(P(new THREE.DodecahedronGeometry(1),'#9a9584',[0,0,0],[0,0,0],[1,.65,1]),rk)}
const gridLines=(()=>{const v=[];for(const t of tiles)if(t.ok){const a=t.x-.95,b=t.x+.95,c=t.z-.95,d=t.z+.95;v.push(a,.06,c,b,.06,c,b,.06,c,b,.06,d,b,.06,d,a,.06,d,a,.06,d,a,.06,c)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));const l=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:'#fff6dc',transparent:true,opacity:.22}));l.visible=false;scene.add(l);return l})();
const hl=new THREE.Mesh(new THREE.PlaneGeometry(1.9,1.9).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#9fe06a',transparent:true,opacity:.35,depthWrite:false}));hl.position.y=.07;hl.visible=false;scene.add(hl);
const ring=new THREE.Group();{const rm=new THREE.MeshBasicMaterial({color:'#f3d27a',transparent:true,opacity:.85,depthWrite:false}),dm=new THREE.MeshBasicMaterial({color:'#f3d27a',transparent:true,opacity:.1,depthWrite:false});
 ring.add(new THREE.Mesh(new THREE.RingGeometry(.975,1,96).rotateX(-Math.PI/2),rm),new THREE.Mesh(new THREE.CircleGeometry(1,96).rotateX(-Math.PI/2),dm));ring.position.y=.08;ring.visible=false;scene.add(ring)}
function showRing(x,z,r){ring.position.set(x,.08,z);ring.scale.set(r,1,r);ring.visible=true}

/* ---------- Thumbnails der Türme ---------- */
const thumbs={};{const tr=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});tr.setSize(152,152);tr.toneMapping=THREE.ACESFilmicToneMapping;
 const ts=new THREE.Scene();ts.add(new THREE.HemisphereLight('#fff2dc','#6a5a40',1.6));const dl=new THREE.DirectionalLight('#ffe0b0',2.6);dl.position.set(-3,6,4);ts.add(dl);
 const tc=new THREE.PerspectiveCamera(30,1,.1,100);
 for(const k in MK){const m=MK[k](1);m.head.rotation.y=.7;if(m.aura)m.g.remove(m.aura);ts.add(m.g);const b=new THREE.Box3().setFromObject(m.g),c=b.getCenter(new THREE.Vector3()),r=b.getSize(new THREE.Vector3()).length();
  tc.position.set(c.x+r*.95,c.y+r*.62,c.z+r*1.05);tc.lookAt(c);tr.render(ts,tc);thumbs[k]=tr.domElement.toDataURL();ts.remove(m.g)}
 tr.dispose();tr.forceContextLoss?.()}

/* ---------- Kamera ---------- */
const cam={tx:2,tz:1,dist:50,yaw:-.12,shake:0};
function updCam(dt){const k=clamp((cam.dist-14)/(64-14),0,1),pitch=.6+k*.48,cp=Math.cos(pitch);
 camera.position.set(cam.tx+Math.sin(cam.yaw)*cp*cam.dist,Math.sin(pitch)*cam.dist,cam.tz+Math.cos(cam.yaw)*cp*cam.dist);camera.lookAt(cam.tx,0,cam.tz);
 if(cam.shake>0){camera.position.x+=rand(-1,1)*cam.shake;camera.position.y+=rand(-1,1)*cam.shake;cam.shake=Math.max(0,cam.shake-dt*1.6)}}
function resize(){renderer.setSize(innerWidth,innerHeight,false);composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);bloom.resolution.set(innerWidth*QS[Q].bloom,innerHeight*QS[Q].bloom);camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<.8?55:40;camera.updateProjectionMatrix();if(camera.aspect<.8&&!state.started)cam.dist=62}
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),gplane=new THREE.Plane(new THREE.Vector3(0,1,0),0),ghit=new THREE.Vector3();
function groundAt(cx,cy){ndc.set(cx/innerWidth*2-1,-(cy/innerHeight)*2+1);ray.setFromCamera(ndc,camera);return ray.ray.intersectPlane(gplane,ghit)}

/* ---------- Zustand ---------- */
const state={gold:200,lives:20,wave:0,maxWave:15,running:false,paused:false,q:[],spawnT:0,speed:1,over:false,started:false,kills:0,seen:{}};
const enemies=[],towers=[],projs=[],floats=[];
let buildType=null,hover=null,selected=null,ghost=null;
const posAt=(d,off,out)=>{const u=clamp(d/PLEN,0,1);curve.getPointAt(u,out);curve.getTangentAt(u,_t2);out.x+=-_t2.z*off;out.z+=_t2.x*off;out.y=roadY(out.x,out.z);return out};
const _t2=new THREE.Vector3(),_p=new THREE.Vector3(),_p2=new THREE.Vector3();
const stat=t=>TW[t.type].lv[t.L-1];

function spawn(type){const T=ET[type],w=state.wave,mult=1+(w-1)*.24+(w-1)**2*.03;const m=mkEnemy(type);
 const e={type,...m,hp:T.hp*mult,max:T.hp*mult,spd:T.speed*rand(.94,1.06),armor:T.armor,gold:Math.round(T.gold*(1+(w-1)*.05)),lives:T.lives,d:0,off:rand(-.55,.55),ph:rand(0,6),dead:false,dt:0};
 posAt(0,e.off,e.root.position);scene.add(e.root);enemies.push(e)}
function hurt(e,dmg,kind){if(e.dead)return;if(kind==='arrow')dmg*=1-e.armor;else if(kind==='bolt')dmg*=1-e.armor*.3;e.hp-=dmg;e.bar.visible=true;e.flash=1;
 const f=Math.max(0,e.hp/e.max);e.fg.scale.x=f;e.fgM.color.setHSL(.3*f,.7,.5);if(e.hp<=0)kill(e)}
function kill(e){e.dead=true;e.bar.visible=false;state.gold+=e.gold;state.kills++;const p=e.root.position;
 sparks(p.x,p.y+1.2,p.z,7,['#ffd86a','#ffe9a8'],2.2,.14,.8,-6);puff(p.x,p.y+.3,p.z,6,'#a89070',1.4,.35,.8);floatText('+'+e.gold,p,'');sfx('coin');ui()}
function reach(e){e.dead=true;scene.remove(e.root);state.lives=Math.max(0,state.lives-e.lives);sfx('hurt');const h=$('#hurt');h.style.opacity=1;setTimeout(()=>h.style.opacity=0,250);cam.shake=.3;ui();if(state.lives<=0)gameOver(false)}

function makeWave(w){const q=[],n=Math.round(5+w*1.7);for(let i=0;i<n;i++)q.push('warrior');
 if(w>=3)for(let i=0;i<Math.round((w-2)*1.5);i++)q.splice(Math.floor(Math.random()*q.length),0,'runner');
 if(w>=4)for(let i=0;i<Math.round((w-3)*.9);i++)q.splice(Math.floor(q.length*.3+Math.random()*q.length*.7),0,'shield');
 if(w>=6)for(let i=0;i<Math.round((w-5)*.6);i++)q.splice(Math.floor(q.length*.2+Math.random()*q.length*.8),0,'rider');
 if(w%5===0)for(let i=0;i<Math.floor(w/5);i++)q.push('chief');return q}
const clearBonus=()=>20+state.wave*6;
function startWave(){if(state.over||state.paused||state.wave>=state.maxWave||(state.running&&state.q.length))return;ac()?.resume?.();
 let early=0;if(state.running){early=clearBonus()+15;state.gold+=early;saveBest(state.wave)}state.wave++;state.q=makeWave(state.wave);state.running=true;state.spawnT=.5;sfx('horn');
 const nw=[...new Set(state.q)].filter(t=>!state.seen[t]);nw.forEach(t=>state.seen[t]=1);
 const msg={runner:'Berserker stürmen heran, schnell und leicht',shield:'Schildwall: Pfeile prallen ab, nimm Scorpio und Onager',chief:'Ein Häuptling führt den Angriff',rider:'Reiter: schnell und zäh, die Scorpio hält sie auf'};
 toast('Welle '+state.wave,[early?'+'+early+' Denare für den frühen Ruf':'',...nw.map(t=>msg[t])].filter(Boolean).join(' · ')||(state.wave===1?'Die Germanen kommen über die Furt':''));hint(false);ui()}
let best=0;try{best=+localStorage.getItem('limes-best')||0}catch(e){}
function saveBest(w){if(w>best){best=w;try{localStorage.setItem('limes-best',w)}catch(e){}}}
function showBest(){$('#best').textContent=best?'Rekord: '+best+(best===1?' Welle':' Wellen')+' gehalten':''}showBest();
function waveDone(){state.running=false;const b=clearBonus();state.gold+=b;saveBest(state.wave);if(state.wave>=state.maxWave){gameOver(true);return}toast('Welle '+state.wave+' gehalten','+'+b+' Denare Sold');ui()}

function placeTower(type,tile){const T=TW[type];if(state.gold<T.cost||!tile||!tile.ok||tile.tower)return false;state.gold-=T.cost;
 const t={type,L:1,tile,x:tile.x,z:tile.z,cd:.3,spent:T.cost,grow:0,swing:0,mode:'first',buff:0};tile.tower=t;buildModel(t);towers.push(t);sfx('build');puff(t.x,.3,t.z,14,'#b5a282',2.2,.45,1);ui();return true}
function buildModel(t){if(t.g)scene.remove(t.g);const m=MK[t.type](t.L);Object.assign(t,m);t.g.position.set(t.x,0,t.z);t.g.scale.set(1,.01,1);t.grow=0;scene.add(t.g)}
function upgrade(t){if(!t||t.L>=3)return;const c=upCost(t);if(state.gold<c)return;state.gold-=c;t.spent+=c;t.L++;const ry=t.head.rotation.y;buildModel(t);t.head.rotation.y=ry;sfx('build');sparks(t.x,2,t.z,16,['#ffd86a','#fff2c0'],3,.14,.9);select(t)}
function sell(t){if(!t)return;const r=Math.round(t.spent*.7);state.gold+=r;scene.remove(t.g);t.tile.tower=null;towers.splice(towers.indexOf(t),1);puff(t.x,.4,t.z,12,'#b5a282',2,.45,1);floatText('+'+r,t.g.position,'');select(null);ui()}

function fire(t,e,st){const o=_v.set(t.x,t.top,t.z);
 if(t.type==='archer'){const m=new THREE.Mesh(ARROW,VC);m.position.copy(o);scene.add(m);projs.push({k:'arrow',m,e,dmg:st.dmg,spd:28,last:e.root.position.clone()});sfx('arrow')}
 else if(t.type==='ballista'){const tt=Math.hypot(e.root.position.x-t.x,e.root.position.z-t.z)/40;posAt(e.d+e.spd*tt,e.off,_p);_p.y+=1.0;const dir=_p.clone().sub(o).normalize();
  const m=new THREE.Mesh(BOLT,VC);m.position.copy(o);m.lookAt(_p);scene.add(m);projs.push({k:'bolt',m,dir,dmg:st.dmg,spd:40,left:st.range+3,pierce:st.pierce,hit:new Set()});sfx('bolt');t.kick=1}
 else{t.swing=1;const T=1.15;posAt(e.d+e.spd*T,e.off,_p);const m=new THREE.Mesh(STONE,VC);const s=o.clone().add(new THREE.Vector3(Math.sin(t.head.rotation.y),0,Math.cos(t.head.rotation.y)).multiplyScalar(.6));s.y+=.6;m.position.copy(s);scene.add(m);
  projs.push({k:'stone',m,s,e:_p.clone(),t:0,T,h:4+s.distanceTo(_p)*.25,dmg:st.dmg,splash:st.splash,lv:t.L});sfx('launch')}}
const ARROW=mergeGeometries([P(Box(.035,.035,.7),'#6b4a2a',[0,0,0]),P(Cone(.05,.14,4),'#c9ced2',[0,0,.41],[Math.PI/2,0,0]),P(Box(.01,.08,.14),'#efe6d2',[0,0,-.3])]);
const BOLT=mergeGeometries([P(Box(.07,.07,1.3),'#5a4030',[0,0,0]),P(Cone(.09,.25,4),'#c9ced2',[0,0,.77],[Math.PI/2,0,0]),P(Box(.02,.16,.22),'#8e2a1f',[0,0,-.55]),P(Box(.16,.02,.22),'#8e2a1f',[0,0,-.55])]);
const STONE=mergeGeometries([P(new THREE.DodecahedronGeometry(.3),'#8a8476')]);

function updProj(dt){for(let i=projs.length-1;i>=0;i--){const p=projs[i];let done=false;
 if(p.k==='arrow'){const tgt=p.e.dead?p.last:p.last.copy(p.e.root.position).setY(p.e.root.position.y+1.1*ET[p.e.type].scale);const d=p.m.position.distanceTo(tgt),step=p.spd*dt;
  p.m.lookAt(tgt);if(d<=step){p.m.position.copy(tgt);if(!p.e.dead){hurt(p.e,p.dmg,'arrow');puff(tgt.x,tgt.y,tgt.z,2,'#c9b48a',1,.15,.4);sfx('hit')}done=true}else p.m.position.addScaledVector(_v.copy(tgt).sub(p.m.position).normalize(),step)}
 else if(p.k==='bolt'){const step=p.spd*dt;p.m.position.addScaledVector(p.dir,step);p.left-=step;const q=p.m.position;glow.add(q.x,q.y,q.z,0,0,0,.22,.06,'#fff0c8',0,0);
  for(const e of enemies){if(e.dead||p.hit.has(e))continue;const r=e.root.position;if(Math.hypot(r.x-q.x,r.z-q.z)<.75*ET[e.type].scale&&q.y<r.y+2.2*ET[e.type].scale){p.hit.add(e);hurt(e,p.dmg,'bolt');sparks(q.x,q.y,q.z,5,['#ffcf7a','#fff'],3,.08,.3);sfx('hit');if(p.hit.size>=p.pierce){done=true;break}}}
  if(q.y<.05){puff(q.x,.1,q.z,5,'#a48c68',1.5,.3,.6);done=true}if(p.left<=0)done=true}
 else{p.t+=dt/p.T;const t=Math.min(p.t,1);p.m.position.lerpVectors(p.s,p.e,t);p.m.position.y+=p.h*4*t*(1-t);p.m.rotation.x+=dt*8;p.m.rotation.z+=dt*5;
  glow.add(p.m.position.x,p.m.position.y,p.m.position.z,rand(-.4,.4),rand(0,.6),rand(-.4,.4),.45,rand(.18,.32),pick(['#ff7a12','#ff4d08','#ffa020']),1.5,1);
  if(p.t>=1){const c=p.e;for(const e of enemies){if(e.dead)continue;const dd=Math.hypot(e.root.position.x-c.x,e.root.position.z-c.z);if(dd<p.splash)hurt(e,p.dmg*(1-.45*dd/p.splash),'stone')}
   puff(c.x,.3,c.z,22,'#9c8460',4.5,.55,1.2,1.2);puff(c.x,.3,c.z,8,'#5a5048',2,.6,1.6,1.8);sparks(c.x,.4,c.z,22,['#ff7a12','#ff4508','#ffb030'],5.5,.17,.75);
   for(let k=0;k<6;k++)dust.add(c.x,.4,c.z,rand(-4,4),rand(3,6),rand(-4,4),1.2,rand(.12,.22),'#7a7468',-14,.5);cam.shake=Math.max(cam.shake,.14);sfx('boom');done=true}}
 if(done){scene.remove(p.m);projs.splice(i,1)}}}

function updEnemies(dt){for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];
 if(e.dead){e.dt+=dt;if(e.legs.length===4)e.body.rotation.z=Math.min(Math.PI/2,e.dt*4);else e.body.rotation.x=Math.max(-Math.PI/2,-e.dt*5);if(e.dt>.7)e.root.position.y-=dt*.8;if(e.dt>1.6){scene.remove(e.root);enemies.splice(i,1)}continue}
 if(e.flash>0){e.flash=Math.max(0,e.flash-dt*7);e.fm.emissive.setRGB(e.flash*.5,e.flash*.4,e.flash*.3)}
 e.d+=e.spd*dt;if(e.d>=PLEN){reach(e);enemies.splice(i,1);continue}
 posAt(e.d,e.off,e.root.position);curve.getTangentAt(clamp(e.d/PLEN,0,1),_t2);const a=Math.atan2(_t2.x,_t2.z);e.root.rotation.y=a;
 e.ph+=dt*e.spd*3.3;const s=Math.sin(e.ph);
 if(e.legs.length===4){e.legs.forEach((l,k)=>l.rotation.x=Math.sin(e.ph*.9+[0,.6,Math.PI,Math.PI+.6][k])*.7);e.body.position.y=Math.abs(Math.sin(e.ph*.9))*.14;e.body.rotation.x=Math.sin(e.ph*.9)*.05;if(e.bar.visible)e.bar.quaternion.copy(e.root.quaternion).invert().multiply(camera.quaternion);continue}
 e.legs[0].rotation.x=s*.65;e.legs[1].rotation.x=-s*.65;e.arms[0].rotation.x=e.type==='shield'?-.25:-s*.5;e.arms[1].rotation.x=e.type==='runner'?-1+s*.6:s*.5-.2;
 e.body.position.y=Math.abs(Math.cos(e.ph))*.07;if(e.bar.visible)e.bar.quaternion.copy(e.root.quaternion).invert().multiply(camera.quaternion)}}
function lerpA(a,b,k){let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*k}
function auras(){for(const t of towers)t.buff=0;for(const a of towers)if(a.type==='aquila'){const s=stat(a);for(const t of towers)if(t.type!=='aquila'&&Math.hypot(t.x-a.x,t.z-a.z)<=s.range+.01)t.buff=Math.max(t.buff,s.buff)}}
const effStat=t=>{const b=stat(t);return t.buff?{...b,dmg:Math.round(b.dmg*(1+t.buff)),rate:+(b.rate*(1+t.buff*.5)).toFixed(2)}:b};
const MODES={first:'Vorderster',strong:'Stärkster',near:'Nächster'};
function updTowers(dt){auras();for(const t of towers){if(t.grow<1){t.grow=Math.min(1,t.grow+dt*3.2);const s=1-Math.pow(1-t.grow,3);t.g.scale.set(1,Math.max(.01,s),1)}
 if(t.aura){t.aura.material.opacity=.14+Math.sin(time*3+t.x)*.07;t.head.rotation.y=Math.sin(time*.7+t.z)*.4;continue}
 if(t.buff&&Math.random()<dt*1.5)glow.add(t.x+rand(-.6,.6),t.top+rand(0,.5),t.z+rand(-.6,.6),0,rand(.6,1.2),0,.9,.1,'#ffd86a',.5,1);
 const st=effStat(t);t.cd-=dt;let best=null,bd=-Infinity;
 for(const e of enemies){if(e.dead)continue;const dx=e.root.position.x-t.x,dz=e.root.position.z-t.z,d2=dx*dx+dz*dz;if(d2<=st.range*st.range&&(!st.min||d2>=st.min*st.min)){const sc=t.mode==='strong'?e.hp:t.mode==='near'?-d2:e.d;if(sc>bd){bd=sc;best=e}}}
 if(best){const ang=Math.atan2(best.root.position.x-t.x,best.root.position.z-t.z);t.head.rotation.y=lerpA(t.head.rotation.y,ang,1-Math.exp(-dt*9));
  const diff=Math.abs(lerpA(t.head.rotation.y,ang,1)-t.head.rotation.y);if(t.cd<=0&&diff<.35&&t.grow>=1){t.cd=1/st.rate;fire(t,best,st)}}
 if(t.arm){if(t.swing>0){t.swing=Math.max(0,t.swing-dt*1.6);t.arm.rotation.x=t.swing>.75?-1.2+(1-(t.swing-.75)/.25)*1.45:.25-(1-t.swing/.75)*1.45}}
 if(t.kick){t.kick=Math.max(0,t.kick-dt*4);t.head.children[0].position.z=-t.kick*.18}}}

/* ---------- Vögel ---------- */
const birds=[];{const bm=new THREE.MeshStandardMaterial({color:'#2a2420',flatShading:true});
 for(let i=0;i<7;i++){const g=new THREE.Group(),b=new THREE.Mesh(new THREE.BoxGeometry(.12,.1,.5),bm);g.add(b);const w=[];
  for(const s of [-1,1]){const p=new THREE.Group();const m=new THREE.Mesh(new THREE.BoxGeometry(.7,.03,.26),bm);m.position.x=s*.35;p.add(m);g.add(p);w.push(p)}
  g.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(g);birds.push({g,w,r:rand(14,30),h:rand(14,22),a:rand(0,6),sp:rand(.12,.2)*(i%2?1:-1),cx:rand(-8,8),cz:rand(-4,4),f:rand(0,6)})}}
function updBirds(dt){for(const b of birds){b.a+=b.sp*dt;b.f+=dt*(9+Math.sin(b.a*3)*3);const x=b.cx+Math.cos(b.a)*b.r,z=b.cz+Math.sin(b.a)*b.r*.7;
 b.g.position.set(x,b.h+Math.sin(b.a*4)*.8,z);b.g.rotation.y=Math.atan2(-Math.sin(b.a)*b.sp,Math.cos(b.a)*.7*b.sp);const fl=Math.sin(b.f)*.6*(Math.sin(b.a*2)>-.3?1:.15);b.w[0].rotation.z=fl;b.w[1].rotation.z=-fl}}

/* ---------- HUD ---------- */
const cardsEl=$('#cards');
cardsEl.innerHTML=Object.entries(TW).map(([k,T])=>`<button class="card" data-k="${k}" title="${T.desc}"><kbd>${T.key}</kbd><img alt="" src="${thumbs[k]}"><b>${T.name}</b><span class="cost"><i class="coin"></i>${T.cost}</span></button>`).join('');
cardsEl.addEventListener('click',ev=>{const b=ev.target.closest('.card');if(b)setBuild(buildType===b.dataset.k?null:b.dataset.k)});
function setBuild(k){if(k&&state.gold<TW[k].cost)return;if(pend)clearPend();buildType=k;select(null);gridLines.visible=!!k;if(ghost){scene.remove(ghost);ghost=null}
 if(k){const m=MK[k](1);m.g.traverse(o=>{if(o.isMesh){o.material=GHOST;o.castShadow=false}});ghost=m.g;ghost.visible=false;scene.add(ghost)}
 else{hl.visible=false;ring.visible=false}
 for(const b of cardsEl.children)b.classList.toggle('sel',b.dataset.k===k)}
function select(t){selected=t;const el=$('#sel');if(!t){el.hidden=true;if(!buildType)ring.visible=false;return}if(buildType)setBuild(null);selected=t;el.hidden=false;
 const T=TW[t.type],s=stat(t),n=t.L<3?T.lv[t.L]:null;$('#sName').textContent=T.name;$('#sLv').textContent='Stufe '+['I','II','III'][t.L-1]+' · '+T.desc;
 const row=(l,a,b,u='')=>`<dt>${l}</dt><dd>${a}${u}${b!=null&&b!==a?` <i>→ ${b}${u}</i>`:''}</dd>`;
 const pc=v=>v==null?v:'+'+Math.round(v*100)+' %';
 $('#sStats').innerHTML=T.aura?row('Verstärkung',pc(s.buff),pc(n?.buff))+row('Reichweite',s.range,n?.range)+'<dt>Wirkung</dt><dd>Schaden, ½ Tempo</dd>'
  :row('Schaden',s.dmg,n?.dmg)+row('Reichweite',s.range,n?.range)+row('Schuss/s',s.rate,n?.rate)+(s.pierce?row('Durchschlag',s.pierce,n?.pierce):'')+(s.splash?row('Radius',s.splash,n?.splash):'')+(t.buff?`<dt>Aquila</dt><dd><i>${pc(t.buff)}</i></dd>`:'');
 const md=$('#sMode');md.hidden=!!T.aura;md.textContent='Ziel: '+MODES[t.mode];
 const up=$('#sUp');if(n){up.innerHTML='Aufwerten '+upCost(t);up.disabled=state.gold<upCost(t)}else{up.textContent='Höchste Stufe';up.disabled=true}
 $('#sSell').textContent='Verkaufen +'+Math.round(t.spent*.7);showRing(t.x,t.z,s.range)}
let toastT=0;function toast(a,b=''){const el=$('#toast');el.innerHTML='';el.append(a);if(b){const s=document.createElement('small');s.textContent=b;el.append(s)}el.style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>el.style.opacity=0,2600)}
function hint(on){$('#hint').style.opacity=on?1:0}
function ui(){$('#gold').textContent=state.gold;$('#lives').textContent=state.lives;$('#wave').textContent=isFinite(state.maxWave)?state.wave+' / '+state.maxWave:state.wave+' · endlos';
 for(const b of cardsEl.children)b.disabled=state.gold<TW[b.dataset.k].cost;
 const g=$('#go'),left=state.q.length+enemies.filter(e=>!e.dead).length,canEarly=state.running&&!state.q.length&&state.wave<state.maxWave;
 g.disabled=(state.running&&!canEarly)||state.over;g.innerHTML=canEarly?`Welle ${state.wave+1}<span>früh rufen +${clearBonus()+15}</span>`:state.running?`Welle ${state.wave}<span>${left} Feinde</span>`:`Welle ${state.wave+1}<span>starten (Leertaste)</span>`;
 if(selected)select(selected);if(pend&&buildType)$('#cOk').disabled=state.gold<TW[buildType].cost}
function floatText(txt,pos,cls){const el=document.createElement('div');el.className='ft '+cls;el.textContent=txt;$('#fts').appendChild(el);floats.push({el,p:pos.clone().setY(pos.y+2),t:0})}
function updFloats(dt){for(let i=floats.length-1;i>=0;i--){const f=floats[i];f.t+=dt;f.p.y+=dt*1.4;_v.copy(f.p).project(camera);
 f.el.style.transform=`translate(${(_v.x*.5+.5)*innerWidth-12}px,${(-_v.y*.5+.5)*innerHeight}px)`;f.el.style.opacity=1-f.t;if(f.t>=1){f.el.remove();floats.splice(i,1)}}}
function gameOver(win){state.over=true;state.running=false;const prev=best;if(win)saveBest(state.wave);ui();setTimeout(()=>{$('#eT').textContent=win?'Victoria!':'Das Kastell ist gefallen';
 const held=state.wave-1,rec=!win&&held>prev?' Neuer Rekord!':'';
 $('#eP').textContent=win?`Alle ${state.maxWave} Wellen gehalten. ${state.kills} Angreifer besiegt, ${state.lives} Leben übrig. Rom dankt dir. Wie lange hältst du im Endlosmodus?`:(isFinite(state.maxWave)?`Du hast ${held} von ${state.maxWave} Wellen gehalten und ${state.kills} Angreifer besiegt.`:`Du hast ${held} Wellen gehalten und ${state.kills} Angreifer besiegt.`)+rec;
 $('#endless').hidden=!win;$('#end').hidden=false;showBest();sfx(win?'win':'hurt')},win?600:900)}
function reset(){for(const e of enemies)scene.remove(e.root);enemies.length=0;for(const p of projs)scene.remove(p.m);projs.length=0;for(const t of towers){scene.remove(t.g);t.tile.tower=null}towers.length=0;
 Object.assign(state,{gold:200,lives:20,wave:0,maxWave:15,running:false,paused:false,q:[],over:false,kills:0,seen:{}});$('#pause').textContent='Pause';select(null);setBuild(null);hint(true);ui()}

/* ---------- Eingabe ---------- */
const ptrs=new Map();let drag=null,pinch=0;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});ac()?.resume?.();
 if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);drag=null}else drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,btn:e.button,moved:false}});
canvas.addEventListener('pointermove',e=>{const pp=ptrs.get(e.pointerId);if(pp){pp.x=e.clientX;pp.y=e.clientY}
 if(ptrs.size===2){const [a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)cam.dist=clamp(cam.dist*pinch/d,16,70);pinch=d;return}
 if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>7)drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
  if(drag.moved){if(drag.btn===2||e.shiftKey){cam.yaw-=dx*.006}else{const f=cam.dist*.0019,cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw);cam.tx+=(-dx*cy-dy*sy)*f;cam.tz+=(dx*sy-dy*cy)*f;cam.tx=clamp(cam.tx,-32,34);cam.tz=clamp(cam.tz,-20,20)}}}
 if(e.pointerType==='mouse')updHover(e.clientX,e.clientY)});
function endPtr(e){ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=0;if(drag&&!drag.moved&&drag.btn===0&&ptrs.size===0){updHover(e.clientX,e.clientY);click()}if(ptrs.size===0)drag=null}
canvas.addEventListener('pointerup',endPtr);canvas.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);drag=null;pinch=0});
canvas.addEventListener('wheel',e=>{e.preventDefault();cam.dist=clamp(cam.dist*Math.exp(e.deltaY*.0012),16,70)},{passive:false});
let pend=null;
function showPend(t){pend=t;const T=TW[buildType];ghost.visible=true;ghost.position.set(t.x,0,t.z);showRing(t.x,t.z,T.lv[0].range);hl.visible=true;hl.position.set(t.x,.07,t.z);hl.material.color.set('#9fe06a');
 const c=$('#confirm');c.hidden=false;const b=$('#cOk');b.innerHTML=`${T.name} bauen <span class="cc"><i class="coin"></i>${T.cost}</span>`;b.disabled=state.gold<T.cost;hint(false)}
function clearPend(){pend=null;$('#confirm').hidden=true;if(ghost)ghost.visible=false;if(buildType){ring.visible=false;hl.visible=false}}
function confirmPend(){if(!pend||!buildType)return;const t=pend;clearPend();if(placeTower(buildType,t)){if(state.gold<TW[buildType].cost)setBuild(null)}}
function updConfirm(){if(!pend)return;_v.set(pend.x,3.2,pend.z).project(camera);const c=$('#confirm');const w=c.offsetWidth,h=c.offsetHeight,x=clamp((_v.x*.5+.5)*innerWidth-w/2,8,innerWidth-w-8),y=clamp((-_v.y*.5+.5)*innerHeight-h,64,innerHeight-h-140);c.style.transform=`translate(${x}px,${y}px)`}
function updHover(x,y){const g=groundAt(x,y);hover=g?tileAt(g.x,g.z):null;if(pend)return;
 if(buildType&&hover){const ok=hover.ok&&!hover.tower&&state.gold>=TW[buildType].cost;hl.visible=true;hl.position.set(hover.x,.07,hover.z);hl.material.color.set(ok?'#9fe06a':'#e0574a');
  ghost.visible=hover.ok&&!hover.tower;ghost.position.set(hover.x,0,hover.z);showRing(hover.x,hover.z,TW[buildType].lv[0].range)}
 else{hl.visible=false;if(ghost)ghost.visible=false;if(buildType)ring.visible=false}}
function click(){if(!state.started||state.over)return;const t=hover;
 if(buildType){if(t&&t.ok&&!t.tower){if(pend===t)confirmPend();else showPend(t)}else{clearPend();if(t&&!t.ok){hl.visible=true;hl.position.set(t.x,.07,t.z);hl.material.color.set('#e0574a')}}return}
 select(t&&t.tower?t.tower:null)}
addEventListener('keydown',e=>{if(!state.started)return;const k=e.key.toLowerCase();
 if(k===' '){e.preventDefault();startWave()}else if('1234'.includes(k)&&k){setBuild(Object.keys(TW)[+k-1])}else if(k==='p'){$('#pause').click()}else if(k==='t'&&selected&&!TW[selected.type].aura){$('#sMode').click()}else if(k==='enter'&&pend){confirmPend()}else if(k==='escape'&&pend){clearPend()}else if(k==='escape'){setBuild(null);select(null)}
 else if(k==='u'&&selected)upgrade(selected);else if(k==='f')$('#spd').click();else if(k==='m')$('#mute').click();
 else if(k==='q')cam.yaw+=.15;else if(k==='e')cam.yaw-=.15});
$('#go').onclick=startWave;$('#cOk').onclick=confirmPend;$('#cNo').onclick=clearPend;
$('#spd').onclick=()=>{state.speed=state.speed===1?2:state.speed===2?3:1;$('#spd').textContent=state.speed+'×'};
$('#mute').onclick=()=>{muted=!muted;$('#mute').textContent=muted?'Ton aus':'Ton an'};
$('#sUp').onclick=()=>upgrade(selected);$('#sSell').onclick=()=>sell(selected);
$('#start').onclick=()=>{ac()?.resume?.();state.started=true;$('#title').hidden=true;hint(true);ui();canvas.focus()};
$('#again').onclick=()=>{$('#end').hidden=true;reset()};
$('#endless').onclick=()=>{$('#end').hidden=true;state.maxWave=Infinity;state.over=false;toast('Endlosmodus','Die Stämme hören nicht auf zu kommen');ui()};
$('#pause').onclick=()=>{if(!state.started||state.over)return;state.paused=!state.paused;$('#pause').textContent=state.paused?'Weiter':'Pause';if(state.paused)toast('Pause','P oder Weiter drücken');ui()};
$('#sMode').onclick=()=>{if(!selected)return;const k=Object.keys(MODES);selected.mode=k[(k.indexOf(selected.mode)+1)%k.length];select(selected)};

/* ---------- Hauptschleife ---------- */
addEventListener('resize',resize);resize();ui();
const clock=new THREE.Clock();let time=0;
function step(dt){
 if(state.running){state.spawnT-=dt;if(state.spawnT<=0&&state.q.length){const t=state.q.shift();spawn(t);state.spawnT=(t==='runner'?.55:t==='chief'?2:t==='rider'?.8:.95)*Math.max(.55,1-state.wave*.025);ui()}
  if(!state.q.length&&!enemies.some(e=>!e.dead))waveDone()}
 updEnemies(dt);updTowers(dt);updProj(dt)}
function frame(){const raw=Math.min(clock.getDelta(),.05);time+=raw;
 if(!state.started){cam.yaw=-.12+Math.sin(time*.08)*.5}
 const sp=state.paused?0:state.speed;if(!state.over||enemies.length){for(let i=0;i<sp;i++)step(raw)}
 dust.update(raw*sp);glow.update(raw*sp);
 if(Math.random()<raw*30)for(const f of fires){glow.add(f.x+rand(-.15,.15),f.y,f.z+rand(-.15,.15),rand(-.2,.2),rand(1,2),rand(-.2,.2),.6,rand(.15,.3),pick(['#ff7a12','#ff4d08','#ffa020']),2,1);if(Math.random()<.3)dust.add(f.x,f.y+.6,f.z,rand(-.2,.2),rand(.8,1.4),rand(-.2,.2),2.2,rand(.25,.45),'#6a625a',.4,.6)}
 const wp=water.geometry.attributes.position;for(let i=0;i<wp.count;i++){const x=wBase[i*3],z=wBase[i*3+2];wp.setY(i,Math.sin(x*1.6+time*1.7+z*.3)*.05+Math.cos(z*.9-time*1.2)*.05)}wp.needsUpdate=true;
 banners.forEach((b,i)=>{b.rotation.y=Math.sin(time*2.2+i)*.25});
 windU.value=time;updBirds(raw);
 if(!state.paused){const cx=cam.tx,cz=cam.tz;if(Math.random()<raw*6)glow.add(cx+rand(-22,22),rand(.4,4),cz+rand(-16,16),rand(-.25,.25),rand(-.05,.1),rand(-.25,.25),rand(3,5),rand(.035,.055),pick(['#8a8466','#94875e']),0,.05);
  if(Math.random()<raw*6){const z=rand(-20,20);glow.add(riverX(z)+rand(-2,2),-.35,z,0,0,0,rand(.15,.3),rand(.05,.09),'#ffffff',0,0)}}
 updCam(raw);updFloats(raw);updConfirm();composer.render();requestAnimationFrame(frame)}
function setQ(q){Q=q;try{localStorage.setItem('limes-q',q)}catch(e){}renderer.setPixelRatio(Math.min(devicePixelRatio,QS[Q].pr));const sz=QS[Q].shadow;sun.shadow.mapSize.set(sz,sz);sun.shadow.map?.dispose();sun.shadow.map=null;resize();$('#gfx').textContent=Q==='high'?'Grafik: Hoch':'Grafik: Niedrig'}
$('#gfx').onclick=()=>setQ(Q==='high'?'low':'high');$('#gfx').textContent=Q==='high'?'Grafik: Hoch':'Grafik: Niedrig';
requestAnimationFrame(frame);
if(location.hostname==='localhost'||location.hostname==='127.0.0.1')window.__limes={screen:(x,z)=>{const v=new THREE.Vector3(x,0,z).project(camera);return{x:(v.x*.5+.5)*innerWidth,y:(-v.y*.5+.5)*innerHeight}},state,nBlk,showPend,confirmPend,sell,effStat,towers,enemies,placeTower,tiles,startWave,cam,PLEN,step,upgrade,dust,glow};
}

/* ---------- Version und Updates ---------- */
{const $=s=>document.querySelector(s);
let wantReload=false;const VER=self.LIMES_VERSION||'?';$('#ver').textContent='Version '+VER;
function showUpdate(w){if(!w)return;const u=$('#upd');fetch('version.js',{cache:'no-store'}).then(r=>r.text()).then(t=>{const v=(t.match(/'([\d.]+)'/)||[])[1];if(v&&v!==VER)$('#updV').textContent='Version '+v})
 .catch(()=>{});u.hidden=false;$('#updGo').onclick=()=>{$('#updGo').disabled=true;$('#updGo').textContent='Lädt …';wantReload=true;w.postMessage('skipWaiting')}}
if('serviceWorker' in navigator&&location.protocol!=='file:'){addEventListener('load',async()=>{try{
 const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
 if(reg.waiting&&navigator.serviceWorker.controller)showUpdate(reg.waiting);
 reg.addEventListener('updatefound',()=>{const w=reg.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)showUpdate(w)})});
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(wantReload){wantReload=false;location.reload()}});
 const check=()=>reg.update().catch(()=>{});setInterval(check,15*60*1000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});
}catch(e){}})}
$('#updLater').onclick=()=>{$('#upd').hidden=true};
}

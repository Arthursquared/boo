// La vallee : un Boo geant pose dans l'herbe, nos personnages qui regardent son ecran, et d'autres qui courent sur la colline.
// Reperes : un personnage fait 6,3 de haut. x a droite, y en haut, z vers nous. Boo est a l'origine.
const { sin, cos, abs, min, max, PI, exp, sqrt, floor, hypot, atan2 } = Math;
const ECHELLE = .40;                                   // un millimetre de Boo, dans la vallee : il fait trois personnes de haut
const SOLEIL = [-.72,.50,.44], BRUME = '#8fb9ea';
const doux = (a,b,x) => { x = min(1,max(0,(x-a)/(b-a))); return x*x*(3-2*x); };
const hasard = g => () => (g = (g*16807)%2147483647)/2147483647;

/* ---------- Le relief ---------- */
const bosse = (x,z,cx,cz,rx,rz,h) => h*exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
const onde = (x,z,h) => h*sin(x*.045+1)*cos(z*.05+.4);
// Les lieux. boo : [x, z, hauteur, cap]. gens : qui, geste, [x, z], cap. Chaque cadre : ordinateur, puis telephone (oeil, point vise, champ)
export const LIEUX = {
  pre:{ relief:(x,z)=>bosse(x,z,-78,-120,60,48,20)+bosse(x,z,84,-135,64,50,24)+bosse(x,z,0,-250,150,60,17)+bosse(x,z,8,-46,34,26,3.2)+onde(x,z,.5), boo:[9,-44,11.5,-.2],
    gens:[['chignon','coucou',[-13,-22],.25],['frange','assis',[21,-30],-.5],['boucles','danse',[-3,-38],.3],['afro','marche',[-31,-50],1.25]],
    arbres:[[-41,-46,1.15],[-54,-74,1.2],[43,-52,1.2],[60,-84,1.25]], ordi:[[0,11,86],[0,13.5,-10],24], tel:[[3,13,96],[4,17,-10],27], telGens:[[-4,-15],[15,-27],[0,-38],[-10,-54]], telArbres:[[-15,-80,1.1],[25,-86,1.15]] },
  // « La colline ». tours : la promenade de chaque marcheur, une boucle tranquille [centre x, centre z, rayon x, rayon z, depart]
  colline:{ relief:(x,z)=>bosse(x,z,14,-70,62,46,25)+bosse(x,z,-130,-190,90,60,14)+bosse(x,z,150,-200,80,60,18)+onde(x,z,.3), boo:[14,-68,12,-.12],
    gens:[['chignon','coucou',[1,-64],.1],['boucles','marche',[-12,-52],1.35],['afro','marche',[-25,-46],1.35],['frange','assis',[33,-54],-.35]], tours:{ boucles:[-13,-53,8.5,3.5,4.1], afro:[-29,-45,8.5,4,5.2] }, telTours:{ boucles:[3,-42,4,2.4,4.1], afro:[13,-34,7.5,3.2,4.4] },
    arbres:[[-43,-62,1.25],[-61,-88,1.3],[61,-72,1.3]], ordi:[[0,12,92],[0,18.5,-20],24], tel:[[12,14,104],[13,24,-20],27], telGens:[[4,-60],[1,-44],[13,-34],[27,-50]], telArbres:[[-9,-88,1.1],[37,-94,1.2]] },
  banc:{ relief:(x,z)=>bosse(x,z,-60,-95,50,40,13)+bosse(x,z,62,-120,60,44,17)+onde(x,z,.35), banc:true, gens:[['boucles','assis',[-1.9,0],.1]],
    arbres:[[-17,-34,1.05],[19,-46,1.2]], ordi:[[0,6.4,33],[0,6.3,0],25], tel:[[0,5.6,31],[0,5.0,0],21], telArbres:[[-15,-36,1],[17,-48,1.15]] },
};

/* ---------- Les couleurs du sol, partagees par la terre et par l'herbe ---------- */
const SOL = `
  float al(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float br(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(al(i),al(i+vec2(1,0)),f.x),mix(al(i+vec2(0,1)),al(i+vec2(1,1)),f.x),f.y); }
  vec3 pre(vec2 p){ float a=br(p*.045), b=br(p*.22+9.); return mix(vec3(.19,.37,.07),vec3(.31,.50,.115),a*.7+b*.3); }
  // Les ombres des nuages passent lentement
  uniform float temps; float nuage(vec2 p){ p+=vec2(temps*2.2,temps*.5); return mix(.78,1.,smoothstep(.30,.68,br(p*.018)*.72+br(p*.05+4.)*.28)); }`;

const souffler = () => new Promise(f=>setTimeout(f,30));        // la scene se fabrique par morceaux : la page reste fluide pendant ce temps

export async function creer({ T, personnages, boo }, LIEU = LIEUX.colline){
  const relief = LIEU.relief;
  const scene = new T.Scene, camera = new T.PerspectiveCamera(24,1,6,900), petit = innerWidth<700, temps = { value:0 }, alea = hasard(77);
  scene.fog = new T.Fog(BRUME,95,420); scene.environment = boo.monde.environment; scene.environmentRotation.copy(boo.monde.environmentRotation); scene.environmentIntensity = .42;
  scene.add(new T.HemisphereLight('#a9cbff','#7f9a4e',1.25));
  const soleil = new T.DirectionalLight('#fff0d6',3.5); soleil.castShadow = true; soleil.shadow.mapSize.set(2048,2048); soleil.shadow.radius = 4; soleil.shadow.normalBias = .06; soleil.shadow.bias = -.0004; Object.assign(soleil.shadow.camera,{ left:-34,right:40,top:32,bottom:-24,near:10,far:190 }); soleil.position.set(...SOLEIL.map(v=>v*95)); scene.add(soleil,soleil.target);
  // Le ciel est celui de la page, derriere les lettres. Ici, il n'existe que pour etre vu a travers le plastique
  const ciel = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({ depthTest:false, depthWrite:false, blending:T.NoBlending, fog:false, uniforms:{ vu:{ value:0 } }, vertexShader:'varying float y; void main(){ y=position.y; gl_Position=vec4(position.xy,.99999,1.); }', fragmentShader:'varying float y; uniform float vu; void main(){ gl_FragColor=vec4(mix(vec3(.40,.62,.90),vec3(.10,.27,.72),smoothstep(-.1,1.,y)),1.)*vu; }' }));
  ciel.frustumCulled = false; ciel.renderOrder = -10; ciel.onBeforeRender = r => { ciel.material.uniforms.vu.value = r.getRenderTarget()?1:0; ciel.material.uniformsNeedUpdate = true; }; scene.add(ciel);

  /* La terre */
  { const nx = 150, nz = 150, P = [], F = []; for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++){ const u = i/nx*2-1, v = j/nz, x = 260*u*(.28+.72*u*u), z = 70-360*v**1.5; P.push(x,relief(x,z),z); if(i<nx&&j<nz){ const k = j*(nx+1)+i; F.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1); } }
    const g = new T.BufferGeometry; g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(F); g.computeVertexNormals();
    const m = new T.MeshLambertMaterial({ color:'#fff' }); m.onBeforeCompile = s => { s.uniforms.temps = temps; s.vertexShader = s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvM=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vM;'+SOL).replace('#include <color_fragment>',`{ vec2 p=vM.xz; diffuseColor.rgb=pre(p)*mix(.66,.90,smoothstep(60.,260.,length(vViewPosition)))*nuage(p); }`); };
    const o = new T.Mesh(g,m); o.receiveShadow = true; scene.add(o); }

  await souffler();
  /* L'herbe, partout : autant de brins au fond que devant, a l'echelle de ce qu'on voit */
  { const N = petit?70000:170000, O = new Float32Array(N*3), H = new Float32Array(N*4), [oe,vi,champ] = LIEU[petit?'tel':'ordi'], large = Math.tan(champ/2*PI/180)*(petit?LIEU.banc?1.25:.62:max(2,innerWidth/innerHeight*1.08)*(LIEU.banc?.62:1)), d0 = LIEU.banc?20:28, d1 = 340;
    for(let n=0;n<N;n++){ const d = d0*(d1/d0)**alea(), z = oe[2]-d, x = oe[0]+(vi[0]-oe[0])*d/(oe[2]-vi[2])+(alea()*2-1)*(large*d+3); O.set([x,relief(x,z),z],n*3); H.set([alea(),alea(),alea(),alea()],n*4); }
    const g = new T.InstancedBufferGeometry; g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,0,1,0],3)); g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3)); g.setAttribute('ou',new T.InstancedBufferAttribute(O,3)); g.setAttribute('al4',new T.InstancedBufferAttribute(H,4)); g.instanceCount = N;
    const m = new T.MeshLambertMaterial({ side:T.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.temps = temps; s.vertexShader = s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 ou; attribute vec4 al4; varying vec3 vT;'+SOL)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(vec3((al4.x-.5)*.4,1.,(al4.y-.5)*.4));')
      .replace('#include <begin_vertex>',`float loin=length(cameraPosition-ou), gros=max(1.,loin/85.), a=al4.x*6.283, ht=(.26+.30*al4.y)*gros, lg=(.13+.07*al4.z)*gros; vec2 pli=vec2(cos(a*3.+al4.w*9.),sin(a*3.+al4.w*9.))*.34*ht; float vent=sin(temps*1.5+ou.x*.13+ou.z*.09)*.12+sin(temps*3.1+ou.x*.5)*.03;
        vec3 transformed=ou+vec3(cos(a)*position.x*lg+(pli.x+vent*ht)*position.y,position.y*ht-.03,sin(a)*position.x*lg+pli.y*position.y); float c=1.-.55*smoothstep(90.,260.,loin); vT=pre(ou.xz)*mix(1.,mix(.70,1.20,position.y)*(.88+.26*al4.w),c)*nuage(ou.xz);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vT;').replace('#include <color_fragment>','diffuseColor.rgb=vT;').replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;','float faceDirection = 1.0;').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
    const o = new T.Mesh(g,m); o.frustumCulled = false; o.receiveShadow = true; o.onBeforeRender = r => { g.instanceCount = r.getRenderTarget()?0:N; }; scene.add(o); }      // a travers le plastique de Boo, l'herbe ne se distingue pas de la terre : on ne la dessine qu'une fois

  await souffler();
  /* Les arbres, sur les cotes seulement, jamais l'un dans l'autre. Des feuilles larges, posees une a une a egale distance, et aucune ombre de feuille sur feuille : c'est ce qui scintillait */
  { const places = (petit&&LIEU.telArbres)||LIEU.arbres, F = petit?620:1050, feuilles = [], corps = [], c = new T.Color, v = new T.Vector3, n = new T.Vector3, a = new T.Vector3, b = new T.Vector3, BOULES = [[0,9.4,0,4.0],[-2.3,7.6,.8,3.0],[2.4,7.9,-.4,3.1],[.4,7.1,2.1,2.8],[-.3,12,-.2,2.7]];
    const pousser = (l,p,q,k) => l.push(p.x,p.y,p.z,q.x,q.y,q.z,...k);
    for(const [x,z,e] of places){ const y = relief(x,z), tourne = alea()*6;
      BOULES.forEach((q,iq)=>{ const nb = Math.round(F*q[3]**2/49); for(let i=0;i<nb;i++){ const u = 1-2*(i+.5)/nb, th = i*2.39996+tourne, s = sqrt(1-u*u); n.set(s*cos(th),u,s*sin(th)); v.set(q[0],q[1],q[2]).addScaledVector(n,q[3]*(.97+.05*alea()));
        if(BOULES.some((r,ir)=>ir!==iq&&hypot(v.x-r[0],v.y-r[1],v.z-r[2])<r[3]*.95)) continue;               // rien a l'interieur d'une autre boule
        a.set(alea()-.5,alea()-.5,alea()-.5).normalize(); b.crossVectors(n,a).normalize(); a.crossVectors(b,n); const t = .62+.22*alea(), haut = doux(5,14.5,v.y+n.y*1.5), k = c.setRGB(.10,.235,.06).lerp(new T.Color(.30,.47,.12),haut*.8+.2*alea()).multiplyScalar(.62+.42*haut).toArray();
        a.addScaledVector(n,.45*alea()); const doucir = n.clone().multiplyScalar(.7).add(new T.Vector3(v.x*.1,(v.y-8)*.1,v.z*.1)).normalize(); for(const [r1,r2] of [[-.5,-.4],[.5,-.4],[0,.75]]) pousser(feuilles,new T.Vector3(x+(v.x+b.x*r1*t+a.x*r2*t)*e,y+(v.y+b.y*r1*t+a.y*r2*t)*e,z+(v.z+b.z*r1*t+a.z*r2*t)*e),doucir,k); } });
      for(const q of BOULES){ const g = new T.IcosahedronGeometry(q[3]*.94,3), p = g.attributes.position; for(let i=0;i<p.count;i++){ n.fromBufferAttribute(p,i); v.set(x+(q[0]+n.x)*e,y+(q[1]+n.y)*e,z+(q[2]+n.z)*e); const h = doux(4,14,q[1]+n.y); n.normalize(); pousser(corps,v,n,[.055+.07*h,.135+.14*h,.032+.03*h]); } }
      for(let k=0;k<10;k++) for(const [i,h] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){ const t = (k+i)/10*2*PI, r = h?.45:.78; pousser(corps,new T.Vector3(x+sin(t)*r*e,y+(h?6:-.5)*e,z+cos(t)*r*e),new T.Vector3(sin(t),0,cos(t)),[.20,.12,.065]); } }
    [[feuilles,false],[corps,true]].forEach(([l,ombre])=>{ const g = new T.BufferGeometry, t = new T.InterleavedBuffer(new Float32Array(l),9); g.setAttribute('position',new T.InterleavedBufferAttribute(t,3,0)); g.setAttribute('normal',new T.InterleavedBufferAttribute(t,3,3)); g.setAttribute('color',new T.InterleavedBufferAttribute(t,3,6));
      const m = new T.MeshLambertMaterial({ vertexColors:true, side:T.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); }; const o = new T.Mesh(g,m); o.castShadow = ombre; scene.add(o); }); }

  await souffler();
  /* Le vrai Boo, le meme que partout sur le site */
  let geant, socle, choc = -9, phrase = 0; const [bx,bz,bh,cap] = LIEU.boo||[0,0];
  if(LIEU.boo){ geant = boo.exemplaire('blue'); socle = new T.Group; geant.objet.position.y = 25.2; socle.add(geant.objet); socle.scale.setScalar(bh/50.9); socle.rotation.y = cap; socle.position.set(bx,relief(bx,bz)-.1,bz); scene.add(socle); }

  await souffler();
  const gens = LIEU.gens.map(([qui,geste,place,vers],i)=>{ const p = personnages.creer(qui,null,!LIEU.banc), [x,z] = (petit&&LIEU.telGens?.[i])||place; p.faire(geste).visage({ rire:geste!=='marche'&&geste!=='assis' }); p.objet.position.set(x,relief(x,z)-(geste==='assis'&&!LIEU.banc?1.62:0),z); p.objet.rotation.y = vers; scene.add(p.objet); const tour = geste==='marche'&&(petit&&LIEU.telTours||LIEU.tours||{})[qui]||[x,z,6,3.5,0]; return { p, geste, x, z, joie:-9, tour, u:tour[4] }; });
  if(LIEU.banc){ const bois = new T.MeshStandardMaterial({ color:'#b5703a', roughness:.6 }), fer = new T.MeshStandardMaterial({ color:'#2f4a3c', roughness:.45 }), piece = (l,h,p,x,y,z,m,rx=0) => { const o = new T.Mesh(new T.BoxGeometry(l,h,p),m); o.position.set(x,y+relief(0,0),z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; scene.add(o); };
    for(let i=0;i<4;i++) piece(9.4,.16,.44,0,1.50,-.75+i*.52,bois); for(let i=0;i<3;i++) piece(9.4,.46,.15,0,2.25+i*.60,-1.22-i*.13,bois,-.2);
    for(const x of [-3.9,3.9]){ piece(.22,1.5,.22,x,.72,.7,fer); piece(.22,3.9,.22,x,1.9,-1.15,fer,-.1); piece(.22,.18,2.2,x,1.36,-.15,fer); } }
  soleil.target.position.set(bx*.5,0,bz*.7); soleil.position.add(soleil.target.position); Object.assign(soleil.shadow.camera,LIEU.banc?{ left:-34,right:34,top:26,bottom:-20,near:10,far:230 }:{ left:-75,right:75,top:46,bottom:-46,near:10,far:230 }); soleil.shadow.mapSize.set(petit?2048:4096,2048);

  const oeil = new T.Vector3, vise = new T.Vector3, rayon = new T.Raycaster, boite = new T.Box3, coin = new T.Vector3; let maintenant = 0, fete = -99, but = 0, pres = 0;
  const secouer = t => { choc = t; phrase = t; geant.piocher(); };
  const sous = (x,y) => { rayon.setFromCamera({ x, y },camera); let mieux = null, loin = 1e9; for(const g of gens){ boite.min.set(-1.6,0,-1.6).add(g.p.objet.position); boite.max.set(1.6,6.6,1.6).add(g.p.objet.position); if(rayon.ray.intersectBox(boite,coin)){ const d = coin.distanceTo(camera.position); if(d<loin) loin = d, mieux = g; } }
    if(!mieux&&geant){ boite.min.set(bx-bh*.45,socle.position.y,bz-2); boite.max.set(bx+bh*.45,socle.position.y+bh,bz+2); if(rayon.ray.intersectBox(boite,coin)) mieux = 'boo'; } return mieux; };
  return { scene, camera, gens, exposition:1.0,
    // Boo tremble, et les quatre se tournent vers nous pour dire bonjour. approcher : 0 a 1, la camera s'avance avec le defilement
    saluer(){ if(maintenant-fete<5) return; fete = maintenant; if(geant) secouer(maintenant); }, approcher(k){ but = min(1,max(0,k)); },
     viser:(x,y)=>!!sous(x,y), toucher(x,y){ const q = sous(x,y); if(q==='boo') secouer(maintenant); else if(q&&q.geste!=='marche') q.joie = maintenant; },
    cadrer(l,h){ const [oe,vi,champ] = LIEU[petit?'tel':'ordi']; camera.aspect = l/h; camera.fov = champ; oeil.set(...oe); vise.set(...vi); camera.position.copy(oeil); camera.lookAt(vise); camera.updateProjectionMatrix(); },
    animer(t,dt){ maintenant = t; temps.value = t; pres += (but-pres)*(1-exp(-dt*3.2)); const f = pres*(petit?.16:.20), salut = LIEU.banc?0:doux(.15,.7,t-fete)*(1-doux(3.4,4.4,t-fete));
      camera.position.set(oeil.x+(bx-oeil.x)*f+(LIEU.banc?.25:1.2)*sin(t*.13),oeil.y+(vise.y-oeil.y)*f*.5+(LIEU.banc?.1:.4)*sin(t*.19),oeil.z+(bz-oeil.z)*f); camera.lookAt(vise.x+(bx-vise.x)*f,vise.y,vise.z);
      if(geant){ if(!phrase) phrase = t; if(t-phrase>8.5){ phrase = t; geant.piocher(); } geant.peindre('vallee',t-phrase); const k = t-choc; socle.rotation.set(0,cap+.02*sin(t*.6),k<1.2?sin(k*30)*exp(-4*k)*.06:0); }
      for(const g of gens){ const o = g.p.objet;
        if(g.geste==='marche'){ const tour = g.tour; g.u += dt*(1-salut)*4.6/hypot(tour[2]*sin(g.u),tour[3]*cos(g.u)); o.position.set(tour[0]+tour[2]*cos(g.u),0,tour[1]+tour[3]*sin(g.u)); o.position.y = relief(o.position.x,o.position.z); const cap = atan2(-tour[2]*sin(g.u),tour[3]*cos(g.u)), nous = atan2(camera.position.x-o.position.x,camera.position.z-o.position.z); o.rotation.y = cap+atan2(sin(nous-cap),cos(nous-cap))*salut; g.p.faire(salut>.35?'coucou':'marche').visage({ rire:salut>.35 }); }
        else if(g.geste!=='assis') g.p.faire(t-g.joie<2.4||salut>.35?'coucou':g.geste==='coucou'&&t%9>3.2?'repos':g.geste);
        else g.p.visage({ rire:salut>.35 });
        g.p.vivre(t,dt); } } };
}

// La vallee : un Boo geant pose dans l'herbe, nos personnages qui regardent son ecran, et d'autres qui courent sur la colline.
// Reperes : un personnage fait 6,3 de haut. x a droite, y en haut, z vers nous. Boo est a l'origine.
const { sin, cos, abs, min, max, PI, exp, sqrt, floor, hypot, atan2 } = Math;
const ECHELLE = .40;                                   // un millimetre de Boo, dans la vallee : il fait trois personnes de haut
const SOLEIL = [-.72,.50,.44], BRUME = '#8fb9ea';
const doux = (a,b,x) => { x = min(1,max(0,(x-a)/(b-a))); return x*x*(3-2*x); };
const hasard = g => () => (g = (g*16807)%2147483647)/2147483647;

/* ---------- Le relief ---------- */
const bosse = (x,z,cx,cz,rx,rz,h) => h*exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
export const relief = (x,z) => bosse(x,z,-66,-98,48,40,21)+bosse(x,z,66,-122,54,46,27)+bosse(x,z,-6,-235,120,60,20)+bosse(x,z,-150,-200,70,60,30)+bosse(x,z,170,-220,80,60,34)+.55*sin(x*.055+1)*cos(z*.06)*doux(10,34,hypot(x,z*1.2))+bosse(x,z,-34,6,16,14,2.2);
// Le chemin : il vient vers nous en serpentant, et file entre les deux collines
const chemin = z => 3+7*sin(z*.045+.5)*doux(4,34,abs(z))-doux(-20,-150,z)*8;
const LARGEUR = 3.1;

/* ---------- Les couleurs du sol, partagees par la terre et par l'herbe ---------- */
const SOL = `
  float al(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float br(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(al(i),al(i+vec2(1,0)),f.x),mix(al(i+vec2(0,1)),al(i+vec2(1,1)),f.x),f.y); }
  float versChemin(vec2 p){ float z=p.y, c=3.+7.*sin(z*.045+.5)*smoothstep(4.,34.,abs(z))-smoothstep(-20.,-150.,z)*8.; return abs(p.x-c)-${LARGEUR.toFixed(2)}+(br(p*.9)-.5)*.9; }
  vec3 pre(vec2 p){ float a=br(p*.045), b=br(p*.22+9.); vec3 c=mix(vec3(.17,.34,.065),vec3(.33,.52,.12),a*.65+b*.45); return mix(c,vec3(.62,.60,.24),smoothstep(.62,.95,br(p*.075+31.))*.45); }
  // Les ombres des nuages passent lentement
  uniform float temps; float nuage(vec2 p){ p+=vec2(temps*2.2,temps*.5); return mix(.50,1.,smoothstep(.36,.62,br(p*.018)*.72+br(p*.05+4.)*.28)); }`;

const souffler = () => new Promise(f=>setTimeout(f,30));        // la scene se fabrique par morceaux : la page reste fluide pendant ce temps

export async function creer({ T, personnages, boo }){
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
      s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vM;'+SOL).replace('#include <color_fragment>',`{ vec2 p=vM.xz; float d=versChemin(p), pr=length(vViewPosition); vec3 h=pre(p)*(.80+.40*br(p*vec2(5.,3.))*(1.-smoothstep(40.,160.,pr))); h*=mix(.62,1.,smoothstep(20.,75.,pr));
        vec3 t=vec3(.50,.38,.22)*(.86+.22*br(p*2.3)+.10*al(floor(p*14.))); diffuseColor.rgb=mix(t,h,smoothstep(-.35,.25,d))*mix(.72,1.,smoothstep(.0,.9,abs(d)))*nuage(p); }`); };
    const o = new T.Mesh(g,m); o.receiveShadow = true; scene.add(o); }

  await souffler();
  /* L'herbe : des brins courts, plus serres pres de nous */
  { const N = petit?52000:120000, O = new Float32Array(N*3), H = new Float32Array(N*4); let n = 0;
    while(n<N){ const z = 46-95*alea()**1.25, l = petit?26+(46-z)*.32:34+(46-z)*.55, x = (alea()*2-1)*l; if(abs(x-chemin(z))<LARGEUR+.25*(alea()-.3)) continue; O.set([x,relief(x,z),z],n*3); H.set([alea(),alea(),alea(),alea()],n*4); n++; }
    const g = new T.InstancedBufferGeometry; g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,0,1,0],3)); g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3)); g.setAttribute('ou',new T.InstancedBufferAttribute(O,3)); g.setAttribute('al4',new T.InstancedBufferAttribute(H,4)); g.instanceCount = N;
    const m = new T.MeshLambertMaterial({ side:T.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.temps = temps; s.vertexShader = s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 ou; attribute vec4 al4; varying vec3 vT;'+SOL)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(vec3((al4.x-.5)*.5,1.,(al4.y-.5)*.5));')
      .replace('#include <begin_vertex>',`float a=al4.x*6.283, ht=.20+.26*al4.y, lg=.10+.07*al4.z, loin=length(cameraPosition-ou); lg*=1.+loin*.012; vec2 pli=vec2(cos(a*3.+al4.w*9.),sin(a*3.+al4.w*9.))*.32*ht; float vent=sin(temps*1.7+ou.x*.16+ou.z*.11)*.10+sin(temps*3.9+ou.x*.7)*.035;
        vec3 transformed=ou+vec3(cos(a)*position.x*lg+(pli.x+vent*ht)*position.y,position.y*ht-.03,sin(a)*position.x*lg+pli.y*position.y); vT=pre(ou.xz)*mix(.72,1.22,position.y)*(.88+.26*al4.w)*nuage(ou.xz);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vT;').replace('#include <color_fragment>','diffuseColor.rgb=vT;').replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;','float faceDirection = 1.0;').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
    const o = new T.Mesh(g,m); o.frustumCulled = false; o.receiveShadow = true; scene.add(o); }

  await souffler();
  /* Les arbres : une boule de feuilles, feuille par feuille */
  { const places = [[-27,-30,1.15],[-33,-37,.9],[34,-34,1.3],[27,-46,.95],[44,-52,1.1],[-52,-60,1],[-14,-88,.9],[21,-96,1],[-78,-86,1.1],[86,-104,1.2],[58,-84,.9],[-44,-120,1],[-38,-24,.8]], F = petit?1500:2900, P = [], N = [], C = [], c = new T.Color, v = new T.Vector3, n = new T.Vector3, a = new T.Vector3, b = new T.Vector3;
    for(const [x,z,e] of places){ const y = relief(x,z), boules = [[0,9.2,0,3.9],[-2.1,7.6,.8,2.9],[2.2,7.9,-.4,3.0],[.4,7.2,2.0,2.7],[-.3,11.6,-.2,2.6]];
      for(let i=0;i<F;i++){ const q = boules[floor(alea()*5)], u = alea()*2-1, th = alea()*2*PI, s = sqrt(1-u*u); n.set(s*cos(th),u,s*sin(th)); v.set(q[0],q[1],q[2]).addScaledVector(n,q[3]*(.88+.20*alea())); a.set(alea()-.5,alea()-.5,alea()-.5).normalize(); b.crossVectors(n,a).normalize(); a.crossVectors(b,n); const t = (.36+.24*alea())*(petit?1.25:1), haut = .35+.65*doux(4.5,13,v.y+n.y*2); c.setRGB(.10,.23,.055).lerp(new T.Color(.33,.48,.12),haut*(.7+.5*alea())).multiplyScalar(.55+.55*haut);
        a.addScaledVector(n,(alea()-.5)*.8); for(const [r1,r2] of [[-.5,0],[.5,0],[0,1]]){ P.push(x+(v.x+b.x*r1*t+a.x*r2*t)*e,y+(v.y+b.y*r1*t+a.y*r2*t)*e,z+(v.z+b.z*r1*t+a.z*r2*t)*e); N.push(n.x,n.y,n.z); C.push(c.r,c.g,c.b); } }
      for(const q of boules){ const g = new T.IcosahedronGeometry(q[3]*.86,1), p = g.attributes.position; for(let i=0;i<p.count;i++){ n.fromBufferAttribute(p,i); P.push(x+(q[0]+n.x)*e,y+(q[1]+n.y)*e,z+(q[2]+n.z)*e); n.normalize(); N.push(n.x,n.y,n.z); C.push(.035,.085,.025); } }
      for(let k=0;k<7;k++) for(const [i,h] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){ const t = (k+i)/7*2*PI, r = h?.42:.72; P.push(x+sin(t)*r*e,y+(h?6:-.5)*e,z+cos(t)*r*e); N.push(sin(t),0,cos(t)); C.push(.17,.10,.055); } }
    const g = new T.BufferGeometry; g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(N,3)); g.setAttribute('color',new T.Float32BufferAttribute(C,3));
    const m = new T.MeshLambertMaterial({ vertexColors:true, side:T.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
    const o = new T.Mesh(g,m); o.castShadow = o.receiveShadow = true; scene.add(o); }

  await souffler();
  /* Le vrai Boo, le meme que partout sur le site */
  const geant = boo.exemplaire('blue'), socle = new T.Group; geant.objet.position.y = 25.2; socle.add(geant.objet); socle.scale.setScalar(ECHELLE); socle.rotation.y = -.17; scene.add(socle); socle.position.y = relief(0,0);

  await souffler();
  /* Ceux qui le regardent */
  const NOUS = [      // qui, tenue, place (x, z) sur ordinateur, place au telephone, ce qu'il fait
    ['frange',null,[-9.5,12],[-6.2,14],'regarde'], ['lunettes',null,[-3.6,15.5],[-1.2,17.5],'regarde'], ['boucles',null,[3.4,13],[4.6,14.5],'regarde'], ['chignon',null,[10.2,15],[9.3,19],'coucou'],
    ['lunettes',{ haut:'#E9C46A', bas:'#5B6B8C', basket:'#C8553D' },[14.8,9],[-8.9,21],'danse'], ['boucles',{ haut:'#7FA6C9', bas:'#3F4A66', basket:'#E9C46A' },[-15.8,17],[2.6,23.5],'assis'] ];
  const gens = NOUS.map(([qui,tenue,grand,tel,geste],i)=>{ const p = personnages.creer(qui,tenue,petit); scene.add(p.objet); return { p, grand, tel, geste, joie:-9, vers:0 }; });
  const perche = personnages.creer('frange',{ haut:'#D96C5F', bas:'#EDE6D6', basket:'#4F7FB5' },petit); perche.faire('assis').visage({ rire:true }); perche.objet.scale.setScalar(1/ECHELLE); perche.objet.position.set(-9,50.9-2.02/ECHELLE,4.5); socle.add(perche.objet);
  // Ceux qui courent, tout au fond : ils suivent la crete, disparaissent, reviennent
  const COURSES = [[[-58,-88],[-40,-84],[-18,-78],[6,-92],[34,-100],[58,-112]],[[-118,-92],[-84,-88],[-62,-92],[-40,-84],[-18,-78],[6,-92],[34,-100],[62,-116],[96,-118],[130,-128]]].map(c=>new T.CatmullRomCurve3(c.map(([x,z])=>new T.Vector3(x,0,z)))); let piste, longueur;
  const coureurs = [['chignon',null,0],['frange',{ haut:'#D96C5F', bas:'#EDE6D6' },.045],['lunettes',{ haut:'#F1EDE4', bas:'#6A7F9E' },.085],['boucles',{ haut:'#5E8C6A', bas:'#E4D3B4' },.5],['chignon',{ haut:'#E9C46A', bas:'#5B6B8C' },.54]].map(([qui,tenue,ecart],i)=>{ const p = personnages.creer(qui,tenue,true); p.faire('course').visage({ rire:true }); p.objet.scale.setScalar(1.12); scene.add(p.objet); return { p, ecart }; });

  /* Ce qu'il dit : l'ecran change de phrase, et tout le monde s'agite */
  let phrase = 0, choc = -9, tel = false, maintenant = 0, dernier = -1;
  const secouer = t => { choc = t; phrase = t; geant.piocher(); gens.forEach((g,i)=>{ g.joie = t+.12+.09*i; }); };
  const rayon = new T.Raycaster, boite = new T.Box3, coin = new T.Vector3;
  const touche = (x,y) => { rayon.setFromCamera({ x, y },camera); let mieux = null, loin = 1e9; for(const g of [...gens,...coureurs]){ const o = g.p.objet, e = o.scale.x; boite.min.set(-1.5,0,-1.5).multiplyScalar(e).add(o.position); boite.max.set(1.5,6.4,1.5).multiplyScalar(e).add(o.position); if(rayon.ray.intersectBox(boite,coin)){ const d = coin.distanceTo(camera.position); if(d<loin) loin = d, mieux = g; } }
    if(!mieux){ boite.min.set(-9,0,-3); boite.max.set(9,21,3); if(rayon.ray.intersectBox(boite,coin)) mieux = 'boo'; } return mieux; };

  const oeil = new T.Vector3, vise = new T.Vector3; let largeur = 1, hauteur = 1;
  return { scene, camera, exposition:1.0, toucher(x,y){ const q = touche(x,y); if(q==='boo') secouer(maintenant); else if(q){ if(q.joie!==undefined) q.joie = maintenant; else q.p.faire('saute'); } }, viser:touche, secouer:()=>secouer(maintenant),
    cadrer(l,h){ largeur = l; hauteur = h; tel = l<h*.9; camera.aspect = l/h; camera.fov = 24; piste = COURSES[tel?0:1]; longueur = piste.getLength();
      // Ce qu'on doit voir : au telephone, Boo et la bande ; sur ordinateur, la vallee, avec Boo a droite
      const haut = tel?max(43,27/camera.aspect):max(35,48/camera.aspect), D = haut/2/Math.tan(12*PI/180); oeil.set(tel?-1:-6,tel?13.5:10,D); vise.set(tel?0:-8.5,tel?13:13.4,0); camera.updateProjectionMatrix();
      for(const g of gens){ const [x,z] = tel?g.tel:g.grand; g.p.objet.position.set(x,relief(x,z),z); g.vers = PI+atan2(x,z); } },
    animer(t,dt){ maintenant = t; temps.value = t; if(dernier<0){ dernier = t; phrase = t; }
      camera.position.set(oeil.x+1.6*sin(t*.13),oeil.y+.5*sin(t*.19),oeil.z); camera.lookAt(vise);
      if(t-phrase>8.5) secouer(t);
      geant.peindre('vallee',t-phrase); const k = t-choc, s = k<1.2?sin(k*30)*exp(-4*k):0, saut = k<.5?sin(k/.5*PI):0; socle.rotation.set(0,-.17+.02*sin(t*.6),s*.05); socle.position.y = relief(0,0)+saut*1.1;
      for(const g of gens){ const j = t-g.joie, enJoie = j>=0&&j<2.1, o = g.p.objet, geste = enJoie?(g.geste==='assis'?'assis':'saute'):j>=2.1&&j<4&&g.geste==='regarde'?'applaudit':g.geste; g.p.faire(geste).visage({ rire:j>=0&&j<4.2||g.geste==='danse'||g.geste==='coucou' });
        // De temps en temps, l'un d'eux se retourne vers nous
        const tour = g.geste==='coucou'?0:g.geste==='danse'?.5*sin(t*.5):g.vers+(enJoie?0:0), o2 = tour-o.rotation.y; o.rotation.y += (atan2(sin(o2),cos(o2)))*min(1,dt*4); g.p.vivre(t,dt); if(g.geste==='assis') o.position.y = relief(o.position.x,o.position.z)-1.62; }
      { const q = min(1,max(0,(sin(t*.9)-.05)/.4)), v = q*q*(3-2*q), a = sin(t*9), vers = (o,x,y,z) => { const r = o.rotation; r.set(r.x+(x-r.x)*v,r.y+(y-r.y)*v,r.z+(z-r.z)*v); }; perche.vivre(t,dt); vers(perche.os.brasD,-.1,0,2.3+.1*a); vers(perche.os.avantD,0,0,.4+.35*a); }   // le bras monte et redescend en douceur
      for(const c of coureurs){ const u = ((t*15/longueur+c.ecart)%1+1)%1, v = min(.999,u+.004), a = piste.getPointAt(u), b = piste.getPointAt(v), o = c.p.objet; o.position.set(a.x,relief(a.x,a.z),a.z); o.rotation.y = atan2(b.x-a.x,b.z-a.z); if(c.p.geste==='saute'&&(c.saut = (c.saut||0)+dt)>1.6){ c.saut = 0; c.p.faire('course'); } c.p.vivre(t,dt); } } };
}

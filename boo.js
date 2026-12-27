// Boo en 3D : charge le modele, pose matieres et lumiere, gere le geste. La page ne connait que creerBoo().
// Une seule scene pour tout le site : la page la deplace ou elle en a besoin (accueil, page produit).
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { COQUES, CORDES, tenue } from './gamme.js';
import { PX, PY, creerEcran, piocher, pret } from './ecran.js';
import { creerVraiEcran } from './vrai-ecran.js';
import { creerCadence } from './cadence.js';
import { creerFamille } from './famille.js';
import { creerBulles } from './bulles.js';

const { PI, sin, cos, abs, min, max, exp, round, hypot, floor } = Math;
const borne = T.MathUtils.clamp;

/* ---------- Reglages ---------- */
const ENCRE = '#000000';
const ECRAN = { px:PX, py:PY, x:0, y:8.6, l:32.04, h:24.04 };
const LEDS = { pas:1.5, y:-13.4, z:-7.9 };
// Les trois vues de la page produit, en radians : face, cote de la prise, dos
export const VUES = [0,-1.13,PI];
const HAUT = 58.8, BAS = -25.5;          // du haut du mousqueton au bas de la coque, en millimetres
const CORDE = { r:.55, depart:66, anneaux:72, tour:12 };   // corde fine : prolonge celle du modele jusqu'au-dessus de l'ecran

// Aucun pixel demesure ni invalide : un seul reflet trop fort, vu a travers le plastique, devenait une tache qui clignote
T.ShaderChunk.opaque_fragment += '\n gl_FragColor.rgb=min(max(gl_FragColor.rgb,vec3(0.)),vec3(3.));';

const image = (l,h,f) => { const c = Object.assign(document.createElement('canvas'),{width:l,height:h}); f(c.getContext('2d')); return c; };
const texture = (c,srgb=true) => { const t = new T.CanvasTexture(c); if(srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const greffer = (m,vertex,fragment,valeurs) => { m.onBeforeCompile = s => { Object.assign(s.uniforms,valeurs); for(const [a,b] of vertex) s.vertexShader = s.vertexShader.replace(a,a+'\n'+b); for(const [a,b] of fragment) s.fragmentShader = s.fragmentShader.replace(a,a+'\n'+b); }; return m; };
const BRUIT = `float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float bruit(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// Une grande fenetre de studio, vue en reflet : elle balaie les faces planes quand l'objet tourne
const FENETRE = `float fenetre(vec3 r,float flou){ float x=r.x+r.y*.45; return smoothstep(-.98-flou,-.98+flou,x)*(1.-smoothstep(-.76-flou,-.76+flou,x))+.6*smoothstep(-.71-flou,-.71+flou,x)*(1.-smoothstep(-.66-flou,-.66+flou,x)); }`;
const POSITION = [['#include <common>','varying vec3 vO,vNo;'],['#include <begin_vertex>','vO=position; vNo=normal;']];

/* ---------- Matieres ---------- */
// La lumiere que l'ecran diffuse dans la coque : une couleur, partagee par toutes les coques
const LUEUR = { value:new T.Color(0,0,0) };
function matieres(leds, nl, nh, dalle){
  const std = o => new T.MeshStandardMaterial({ vertexColors:true, ...o });
  const plastique = c => new T.MeshPhysicalMaterial({ vertexColors:true, color:c, roughness:.42, clearcoat:.25, clearcoatRoughness:.35 });
  // Coque : plastique teinte dans la masse, satine, qui laisse passer la lumiere
  // Epaisseur vraie de la matiere : parois du pourtour vues par la tranche, bords rasants ; ombres de contact autour de chaque piece posee dessus
  const coque = c => greffer(new T.MeshPhysicalMaterial({ color:c.masse, roughness:.3, ior:1.46, transmission:.92, thickness:1.5, attenuationColor:c.coque, attenuationDistance:3.4, clearcoat:.35, clearcoatRoughness:.16 }), [['#include <common>','varying vec3 vO,vNo; varying mat3 posture;'],['#include <begin_vertex>','vO=position; vNo=normal; posture=mat3(modelMatrix);']], [
    ['#include <common>','varying vec3 vO,vNo; varying mat3 posture; uniform vec3 lueur; '+BRUIT+FENETRE+`
      float arrondi(vec2 p,vec2 d,float r){ vec2 q=abs(p)-d*.5+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
      float contact(vec3 p,vec3 n){ float a=1.;
        if(n.z>.3||p.z>4.){ float m=length(p.xy-vec2(14.2,-16.9))-8.15; a*=m<0.?.45:mix(.5,1.,smoothstep(-.2,2.6,m)); }
        if(n.z>.3){ a*=mix(.62,1.,smoothstep(-.1,1.1,arrondi(p.xy-vec2(0.,8.6),vec2(32.4,24.4),2.8))); float b=min(length(p.xy-vec2(-12.9,-13.6)),length(p.xy-vec2(-3.5,-14.3)))-4.5; a*=mix(.6,1.,smoothstep(-.1,1.3,b)); }
        if(n.y>.6) a*=mix(.55,1.,smoothstep(1.1,2.4,length(vec2(abs(p.x)-2.9,p.z))));
        if(n.z<-.6) a*=mix(.6,1.,smoothstep(1.4,2.3,length(vec2(abs(p.x)-15.2,p.y-19.2))));
        if(n.x>.6) a*=mix(.6,1.,smoothstep(-.1,.9,arrondi(vec2(p.z+.4,p.y-1.),vec2(4.5,10.4),2.25)));
        return a*mix(.55,1.,smoothstep(.05,.42,abs(p.z+.6))); }`],
    ['#include <lights_fragment_end>',`float arete=0., satin=material.roughness, epais=material.thickness; { float nv=max(dot(normal,normalize(vViewPosition)),.28), bord=-arrondi(vO.xy,vec2(42.,50.),10.5), plat=smoothstep(.35,.8,abs(vNo.z)), e=fwidth(bord)+.12;
      float mur=plat*(1.-smoothstep(1.75-e,1.75+e,bord)); arete=plat*smoothstep(1.75-e*1.6,1.75,bord)*(1.-smoothstep(1.75,1.75+e*1.6,bord));
      material.thickness=epais*(.75+2.2*pow(max(1.-nv,0.),1.6)+1.9*mur); material.roughness=.075+.05*mur; material.diffuseColor=mix(material.diffuseColor,vec3(1.),.33*(1.-mur*.6)); }`],
    ['#include <transmission_fragment>','material.roughness=satin; { float o=contact(vO,vNo); totalDiffuse=(totalDiffuse+diffuseColor.rgb*(.07+arete*.13))*o; totalSpecular=(totalSpecular+.075*smoothstep(.8,1.,abs(vNo.z))*fenetre(reflect(-normalize(vViewPosition),normal),.09))*o; }'],
    ['#include <roughnessmap_fragment>','roughnessFactor*=.92+.16*bruit(vO*1.7);'],
    ['#include <normal_fragment_maps>','{ vec3 g=vec3(bruit(vO*9.),bruit(vO*9.+17.),bruit(vO*9.+41.))-.5; normal=normalize(normal+g*.035*(1.-smoothstep(.05,.2,length(fwidth(vO))))+mat3(viewMatrix)*mat3(posture)*vec3(vO.xy*.0045,0.)*abs(vNo.z)); }'],
    ['#include <emissivemap_fragment>','{ vec2 e=vO.xy-vec2(0.,6.); totalEmissiveRadiance+=lueur*(.08+attenuationColor)*exp(-dot(e,e)*.0021); }'],
  ], { lueur:LUEUR });
  // Paroi interieure : seulement l'eclat de son arete, peint avant la coque pour etre vu au travers
  const paroi = new T.ShaderMaterial({ side:T.DoubleSide, depthWrite:false, blending:T.CustomBlending, blendSrc:T.OneFactor, blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader:'varying vec3 n,v; void main(){ float f=pow(max(1.-abs(dot(normalize(n+1e-6),normalize(v))),0.),3.); gl_FragColor=vec4(vec3(.95,.98,1.)*f*.55,f*.6); }' });
  // L'ecran : une dalle a points fins, du noir entre eux, comme l'animation de demarrage. La lumiere de chaque point est moyennee sur le pixel affiche : pas de moirage
  const ecran = dalle => { const verre = new T.MeshPhysicalMaterial({ color:'#020203', roughness:.06, ior:1.52, emissive:'#fff', emissiveMap:dalle, emissiveIntensity:1 });
  verre.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vE;').replace('#include <begin_vertex>',`#include <begin_vertex>\nvE=(position.xy-vec2(${ECRAN.x.toFixed(2)},${ECRAN.y.toFixed(2)}))/vec2(${(ECRAN.l-1.5).toFixed(2)},${(ECRAN.h-1.5).toFixed(2)})+.5;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vE; vec2 allume(vec2 x){ return floor(x)*.74+clamp(fract(x)-.13,0.,.74); } '+FENETRE).replace('#include <emissivemap_fragment>',`{ vec2 t=vec2(${ECRAN.px}.,${ECRAN.py}.), q=vE*t, e=max(fwidth(q),1e-4), u=mix((floor(q)+.5)/t,vE,smoothstep(.5,1.,e));
      vec2 c=(allume(q+e*.5)-allume(q-e*.5))/e; float dedans=step(0.,vE.x)*step(vE.x,1.)*step(0.,vE.y)*step(vE.y,1.);
      totalEmissiveRadiance=(textureLod(emissiveMap,u,max(log2(max(e.x,e.y)),0.)).rgb*1.35+vec3(.010,.011,.015))*c.x*c.y*dedans; totalEmissiveRadiance+=vec3(.95,.98,1.)*.06*fenetre(reflect(-normalize(vViewPosition),normal)+vec3((vE-.5)*.3,0.),.012); }`); }; return verre; };
  const acier = std({ color:'#c9c6c1', metalness:1, roughness:.17 });
  const corde = c => greffer(new T.MeshPhysicalMaterial({ vertexColors:true, color:c, roughness:.62, sheen:.35, sheenRoughness:.5, sheenColor:'#ffffff' }), [['#include <common>','varying vec2 vC;'],['#include <begin_vertex>','vC=uv;']], [
    ['#include <common>','varying vec2 vC; float tresse(vec2 u){ vec2 q=vec2(u.x*1.9+u.y*4.,u.x*1.9-u.y*4.), f=abs(fract(q)-.5)*2.; float a=mod(floor(q.x)+floor(q.y),2.); float fil=.5+.5*sin((a>.5?q.x:q.y)*25.); return (1.-pow(a>.5?f.y:f.x,2.5))*.85+fil*.15; }'],
    ['#include <color_fragment>','float tr=tresse(vC); diffuseColor.rgb*=.5+.62*tr;'],
    ['#include <normal_fragment_maps>','{ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float d=dot(dx,r1); normal=normalize((abs(d)+1e-9)*normal-sign(d)*(dFdx(tr)*r1+dFdy(tr)*r2)*.07); }'],
  ]);
  // Corde d'escalade : gaine tressee, avec un fil temoin d'une autre couleur dans chaque sens
  const escalade = (c,temoin) => { const o = greffer(new T.MeshStandardMaterial({ vertexColors:true, color:c, roughness:.7 }), [['#include <common>','varying vec2 vC;'],['#include <begin_vertex>','vC=uv;']], [
    ['#include <common>','varying vec2 vC; uniform vec3 temoin;'],
    ['#include <color_fragment>','{ vec2 q=vec2(vC.x*2.2+vC.y*8.,vC.x*2.2-vC.y*8.), f=abs(fract(q)-.5)*2., i=mod(floor(q),8.); float a=mod(i.x+i.y,2.), k=a>.5?i.x:i.y; diffuseColor.rgb=mix(diffuseColor.rgb,temoin,step(k,1.5)); diffuseColor.rgb*=.62+.45*(1.-pow(a>.5?f.y:f.x,3.)); }'],
  ]); const base = o.onBeforeCompile; o.onBeforeCompile = s => { s.uniforms.temoin = { value:new T.Color(temoin) }; base(s); }; return o; };
  const brosse = greffer(new T.MeshPhysicalMaterial({ vertexColors:true, color:'#d9dadc', metalness:1, roughness:.34, anisotropy:.88 }), [['#include <common>','varying vec2 vC;'],['#include <begin_vertex>','vC=uv;']], [
    ['#include <common>','varying vec2 vC; float ha(float x){ return fract(sin(x*91.17)*43758.5453); }'],
    ['#include <roughnessmap_fragment>','{ float r=vC.y*170., i=floor(r), k=mix(mix(ha(i),ha(i+1.),fract(r)),.5,smoothstep(.12,.45,fwidth(r))); roughnessFactor*=.82+.4*k; diffuseColor.rgb*=.93+.09*k; }'],
  ]); brosse.defines.USE_UV = '';
  brosse.anisotropyMap = texture(image(2,2,c=>{ c.fillStyle='rgb(255,128,255)'; c.fillRect(0,0,2,2); }),false);   // sens du brossage : autour de l'axe
  const M = {
    paroi, verre:ecran(dalle), ecran, acier, alu_brosse:brosse, gomme:std({ color:'#0b0c0e', roughness:.62 }), noir:std({ color:'#060607', roughness:.7 }),
    alu:std({ color:'#c9cacc', metalness:1, roughness:.27 }), acier_mat:std({ color:'#b9bcc0', metalness:1, roughness:.4 }), etain:std({ color:'#dfe2e6', metalness:.9, roughness:.35 }), or:std({ color:'#e8b04a', metalness:1, roughness:.3 }),
    circuit:std({ color:'#eef3f8', roughness:.5 }), circuit_vert:std({ color:'#1d5a3a', roughness:.5 }), puce:std({ color:'#101216', roughness:.5 }), ceramique:std({ color:'#b98a55', roughness:.6 }),
    plastique_blanc:std({ color:'#f1efe9', roughness:.55 }), fut:std({ color:'#cfe4fb', roughness:.4 }), pochette:std({ color:'#d9dce0', metalness:.75, roughness:.42 }), kapton:std({ color:'#e8a81c', roughness:.35 }), fil_rouge:std({ color:'#c4141c', roughness:.5 }),
    leds:new T.MeshBasicMaterial({ map:leds, blending:T.AdditiveBlending, depthWrite:false, side:T.DoubleSide, toneMapped:false }),
  };
  // Les pistes du circuit, peintes sur la carte blanche
  greffer(M.circuit, POSITION, [['#include <common>','varying vec3 vO,vNo;'],['#include <color_fragment>',`{ vec2 p=vO.xy; float a=0.; for(int i=0;i<3;i++){ vec2 q=i==0?p:i==1?vec2(p.x+p.y,p.x-p.y)*.7071:p.yx+7.3; float l=abs(fract(q.x/1.25)-.5)*1.25; float z=step(.42,fract(sin(floor(q.x/1.25)*12.7+floor(q.y/7.)*4.1+float(i)*9.)*437.5)); a=max(a,(1.-smoothstep(.12,.2,l))*z*(i==1?step(0.,sin(p.x*.4)*sin(p.y*.5)):.8)); }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.70,.88),a*.55); }`]]);
  // Le dos : meme coque, avec la lumiere nette de chaque LED a fleur de plastique
  const dos = c => { const d = coque(c), base = d.onBeforeCompile; d.onBeforeCompile = s => { base(s); s.uniforms.mot = { value:leds }; s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D mot;').replace('#include <emissivemap_fragment>',`if(vNo.z<-.9){ vec2 l=vec2(-vO.x,vO.y-(${LEDS.y}))/vec2(${(nl*LEDS.pas).toFixed(2)},${(nh*LEDS.pas).toFixed(2)})+.5; if(all(greaterThan(l,vec2(0.)))&&all(lessThan(l,vec2(1.)))) totalEmissiveRadiance+=vec3(1.7)*smoothstep(.55,1.,texture2D(mot,l).g); }`); }; d.customProgramCacheKey = ()=>'dos'; return d; };
  // Une matiere par couleur, fabriquee a la premiere demande puis gardee
  const garde = {}, une = (cle,f) => garde[cle] ??= f();
  M.robe = ({ coque:q, corde:l }) => { const c = COQUES[q], [a,b] = c.boutons, f = CORDES[l]; return {
    coque_avant:une('avant '+q,()=>coque(c)), coque_arriere:une('dos '+q,()=>dos(c)), touche1:une('touche '+a,()=>plastique(a)), touche2:une('touche '+b,()=>plastique(b)),
    cordon:une('cordon '+l,()=>corde(f.teinte)), corde:une('corde '+l,()=>escalade(f.teinte,f.temoin)) }; };
  return M;
}
// Habille un exemplaire : pieces communes, puis pieces a la couleur
const habiller = (objet,M,choix) => { const robe = M.robe(choix); objet.traverse(o=>{ if(!o.isMesh) return; const n = o.userData.matiere ??= o.material.name; o.material = robe[o.name] || robe[n] || M[n] || o.material; }); };

/* ---------- Fichiers : compresses (gzip) puis ecrits en texte (base64), trois fois plus legers a charger ---------- */
export async function fichier(nom, recu){
  const r = await fetch(new URL(nom,import.meta.url)); if(!r.ok) throw new Error(nom+' : '+r.status);
  let texte = ''; const lettres = new TextDecoder, flux = r.body.getReader();
  for(let m; !(m = await flux.read()).done; ){ texte += lettres.decode(m.value,{ stream:true }); recu(m.value.length); }
  const o = Uint8Array.from(atob(texte.trim()),c=>c.charCodeAt(0));
  return new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
// Le modele arrive en nombres entiers (alleger.py) : on remet ses positions en millimetres
function deplier(g){ const { pas, milieu } = g.userData, p = g.attributes.position, l = new Float32Array(p.count*3); for(let i=0;i<p.count;i++){ l[i*3] = p.getX(i)*pas+milieu[0]; l[i*3+1] = p.getY(i)*pas+milieu[1]; l[i*3+2] = p.getZ(i)*pas+milieu[2]; } g.setAttribute('position',new T.BufferAttribute(l,3)); g.computeBoundingBox(); g.computeBoundingSphere(); }
function lireHDR(b){ const { data, width, height, type } = new HDRLoader().parse(b), t = new T.DataTexture(data,width,height,T.RGBAFormat,type); t.flipY = true; t.minFilter = t.magFilter = T.LinearFilter; t.colorSpace = T.LinearSRGBColorSpace; t.needsUpdate = true; return t; }

/* ---------- Boo ---------- */
export async function creerBoo(zone, { logo, leds, fond, cadre, choix, surClic, surVue, surPrise, surCharge, surEtape, enMouvement }){
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const rendu = new T.WebGLRenderer({ antialias:true, alpha:true, powerPreference:'high-performance' });
  const nettete = r => { rendu.setPixelRatio(r); rendu.transmissionResolutionScale = min(1,1.4/r); };      // ce qu'on voit a travers le plastique est flou : inutile de le calculer en pleine definition
  nettete(min(devicePixelRatio||1,2)); rendu.toneMapping = T.NeutralToneMapping; rendu.toneMappingExposure = 1.02;
  rendu.debug.checkShaderErrors = false;      // demander s'il y a une erreur oblige la page a attendre la carte graphique
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap; zone.append(rendu.domElement);
  const monde = new T.Scene, camera = new T.PerspectiveCamera(17,1,50,900); monde.background = new T.Color(fond);
  let octets = 0; const recu = n => surCharge?.(octets += n);
  const [gltf, hdr] = await Promise.all([fichier('boo.glb.txt',recu).then(b=>new GLTFLoader().parseAsync(b,'')), fichier('studio.hdr.txt',recu).then(lireHDR), logo.decode().catch(()=>{})]);
  hdr.mapping = T.EquirectangularReflectionMapping; monde.environmentRotation.y = -PI/2;
  const refleter = () => { const p = new T.PMREMGenerator(rendu); monde.environment = p.fromEquirectangular(hdr).texture; hdr.dispose(); p.dispose(); }; refleter();
  monde.environmentIntensity = .95;
  const lampe = (x,y,z,force,champ,flou) => { const l = new T.DirectionalLight('#fff4e6',force); l.position.set(x,y,z); l.castShadow = true; Object.assign(l.shadow.camera,{ left:-champ,right:champ,top:champ,bottom:-champ,near:10,far:champ*5+200 }); l.shadow.mapSize.set(2048,2048); l.shadow.radius = flou; l.shadow.bias = -.0006; l.shadow.normalBias = .1; return l; };
  const soleil = lampe(-46,86,64,1.5,54,5); soleil.target.position.y = 16; monde.add(soleil,soleil.target);
  const contre = new T.DirectionalLight('#dfe8ff',0); contre.position.set(-70,60,-34); monde.add(contre);      // la nuit, un filet de lumiere dessine le contour

  // Le logo d'une seule couleur (sans filtre de canvas : Safari ne les connait pas)
  const teinter = (l,h,couleur) => image(round(l),round(h),c=>{ c.drawImage(logo,0,0,c.canvas.width,c.canvas.height); c.globalCompositeOperation = 'source-in'; c.fillStyle = couleur; c.fillRect(0,0,1e4,1e4); });

  const nl = leds[0].length, nh = leds.length;
  // Les 53 LED du dos. « allumees » : combien brillent, dans l'ordre de lecture
  const points = []; for(let x=0;x<nl;x++) for(let y=0;y<nh;y++) if(leds[y][x]==='1') points.push([x*32+16,y*32+16]);
  const plaque = image(nl*32,nh*32,()=>{}), cp = plaque.getContext('2d'), mot = texture(plaque); let allumees = -1;
  function allumer(n){ n = min(points.length,max(0,floor(n))); if(n===allumees) return; allumees = n; cp.fillStyle = '#000'; cp.fillRect(0,0,nl*32,nh*32);
    points.forEach(([x,y],i)=>{ const oui = i<n; if(oui){ const g = cp.createRadialGradient(x,y,5,x,y,16); g.addColorStop(0,'#7d93a8'); g.addColorStop(1,'#000'); cp.fillStyle = g; cp.fillRect(x-16,y-16,32,32); } cp.fillStyle = oui?'#fff':'#3a3f45'; cp.beginPath(); cp.roundRect(x-8,y-8,16,16,3); cp.fill(); }); mot.needsUpdate = true; }
  allumer(1e3);
  const pix = image(ECRAN.px,ECRAN.py,()=>{}), cx = pix.getContext('2d'), dalle = texture(pix), M = matieres(mot,nl,nh,dalle);
  const pixF = image(ECRAN.px,ECRAN.py,()=>{}), cf = pixF.getContext('2d'), dalleF = texture(pixF), MF = { ...M, verre:M.ecran(dalleF) };      // la famille a son propre ecran

  const pivot = new T.Group, tour = new T.Group, boo = gltf.scene; monde.add(pivot); pivot.add(tour); tour.add(boo); pivot.position.y = HAUT; tour.position.y = -HAUT;
  const P = {}; let plaqueLeds;
  boo.traverse(o=>{ if(!o.isMesh) return; deplier(o.geometry); P[o.name] = o; const dedans = o.name.startsWith('dedans_')||o.name==='paroi'; o.castShadow = o.receiveShadow = !dedans; if(o.name==='paroi') o.renderOrder = 5; });
  { const m = new T.Mesh(new T.PlaneGeometry(nl*LEDS.pas,nh*LEDS.pas),M.leds); m.position.set(0,LEDS.y,LEDS.z); m.rotation.y = PI; m.renderOrder = 4; boo.add(m); plaqueLeds = m; }
  habiller(boo,M,choix); const modele = boo.clone();      // le modele sert a la famille
  // Molette : elle tourne autour de son axe
  const axe = new T.Group; axe.position.set(14.2,-16.9,0); boo.add(axe); for(const n of ['molette_flanc','molette_face']) axe.attach(P[n]);
  const touches = [P.touche1,P.touche2].map(o=>{ o.userData = { z:o.position.z, repos:o.position.z, v:0 }; return o; });

  // La vue eclatee : six couches qui s'ecartent dans l'epaisseur. Les pieces interieures d'une meme matiere sont d'abord separees une par une
  const COUCHES = { reglages:30, avant:17, dalle:7, carte:-3, batterie:-17, dos:-33 }, couches = Object.fromEntries(Object.keys(COUCHES).map(n=>[n,[]])); const echanges = []; let separe = false, ouvert = 0;
  const ranger = (o,nom) => { o.userData.z0 = o.position.z; couches[nom].push(o); };
  function separer(){ separe = true; boo.updateWorldMatrix(true,true);
    for(const o of [axe,...touches]) ranger(o,'reglages'); ranger(P.coque_avant,'avant'); ranger(P.verre,'dalle'); ranger(P.dedans_noir,'dalle'); ranger(P.coque_arriere,'dos'); ranger(P.dedans_fut,'dos'); ranger(plaqueLeds,'dos'); for(const n of ['dedans_pochette','dedans_kapton','dedans_circuit_vert','dedans_fil_rouge']) ranger(P[n],'batterie'); ranger(P.dedans_circuit,'carte'); ranger(P.dehors_noir,'carte'); ranger(P.dehors_or,'carte');
    for(const n of ['dedans_acier','dedans_acier_mat','dedans_puce','dedans_etain','dedans_ceramique','dedans_plastique_blanc','usb','usb_1','dehors_gomme']){ const o = P[n], versBoo = boo.matrixWorld.clone().invert().multiply(o.matrixWorld), g = o.geometry, p = g.attributes.position, ind = g.index.array, pere = new Uint32Array(p.count).map((_,i)=>i), vus = new Map;
      const chef = i => { while(pere[i]!==i) i = pere[i] = pere[pere[i]]; return i; }, v = new T.Vector3;
      for(let i=0;i<p.count;i++){ const c = [p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(4)).join(); if(vus.has(c)) pere[chef(i)] = chef(vus.get(c)); else vus.set(c,i); }
      for(let i=0;i<ind.length;i+=3){ pere[chef(ind[i+1])] = chef(ind[i]); pere[chef(ind[i+2])] = chef(ind[i]); }
      const etendue = new Map; for(let i=0;i<p.count;i++){ const z = v.fromBufferAttribute(p,i).applyMatrix4(versBoo).z, c = chef(i), e = etendue.get(c)||[z,z,v.y]; e[0] = min(e[0],z); e[1] = max(e[1],z); e[2] = max(e[2],v.y); etendue.set(c,e); }
      const lots = {}; for(let i=0;i<ind.length;i+=3){ const [a,b,h] = etendue.get(chef(ind[i])), z = (a+b)/2, l = n.startsWith('usb')?(h>24?'fixe':z<-5?'dos':'carte'):n==='dehors_gomme'?(z>5?'avant':'carte'):z<-1.2?'batterie':z>5?'dalle':'carte'; (lots[l] ??= []).push(ind[i],ind[i+1],ind[i+2]); }
      for(const [l,liste] of Object.entries(lots)){ const e = new T.Mesh(g.clone(),o.material); e.geometry.setIndex(liste); e.position.copy(o.position); e.quaternion.copy(o.quaternion); e.scale.copy(o.scale); e.castShadow = o.castShadow; e.receiveShadow = o.receiveShadow; o.parent.add(e); boo.attach(e); echanges.push([e,true]); if(l!=='fixe') ranger(e,l); } echanges.push([o,false]); } }
  // Ferme, on dessine les pieces d'origine, moins nombreuses ; ouvert, les pieces separees
  function ouvrir(k){ if(k===ouvert) return; if(!separe) separer(); if(!ouvert!==!k) for(const [o,oui] of echanges) o.visible = oui===(k>0); ouvert = k; P.paroi.visible = k<.02; for(const [n,liste] of Object.entries(couches)) for(const o of liste) if(!touches.includes(o)) o.position.z = o.userData.z0+COUCHES[n]*k; for(const o of touches) o.userData.z = o.userData.repos+COUCHES.reglages*k, o.position.z = o.userData.z; }
  // Ou se trouve chaque couche a l'ecran, pour y poser un nom
  const repere = new T.Vector3, reperes = () => Object.entries(COUCHES).map(([n,z])=>{ repere.set(0,-25.5,z*ouvert+({ avant:4, dalle:8, reglages:9, carte:1.6, batterie:-4, dos:-5 })[n]); boo.localToWorld(repere).project(camera); return [n,(repere.x+1)/2*zone.clientWidth,(1-repere.y)/2*zone.clientHeight]; });

  // La corde, du noeud jusqu'au-dessus de l'ecran : un tube dont on deplace l'axe a chaque image
  const { anneaux:NA, tour:NT } = CORDE, brins = new T.BufferGeometry; {
    const n = [], u = [], c = [], f = []; for(let i=0;i<=NA;i++) for(let j=0;j<=NT;j++){ const a = j/NT*2*PI; n.push(cos(a),0,-sin(a)); u.push(0,j/NT); c.push(1,1,1); if(i<NA&&j<NT){ const k = i*(NT+1)+j; f.push(k,k+1,k+NT+2,k,k+NT+2,k+NT+1); } }
    brins.setAttribute('position',new T.BufferAttribute(new Float32Array(n.length),3)); brins.setAttribute('normal',new T.Float32BufferAttribute(n,3)); brins.setAttribute('uv',new T.Float32BufferAttribute(u,2)); brins.setAttribute('color',new T.Float32BufferAttribute(c,3)); brins.setIndex(f); }
  const brins2 = brins.clone(), corde = new T.Mesh(brins); corde.name = 'corde'; corde.userData.matiere = 'corde'; corde.frustumCulled = false; corde.material = M.robe(choix).corde; monde.add(corde);
  let plafond = 140; const bas0 = new T.Vector3, dir0 = new T.Vector3;
  function tendre(brins,pivot,ancre,s,onde,leve){
    bas0.set(0,CORDE.depart-HAUT-.4+leve,0).applyEuler(pivot.rotation).add(pivot.position); bas0.x -= ancre; dir0.set(0,1,0).applyEuler(pivot.rotation);
    const L = max(10,plafond-bas0.y), p = brins.attributes.position, uv = brins.attributes.uv; let k = 0;
    for(let i=0;i<=NA;i++){ const u = i/NA, r = 1-u, y = bas0.y+L*u, ventre = sin(PI*u)*u*r*4, mou = (-1.5+.5*sin(s*.7))*ventre+onde*sin(u*9-s*30)*r*sin(PI*min(1,u*3)/2);
      const x = ancre+bas0.x*r*r*(1+2*u)+dir0.x*L*.45*u*r*r+mou, z = bas0.z*r*r*(1+2*u)+dir0.z*L*.45*u*r*r;
      for(let j=0;j<=NT;j++,k++){ const a = j/NT*2*PI; p.setXYZ(k,x+cos(a)*CORDE.r,y,z-sin(a)*CORDE.r); uv.setX(k,y); } }
    p.needsUpdate = uv.needsUpdate = true;
  }

  // La corde est un accessoire : dans la vitrine, elle descend se clipser sur le crochet, ou s'en va par le haut. k : 0 absente, 1 clipsee
  const LEVEE = 78, attache = () => ({ voulue:false, k:1, v:0 }), premiere = attache(); let recul = 1;      // recul : l'image s'ecarte pour faire de la place a la corde
  function lever(objet,mm,oui){ objet.traverse(o=>{ if(!o.name.startsWith('attache_')) return; o.position.y = (o.userData.y0 ??= o.position.y)+mm; o.visible = oui; }); }
  function attacher(a,objet,corde,dt,clic){
    const but = !vitrine||a.voulue?1:0; if(a.k!==but){ if(calme||!vitrine) a.k = but, a.v = 0; else { a.v += (but?11:-9)*dt; a.k += a.v*dt; if(but?a.k>=1:a.k<=0){ a.k = but; a.v = 0; if(but) clic(); } } lever(objet,(1-a.k)*LEVEE,a.k>0); }
    corde.visible = a.k>0; return (1-a.k)*LEVEE;
  }

  // Le deuxieme Boo, sur la page produit : il vient se pendre a cote du premier, avec son propre ecran et sa propre corde
  const ECART = 27, pix2 = image(ECRAN.px,ECRAN.py,()=>{}), cx2 = pix2.getContext('2d'), dalle2 = texture(pix2), M2 = { ...M, verre:M.ecran(dalle2) };
  const second = { objet:modele.clone(), pivot:new T.Group, tour:new T.Group, corde:new T.Mesh(brins2,corde.material), voulu:false, k:0, v:0, z:0, vz:0, y:0, vy:0, attache:attache() };
  second.pivot.add(second.tour); second.tour.add(second.objet); second.pivot.position.y = HAUT; second.tour.position.y = -HAUT; second.corde.frustumCulled = false; monde.add(second.pivot,second.corde);
  const montrer = oui => { second.pivot.visible = second.corde.visible = oui; }; montrer(false); habiller(second.objet,M2,choix);
  function accompagner(s,dt){
    const d = second, but = vitrine&&d.voulu?1:0; if(!but&&d.k===0) return;
    if(calme) d.k = but; else { d.v += (60*(but-d.k)-14*d.v)*dt; d.k += d.v*dt; } if(abs(but-d.k)+abs(d.v)<.002) d.k = but, d.v = 0; else cadrer(); montrer(d.k>0);
    d.vz += (-32*d.z-2.6*d.vz-m.vy*.35)*dt; d.z = borne(d.z+d.vz*dt,-.5,.5); d.vy += (-11*d.y-4.6*d.vy)*dt; d.y += d.vy*dt;
    const ancre = ECART+(1-d.k)*90; d.tour.rotation.y = m.y+d.y-.34+(calme?0:.15*sin(s*.55+2)); d.pivot.rotation.set(m.x*.55+.02*sin(s*.7+1),0,d.z*.5+.018*sin(s*.85+2)); d.pivot.position.x = ancre+d.z*9+(calme?0:.7*sin(s*.6+1)); tendre(brins2,d.pivot,ancre,s,0,attacher(d.attache,d.objet,d.corde,dt,()=>{ d.vz += 1.2; navigator.vibrate?.(25); }));
  }

  /* Ecran */
  // Le logo en points : chacun est franchement allume ou eteint, pas de contour baveux
  const F = 4, lm = round(PX*.66)*F, hm = lm*logo.naturalHeight/logo.naturalWidth, grand = image(PX*F,PY*F,g=>{ if(logo.naturalWidth) g.drawImage(teinter(lm,hm,'#fff'),round((PX*F-lm)/2/F)*F,round((PY*F-hm)/2/F)*F); }).getContext('2d').getImageData(0,0,PX*F,PY*F).data;
  const mots = Uint8Array.from({ length:PX*PY },(_,k)=>{ let v = 0; for(let j=0;j<F;j++) for(let i=0;i<F;i++) v += grand[(((k/PX|0)*F+j)*PX*F+(k%PX)*F+i)*4+3]; return v/(255*F*F)>.5?1:0; });
  await pret; const ecran = creerEcran(mots); ecran.peindre(cx,'logo',0); dalle.needsUpdate = true;
  let eveil = -9e9, scene = 'film', debut = 0, dernier = 0, tenuJusqu = 0;      // une scene lancee par un geste reste a l'ecran un moment, quoi que dise le recit
  let apport = 0, effort = 0, coups = 0, coup = -9e9;      // ce que le visiteur a donne en restant appuye ; a quel point il appuie ; combien de fois il a toque
  const jouer = (nom,t=performance.now(),duree=0) => { if(duree) tenuJusqu = t+duree; if(nom!==scene){ quittee.clearRect(0,0,PX,PY); quittee.drawImage(cx.canvas,0,0,PX,PY); scene = nom; debut = t; dernier = 0; } };
  // L'ecran passe d'une scene a l'autre en fondu, jamais d'un coup
  const quittee = Object.assign(document.createElement('canvas'),{ width:PX, height:PY }).getContext('2d'), FONDU = 420, fondre = t => { const k = 1-(t-debut)/FONDU; if(k<=0||k>1||calme) return; cx.save(); cx.globalAlpha = k; cx.drawImage(quittee.canvas,0,0,PX,PY); cx.restore(); };
  // Un message arrive : ce sont les vrais ecrans, ceux de la demonstration. Il attend une secousse, puis le bouton de gauche ; celui de droite le redit
  let vrai = null, vraiVient = null, surMessage = null, coque0 = choix.coque;
  const attendre = () => vraiVient ||= creerVraiEcran({ base:new URL('./vrais-ecrans/',import.meta.url) }).then(async v=>{ v.boutons = COQUES[coque0].boutons; await v.montrer('message'); v.quand = e=>surMessage?.(e); vrai = v; surMessage?.(v.etat); }).catch(()=>{ vraiVient = null; });
  function animerEcran(t){
    if(scene==='message'&&!guide&&t>tenuJusqu) jouer('film',t);
    if(calme&&!(scene==='message'&&vrai)){ if(t-dernier>200){ dernier = t; ecran.peindre(cx,t-eveil<3000?'bonjour':'logo',4); dalle.needsUpdate = true; } return; }
    if(t-dernier<40) return; dernier = t;      // 25 images par seconde suffisent a un petit ecran
    if(second.k>0){ ecran.peindre(cx2,'autre',max(0,t-debut)/1000); dalle2.needsUpdate = true; }
    if(scene==='message'){ if(vrai) vrai.peindre(cx,t/1000); else ecran.peindre(cx,'bonjour',9); fondre(t); dalle.needsUpdate = true; return; }
    ecran.peindre(cx,scene,max(0,t-debut)/1000,scene==='maison'?max(apport,guide?.plein||0):scene==='porte'?{ coups, depuis:(t-coup)/1000 }:0); fondre(t); dalle.needsUpdate = true;
  }

  /* Geste */
  let guide = null, guideDos = 0;                    // le recit de l'accueil : c'est le defilement qui le tourne
  let vitrine = false;                 // page produit : il s'arrete sur une vue, et ne se retourne pas tout seul
  const m = { y:0, vy:0, x:.1, vx:0, z:0, vz:0, cible:0, tenu:false, choc:-9e9 };
  let prochain = 0, sens = 0, allers = [], px = 0, py = 0, parcouru = 0;
  const deFace = () => { m.cible = round(m.y/(2*PI))*2*PI; };
  // Un geste sur Boo : 'secouer', 'gauche' (fait tout), 'droite' (recule) ou 'molette' (son clic coupe le son) ; sans rien dire, c'est le geste que le message attend. Les memes que sur le vrai
  const agir = (geste,t=performance.now()) => { attendre(); const phase = scene==='message'&&vrai?vrai.etat.phase:''; geste ||= phase==='recu'?'gauche':phase==='parle'?'':'secouer'; if(!geste) return; if(!guide) tenuJusqu = t+30000; jouer('message',t);
    if(geste==='secouer'){ m.choc = t; navigator.vibrate?.(120); vrai?.secouer(); } else if(geste==='molette'){ navigator.vibrate?.(12); vrai?.cliquer(); } else { touches[geste==='gauche'?0:1].userData.v = -34; navigator.vibrate?.(12); vrai?.[geste==='gauche'?'jaune':'rose'](); }
    eveil = t; deFace(); surVue?.(0); prochain = t+11000; };
  // La vue la plus proche d'un angle, et le tour le plus court pour y aller
  const versVue = (angle,i) => { const t = VUES.map((v,n)=>[abs(angle-v-round((angle-v)/(2*PI))*2*PI),n]).filter(([,n])=>i===undefined||n===i).sort((a,b)=>a[0]-b[0])[0][1]; m.cible = VUES[t]+round((angle-VUES[t])/(2*PI))*2*PI; surVue?.(t); };
  const rayon = new T.Raycaster;
  const viser = e => { const b = zone.getBoundingClientRect(); rayon.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera); const o = rayon.intersectObjects(second.k>.5?[boo,second.objet]:[boo],true)[0]?.object; surPrise?.(o?.parent===second.objet?1:0,!!o); return o?.parent===second.objet?null:o; };
  let doigt = false;                   // au doigt, on ne tourne pas Boo : le geste appartient a la page. Seul un vrai clic compte
  zone.addEventListener('pointerdown',e=>{ if(!e.isPrimary) return; doigt = e.pointerType==='touch'; parcouru = 0; if(doigt) return; m.tenu = true; m.vy = m.vx = 0; px = e.clientX; py = e.clientY; parcouru = 0; sens = 0; allers = []; zone.setPointerCapture(e.pointerId); });
  zone.addEventListener('pointermove',e=>{ if(!m.tenu||!e.isPrimary) return; const dx = e.clientX-px, dy = e.clientY-py, t = performance.now(); px = e.clientX; py = e.clientY; parcouru += abs(dx)+abs(dy);
    m.y += dx*.011; m.vy = borne(dx*.35,-7,7); m.x = borne(m.x+dy*.006,-.7,.9); m.vz += dx*.012;
    const s = abs(dx)>3?Math.sign(dx):0; if(s&&s!==sens){ sens = s; allers = [...allers,t].filter(v=>t-v<900); if(allers.length>=4&&t-eveil>1500){ allers = []; agir('secouer',t); } } });
  const toucher = e => { if(parcouru>=8) return; const o = viser(e); if(!o) return; if(!vitrine&&surClic) return surClic(); if(o.parent===axe){ if(scene==='message') agir('molette'); else axe.userData.v = (axe.userData.v||0)+5; } else agir(scene==='message'?['gauche','droite'][touches.indexOf(o)]:''); };
  zone.addEventListener('click',e=>{ if(doigt) toucher(e); });
  const lacher = e => { if(!m.tenu) return; m.tenu = false; const t = performance.now();
    if(e.type==='pointerup'&&!doigt) toucher(e);
    if(t-eveil<1500){ deFace(); surVue?.(0); } else if(vitrine) versVue(m.y+m.vy*.22); else m.cible = round((m.y+m.vy*.22)/PI)*PI; prochain = t+9000; };
  // A la souris : il se balance un peu quand on arrive dessus
  let dessus = false; zone.addEventListener('pointermove',e=>{ if(e.pointerType!=='mouse'||m.tenu) return; if(guide){ dessus = false; return zone.classList.remove('dessus'); } const b = zone.getBoundingClientRect(), { haut, bas } = cadre(second.k,recul), x = e.clientX-b.left-b.width/2, y = e.clientY-b.top, d = abs(x)<(bas-haut)*.26&&y>haut&&y<bas; if(d&&!dessus&&!calme){ m.vz += x<0?1.1:-1.1; m.vy += x<0?.9:-.9; } dessus = d; zone.classList.toggle('dessus',d&&!vitrine); });
  zone.addEventListener('pointerup',lacher); zone.addEventListener('pointercancel',lacher);

  // La nuit : la page et la lumiere du studio s'eteignent, l'ecran et les LED restent
  const clair = new T.Color(fond), sombre = new T.Color(ENCRE); let nuit = 0;
  const veiller = () => eclairer(max(guide?.nuit||0,effort*effort));      // le rituel assombrit aussi la page
  function eclairer(k){ if(k===nuit) return; nuit = k; monde.background.lerpColors(clair,sombre,1-(1-k)**2.4); monde.environmentIntensity = .95-.87*k; soleil.intensity = 1.5*(1-k); contre.intensity = 2.2*k; }

  // La lumiere dans la coque, et le petit rebond de tout l'objet : un geste les lance, ils retombent seuls
  const ESSENCE = new T.Color('#ffd9a0'), CHAUD = new T.Color('#ff9d2e'), eclat = { force:0, teinte:ESSENCE }, rebond = { x:0, v:0 }, regard = { x:0, y:0, vx:0, vy:0 };
  const choquer = (force,teinte) => { eclat.force = force; eclat.teinte = teinte; rebond.v += force*2.1; };
  function diffuser(t,dt){
    eclat.force *= exp(-dt*2.6); if(eclat.force<.003) eclat.force = 0;
    rebond.v += (-260*rebond.x-13*rebond.v)*dt; rebond.x += rebond.v*dt; if(abs(rebond.x)+abs(rebond.v)*.05<.0004) rebond.x = rebond.v = 0;
    const porte = guide?.ecran==='porte'?nuit*(.10+.05*coups+.02*sin(t*.0022)):0, l = LUEUR.value; l.copy(eclat.teinte).multiplyScalar(eclat.force);
    l.r += ESSENCE.r*effort*(.05+apport*.42); l.g += ESSENCE.g*effort*(.05+apport*.42); l.b += ESSENCE.b*effort*(.05+apport*.42); l.r += CHAUD.r*porte; l.g += CHAUD.g*porte; l.b += CHAUD.b*porte;
    regard.x += (regard.vx-regard.x)*(1-exp(-dt*5)); regard.y += (regard.vy-regard.y)*(1-exp(-dt*5));
  }

  /* Cadrage : l'objet tient dans l'espace que la page lui donne */
  let taille = '', vueMm = 150;
  function cadrer(){
    const W = zone.clientWidth, H = zone.clientHeight; if(!W||!H) return; const { haut, bas } = cadre(second.k,recul), k = Math.tan(camera.fov*PI/360)*2/H;      // k : millimetres par pixel, a un millimetre de distance
    const D = (HAUT-BAS)/(bas-haut)/k, milieu = (HAUT+BAS)/2, decale = round(H/2-(haut+bas)/2);
    camera.aspect = W/H; camera.position.set(0,milieu,D+9); camera.lookAt(0,milieu,0); camera.near = D-150; camera.far = D+200; 
    // Le recit peut s'approcher d'un point de l'objet : on agrandit une partie de l'image, sans changer la perspective
    const mmpx = k*camera.position.z; vueMm = mmpx*H; const base = { zoom:1, x:0, y:milieu, tx:.5, ty:(haut+bas)/2/H }, v = guide?guide.vue(base):base; v.zoom *= 1+.05*effort+rebond.x*.55; const ox = W/2+v.x/mmpx-v.tx*W/v.zoom, oy = H/2-(v.y-milieu)/mmpx-v.ty*H/v.zoom;
    camera.setViewOffset(W,H,ox,oy,W/v.zoom,H/v.zoom); const r = rendu.getPixelRatio(), dim = [W,H,r].join(); if(dim!==taille){ taille = dim; rendu.setSize(W,H,false); }
    plafond = milieu+(H/2-oy+30)*mmpx; 
  }

  // Les bulles de message, autour de lui (poseBulles, dans recit.js)
  const bulles = creerBulles(T); monde.add(bulles.objet); let gomme = null;
  const flotter = s => { const k = guide?.bulles||0; if(!k&&!bulles.objet.visible) return; bulles.placer(k,{ camera, W:zone.clientWidth, H:zone.clientHeight, s, gomme:k>1?gomme?.():null }); pivot.visible = k<1.5; corde.visible = corde.visible&&pivot.visible; };

  /* La famille, sur la page d'accueil */
  const famille = creerFamille({ rendu, nettete, lampe, modele, habiller:(o,nom)=>habiller(o,MF,tenue(nom)), teinte:nom=>COQUES[nom].coque, animerEcran:(rang,t,actif)=>{ ecran.peindre(cf,actif&&!calme?['marche','coeur','voix'][rang%3]:['marche','coeur','voix'][rang%3],actif&&!calme?t:9); dalleF.needsUpdate = true; }, environnement:monde.environment, rotation:monde.environmentRotation, fond, calme });

  /* Boo montre lui-meme le geste qu'on attend : le bouton s'allume et s'enfonce, ou tout l'objet s'agite. geste : tenir, toquer, secouer, presser ou rien */
  const demo = { geste:'', debut:0, coup:-1, agite:0, lueur:0, fort:1, tenu:false }, TOURS = { tenir:2.6, toquer:2.8, secouer:2.6, sonner:3.4, presser:1.7 };
  function montrerGeste(t){
    const g = demo.geste, bouton = touches[0], p = (t-demo.debut)/1000%(TOURS[g]||1), n = floor((t-demo.debut)/1000/(TOURS[g]||1)); if(n!==demo.tour){ demo.tour = n; demo.coup = -1; if(n>0) demo.fort = 1; }
    if(bouton!==demo.bouton){ const o = demo.bouton; if(o){ o.userData.enfonce = 0; if(o.material.userData.pret) o.material.emissiveIntensity = 0; } demo.bouton = bouton; }
    bouton.userData.enfonce = demo.tenu||g==='tenir'&&p>.7&&p<1.9||g==='presser'&&p>.6&&p<.95?1:0;
    if(g==='toquer'){ const c = p<.4?-1:p<.68?0:p<.96?1:2; if(c>demo.coup){ demo.coup = c; bouton.userData.v = -30; m.vz += (c%2?-.34:.34)*demo.fort; } }
    demo.agite = g==='secouer'&&p>0&&p<1.1?sin(p*27)*exp(-2.6*p)*.62*demo.fort:g==='sonner'?(p<.28||p>.42&&p<.7?sin(p*88)*.07:p>1.5&&p<2.6?sin((p-1.5)*27)*exp(-2.6*(p-1.5))*.62*demo.fort:0):0;      // sonner : il vibre deux fois, puis montre qu'on le secoue
    demo.lueur += ((demo.tenu?1:g&&g!=='secouer'&&g!=='sonner'?.34+.30*sin(p/TOURS[g]*2*PI-1.2):0)-demo.lueur)*.12; const mat = bouton.material; if(demo.lueur>.004||mat.emissiveIntensity){ if(!mat.userData.pret){ mat.userData.pret = true; mat.emissive.copy(mat.color); } mat.emissiveIntensity = demo.lueur>.004?demo.lueur*(.7+.5*nuit):0; }
  }

  /* Mouvement */
  const vouloirRecul = () => premiere.voulue||second.voulu&&second.attache.voulue?1:0;
  function avancer(t,dt){
    if(!calme) diffuser(t,dt);
    if(!m.tenu){
      if(guide) m.cible = guide.angle; else if(!calme&&!vitrine&&t>prochain){ if(prochain) m.cible += PI; prochain = t+(round(m.cible/PI)%2?4200:7500); }
      const [raideur,frein] = guide?[46,12]:[9,4.6]; m.vy += (-raideur*(m.y-m.cible)-frein*m.vy)*dt; m.y += m.vy*dt; m.vx += (-14*(m.x-(guide?guide.penche:.1))-6*m.vx)*dt; m.x += m.vx*dt;
    }
    m.vz += (-32*m.z-2.6*m.vz-m.vy*.35)*dt; m.z = borne(m.z+m.vz*dt,-.5,.5);
    const c = (t-m.choc)/1000, k = (calme||c>1.1?0:sin(c*34)*exp(-4.2*c))+demo.agite, s = calme?0:t/1000;
    const a = -ECART*second.k; tour.rotation.y = m.y-.44+.78*second.k+(calme?0:.17*sin(s*.62))+(guide?regard.x*.2:0); pivot.rotation.set(m.x*.55+.02*sin(s*.8)+(guide?regard.y*.07:0),0,m.z*.5+.018*sin(s*.95)+k*.13); if(effort>0||nuit!==(guide?.nuit||0)) veiller(); pivot.position.x = a+m.z*9+(calme?0:.7*sin(s*.7)); boo.rotation.y = k*.1; tendre(brins,pivot,a,s,k*1.6,attacher(premiere,boo,corde,dt,()=>{ m.vz -= 1.2; navigator.vibrate?.(25); })); accompagner(s,dt); flotter(s);
    if(vitrine){ const but = vouloirRecul(); if(recul!==but){ recul = calme||abs(but-recul)<.002?but:recul+(but-recul)*(1-exp(-dt*7)); cadrer(); } }
    if(!calme) montrerGeste(t);
    for(const o of touches){ const u = o.userData; u.v += (-420*(o.position.z-u.z+(u.enfonce||0)*.72)-30*u.v)*dt; o.position.z = max(o.position.z+u.v*dt,u.z-.8); }
    if(axe.userData.v){ axe.rotation.z -= axe.userData.v*dt; axe.userData.v *= exp(-3*dt); if(axe.userData.v<.05) axe.userData.v = 0; }
    animerEcran(t); ouvrir(guide?guide.ouvert:0); allumer(guide?.dos&&!calme?(t-guideDos)/22:1e3);
  }
  // Le navigateur a repris la carte graphique (memoire, page en arriere-plan) : three renvoie tout, il ne manque que les reflets. La page ne se recharge pas
  rendu.domElement.addEventListener('webglcontextlost',e=>e.preventDefault()); rendu.domElement.addEventListener('webglcontextrestored',()=>{ refleter(); famille.refleter(monde.environment); taille = ''; cadrer(); });
  let visible = true, cache = false; new IntersectionObserver(([e])=>{ visible = e.intersectionRatio>.004; },{ threshold:[0,.005,.02] }).observe(zone);      // un bord qui touche a peine ne compte pas : l'aimant pose la page juste a la limite
  let avant = 0, pair = false; const cadence = creerCadence(r=>{ nettete(r); cadrer(); },{ de:rendu.getPixelRatio(), plancher:min(rendu.getPixelRatio(),1.25) });
  let theatre = null;                  // les scenes de la page (theatre.js) : calculees avant Boo, avec le meme moteur
  const image3D = t => { requestAnimationFrame(image3D); const e = t-avant; avant = t;
    theatre?.animer(t,min(.05,e/1000),calme,!enMouvement?.(),e);
    if(famille.animer(min(.04,e/1000),enMouvement?.())||!visible||cache) cadence.oublier(); if(!visible||cache) return;
    if(!enMouvement?.()) cadence.passer(e);
    avancer(t,min(.04,e/1000)); rendu.shadowMap.autoUpdate = pair = !pair; rendu.render(monde,camera); rendu.shadowMap.autoUpdate = true; };      // les ombres une image sur deux : invisible, et un tiers de triangles en moins
  // Les programmes de la carte graphique se fabriquent sans bloquer la page, quand le navigateur le permet
  cadrer(); surEtape?.(.2); if(rendu.compileAsync) await Promise.race([rendu.compileAsync(monde,camera).catch(()=>{}),new Promise(f=>setTimeout(f,6000))]); surEtape?.(.4);
  new ResizeObserver(()=>{ cadrer(); rendu.render(monde,camera); }).observe(zone);
  const finirFamille = () => { while(famille.occupee) famille.animer(0); rendu.render(monde,camera); };
  // Un Boo de plus, pour les scenes : le meme objet, les memes matieres, avec son propre ecran
  const exemplaire = coque => { const p = image(ECRAN.px,ECRAN.py,()=>{}), c = p.getContext('2d'), d = texture(p), objet = modele.clone(); let quoi = piocher(), vu = -1; habiller(objet,{ ...M, verre:M.ecran(d) },tenue(coque)); objet.traverse(o=>{ if(o.name.startsWith('attache_')) o.visible = false; });
    return { objet, piocher(){ quoi = piocher(); vu = -1; return quoi.dit; }, peindre(nom,t,info){ if(t<vu||t-vu>.04){ vu = t; ecran.peindre(c,nom,max(0,t),info||quoi); d.needsUpdate = true; } },
      direct(f){ c.setTransform(1,0,0,1,0,0); c.globalAlpha = 1; f(c); d.needsUpdate = true; } }; };
  return { famille, finirFamille, exemplaire, fichier, cacher(oui){ cache = oui; }, theatre(t){ theatre = t; }, agir, attendre, quandMessage(f){ surMessage = f; }, T, m, M, P, monde, camera, rendu, avancer, soleil,
    // rang : 0 pour le premier Boo, 1 pour le deuxieme
    habiller(choix,rang=0){ if(!rang){ coque0 = choix.coque; if(vrai) vrai.boutons = COQUES[coque0].boutons; } habiller(rang?second.objet:boo,rang?M2:M,choix); (rang?second.corde:corde).material = M.robe(choix).corde; },
    // Le geste que Boo montre en attendant ; insister : on a voulu passer sans le faire, il recommence tout de suite, plus fort
    inviter(geste){ if(geste===demo.geste) return; demo.geste = geste; demo.debut = performance.now()+350; demo.fort = 1; }, insister(){ if(calme) return; demo.debut = performance.now(); demo.tour = 0; demo.coup = -1; demo.fort = 1.7; rebond.v += .7; },
    // On le secoue vraiment : il suit la main
    agiter(dx){ m.vz = borne(m.vz+dx*.02,-5,5); m.vy = borne(m.vy+dx*.03,-5,5); },
    balancer(rang=0){ if(calme) return; const b = rang?second:m; b.vz += .9; b.vy += 1.6; },
    // Un ou deux Boos dans la vitrine
    doubler(oui){ second.voulu = oui; },
    // Avec ou sans la corde, pour le premier ou le deuxieme Boo
    corder(oui,rang=0){ (rang?second.attache:premiere).voulue = oui; },
    // Suit le defilement de l'accueil : une pose du recit, ou rien sur le premier ecran. La molette tourne avec la page
    // Ou se trouve le chewing-gum de l'histoire, en pixels de la page : une fonction
    viserGomme(f){ gomme = f; },
    raconter(pose, cran=0){ if(!vitrine){ if(pose&&!guide){ const tours = round(m.y/(2*PI))*2*PI; m.y -= tours; m.cible -= tours; } else if(!pose&&guide){ deFace(); prochain = performance.now()+6000; } if(pose?.dos&&!guide?.dos) guideDos = performance.now()+350; guide = pose; zone.classList.toggle('recit',!!pose); if(performance.now()>tenuJusqu) jouer(pose?.ecran||'film'); veiller(); cadrer(); } axe.rotation.z -= cran; },
    exposer(oui){ vitrine = oui; second.k = oui&&second.voulu?1:0; second.v = 0; montrer(second.k>0); recul = oui?vouloirRecul():1; for(const [a,o,c] of [[premiere,boo,corde],[second.attache,second.objet,second.corde]]){ a.k = !oui||a.voulue?1:0; a.v = 0; lever(o,(1-a.k)*LEVEE,a.k>0); c.visible = a.k>0&&(a===premiere||second.k>0); } guide = null; tenuJusqu = 0; eclairer(0); zone.classList.remove('recit'); jouer('film'); m.vy = 0; if(oui){ m.y = calme?0:-2.4; m.vz = calme?0:1.4; versVue(0,0); } else deFace(); prochain = performance.now()+6000; cadrer(); rendu.render(monde,camera); },
    // Les millimetres que montre l'ecran de haut en bas, sans agrandir
    hauteurVue:()=>vueMm,
    nuit:()=>nuit, nuitBouge:()=>nuit!==(guide?.nuit||0)||effort>0||rebond.x!==0||rebond.v!==0,
    // Rester appuye : donne va de 0 a 1, appuie dit si le doigt est pose
    // Une fois tout donne, la lumiere revient lentement, avec l'onde
    absorber(donne,appuie,dt=.016){ demo.tenu = appuie&&donne<1; if(donne>=1&&apport<1){ if(!calme) m.vz += 1.1, choquer(1.5,ESSENCE); navigator.vibrate?.([40,60,90]); } apport = donne; effort += ((appuie?.4+donne*.6:0)-effort)*(1-exp(-dt*(donne>=1?3.4:11))); if(effort<.01) effort = 0; },
    // Il se tourne un peu vers la souris ou le doigt, de -1 a 1
    regarder(x,y){ regard.vx = x; regard.vy = y; },
    // Toquer a la porte ; au troisieme coup, elle s'ouvre
    toquer(n){ const t = performance.now(); coups = n; if(!n) return; coup = t; touches[0].userData.v = -34; m.vz += n%2?.45:-.45; navigator.vibrate?.(25); if(!calme) choquer(n<3?.45:1.6,CHAUD); if(n>=3) jouer('revelation',t,1600); },
    // Depuis combien de secondes la porte s'est ouverte, ou -1
    surprise:()=>scene==='revelation'?(performance.now()-debut)/1000:-1,
    reperes, ouverture:()=>ouvert,
    // Le milieu de son ecran, dans la page
    ouEcran(){ repere.set(0,8,9); boo.localToWorld(repere).project(camera); return [(repere.x+1)/2*zone.clientWidth,(1-repere.y)/2*zone.clientHeight]; },
    // Dessine une fois ce qui n'apparait que plus loin, pour que la carte graphique l'ait deja
    preparer(){ bulles.montrer(true); rendu.render(monde,camera); bulles.montrer(false); montrer(true); for(const k of [1,0]){ ouvrir(k); rendu.render(monde,camera); montrer(false); } },
    voir:i=>versVue(m.y,i),
    demarrer(){ requestAnimationFrame(t=>{ avant = t; prochain = t+6000; if(!calme) m.y = -PI*1.1; image3D(t); }); } };
}

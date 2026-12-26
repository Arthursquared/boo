// Le bowling : une petite boucle sans coupure. Une personne lance, fait un strike, prend la boule suivante ; les autres, assis, s'enflamment.
//   const b = await creer({ T, charger, personnages });   charger(nom) rend un ArrayBuffer deja decompresse, personnages = le resultat de chargerPersonnages()
//   b.cadrer(largeur, hauteur);  a chaque image : b.animer(t, dt); rendu.render(b.scene, b.camera)
// La scene porte ses propres tons (AgX, comme les decors) : le moteur garde les siens, il lui suffit d'une exposition de b.exposition et des ombres activees.
//   b.toucher(x, y)  de -1 a 1 : un ami touche saute de joie ; ailleurs, tous acclament. b.viser(x, y) dit s'il y a quelqu'un sous la souris.
// La scene avance avec dt, jamais avec t : si l'ordinateur bafouille, l'action ralentit au lieu de sauter. t ne sert qu'a la premiere image ; b.caler() pour repartir d'un autre t.
// Les pieds commandent : chaque pied pose tient sa place au sol, et la jambe suit (marcherSur). Pour changer une marche ou une danse, changer la liste des pas (PAS).
// Pour rester legere : l'ombre et le reflet, flous tous les deux, se contentent de « doublures » (quilles et corps simplifies, voir doubler). A l'image, on voit les vrais.
// La scene ne touche ni a la page, ni au doigt, ni au defilement.
// Reperes : x a droite, y en haut, z vers nous. Les quilles sont en z = 0, les joueurs arrivent du fond (z = -11). Un personnage mesure 3,1.
// La salle, la lumiere douce et la chute des quilles viennent de bowling.txt, fabrique par sources/.
const { sin, cos, abs, min, max, PI, exp, hypot, atan2 } = Math;
const borne = (v,a=0,b=1) => min(max(v,a),b), doux = (a,b,x) => { const k = borne((x-a)/(b-a)); return k*k*(3-2*k); }, entre = (a,b,k) => a+(b-a)*k;
const E = .482, OEIL = 2.4, RECUL = 7;                              // echelle des personnages ; la camera, de face, a hauteur des yeux
const BOULE = .33, PLATEAU = [-1.95,.83], PLACES = [-8.85,-9.52,-10.19], CAPOT = [.5,-10.7];  // rayon d'une boule ; ou elles attendent ; ou elles sont cachees dans le meuble (y, z)
const MATIERES = { piste:{ rug:.2, poli:1 }, approche:{ rug:.26, poli:.8 }, moquette:{ rug:.95 }, mur:{ rug:.9 }, lambris:{ rug:.7 }, plafond:{ rug:.75 },
  blanc:{ coul:'#F1EEE6', rug:.36 }, sombre:{ coul:'#3A3431', rug:.5 }, rigole:{ coul:'#4A3A30', rug:.45 }, filet:{ coul:'#E2B84A', rug:.42 }, metal:{ coul:'#8E8A84', rug:.4 } };
const souffler = () => new Promise(f=>setTimeout(f,30));             // la scene se fabrique par morceaux : la page reste fluide pendant ce temps
// Quatre boules : une en jeu, trois qui font la queue. La deuxieme rouge attend deja quand la premiere part
const COULEURS = ['#C22A20','#C22A20','#3A5F9E','#E3B02F'];
// Le premier lance ; les autres ont leur siege (x, z) et regardent vers lui. debout : ce qu'il fait debout quand il s'enflamme, sinon il applaudit assis
// Qui lance : la personne chargee en plus des quatre du site, s'il y en a une ; sinon « chignon »
const HABITUES = ['chignon','afro','frange','boucles'];
const JOUEURS = [ {}, { nom:'boucles', x:-5.39, z:-14.05, dos:.22 }, { nom:'frange', x:5.29, z:-14.05, dos:-.24, debout:'saute' }, { nom:'afro', x:-3.41, z:-13.55, dos:.20, debout:'applaudit' } ];
// La boucle, en secondes. Elle finit exactement comme elle commence
const TOUR = 10.65, M = { elan:.35, lache:2.2, reaction:3.3, saute:3.42, danse:4.72, fete:5.9, quilles:6.3, range:6.42, prise:7.85, avance:8.2, repart:8.55, rentre:8.65, place:10.15 };
const SAUT = .65, TEMPS = .29;                                        // la duree d'un saut ; celle d'un temps de danse, donc d'un pas

function lire(T, tampon){
  const n = new DataView(tampon).getUint32(0,true), e = JSON.parse(new TextDecoder().decode(new Uint8Array(tampon,4,n))), d = 4+n, lots = {};
  for(const [nom,l] of Object.entries(e.lots)){
    const s = l.s, p = new Uint16Array(tampon,d+l.pos,s*3), u = new Uint16Array(tampon,d+l.uv,s*2), P = new Float32Array(s*3), U = new Float32Array(s*2), g = lots[nom] = new T.BufferGeometry;
    for(let i=0;i<s*3;i++) P[i] = l.a[i%3]+p[i]/65535*(l.b[i%3]-l.a[i%3]); for(let i=0;i<s*2;i++) U[i] = l.ua[i%2]+u[i]/65535*(l.ub[i%2]-l.ua[i%2]);
    g.setAttribute('position',new T.BufferAttribute(P,3)); g.setAttribute('normal',new T.BufferAttribute(new Int8Array(tampon,d+l.nor,s*3),3,true)); g.setAttribute('uv',new T.BufferAttribute(U,2)); g.setAttribute('uv1',new T.BufferAttribute(new Uint16Array(tampon,d+l.lm,s*2),2,true)); g.setIndex(new T.BufferAttribute(new Uint16Array(tampon,d+l.tri,l.t*3),1));
  }
  const image = async (nom,pave) => { const [o,t] = e.images[nom], x = new T.Texture(await createImageBitmap(new Blob([new Uint8Array(tampon,d+o,t)],{ type:'image/webp' }),{ colorSpaceConversion:'none' })); x.flipY = false; x.colorSpace = T.SRGBColorSpace; if(pave) x.wrapS = x.wrapT = T.RepeatWrapping; x.anisotropy = 8; x.needsUpdate = true; return x; };
  const chutes = Object.fromEntries(Object.entries(e.chutes).map(([nom,[o,images]])=>[nom,{ images, v:new Int16Array(tampon,d+o,images*77) }]));
  return { ...e, lots, image, chutes };
}

export async function creer({ T, charger, personnages }){
  const salle = lire(T,await charger('bowling')), scene = new T.Scene, camera = new T.PerspectiveCamera(30,1,.5,60), joueurs = [], petit = innerWidth<700, doublures = [], visages = [];
  camera.position.set(0,OEIL,RECUL);

  /* ---------- La lumiere : le soleil entre par des fenetres hors champ. Le bord de la grande ombre est calcule, pas dessine ---------- */
  const [sx,sy,sz] = salle.soleil, soleil = new T.DirectionalLight(new T.Color().setRGB(1,.95,.86),5.2); soleil.position.set(sx*24-.5,sz*24,-sy*24-5); soleil.target.position.set(-.5,0,-5);
  soleil.castShadow = true; Object.assign(soleil.shadow.camera,{ left:-11, right:11, top:8.5, bottom:-6.5, near:2, far:50 }); soleil.shadow.mapSize.set(petit?1280:2048,petit?960:1536); soleil.shadow.normalBias = .06; soleil.shadow.bias = -.0012; soleil.shadow.radius = 3; scene.add(soleil,soleil.target);
  const ambiance = new T.HemisphereLight('#c9d3df','#c79f74',1.75); scene.add(ambiance);
  const vueMonde = { value:camera.matrixWorld }, jours = { value:salle.jours.map(j=>new T.Vector4(...j)) }, vers = { value:new T.Vector3(sx,sy,sz) };
  const JOUR = `uniform mat4 vueMonde; uniform vec4 jours[${salle.jours.length}]; uniform vec3 vers;
    float jour(vec3 v){ vec3 m=(vueMonde*vec4(v,1.)).xyz; vec3 p=vec3(m.x,-m.z,m.y); vec2 q=p.xy-vers.xy*(p.z/vers.z); float f=max(.03,.0135*(13.-p.z)/vers.z), k=0.; for(int i=0;i<${salle.jours.length};i++){ vec2 e=jours[i].zw-abs(q-jours[i].xy); k+=smoothstep(-f,f,e.x)*smoothstep(-f,f,e.y); } return min(k,1.); }`;
  // Le contraste « Medium High » des decors, ajoute avant AgX
  const CONTRASTE = '{ float l=max(dot(outgoingLight,vec3(.2126,.7152,.0722)),1e-4); outgoingLight=max(mix(vec3(l),outgoingLight,1.08),0.)*pow(l/.2,.16); }';
  // Toute matiere de la scene passe ici : elle recoit la grande ombre, et la salle sa lumiere cuite a la place de l'ambiance
  const eclairer = (m,{ cuite=false, plus=null, cle='' }={}) => { const avant = m.onBeforeCompile; m.onBeforeCompile = (s,r) => { avant?.call(m,s,r); Object.assign(s.uniforms,{ vueMonde, jours, vers });
      s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\n'+JOUR).replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=jour(-vViewPosition);')+(cuite?'\nirradiance=vec3(0.);':'')); plus?.(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',(cle==='gens'?CONTRASTE.replace('.16);','.05);'):CONTRASTE)+'\n#include <opaque_fragment>').replace('#include <tonemapping_fragment>','#ifdef TONE_MAPPING\ngl_FragColor.rgb=AgXToneMapping(gl_FragColor.rgb);\n#endif'); }; m.customProgramCacheKey = () => 'bowling'+cuite+cle; return m; };

  /* ---------- Le parquet verni : la salle s'y reflete, floue ---------- */
  const reflet = new T.WebGLRenderTarget(512,512,{ type:T.HalfFloatType, generateMipmaps:true, minFilter:T.LinearMipmapLinearFilter, samples:0 }), miroir = new T.PerspectiveCamera, versReflet = new T.Matrix4, ras = new T.Vector4, monde = new T.Matrix4, caches = []; let refletFait = -1, image = 0;
  const refleter = (rendu,sc,cam) => { if(refletFait===image||rendu.getRenderTarget()===reflet) return; refletFait = image;
    miroir.projectionMatrix.copy(cam.projectionMatrix); miroir.matrixAutoUpdate = false; miroir.matrixWorldAutoUpdate = false; const s = new T.Matrix4().makeScale(1,-1,1); miroir.matrixWorld.copy(s).multiply(cam.matrixWorld).multiply(s); miroir.matrixWorldInverse.copy(miroir.matrixWorld).invert();
    miroir.projectionMatrixInverse.copy(miroir.projectionMatrix).invert(); versReflet.set(.5,0,0,.5, 0,-.5,0,.5, 0,0,.5,.5, 0,0,0,1);
    // Rien de ce qui passe sous le parquet ne s'y reflete : le plan proche du miroir est couche sur le sol (sinon une quille tombee dans la fosse y laisse un voile blanc)
    const e = miroir.projectionMatrix.elements, c = ras.set(0,1,0,-.004).applyMatrix4(monde.copy(miroir.matrixWorld).transpose()), k = 2/(c.x*(Math.sign(c.x)+e[8])/e[0]+c.y*(Math.sign(c.y)+e[9])/e[5]-c.z+c.w*(1+e[10])/e[14]); e[2] = c.x*k; e[6] = c.y*k; e[10] = c.z*k+1; e[14] = c.w*k;
    const cible = rendu.getRenderTarget(), ombres = rendu.shadowMap.autoUpdate, vues = caches.map(o=>o.visible); caches.forEach(o=>o.visible = false); const yeux = visages.map(o=>o.visible); visages.forEach(o=>o.visible = false); doublures.forEach(d=>{ d.vrai.visible = false; d.faux.material = d.vrai.material; }); rendu.shadowMap.autoUpdate = false; vueMonde.value = miroir.matrixWorld;
    rendu.setRenderTarget(reflet); rendu.clear(); rendu.render(sc,miroir); rendu.setRenderTarget(cible); vueMonde.value = cam.matrixWorld; rendu.shadowMap.autoUpdate = ombres; caches.forEach((o,i)=>o.visible = vues[i]); visages.forEach((o,i)=>o.visible = yeux[i]); doublures.forEach(d=>{ d.vrai.visible = true; d.faux.material = absent; }); };
  // La doublure prend l'ombre et le reflet du vrai. A l'image elle est la, mais aucun de ses points ne se dessine
  const absent = new T.MeshBasicMaterial({ colorWrite:false, depthWrite:false, depthFunc:T.NeverDepth }), doubler = (vrai,faux) => { faux.material = absent; faux.castShadow = true; faux.receiveShadow = true; vrai.castShadow = false; faux.frustumCulled = false; vrai.parent.add(faux); doublures.push({ vrai, faux }); return faux; };
  const verni = poli => s => { Object.assign(s.uniforms,{ reflet:{ value:reflet.texture }, taille:tailleImage }); s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D reflet; uniform vec2 taille;')
      .replace('#include <opaque_fragment>',`{ vec2 u=gl_FragCoord.xy/taille; float nv=max(dot(normal,normalize(vViewPosition)),0.), f=.035+.965*pow(1.-nv,5.); vec3 r=vec3(0.); float w=0.; 
        for(int i=-2;i<=2;i++){ float p=exp(-float(i*i)*.35); r+=p*textureLod(reflet,u+vec2(0.,float(i)*.011),2.6).rgb; w+=p; } outgoingLight+=r/w*f*${(poli*.62).toFixed(2)}; }\n#include <opaque_fragment>`); };
  const tailleImage = { value:new T.Vector2(1,1) };

  const [lumiere,...cartes] = await Promise.all([salle.image('lumiere'),...['piste','approche','moquette','mur','lambris','plafond'].map(n=>salle.image(n,true))]); lumiere.channel = 1;
  const carte = Object.fromEntries(['piste','approche','moquette','mur','lambris','plafond'].map((n,i)=>[n,cartes[i]]));
  for(const [nom,g] of Object.entries(salle.lots)){
    const [sorte,loin] = nom.split('_'), q = MATIERES[sorte], m = new T.MeshStandardMaterial({ color:q.coul||'#fff', map:carte[sorte]||null, roughness:q.rug, lightMap:lumiere, lightMapIntensity:PI*salle.lumiere });
    eclairer(m,{ cuite:true, plus:q.poli?verni(q.poli):null, cle:q.poli?'verni'+q.poli:'' }); const o = new T.Mesh(g,m); o.receiveShadow = !loin; o.castShadow = ['blanc','sombre'].includes(sorte); scene.add(o);
    if(q.poli){ o.onBeforeRender = (r,s,c) => refleter(r,s,c); caches.push(o); } if(['rigole','filet','metal','moquette'].includes(sorte)) caches.push(o);
  }

  await souffler();
  /* ---------- Les quilles ---------- */
  const profil = [[0,0],[.095,0],[.112,.03],[.142,.14],[.156,.26],[.150,.36],[.136,.42],[.122,.48],[.100,.54],[.082,.60],[.070,.645],[.0655,.665],[.063,.69],[.0625,.715],[.064,.74],[.074,.82],[.082,.87],[.078,.92],[.054,.965],[.022,.985],[0,.988]];
  const courbe = new T.SplineCurve(profil.slice(1,-1).map(([r,y])=>new T.Vector2(r,y))).getPoints(240), b = new T.Color('#F4F1EA'), r = new T.Color('#C8372D'), RAIES = [[.648,.676],[.704,.73]];
  // hauteurs : la ou l'on coupe la quille ; tours : le nombre de cotes. Chaque bord de raie a ses deux anneaux, pour rester net
  const tourner = (hauteurs,tours) => { const pts = hauteurs.map(y=>{ const i = max(1,courbe.findIndex(p=>p.y>=y)), a = courbe[i-1], z = courbe[i]||courbe.at(-1), k = borne((y-a.y)/(z.y-a.y||1)); return new T.Vector2(entre(a.x,z.x,k),y); }), g = new T.LatheGeometry([new T.Vector2(0,0),...pts,new T.Vector2(.022,.985),new T.Vector2(0,.988)],tours), P = g.attributes.position, tons = new Float32Array(P.count*3);
    for(let i=0;i<P.count;i++){ const y = P.getY(i), c = RAIES.some(([u,v])=>y>u&&y<v)?r:b, o = .55+.45*doux(0,.22,y); tons.set([c.r*o,c.g*o,c.b*o],i*3); } g.setAttribute('color',new T.BufferAttribute(tons,3)); return g.translate(0,-.42,0); };
  const gQ = tourner([.002,.03,.08,.14,.2,.26,.33,.40,.47,.54,.60,.6475,.6485,.6755,.6765,.7035,.7045,.7295,.7305,.78,.83,.87,.91,.945,.968],petit?16:20), gQ2 = tourner([.002,.14,.27,.42,.56,.648,.74,.87,.95],8);
  const PISTES = [-1,1,-2,2,-3], quilles = new T.InstancedMesh(gQ,eclairer(new T.MeshPhysicalMaterial({ vertexColors:true, roughness:.3, clearcoat:.4, clearcoatRoughness:.2 }),{ cle:'quille' }),60); quilles.castShadow = quilles.receiveShadow = true; quilles.frustumCulled = false; scene.add(quilles); const quilles2 = doubler(quilles,new T.InstancedMesh(gQ2,absent,60)); quilles2.instanceMatrix = quilles.instanceMatrix;
  const place = k => { const l = k<1?0:k<3?1:k<6?2:3, i = k-l*(l+1)/2; return [(i-l/2)*.74,-(1.92-l*.64)]; }, un = new T.Vector3(1,1,1), m4 = new T.Matrix4, m5 = new T.Matrix4, v3 = new T.Vector3, q4 = new T.Quaternion, q5 = new T.Quaternion;
  // L'ombre de contact, sous chaque chose posee
  const rond = document.createElement('canvas'); rond.width = rond.height = 64; { const c = rond.getContext('2d'), g = c.createRadialGradient(32,32,2,32,32,32); g.addColorStop(0,'rgba(40,20,8,.75)'); g.addColorStop(.45,'rgba(40,20,8,.32)'); g.addColorStop(1,'rgba(40,20,8,0)'); c.fillStyle = g; c.fillRect(0,0,64,64); }
  const taches = new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),new T.MeshBasicMaterial({ map:new T.CanvasTexture(rond), transparent:true, depthWrite:false }),60+COULEURS.length+JOUEURS.length); taches.frustumCulled = false; taches.renderOrder = 1; scene.add(taches); caches.push(taches);
  const tacher = (i,x,z,l,y=.006) => taches.setMatrixAt(i,m4.makeScale(max(l,1e-4),1,max(l,1e-4)).setPosition(x,y,z));
  PISTES.forEach((p,j)=>{ for(let k=0;k<10;k++){ const [x,z] = place(k); quilles.setMatrixAt(10+j*10+k,m4.makeRotationY(k*1.7+j).setPosition(x+p*3.9,.42,z)); tacher(10+j*10+k,x+p*3.9,z,.46); } });

  /* ---------- Les boules ---------- */
  const gB = new T.SphereGeometry(BOULE,petit?24:30,petit?16:20), boules = COULEURS.map(c=>{ const o = new T.Mesh(gB,eclairer(new T.MeshPhysicalMaterial({ color:c, roughness:.22, clearcoat:.8, clearcoatRoughness:.12 }),{ cle:'boule' })); o.castShadow = o.receiveShadow = true;
    for(const [a,h] of [[0,.30],[.30,.12],[-.30,.12]]){ const t = new T.Mesh(new T.CircleGeometry(.042,14),new T.MeshBasicMaterial({ color:'#1d1512' })); t.position.set(sin(a)*BOULE*1.004,sin(h)*BOULE,0); t.position.z = Math.sqrt(max(0,(BOULE*1.004)**2-t.position.x**2-t.position.y**2)); t.lookAt(t.position.clone().multiplyScalar(2)); o.add(t); } scene.add(o); return o; });

  await souffler();
  /* ---------- Les joueurs ---------- */
  const siege = .88, vus = new Map;
  JOUEURS.forEach((j,i)=>{ const quoi = j.nom||personnages.noms.find(n=>!HABITUES.includes(n))||'chignon', p = personnages.creer(quoi,null,petit), g = new T.Group; p.objet.scale.setScalar(E); g.add(p.objet); scene.add(g);
    p.objet.traverse(o=>{ if(!o.isMesh) return; if(!vus.has(o.material)){ const m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; vus.set(o.material,eclairer(m,{ cle:'gens' })); } o.material = vus.get(o.material); });
    joueurs.push({ ...j, quoi, rang:i, p, g, hanche:p.os.hanches.position.y*E, bassin:p.os.hanches.position.y, leve:0, cap:0, cou:0, tangage:0, joie:-9 }); });
  // Les doublures des joueurs : le meme squelette, un corps trois fois plus simple ; leur visage ne se voit pas dans le reflet
  const vraiCorps = o => { let c; o.traverse(m=>{ if(m.isSkinnedMesh) c = m; }); return c; };
  for(const j of joueurs){ const c = j.corps = vraiCorps(j.p.objet); j.p.objet.traverse(o=>{ if(o.isMesh&&o!==c) visages.push(o); }); if(!petit){ const f = new T.SkinnedMesh(vraiCorps(personnages.creer(j.quoi,null,true).objet).geometry,absent); doubler(c,f); f.bind(c.skeleton,c.bindMatrix); } }
  // Le repere d'un segment de jambe au repos : le long de l'os, et vers l'avant
  function base(r,le,sortie){ return sortie.makeBasis(r,le,new T.Vector3().crossVectors(r,le)); }
  function repere(os){ const le = os.clone().normalize(), av = new T.Vector3(0,0,1).addScaledVector(le,-le.z).normalize(); return new T.Quaternion().setFromRotationMatrix(base(new T.Vector3().crossVectors(le,av),le,new T.Matrix4)).invert(); }
  // Les points extremes des pieds et des bas de pantalon, dans le repere de leur os : de quoi savoir a chaque image si quelqu'un s'enfonce dans le sol
  const SENS = []; for(let x=-1;x<2;x++) for(let y=-1;y<2;y++) for(let z=-1;z<2;z++) if(x||y||z) SENS.push(new T.Vector3(x,y,z));
  for(const j of joueurs){ const corps = j.corps; const { position:P, skinIndex:I, skinWeight:W } = corps.geometry.attributes; j.semelles = [];
    for(const nom of ['piedG','piedD','tibiaG','tibiaD']){ const n = corps.skeleton.bones.indexOf(j.p.os[nom]), loin = SENS.map(()=>-1e9), pts = SENS.map(()=>new T.Vector3), v = new T.Vector3;
      for(let i=0;i<P.count;i++){ let w = 0; for(let k=0;k<4;k++) if(I.getComponent(i,k)===n) w += W.getComponent(i,k); if(w<.6) continue; v.fromBufferAttribute(P,i).applyMatrix4(corps.skeleton.boneInverses[n]); SENS.forEach((d,k)=>{ const q = v.dot(d); if(q>loin[k]) loin[k] = q, pts[k].copy(v); }); }
      j.semelles.push({ os:j.p.os[nom], pts:pts.filter((_,k)=>loin[k]>-1e9) }); }
    j.jambes = ['G','D'].map((c,i)=>{ const { cuisse, tibia, pied } = { cuisse:j.p.os['cuisse'+c], tibia:j.p.os['tibia'+c], pied:j.p.os['pied'+c] }, pts = j.semelles[i].pts, y = min(...pts.map(v=>v.y)), z0 = min(...pts.map(v=>v.z)), z1 = max(...pts.map(v=>v.z));
      return { cuisse, tibia, pied, pts, a:tibia.position.length()*E, b:pied.position.length()*E, haut:repere(tibia.position), bas:repere(pied.position), talon:new T.Vector3(0,y,z0), pointe:new T.Vector3(0,y,entre(z0,z1,.72)) }; }); }
  const pas = new T.Vector3;
  const solEn = z => z<-12.4?.02:0;                                     // la moquette est un peu plus haute que le parquet
  // Les jambes suivent les pieds, jamais l'inverse. Un pied : { x, z, cap, haut, pointe } ; haut : au-dessus du sol ; pointe : positif, le talon se leve, negatif, il tape du talon.
  // La semelle est posee au millimetre, le bassin descend si une jambe est trop courte. poids : 0, la jambe reste comme elle est (assis) ; 1, le pied est exactement a sa place
  const Y = new T.Vector3(0,1,0), X = new T.Vector3(1,0,0), hanche = new T.Vector3, cheville = new T.Vector3, vers2 = new T.Vector3, avant2 = new T.Vector3, cote = new T.Vector3, os2 = new T.Vector3, qPied = new T.Quaternion, qBassin = new T.Quaternion, qHaut = new T.Quaternion, qBas = new T.Quaternion, qx = new T.Quaternion, mB = new T.Matrix4, buts = [0,1].map(()=>({ v:new T.Vector3, q:new T.Quaternion }));
  function marcherSur(j,pieds,poids = 1){ const bassin = j.p.os.hanches; j.g.updateMatrixWorld(true); let trop = 0;
    j.jambes.forEach((l,i)=>{ const p = pieds[i], but = buts[i], pivot = p.pointe>0?l.pointe:l.talon; but.q.setFromAxisAngle(Y,p.cap); cheville.copy(pivot).applyQuaternion(qx.setFromAxisAngle(X,p.pointe)); vers2.copy(pivot).sub(cheville).setY(0).applyQuaternion(but.q); but.q.multiply(qx); but.v.set(p.x+vers2.x*E,0,p.z+vers2.z*E);
      if(poids<1){ l.pied.getWorldPosition(cheville); l.pied.getWorldQuaternion(qPied); but.q.slerpQuaternions(qPied,but.q.clone(),poids); but.v.x = entre(cheville.x,but.v.x,poids); but.v.z = entre(cheville.z,but.v.z,poids); }
      let bas = 1e9; for(const v of l.pts) bas = min(bas,pas.copy(v).applyQuaternion(but.q).y); const pose = solEn(but.v.z)-bas*E; but.v.y = poids<1?max(pose,entre(cheville.y,pose+p.haut,poids)):pose+p.haut;
      l.cuisse.getWorldPosition(hanche); const plat = hypot(hanche.x-but.v.x,hanche.z-but.v.z), long = (l.a+l.b)*.998; trop = max(trop,hanche.y-but.v.y-Math.sqrt(max(0,long*long-plat*plat))); });
    if(trop>0){ bassin.position.y -= trop/E; bassin.updateMatrixWorld(true); } bassin.getWorldQuaternion(qBassin).invert();
    j.jambes.forEach((l,i)=>{ const but = buts[i]; l.cuisse.getWorldPosition(hanche); vers2.copy(but.v).sub(hanche); const d = borne(vers2.length(),abs(l.a-l.b)+.01,(l.a+l.b)*.9995); vers2.normalize(); const c = j.cap+tour_(pieds[i].cap-j.cap)*.5;
      avant2.set(sin(c),.0,cos(c)); avant2.addScaledVector(vers2,-avant2.dot(vers2)).normalize(); cote.crossVectors(vers2,avant2); const ca = borne((l.a*l.a+d*d-l.b*l.b)/(2*l.a*d),-1,1), sa = Math.sqrt(1-ca*ca);
      os2.copy(vers2).multiplyScalar(ca).addScaledVector(avant2,sa); qHaut.setFromRotationMatrix(base(cote,os2,mB)).multiply(l.haut); os2.multiplyScalar(-l.a).addScaledVector(vers2,d).normalize(); qBas.setFromRotationMatrix(base(cote,os2,mB)).multiply(l.bas);
      l.cuisse.quaternion.copy(qBassin).multiply(qHaut); l.tibia.quaternion.copy(qHaut).invert().multiply(qBas); l.pied.quaternion.copy(qBas).invert().multiply(but.q); }); poser(j); }
  // Derniere securite : si un bas de pantalon s'enfonce encore, on remonte tout le monde d'un cheveu
  function poser(j){ j.g.updateMatrixWorld(true); let creux = 0; for(const { os, pts } of j.semelles) for(const v of pts){ pas.copy(v).applyMatrix4(os.matrixWorld); creux = max(creux,solEn(pas.z)-pas.y); } j.g.position.y += creux; }
  const [lanceur,...amis] = joueurs;

  /* ---------- La partie ---------- */
  const tour_ = a => ((a+PI)%(2*PI)+2*PI)%(2*PI)-PI;                    // un angle entre -PI et PI
  const c = salle.chutes.strike, lirePose = (f,i,pos,rot) => { f = borne(f,0,c.images-1); const a = Math.floor(f), b = min(a+1,c.images-1), k = f-a, A = (a*11+i)*7, B = (b*11+i)*7, v = c.v; pos.set(entre(v[A],v[B],k),entre(v[A+1],v[B+1],k),entre(v[A+2],v[B+2],k)).multiplyScalar(30/32767); rot.set(v[A+3],v[A+4],v[A+5],v[A+6]).normalize(); q5.set(v[B+3],v[B+4],v[B+5],v[B+6]).normalize(); rot.slerp(q5,k); };
  // La boule au sol, avant la chute calculee : on prolonge sa ligne vers l'arriere
  const DEPART = -11.4, LACHE = -8.55, SOL = -7.3;                     // debut de l'elan, pied d'appui au lacher, ou la boule touche la piste
  const p0 = new T.Vector3, p1 = new T.Vector3; lirePose(0,0,p0,q4); lirePose(8,0,p1,q4); const vx = (p1.x-p0.x)*30/8, vz = (p1.z-p0.z)*30/8, xLache = p0.x-vx*(p0.z-SOL)/vz;
  const DROITE = new T.Vector3(1,0,0), qB = new T.Quaternion, auSol = new T.Quaternion, enMain = new T.Quaternion; lirePose(0,0,p0,auSol); enMain.setFromAxisAngle(DROITE,(SOL-p0.z)/BOULE).multiply(auSol);
  const tSol = M.lache+.24, tChute = tSol+(p0.z-SOL)/vz, tImpact = tChute+.2;
  const PISTE_X = xLache+.5, RATELIER = [PLATEAU[0]+1.05,-8.95], ECART = .36*E;        // il tient la boule de la main droite, a gauche de l'image ; ou il se met pour la reprendre
  const main = (j,cote,v) => { const o = j.p.os['main'+cote]; o.updateWorldMatrix(true,false); return v.set(0,-.30,.0).applyMatrix4(o.matrixWorld); }, mG = new T.Vector3, mD = new T.Vector3, tenue = new T.Vector3, cible = new T.Vector3, posB = new T.Vector3, depuis = new T.Vector3;

  const elan = u => { const k = borne((u-M.elan)/(M.lache-M.elan-.05)); return k*k*(1.6-.6*k); };
  /* ---------- Les pas. Un pied pose ne bouge plus tant qu'il n'est pas leve ---------- */
  const marcheA = u => doux(M.range+.25,M.prise-.1,u), marcheB = u => doux(M.repart+.25,M.place,u);
  // Ou est celui qui lance, et ou il va
  const chemin = u => { if(u<M.range) return [PISTE_X,entre(DEPART,LACHE,elan(u)),0]; if(u<M.repart){ const k = marcheA(u); return [entre(PISTE_X,RATELIER[0],k),entre(LACHE,RATELIER[1],k),-PI/2]; }
    const k = marcheB(u); return [entre(RATELIER[0],PISTE_X,k),entre(RATELIER[1],DEPART,k),k<.82?atan2(PISTE_X-RATELIER[0],DEPART-RATELIER[1]):0]; };
  // Un pas : le pied c (0 gauche, 1 droite) quitte le sol a t0, se pose a t1. dx, dz : a cote de sa place ; pointe : pose sur la pointe ; saut : c'est un saut qui le porte
  const PAS = [[],[]], pasVers = (c,t0,t1,u,{ dx=0, dz=0, haut=.085, pointe=0, ...reste } = {}) => { const [x,z,cap] = chemin(u), d = (c?1:-1)*ECART+dx; PAS[c].push({ t0, t1, x:x+d*cos(cap)+dz*sin(cap), z:z-d*sin(cap)+dz*cos(cap), cap, haut, pointe, ...reste }); };
  const marche = (t0,t1,n,c) => { const d = (t1-t0)/n; for(let i=0;i<n;i++) pasVers((c+i)%2,t0+i*d,t0+(i+1)*d,i>n-3?t1:t0+(i+1.5)*d); };
  for(const c of [0,1]) pasVers(c,-9,-8,0);
  pasVers(0,.46,.86,1.0); pasVers(1,.88,1.24,1.4); pasVers(0,1.26,1.56,1.72); pasVers(1,1.6,2.0,3,{ dz:.05 }); pasVers(1,2.0,2.45,3,{ dz:.27, haut:0, glisse:true });   // l'elan : trois pas, puis la glissade, la seule fois ou un pied glisse
  pasVers(0,1.82,2.3,3,{ dx:.27, dz:-.78, haut:.10, enLair:.13, pointe:.95 }); pasVers(0,2.78,3.12,3); pasVers(1,3.14,3.4,3);
  { const danse = [[0,-.24,0],[1,-.17,.6],[1,.24,0],[0,.17,.6],[0,-.24,0],[1,-.17,.6]]; danse.forEach(([c,dx,pointe],i)=>pasVers(c,M.danse+i*TEMPS,M.danse+(i+.72)*TEMPS,3,{ dx, pointe, haut:pointe?.08:.13 })); }
  marche(M.range+.06,M.prise-.05,6,0); pasVers(1,M.prise+.02,M.prise+.24,M.prise+.2,{ dz:-.24, haut:.06, enLair:.10, pointe:.95 }); pasVers(1,M.prise+.42,M.prise+.62,M.prise+.3,{ haut:.03 });   // elle prend la boule, un pied en l'air derriere elle
  marche(M.repart+.12,M.place,6,1);
  // Ou est le pied c a l'instant u ; ou : [x, z, cap] du corps
  const lePied = (c,u,ou) => { const l = PAS[c]; let i = l.length-1; while(i&&l[i].t0>u) i--; const b = l[i], a = l[max(i-1,0)], k = borne((u-b.t0)/(b.t1-b.t0)), m = b.glisse?1-(1-k)**2:doux(0,1,k), loin = hypot(b.x-a.x,b.z-a.z), x = entre(a.x,b.x,m), z = entre(a.z,b.z,m), cap = a.cap+tour_(b.cap-a.cap)*m;
    const derriere = (ou[0]-x)*sin(cap)+(ou[1]-z)*cos(cap), traine = borne((derriere-.10)*2.1,0,.8)*(1-entre(a.pointe,b.pointe,m)); 
    return { x, z, cap, haut:b.haut*sin(PI*k)*borne(.5+loin*1.5,.6,1.3)+entre(a.enLair||0,b.enLair||0,m), pointe:entre(a.pointe,b.pointe,m)+traine-.32*borne(loin*1.6)*(b.pointe?0:1)*(b.glisse?0:1)*sin(PI*borne((k-.45)/.55)) }; };
  // Un saut : d'abord plier, puis s'envoler, puis amortir. Rend [en l'air, plie]
  const bond = q => q<=0||q>=1?[0,0]:[q>.27&&q<.8?sin(PI*(q-.27)/.53):0,q<.27?sin(PI*q/.27)*.8:q>.8?sin(PI*(q-.8)/.2)*.55:0];
  const meler = (os,k,poses) => { if(k<=0) return; for(const [n,[x,y,z]] of Object.entries(poses)){ const r = os[n].rotation; r.set(entre(r.x,x,k),entre(r.y,y,k),entre(r.z,z,k)); } };
  const deuxBras = (x,z,c,x2=x) => ({ brasG:[x,0,-z], avantG:[-c,0,0], brasD:[x2,0,z], avantD:[-c,0,0] });
  const sauter = (j,k,v,plie) => { meler(j.p.os,k,{ ...deuxBras(-.15,2.3+.35*v-1.2*plie,.35), hanches:[.05*plie,0,0], tronc:[.14*plie-.06*v,0,0], cou:[-.12*v+.05*plie,0,0] }); j.p.os.hanches.position.y += k*(1.0*v-.42*plie); };
  const envol = (p,v,c) => { p.haut += v*(c?.40:.45); p.pointe += v*(c?.55:.75); p.x += (c?1:-1)*.06*v*cos(p.cap); return p; };

  let horloge = 0, neuf = true, lachee = false;
  // Un personnage : son geste, sa place, son cap et son regard glissent toujours vers ce qu'on lui demande
  function vivre(j,dt,{ x, z, cap, geste, rire = false, regard }){ const p = j.p, k = v => neuf?1:1-exp(-dt*v);
    j.cap += tour_(cap-j.cap)*k(9); p.faire(geste).visage({ rire, yeux:true }); p.vivre(horloge,neuf?1:dt); const assis = 1-j.leve;
    j.g.position.set(x,assis*(siege-j.hanche+.44*E)*(j===lanceur?0:1)+.02*(1-doux(-12.5,-12.3,z)),z); j.g.rotation.y = j.cap;
    const dx = regard[0]-x, dz = regard[2]-z, ty = borne(tour_(atan2(dx,dz)-j.cap),-1.05,1.05), tx = borne(atan2(2.5-regard[1],hypot(dx,dz)),-.3,.16)*.8; j.cou += (ty-j.cou)*k(6); j.tangage += (tx-j.tangage)*k(6); }
  const regarder = j => { const os = j.p.os; os.cou.rotation.y += j.cou*.85; os.tronc.rotation.y += j.cou*.15; os.cou.rotation.x += j.tangage; };

  function animer(t, dt = 1/60){
    dt = borne(dt,0,.05); image++; horloge = neuf?t:horloge+dt; const tours = Math.floor(horloge/TOUR), brut = horloge-tours*TOUR, u = brut>=M.place?brut-TOUR:brut, f = (u-tChute)*30, roule = u>=tSol&&u<M.prise;

    // Celui qui lance : il s'elance, lache, saute de joie, va prendre la boule suivante juste a cote et revient se placer
    { const os = lanceur.p.os, ou = chemin(u), [x,z,cap] = ou; let regard = [xLache,.6,-3], porte = 1;
      if(u>=M.reaction+.2){ regard = [0,1.6,4]; porte = 0; }
      if(u>=M.range) regard = [PLATEAU[0],.9,PLACES[0]];
      if(u>=M.prise) porte = doux(M.prise,M.prise+.5,u);
      if(u>=M.repart) regard = [x+sin(cap)*5,2.3,z+cos(cap)*5];
      if(roule&&u<M.reaction+.2) regard = [posB.x,.4,posB.z];
      const pieds = [lePied(0,u,ou),lePied(1,u,ou)], poids = u>M.elan&&u<M.reaction+.9?doux(M.elan,M.elan+.25,u)*(1-doux(M.reaction,M.reaction+.3,u)):0;
      // Elle danse : le poids passe d'une jambe a l'autre, le bassin et les epaules suivent les pieds
      const temps = (u-M.danse)/TEMPS, danse = doux(-.6,.5,temps)*(1-doux(5.9,7,temps)), cote_ = [[0,-1],[2,1],[4,-1]].reduce((w,[t,v])=>entre(w,v,doux(t-.1,t+1.1,temps)),0)*danse, rebond = sin(PI*borne(temps,0,6))**2;
      const avance_ = p => (p.x-x)*sin(lanceur.cap)+(p.z-z)*cos(lanceur.cap), ecart = borne(avance_(pieds[0])-avance_(pieds[1]),-.8,.8), marche_ = max(doux(M.range+.1,M.range+.4,u)*(1-doux(M.prise-.25,M.prise,u)),doux(M.repart+.1,M.repart+.4,u)*(1-doux(M.place-.2,M.place+.1,u)));
      const appui = borne((pieds[0].haut-pieds[1].haut)*6,-1,1)*.035*(1-poids);
      vivre(lanceur,dt,{ x:x+.13*cote_+appui*cos(lanceur.cap), z:z-appui*sin(lanceur.cap), cap, geste:'repos', rire:u>tImpact+.1&&u<M.prise, regard });
      os.hanches.position.y = lanceur.bassin-.035-danse*(.05+.05*rebond);
      meler(os,marche_,{ ...deuxBras(.85*ecart,.14,.35,-.85*ecart), hanches:[.05,.20*ecart,0], tronc:[.05,-.34*ecart,0], cou:[-.06,.14*ecart,0] });
      meler(os,danse,{ ...deuxBras(-.45+.35*cote_,.55+.12*rebond,1.5,-.45-.35*cote_), hanches:[0,.12*cote_,.09*cote_], tronc:[.02,-.16*cote_,-.17*cote_], cou:[-.04+.05*rebond,.10*cote_,.13*cote_] });
      { const q = (u-M.saute)/SAUT, [v,plie] = bond(q<1?q:q-1), k = doux(-.15,.3,q)*(1-doux(1.75,2.1,q)); sauter(lanceur,k,v,plie); pieds.forEach((p,c)=>envol(p,v,c)); }
      if(porte&&!roule){ const k = porte*(u<M.prise?1-doux(M.elan,M.elan+.45,u):1), b = (o,x_,y_,z_) => o.rotation.set(entre(o.rotation.x,x_,k),entre(o.rotation.y,y_,k),entre(o.rotation.z,z_,k)); b(os.brasG,-.62,0,.10); b(os.avantG,-1.05,0,.34); b(os.brasD,-.62,0,-.10); b(os.avantD,-1.05,0,-.34); os.tronc.rotation.x += .22*sin(PI*borne(u-M.prise+.3)); }
      if(poids) lancer(os,u,poids); regarder(lanceur); marcherSur(lanceur,pieds); tacher(64,x,z+.05,1.25,z<-12.4?.026:.006); }

    // Les amis : assis, ils suivent la boule ; au strike, ils applaudissent ou se levent
    amis.forEach((j,i)=>{ const os = j.p.os, delai = .13*i, s = horloge-j.joie, fete = (u>tImpact+.12+delai&&u<M.fete+.5+delai)||(s>0&&s<1.6), bondit = j.debout==='saute'||(j.saute&&s<2.2);
      const q = j.leve>0&&(j.leve>=1||j.bonds>0)?(j.bonds||0)+dt/SAUT:0, enVol = q%1>.05&&q%1<.9, elan_ = j.elan = neuf?0:borne((j.elan||0)+(bondit?dt:-dt)*4); j.bonds = q;    // un saut commence se finit toujours, avant de se rasseoir
      const haut = (fete&&(j.debout||j.saute&&s<1.6))||(j.leve>=1&&bondit&&enVol); j.leve = neuf?(haut?1:0):borne(j.leve+(haut?dt:-dt)*2.6); const l = doux(0,1,j.leve), leve = j.leve, suivi = u>=M.elan&&u<M.reaction+.6?[posB.x,.8,min(posB.z,-1)]:[lanceur.g.position.x,2.2,lanceur.g.position.z];
      // Debout, il tape du pied, puis change de jambe : le corps passe sur l'autre
      j.temps = l>.6?(j.temps||0)+dt/.30:0; const b = j.temps%8, tape = de => { const f = b-de; return f>0&&f<4?abs(sin(PI*f/2))**1.5:0; }, cadre = doux(.6,1,l)*(1-doux(0,1,elan_)), gauche = tape(4)*cadre, droite = tape(0)*cadre;
      j.appui = neuf?0:(j.appui||0)+(cadre*(b<4?-1:1)-(j.appui||0))*(1-exp(-dt*7)); const p_ = j.appui, X_ = j.x, Z_ = j.z+.8, pied = (c,tape_) => { const d = (c?1:-1)*(ECART+.02), genou = b%4>=2; return { x:X_+d*cos(j.dos), z:Z_-d*sin(j.dos), cap:j.dos+(c?.12:-.12), haut:genou?.13*tape_:0, pointe:(genou?.25:.55)*tape_ }; };
      j.leve = l; vivre(j,dt,{ x:j.x+.075*p_*l*cos(j.dos), z:j.z+.8*l-.075*p_*l*sin(j.dos), cap:j.dos, geste:fete||leve>.5?'applaudit':'assis', rire:fete, regard:suivi }); j.leve = leve;
      // Assis, les pieds ne touchent pas le sol : ils se balancent, chacun a son rythme
      { const h = horloge+i*2.3, v = 1-l, a = j.balance = neuf?0:(j.balance||0)+((fete?1:0)-(j.balance||0))*(1-exp(-dt*6)), calme = 1-a, G_ = calme*(.20*sin(h*2.1)*(.55+.45*sin(h*.37)))+a*.34*sin(h*8.5), D_ = calme*(.17*sin(h*1.63+1.9)*(.55+.45*sin(h*.51+1)))+a*.34*sin(h*8.5+2.5), plie = (o,x_) => o.rotation.set(entre(o.rotation.x,x_,v),o.rotation.y*(1-v),o.rotation.z*(1-v));
        plie(os.cuisseG,-1.5+.05*a*sin(h*8.5)); plie(os.cuisseD,-1.5+.05*a*sin(h*8.5+2.5)); plie(os.tibiaG,1.40+G_); plie(os.tibiaD,1.40+D_); plie(os.piedG,.05+.24*max(0,sin(h*3.1))*max(0,sin(h*.8))-.4*G_); plie(os.piedD,.05+.24*max(0,sin(h*3.1+1))*max(0,sin(h*.8+3.1))-.4*D_); }
      os.hanches.position.y = j.bassin-l*(.05+.03*abs(sin(PI*j.temps/2))*cadre); meler(os,l*cadre,{ hanches:[0,.05*p_,.06*p_] }); os.tronc.rotation.z -= .09*p_*l; 
      const pieds = [pied(0,gauche),pied(1,droite)]; if(q>0){ const [v,plie] = bond(q%1), k = doux(0,.25,q)*l*doux(0,1,elan_); sauter(j,k,v,plie); pieds.forEach((p,c)=>envol(p,v*k,c)); }
      regarder(j); if(l>0) marcherSur(j,pieds,doux(0,.85,l)); else poser(j); tacher(65+i,j.x,j.z+entre(.25,.85,l),entre(1.5,1.25,l),.026); });

    // Les boules font la queue : elle lance celle qu'elle tient, prend la premiere, les autres avancent, et la lancee ressort du meuble en dernier. Rien n'est jamais remis en place
    const n = tours+(brut>=M.place?1:0), rang = k => boules[(((n+k)%4)+4)%4], B = rang(0), tenueB = u<M.prise?B:rang(1), file = z => qB.setFromAxisAngle(DROITE,z/BOULE);
    if(!roule){ lanceur.g.updateMatrixWorld(true); main(lanceur,'G',mG); main(lanceur,'D',mD); const seule = u<M.prise?doux(M.elan+.05,M.elan+.4,u):0;
      tenue.addVectors(mG,mD).multiplyScalar(.5); tenue.y += .17; tenue.x += .10*sin(lanceur.cap); tenue.z += .10*cos(lanceur.cap); { const o = lanceur.p.os.avantG; o.updateWorldMatrix(true,false); v3.set(0,-1,.25).transformDirection(o.matrixWorld); cible.copy(mG).addScaledVector(v3,BOULE*.62); } tenue.lerp(cible,seule); tenueB.quaternion.copy(enMain);
      if(u>=M.prise){ const k = doux(M.prise,M.prise+.5,u); posB.set(PLATEAU[0],PLATEAU[1]+.25*sin(PI*k),PLACES[0]).lerp(tenue,k); tenueB.quaternion.copy(file(PLACES[0])).slerp(enMain,k); } else if(u<M.lache){ posB.copy(tenue); lachee = false; } else { if(!lachee){ depuis.copy(tenue); lachee = true; } const k = (u-M.lache)/(tSol-M.lache); posB.set(entre(depuis.x,xLache,k),entre(depuis.y,BOULE,k*k),entre(depuis.z,SOL,k)); } }
    else if(f<0){ posB.set(xLache+vx*(u-tSol),BOULE,SOL+vz*(u-tSol)); B.quaternion.setFromAxisAngle(DROITE,(posB.z-p0.z)/BOULE).multiply(auSol); }
    else lirePose(f,0,posB,B.quaternion);
    tenueB.position.copy(posB); tenueB.visible = posB.y>-3;
    const avance = u<M.prise?0:doux(M.avance,M.avance+.75,u); for(let k=1;k<4;k++){ if(rang(k)===tenueB) continue; const o = rang(k), z = entre(PLACES[k-1],PLACES[max(k-2,0)],avance); o.visible = true; o.position.set(PLATEAU[0],PLATEAU[1],z); o.quaternion.copy(file(z)); }
    if(u>=M.prise){ const k = borne((u-M.rentre)/1.2), z = entre(CAPOT[1],PLACES[2],doux(0,1,k)); B.visible = k>0; B.position.set(PLATEAU[0],entre(CAPOT[0],PLATEAU[1],doux(.15,1,k)),z); B.quaternion.copy(file(z)); }
    boules.forEach((o,i)=>{ const pose = abs(o.position.x-PLATEAU[0])<.01; tacher(60+i,o.position.x,o.position.z,o.visible&&!pose&&o.position.y<1.4&&o.position.z<1?.95*(1-doux(.4,1.4,o.position.y)):0); });

    // Les quilles : le strike les envoie toutes hors du cadre, puis elles reviennent en glissant, debout, la plus loin d'abord
    for(let k=0;k<10;k++){ const [x,z] = place(k); let l = .46;
      if(u<tChute){ m4.makeRotationY(k*1.7).setPosition(x,.42,z); }
      else if(u<M.quilles){ lirePose(f,k+1,v3,q4); q4.multiply(q5.setFromAxisAngle(HAUTEUR,k*1.7)); l = v3.z<1.1&&v3.y>0?(v3.y>.38?.46:.6):0; tacher(k,v3.x,v3.z,l); quilles.setMatrixAt(k,m4.compose(v3,q4,un)); continue; }
      else { const s = u-M.quilles-.055*k, q = borne(s/1.05), g = 1-(1-q)**3, bal = q<1?-.16*(1-g):.07*sin((s-1.05)*17)*exp(-(s-1.05)*5); m4.makeRotationX(bal).multiply(m5.makeRotationY(k*1.7)); const zz = entre(4.6,z,g); m4.setPosition(x,.42+.09*abs(bal),zz); quilles.setMatrixAt(k,m4); tacher(k,x,zz,l); continue; }
      quilles.setMatrixAt(k,m4); tacher(k,x,z,l); }
    quilles.instanceMatrix.needsUpdate = taches.instanceMatrix.needsUpdate = true; neuf = false;
  }
  const HAUTEUR = new T.Vector3(0,1,0);
  // L'elan : quatre pas, le bras descend, part loin derriere, puis lache la boule au ras du parquet et finit tres haut
  function lancer(os,u,poids){                                         // poids : de 1 a 0 quand la joie prend le dessus
    const k = (u-M.elan)/(M.lache-M.elan), fin = u-M.lache, piste = (pts,v) => { if(v<=pts[0][0]) return pts[0][1]; for(let i=1;i<pts.length;i++) if(v<=pts[i][0]) return entre(pts[i-1][1],pts[i][1],doux(pts[i-1][0],pts[i][0],v)); return pts.at(-1)[1]; };
    const vifs = [os.hanches,os.tronc,os.cou,os.brasG,os.avantG,os.brasD,os.avantD], avant = vifs.map(o=>o.rotation.toArray()), h = os.hanches.position.y;
    const apres = doux(.35,1.2,fin), reste = 1-apres;
    const fente = doux(.68,.96,k)*reste; os.hanches.position.y -= .55*fente; os.hanches.rotation.set(.20*fente,0,0);   // les jambes viennent des pas ; ici, le bassin descend dans la grande fente glissee
    os.tronc.rotation.x = piste([[0,0],[.35,.10],[.75,.42],[1,.40],[1.35,.12],[1.8,0]],k)*(1); os.cou.rotation.x = -os.tronc.rotation.x*.95-.22*fente;
    const br = piste([[0,-.62],[.22,-1.05],[.45,.15],[.72,1.28],[.80,1.32],[1,-.30],[1.16,-1.9],[1.45,-2.0],[1.95,0]],k), co = piste([[0,-1.05],[.22,-.55],[.42,-.05],[1,-.05],[1.2,-.15],[1.6,-.3],[1.95,-.16]],k), libre = doux(.10,.4,k)*reste;
    os.brasG.rotation.set(br-(k>.12&&k<1.6?os.tronc.rotation.x*.5:0),0,entre(.10,-.12,doux(.1,.4,k))-.38*doux(1.02,1.3,k)*reste); os.avantG.rotation.set(co,0,entre(.34,0,doux(.05,.3,k)));
    os.brasD.rotation.set(entre(-.62,.35,doux(.1,.5,k))*reste,0,entre(-.10,1.15,libre)); os.avantD.rotation.set(entre(-1.05,-.35,doux(.1,.4,k)),0,entre(-.34,0,doux(.05,.3,k)));
    if(poids<1){ os.hanches.position.y = entre(h,os.hanches.position.y,poids); vifs.forEach((o,i)=>o.rotation.set(...[0,1,2].map(a=>entre(avant[i][a],o.rotation.toArray()[a],poids)))); }
  }

  // Le cadre : sur ordinateur, le jeu a droite et le mur libre a gauche ; sur telephone, le jeu en bas et le haut libre. .41 : la ou le mur du fond s'arrete ; en format tres large, on montre plus de mur a gauche
  function cadrer(l, h){ const { ordi, tel } = salle.cadre, k = doux(.75,1.45,l/h), [H,bas,place] = ordi.map((v,i)=>entre(tel[i],v,k)), n = camera.near, larg = max(H*l/h,.56), haut = larg*h/l;
    const b = -min(bas*haut/H,.385), g = min(-place*larg,.41-larg); camera.projectionMatrix.makePerspective(g*n,(g+larg)*n,(b+haut)*n,b*n,n,camera.far); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.aspect = l/h; camera.updateMatrixWorld();
    const r = min(1,(petit?560:900)/max(l,h));
    // Les pistes d'a cote hors du cadre ne sont pas dessinees : elles sont rangees de la plus proche a la plus lointaine
    let vues = 0; PISTES.forEach((p,j)=>{ if([-1.3,1.3].some(d=>[1.1,-2].some(z=>abs(pas.set(p*3.9+d,.4,z).project(camera).x)<1.05))) vues = j+1; }); quilles.count = quilles2.count = 10+vues*10; reflet.setSize(max(64,Math.round(l*r/2)*2),max(64,Math.round(h*r/2)*2)); }
  const fenetre = new T.Vector4; scene.onBeforeRender = rendu => { if(rendu.getRenderTarget()===reflet) return; rendu.getCurrentViewport(fenetre); tailleImage.value.set(fenetre.z,fenetre.w); };
  const rayon = new T.Raycaster, boite = new T.Box3, coin = new T.Vector3, sous = (x,y) => { rayon.setFromCamera({ x, y },camera); let mieux = null, loin = 1e9; for(const j of amis){ const o = j.g.position; boite.min.set(o.x-.65,o.y,o.z-.5); boite.max.set(o.x+.65,o.y+3.2,o.z+.5); if(rayon.ray.intersectBox(boite,coin)&&coin.distanceTo(camera.position)<loin) loin = coin.distanceTo(camera.position), mieux = j; } return mieux; };
  const toucher = (x,y) => { const j = sous(x,y); if(j){ j.joie = horloge; j.saute = true; } else amis.forEach((a,i)=>{ a.joie = horloge+.1*i; a.saute = false; }); };
  scene.background = new T.Color('#2b221d'); cadrer(16,9); await souffler(); animer(0,0); neuf = true;
  return { scene, camera, cadrer, animer, caler:() => { neuf = true; }, exposition:1.5, immobile:5.45, toucher, viser:(x,y)=>!!sous(x,y) };
}

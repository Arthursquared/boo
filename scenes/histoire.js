// L'histoire, en vraie 3D et d'un seul mouvement : la soiree ou elle ecrit son message, la descente devant la tranche du plancher, la cuisine ou il est deborde, puis l'ecran de son Boo.
// Quatre moments : 0 elle ecrit, 1 la cuisine, 2 Boo vibre, 3 on le secoue et elle parle. aller(n) suffit, n pouvant etre entre deux moments : la camera suit, en douceur, sans jamais aller plus vite que TRAJETS.
// La lumiere est calculee d'avance (vrai3d/cuire.py) et posee sur les formes : une image par lot, soiree-0 (elle), -1 (la piece et ses amis), -2 (le plancher), cuisine-0 (lui et l'ilot), -1 (la piece). Boo, lui, est le vrai, eclaire en direct.
// Le flou d'objectif : la piece est d'abord peinte a part, sans ce qui est au premier plan, puis chaque point va y lire une couleur plus ou moins etalee selon sa distance.
const { sin, exp, PI, min, max, tan, atan, pow } = Math;
const lisse = (a,b,x) => { const t = min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t); };

/* ---------- Reglages, dans le repere du calcul (z en haut) ---------- */
const BOO = [-1.02,-.30,1.06], HAUTEUR = .46, TOURNE = -10;
// oeil, cible, focale sur un capteur de 24 mm de haut, decalage de l'image ; ordinateur puis telephone
const ETAGE = 6.55, COUPE = -1.55;                    // la soiree est un etage plus haut ; le plancher est coupe net a COUPE, la camera passe devant
const VUES = {
  soiree:{ oeil:[0,-5.2,2.22+ETAGE], cible:[0,0,2.15+ETAGE], focale:[56,46], decalage:[.24,.10] },
  piece:{ oeil:[-1.1,-6.4,2.65], cible:[-.05,.9,1.98], focale:[45,34], decalage:[.20,.16] },
  boo:{ oeil:[-1.33,-2.25,1.645], cible:[-.97,-.30,1.305], focale:[84,56], decalage:[.20,.16] } };
const TRAJETS = [.95,.8,.5], DOUX = 13;               // secondes au moins entre deux moments, puis la vivacite avec laquelle elle suit le defilement
const COU = [.02,.95,1.98], EPAULE = [-.36,.97,1.72], CREPE = [-1.0,.45,2.52], NUQUE = [0,.05,1.95], BOUCHE = [0,-.62,2.08];

const POINT = `
  uniform mat4 tete, bras, crepe, visage, gomme; uniform float temps; attribute vec3 bouge; attribute vec2 cuit; varying vec2 vC; varying vec4 vE; varying float vP; varying vec2 vO;
  void main(){ vec4 p=vec4(position,1.); vec3 q=p.xyz;
    #ifdef SOIREE
    float n=floor(bouge.z*255.+.5), qui=floor(n/40.), h=(n-qui*40.)/39.;                                                   // qui : 1 a 4, un ami qui danse
    if(qui>.5&&qui<4.5){ float a=temps*(2.9+.22*qui)+qui*1.9; h=max(0.,h-.12); q+=vec3(.15*h*h*sin(a),.05*h*h*cos(a*.5),-.05*h*(.5+.5*cos(2.*a))); }
    q+=bouge.y*((gomme*p).xyz-p.xyz); q+=bouge.x*((visage*vec4(q,1.)).xyz-q);
    #else
    q+=bouge.x*((tete*p).xyz-p.xyz); q+=bouge.y*((bras*p).xyz-p.xyz); q+=bouge.z*((crepe*p).xyz-p.xyz);
    #endif
    vC=cuit; vO=q.yz; vec4 v=modelViewMatrix*vec4(q,1.); vP=-v.z; gl_Position=projectionMatrix*v; vE=gl_Position; }`;
const COULEUR = `
  uniform sampler2D lumiere, piece; uniform float net, ouverture, portee; uniform vec2 taille; varying vec2 vC; varying vec4 vE; varying float vP; varying vec2 vO;
  void main(){
    #ifndef SOIREE
    if(vO.y>5.63||vO.y>5.55&&vO.x<COUPE) discard;      // le plafond de la cuisine s'arrete a la coupe, et son epaisseur est celle du plancher
    #endif
    vec3 c=texture2D(lumiere,vC).rgb;
    #ifdef FLOU
    float r=ouverture*(vP>net?(portee<1.?smoothstep(.6,2.6,vP-net):1.-exp(-portee*max(0.,vP-net-.22))):min(1.,.8*max(0.,net-vP-.25)))*taille.y;                     // le cercle de flou, en points de l'image floue
    if(r>.7){ vec2 e=vE.xy/vE.w*.5+.5; vec3 s=vec3(0.); float n=0., l=max(0.,log2(r*.42)), a0=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<TIRS;i++){ float k=sqrt((float(i)+.5)/float(TIRS)), a=float(i)*2.39996+a0; vec2 d=vec2(cos(a),sin(a))*k*r/taille; vec4 g=textureLod(piece,e+d,l); vec3 q=g.rgb; float w=1.+dot(q,vec3(.6));
        if(portee<1.){ float b=smoothstep(.04,.5,g.a); w+=60.*b; q=mix(q,vec3(1.,.80,.52),b); }      // les ampoules de la soiree : des ronds clairs et chauds
        s+=q*w; n+=w; } c=mix(c,s/n,smoothstep(.7,2.2,r)); }
    #endif
    gl_FragColor=vec4(c,1.);
    #ifndef FLOU
    gl_FragColor.a=0.;
    #ifdef SOIREE
    if(vP<12.5&&vO.y>3.7) gl_FragColor.a=smoothstep(.55,.75,min(c.g,c.b));      // ce qui brille dans la piece, a part
    #endif
    #endif
    #include <colorspace_fragment>
  }`;

export async function creer({ T, charger, boo }){
  const scene = new T.Scene, camera = new T.PerspectiveCamera(30,1,.05,60), monde = new T.Group; monde.rotation.x = -PI/2; scene.add(monde); scene.background = new T.Color('#07080d');
  const petit = Math.min(innerWidth,innerHeight)<700;      // au telephone, des images deux fois plus petites suffisent
  const image = n => new T.TextureLoader().loadAsync(new URL(`./${n}${petit?'-tel':''}.webp`,import.meta.url).href).then(t=>{ t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; });

  /* ---------- Les formes ---------- */
  const M = { tete:{ value:new T.Matrix4 }, bras:{ value:new T.Matrix4 }, crepe:{ value:new T.Matrix4 }, visage:{ value:new T.Matrix4 }, gomme:{ value:new T.Matrix4 }, temps:{ value:0 } }, U = { piece:{ value:null }, net:{ value:6 }, ouverture:{ value:0 }, portee:{ value:2.2 }, taille:{ value:new T.Vector2(1,1) } };
  // les nombres sont ecrits en ecarts, colonne par colonne, octets faibles puis octets forts
  const poser = async (nom,lots) => { const [octets,...lumieres] = await Promise.all([charger(nom),...lots.map(i=>image(nom+'-'+i))]), brut = octets.buffer||octets, nt = new DataView(brut).getUint32(0,true), tete = JSON.parse(new TextDecoder().decode(new Uint8Array(brut,4,nt))), base = 4+nt, groupe = new T.Group; monde.add(groupe);
  const O = new Uint8Array(brut), dedelta = (A,ou,n,c) => { const m = n*c; for(let x=0;x<c;x++) for(let k=0,v=0;k<n;k++){ const i = ou+x*n+k, d = O[i]|O[i+m]<<8; v = v+(d&1?-(d+1>>1):d>>1)&65535; A[k*c+x] = v; } };
  const formes = tete.map((l,i)=>{ const g = new T.BufferGeometry, [p,u,w,f] = l.ou.map(o=>o+base), P = new Uint16Array(l.n*3), V = new Float32Array(l.n*3);
    dedelta(P,p,l.n,3); for(let k=0;k<V.length;k++) V[k] = l.a[k%3]+P[k]/65535*(l.b[k%3]-l.a[k%3]);
    const C = new Uint16Array(l.n*2), B = new Uint8Array(l.n*3), I = new Uint32Array(l.t*3), N = I.length; dedelta(C,u,l.n,2); for(let k=0;k<l.n;k++) for(let c=0;c<3;c++) B[k*3+c] = O[w+c*l.n+k];
    for(let k=0,haut=0;k<N;k++){ I[k] = haut-(O[f+k]|O[f+N+k]<<8|O[f+2*N+k]<<16); if(I[k]===haut) haut++; }      // chaque triangle cite des points deja vus, ou le suivant
    g.setAttribute('position',new T.BufferAttribute(V,3)); g.setAttribute('cuit',new T.BufferAttribute(C,2,true)); g.setAttribute('bouge',new T.BufferAttribute(B,3,true)); g.setIndex(new T.BufferAttribute(I,1));
    const matiere = flou => new T.ShaderMaterial({ vertexShader:POINT, fragmentShader:COULEUR, defines:{ TIRS:petit?16:32, COUPE:COUPE.toFixed(3), ...(flou&&{ FLOU:1 }), ...(nom==='soiree'&&{ SOIREE:1 }) }, uniforms:{ ...M, ...U, lumiere:{ value:lumieres[i] } }, toneMapped:false });
    const m = new T.Mesh(g,matiere(true)); m.frustumCulled = false; m.userData = { floue:m.material, nette:matiere(false) }; groupe.add(m); return m; }); return { groupe, formes }; };
  const soiree = await poser('soiree',[0,1,2]), cuisine = await poser('cuisine',[0,1]), formes = [...soiree.formes,...cuisine.formes]; soiree.groupe.position.z = ETAGE;

  // Le chewing-gum : son milieu et son rayon, lus dans la forme de celle qui ecrit (les points qui gonflent, bouge.y)
  const boule = new T.Box3; { const g = soiree.formes[0].geometry, p = g.attributes.position, q = g.attributes.bouge, v = new T.Vector3; for(let i=0;i<p.count;i++) if(q.getY(i)>.9) boule.expandByPoint(v.fromBufferAttribute(p,i)); }

  /* ---------- Boo ---------- */
  const b = boo.exemplaire('blue'), socle = new T.Group; b.objet.position.y = 25.2; socle.add(b.objet); socle.scale.setScalar(HAUTEUR/50.9); socle.rotation.set(PI/2,0,0); const tourne = new T.Group; tourne.rotation.z = TOURNE*PI/180; tourne.position.set(...BOO); tourne.add(socle); monde.add(tourne);
  scene.environment = boo.monde.environment; scene.environmentRotation.copy(boo.monde.environmentRotation); scene.environmentIntensity = .34;
  const lampe = (c,f,x,y,z) => { const l = new T.DirectionalLight(c,f); l.position.set(x,z,-y); l.target.position.set(BOO[0],BOO[2]+.2,-BOO[1]); scene.add(l,l.target); return l; };
  lampe('#ffe2be',2.1,.2,-1,4.9); lampe('#c9d8ff',1.2,-3.2,-3.4,3.6);

  /* ---------- La piece peinte a part, pour le flou ---------- */
  const flou = new T.WebGLRenderTarget(4,4,{ type:T.HalfFloatType, generateMipmaps:true, minFilter:T.LinearMipmapLinearFilter, depthBuffer:true });
  let tel = 0, L = 1, H = 1, but = 0, r = 0, u = 0, v = 0, recu = -9, dit = -9, maintenant = 0, neuves = 0; const oeil = new T.Vector3, cible = new T.Vector3, A = new T.Vector3;
  const autour = (m,c,rx,ry,rz,dx=0,dy=0,dz=0) => { m.makeRotationFromEuler(new T.Euler(rx,ry,rz)); A.set(...c); const w = A.clone().applyMatrix4(m); m.setPosition(A.x-w.x+dx,A.y-w.y+dy,A.z-w.z+dz); };

  const entre = (a,z,s,k) => { oeil.set(...[0,1,2].map(i=>a.oeil[i]+(z.oeil[i]-a.oeil[i])*s)); cible.set(...[0,1,2].map(i=>a.cible[i]+(z.cible[i]-a.cible[i])*s)); return [a.focale[tel]+(z.focale[tel]-a.focale[tel])*k,a.decalage[tel]+(z.decalage[tel]-a.decalage[tel])*k]; };
  const placer = () => { const { soiree:o, piece:a, boo:z } = VUES, bas = u>=1, k = bas?1+min(1,u-1)-1+max(0,u-2)*.05:u; let f, dec;
    if(bas){ // on avance a vitesse percue egale : l'ecart a Boo se divise, au lieu de se soustraire
      const da = Math.hypot(...a.oeil.map((q,i)=>q-BOO[i])), dz = Math.hypot(...z.oeil.map((q,i)=>q-BOO[i])), d = da*pow(dz/da,k); [f,dec] = entre(a,z,(da-d)/(da-dz),k); }
    else [f,dec] = entre(o,a,k,k);
    const calme = bas?1-min(1,k)*.8:1; oeil.x += .035*sin(maintenant*.31)*calme; oeil.z += .025*sin(maintenant*.23)*calme;
    camera.position.set(oeil.x,oeil.z,-oeil.y); camera.lookAt(cible.x,cible.z,-cible.y); camera.fov = 2*atan(12/f)*180/PI;
    if(tel) camera.setViewOffset(L,H,0,dec*H,L,H); else camera.setViewOffset(L,H,dec*L,0,L,H);
    if(bas){ U.net.value = Math.hypot(oeil.x-BOO[0],oeil.y-BOO[1],oeil.z-BOO[2]-.2); U.ouverture.value = .042*lisse(.12,1,k); U.portee.value = 2.2; } else { U.net.value = 4.75; U.ouverture.value = .030*(1-lisse(.45,.9,k)); U.portee.value = 0; }
    soiree.groupe.visible = u<.8; cuisine.groupe.visible = tourne.visible = u>.2; };

  // Ou on le voit, de 0 a 1 dans l'image : x, y, et son rayon en hauteurs d'image
  const G = new T.Vector3, G2 = new T.Vector3, gomme = () => { if(boule.isEmpty()) return null; for(const c of [camera,monde,soiree.groupe]) c.updateWorldMatrix(true,false); camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); const m = M.gomme.value, z = boule.max.z-boule.min.z; boule.getCenter(G); G2.copy(G).z += z/2;
    for(const q of [G,G2]) soiree.groupe.localToWorld(q.applyMatrix4(m)).project(camera); return [(G.x+1)/2,(1-G.y)/2,(G2.y-G.y)/2]; };
  return { scene, camera, gomme, exposition:1, immobile:3, repetition:[.5,2.5,0],
    aller(n){ but = n; if(n<2.5) dit = -9; }, get place(){ return u; }, forcer(n){ but = r = u = v = n; },
    cadrer(l,h){ L = l; H = h; tel = l>h*.9?0:1; camera.aspect = l/h; flou.setSize(...(l>h?[1024,Math.round(1024*h/l)]:[Math.round(1024*l/h),1024])); U.taille.value.set(flou.width,flou.height); placer(); },
    animer(t,dt){ maintenant = t; const pas = min(dt,.05), hate = max(1,Math.abs(but-r)), ici = min(TRAJETS.length-1,Math.floor(r-(but<r?1e-6:0)));
      r += min(pas*hate/TRAJETS[ici],max(-pas*hate/TRAJETS[ici],but-r));      // plus vite si l'on a deja demande plus loin
       v += (r-v)*(1-exp(-pas*DOUX)); u += (v-u)*(1-exp(-pas*DOUX)); if(Math.abs(but-u)<1e-4) u = v = but; placer();      // r avance d'un pas regulier, v puis u le suivent : depart et arrivee en douceur
      // Elle ecrit : la tete se penche a peine, la bulle gonfle puis se degonfle doucement ; ses amis dansent
      if(soiree.groupe.visible){ M.temps.value = t; autour(M.visage.value,NUQUE,.022*sin(t*.9),.03*sin(t*.55),.026*sin(t*.72+1.)); const g = .80+.24*sin(t*.8-1.2)+.03*sin(t*5.)*max(0,sin(t*.8-1.2)); M.gomme.value.makeScale(g,g,g).setPosition(...BOUCHE.map(q=>q*(1-g))); }
      // Il est deborde : la tete suit la crepe, le bras secoue la poele, la crepe saute et retombe
      const p = t*2*PI/2.4, saut = max(0,sin(p)); autour(M.tete.value,COU,.025*sin(p+.6),.03*sin(t*1.3),.045*sin(p*.5)+.02*sin(t*.9)); autour(M.bras.value,EPAULE,0,.035*sin(p-.7),.012*sin(p)); autour(M.crepe.value,CREPE,.16*sin(p-.3),.14*sin(p*.5),.10*sin(p*.5+1.),0,0,.20*saut-.12);
      // Boo vibre quand le message arrive
      const pres = u>1.72; if(pres&&recu<0) recu = t; if(!pres&&u<1.5) recu = -9; if(pres&&but>2.9&&dit<0) dit = t; const e = recu<0?-1:t-recu, k = e%2.6, buzz = dit<0&&e>0&&k<1?(sin(k*PI/.5)>-.2?1:0)*(1-k):0, d = dit<0?-1:t-dit, secoue = d>=0&&d<1?sin(d*PI*7)*(1-d)*(1-d):0;
      tourne.rotation.z = TOURNE*PI/180+.022*sin(t*95)*buzz; tourne.position.x = BOO[0]+.0035*sin(t*113)*buzz+.03*secoue; tourne.rotation.y = .16*secoue;
      if(d>=.7) b.peindre('fete',1.1+d-.7); else if(e>=0) b.peindre('fete',min(1,e)); else b.direct(c=>{ c.fillStyle = '#000'; c.fillRect(0,0,244,180); }); },
    // Avant l'image : la piece sans Boo, pour le flou
    avant(rendu){ if(!neuves){ neuves = 1; for(const m of formes) rendu.initTexture(m.material.uniforms.lumiere.value); } if(U.ouverture.value<1e-4) return;
      const c = rendu.getRenderTarget(), elle = soiree.formes[0], la = tourne.visible; elle.visible = u>=1; tourne.visible = false; for(const m of formes) m.material = m.userData.nette; rendu.setRenderTarget(flou); rendu.setClearColor(0,0); rendu.clear(); rendu.render(scene,camera); rendu.setRenderTarget(c); for(const m of formes) m.material = m.userData.floue; elle.visible = true; tourne.visible = la; U.piece.value = flou.texture; } };
}

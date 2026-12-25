// La famille : plusieurs Boos poses sur un sol, dessines sur une toile 2D. Chacun est photographie une fois ; seul celui qu'on survole est recalcule.
import * as T from 'three';
const { PI, sin, cos, abs, min, max } = Math;
const PASSES = 28;                    // poses de lampe additionnees pour des ombres douces
const DEMI = 25;                      // du sol au centre d'un Boo, en millimetres

export function creerFamille({ rendu, nettete, lampe, modele, habiller, teinte, environnement, rotation, fond, contact, calme, animerEcran }){
  // Le sol et les ombres
  const plancher = new T.Scene, fantome = new T.MeshBasicMaterial({ colorWrite:false, depthWrite:false }); plancher.background = new T.Color(fond);
  const sol = new T.Mesh(new T.PlaneGeometry(4000,4000),new T.ShadowMaterial({ color:'#1a1410', opacity:.36 })); sol.rotation.x = -PI/2; sol.receiveShadow = true; plancher.add(sol);
  // Le plateau : un seul Boo a la fois, detoure. Le fond n'existe que pour etre vu a travers le plastique
  const plateau = new T.Scene; plateau.environment = environnement; plateau.environmentIntensity = .85; plateau.environmentRotation.copy(rotation);
  const toileDeFond = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({ depthTest:false, depthWrite:false, blending:T.NoBlending, uniforms:{ c:{ value:new T.Color(fond) }, vu:{ value:1 } },
    vertexShader:'void main(){ gl_Position=vec4(position.xy,.99999,1.); }', fragmentShader:'uniform vec3 c; uniform float vu; void main(){ gl_FragColor=vec4(c,1.)*vu; }' }));
  toileDeFond.frustumCulled = false; toileDeFond.renderOrder = -10; toileDeFond.onBeforeRender = r => { const u = toileDeFond.material.uniforms.vu; u.value = r.getRenderTarget()?1:0; toileDeFond.material.uniformsNeedUpdate = true; }; plateau.add(toileDeFond);
  const spot = lampe(0,0,0,2.1,46,3.5); plateau.add(spot,spot.target);
  modele.traverse(o=>{ if(o.name.startsWith('attache_')) o.visible = false; });
  const OMBRE = ['coque_avant','coque_arriere','molette_flanc','dehors_acier'];

  let toile, c2, W = 0, H = 0, r = 1, camera, D, larg, haut, image, vise = null, etapes = [], jetables = [], boos = [];
  // La lumiere qui a traverse la coque : elle colore l'ombre
  const halo = new T.CanvasTexture(Object.assign(document.createElement('canvas'),{ width:128, height:128 })); { const c = halo.image.getContext('2d'), g = c.createRadialGradient(64,64,0,64,64,64); [[0,1],[.35,.72],[.7,.2],[1,0]].forEach(([p,a])=>g.addColorStop(p,`rgba(255,255,255,${a})`)); c.fillStyle = g; c.fillRect(0,0,128,128); }
  const feuille = (l,h) => Object.assign(document.createElement('canvas'),{ width:l, height:h });

  function installer(t, plan, largeur){
    toile = t; W = toile.clientWidth; H = toile.clientHeight; if(!W||!H) return; r = min(devicePixelRatio||1,2);
    plancher.remove(...jetables); jetables = []; for(const b of boos) plateau.remove(b.objet); vise = null;
    camera = new T.PerspectiveCamera(16,W/H,50,9000); const pente = .56; D = 42/largeur/2/Math.tan(8*PI/180)*(H/W); camera.position.set(0,D*sin(pente),D*cos(pente)); camera.lookAt(0,0,0); camera.updateMatrixWorld();
    larg = Math.ceil(largeur*W*1.9); haut = Math.ceil(largeur*W*2);
    const champ = max(42/largeur,42/largeur*H/W)*.75, soleil = lampe(-D*.42,D*.30,D*.16,2.1,champ,3.5), base = soleil.position.clone(); jetables.push(soleil,soleil.target);
    const viseur = new T.Raycaster, plansol = new T.Plane(new T.Vector3(0,1,0),0), ou = new T.Vector3, centre = new T.Vector3;
    boos = plan.map(([nom,x,y,angle],rang)=>{ viseur.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera); viseur.ray.intersectPlane(plansol,ou);
      const objet = modele.clone(); habiller(objet,nom); objet.position.set(ou.x,DEMI,ou.z); objet.rotation.y = angle; objet.visible = false; plateau.add(objet);
      objet.traverse(o=>{ if(!OMBRE.includes(o.name)) return; const g = new T.Group; g.position.copy(objet.position); g.rotation.copy(objet.rotation); const f = new T.Mesh(o.geometry,fantome); f.position.copy(o.position); f.rotation.copy(o.rotation); f.scale.copy(o.scale); f.castShadow = true; g.add(f); jetables.push(g); });
      const tache = new T.Mesh(new T.PlaneGeometry(64,46),new T.MeshBasicMaterial({ map:contact, transparent:true, opacity:.55, depthWrite:false, toneMapped:false })); tache.position.set(ou.x,.05,ou.z); tache.rotation.set(-PI/2,0,angle); jetables.push(tache);
      const reste = new T.Mesh(new T.PlaneGeometry(150,78),new T.MeshBasicMaterial({ map:halo, color:teinte(nom), transparent:true, opacity:.5, depthWrite:false, toneMapped:false })); reste.position.set(ou.x+30,.08,ou.z-11); reste.rotation.set(-PI/2,0,Math.atan2(16,42)); reste.renderOrder = 2; jetables.push(reste);
      centre.set(ou.x,DEMI+3,ou.z).project(camera); const cx = (centre.x+1)/2*W, cy = (1-centre.y)/2*H;
      return { nom, rang, objet, angle, ou:ou.clone(), cx, cy, x:Math.round(cx-larg/2), y:Math.round(cy-haut/2), vers:cos(angle)<0?1:-Math.sign(angle||1), k:0, v:0, t:0, cliche:feuille(larg*r,haut*r) }; }).sort((a,b)=>a.cy-b.cy);
    plancher.add(...jetables);
    toile.width = W*r; toile.height = H*r; c2 = toile.getContext('2d'); image = feuille(W*r,H*r); const ci = image.getContext('2d'), avant = rendu.getPixelRatio();
    // Une etape par image affichee, pour ne jamais bloquer la page : les Boos d'abord, puis les ombres qui s'adoucissent
    etapes = [...boos.map(b=>()=>tirer(b)), ...Array.from({ length:PASSES },(_,i)=>()=>{ if(!i&&avant>r) nettete(r);
      const a = i*2.39996, d = D*.075*Math.sqrt((i+.5)/PASSES); soleil.position.set(base.x+cos(a)*d,base.y+sin(a)*d*.8,base.z+cos(a+1.6)*d);
      rendu.render(plancher,camera); ci.globalAlpha = 1/(i+1); ci.drawImage(rendu.domElement,0,0,image.width,image.height); assembler(); if(i===PASSES-1) nettete(avant); })];
  }
  // Photographie un Boo dans un coin du rendu, puis le range dans son cliche
  function tirer(b){
    const { objet, ou } = b, k = b.k; objet.rotation.set(0,b.angle+b.vers*.3*k+.05*sin(b.t*2.6)*k,.04*sin(b.t*3.4)*k); objet.position.y = DEMI+2.4*k+.5*sin(b.t*2.6)*k;
    spot.position.set(ou.x-D*.42,D*.30,ou.z+D*.16); spot.target.position.copy(objet.position); spot.shadow.camera.far = D*1.2;
    const taille = rendu.getSize(new T.Vector2), rr = rendu.getPixelRatio(), l = min(larg,taille.x), h = min(haut,taille.y);
    camera.setViewOffset(W,H,b.x,b.y,l,h); objet.visible = true; rendu.setClearColor(0,0); rendu.setViewport(0,0,l,h); rendu.setScissor(0,0,l,h); rendu.setScissorTest(true);
    animerEcran(b.rang,b.t,b.k>.02); rendu.render(plateau,camera);
    rendu.setScissorTest(false); rendu.setViewport(0,0,taille.x,taille.y); objet.visible = false; camera.clearViewOffset();
    const c = b.cliche.getContext('2d'); c.clearRect(0,0,b.cliche.width,b.cliche.height); c.drawImage(rendu.domElement,0,rendu.domElement.height-Math.round(h*rr),Math.round(l*rr),Math.round(h*rr),0,0,l*r,h*r);
  }
  function assembler(){ c2.drawImage(image,0,0); for(const b of boos) c2.drawImage(b.cliche,b.x*r,b.y*r); }
  const sous = e => { const o = toile.getBoundingClientRect(), x = e.clientX-o.left, y = e.clientY-o.top; return boos.findLast(b=>abs(x-b.cx)<larg*.3&&abs(y-b.cy)<haut*.33); };

  return {
    refleter(environnement){ plateau.environment = environnement; },
    installer, nom:e=>toile&&sous(e)?.nom,
    survoler(e){ const b = e?sous(e):null; if(b!==vise&&b) b.t = 0; vise = b||null; return !!b; },
    // Une image de plus. Renvoie vrai si le rendu a servi
    animer(dt,attendre){
      if(etapes.length){ if(attendre) return false; etapes.shift()(); return true; }
      let bouge = false; if(calme) return false;
      for(const b of boos){ const but = b===vise?1:0; if(!but&&b.k===0) continue; b.t += dt; b.v += (90*(but-b.k)-13*b.v)*dt; b.k += b.v*dt; if(!but&&abs(b.k)<.004&&abs(b.v)<.02) b.k = b.v = 0; tirer(b); bouge = true; }
      if(bouge) assembler(); return bouge;
    },
    // Fait n etapes d'un coup, et dit la part qui reste
    avancer(n){ const total = boos.length+PASSES; while(n--&&etapes.length) etapes.shift()(); return etapes.length/total; },
    get occupee(){ return etapes.length>0; },
  };
}

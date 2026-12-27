// Les messages ordinaires : des bulles « ok » en 3D, toutes grises, qui viennent flotter autour de Boo, dans la meme lumiere que lui (« Messages got boring. »).
// Quand on repart, elles s'ecartent, et l'une d'elles devient le chewing-gum de la soiree : elle va se poser exactement a sa place, s'arrondit et rosit.
//   const b = creerBulles(T);  monde.add(b.objet);  b.placer(k, { camera, W, H, s, gomme })
// k : 0 absentes, 1 toutes la, 2 parties. gomme : [x, y, rayon] du chewing-gum, en pixels de la page
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { PI, sin, cos, min, max, hypot } = Math;
const lisse = (a,b,x) => { const t = min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t); };

const CORPS = '#c9ccd6', LETTRES = '#767a87', GOMME = '#f59aae';
// Chaque bulle : sa place a l'ecran (0 a 1), sa largeur (part de la largeur du telephone, ou de la hauteur de l'ordinateur, bornee si la fenetre est etroite), sa profondeur en mm (derriere Boo : negatif), son inclinaison. La premiere devient le chewing-gum
const PLACES = {
  large:[[.40,.17,.27,10,.05],[.155,.15,.21,-30,-.08],[.27,.335,.17,-60,.1],[.905,.29,.30,16,-.1],[.90,.62,.25,-20,.08],[.885,.90,.32,22,.05],[.755,.955,.21,-30,-.06],[.51,.42,.18,-50,-.12],[.61,.885,.19,-30,.1],[.79,.09,.20,-46,.07],[.575,.06,.17,-60,-.05],[1.01,.45,.2,-60,.06],[.985,.78,.17,-60,-.1]],
  haut:[[.17,.155,.36,10,.06],[.40,.075,.24,-50,-.07],[.97,.215,.34,-16,-.08],[.03,.315,.33,-20,-.1],[.985,.36,.30,-40,.1],[.115,.47,.36,14,.08],[.90,.53,.36,16,-.05],[.47,.518,.17,-50,.07],[.70,.10,.19,-60,.08]] };
const OK = [      // les deux lettres d'Instrument Sans, demi-gras, en milliemes
  { rond:[298.7,255,272,265], trou:[298.7,255,140.7,163.7] },
  { trait:[[66.7,0],[66.7,726.7],[193.3,726.7],[193.3,0]] }, { trait:[[395.7,0],[164,265],[389,510],[541,510],[281.3,242],[287.7,289],[551,0]] } ];

export function creerBulles(T){
  const extruder = (forme,o) => { const g = new T.ExtrudeGeometry(forme,{ curveSegments:20, ...o }); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g,1e-3); m.computeVertexNormals(); return m; };
  const teinter = (g,c) => { const n = g.attributes.position.count, t = new T.Color(c), a = new Float32Array(n*3); for(let i=0;i<n;i++) t.toArray(a,i*3); g.setAttribute('color',new T.BufferAttribute(a,3)); return g; };
  // Le corps, large de deux : une pilule bien gonflee, avec sa petite queue en bas a gauche
  const corps = new T.Shape, r = .37, x = .43; corps.moveTo(-.30,-r); corps.lineTo(x,-r); corps.absarc(x,0,r,-PI/2,PI/2,false); corps.lineTo(-x,r); corps.absarc(-x,0,r,PI/2,PI*1.17,false); corps.quadraticCurveTo(-.80,-.40,-.90,-.50); corps.quadraticCurveTo(-.58,-.50,-.30,-r);
  const pieces = [teinter(extruder(corps,{ depth:.10, bevelEnabled:true, bevelThickness:.17, bevelSize:.2, bevelSegments:9 }).translate(0,0,-.05),CORPS)];
  const e = .00066, dx = 597, place = g => teinter(g.translate(-.5*(597+558)*e,-.255*1000*e,.19),LETTRES), extra = { depth:.05, bevelEnabled:true, bevelThickness:.012, bevelSize:.010, bevelSegments:2 };
  for(const l of OK){ const f = new T.Shape; if(l.rond){ const [a,b,c,d] = l.rond; f.absellipse(a*e,b*e,c*e,d*e,0,2*PI); const t = new T.Path, [p,q,u,v] = l.trou; t.absellipse(p*e,q*e,u*e,v*e,0,2*PI,true); f.holes.push(t); } else l.trait.forEach(([a,b],i)=>f[i?'lineTo':'moveTo']((a+dx)*e,b*e)); pieces.push(place(extruder(f,extra))); }
  const forme = mergeGeometries(pieces);
  // La meme bulle, faite cette fois en gonflant une boule : chaque point garde sa direction (vers), pour redevenir une boule sans un pli
  const queue = [[-.30,-.30],[-.72,-.10],[-.90,-.50]], ecartQueue = (x,y) => { let d = 1e9, dedans = true; for(let i=0;i<3;i++){ const [a,b] = queue[i], [p,q] = queue[(i+1)%3], u = p-a, w = q-b, t = min(1,max(0,((x-a)*u+(y-b)*w)/(u*u+w*w))); d = min(d,hypot(x-a-u*t,y-b-w*t)); if((x-a)*w-(y-b)*u<0) dedans = false; } return dedans?0:d; };
  const dans = (x,y,z) => { const e = max(0,min(hypot(max(0,Math.abs(x)-.43),y)-.37,ecartQueue(x,y))); return e<.2&&Math.abs(z)<.05+.17*Math.sqrt(1-(e/.2)**2); };
  const gonflee = () => { let g = new T.SphereGeometry(1,104,76); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g,1e-5); const p = g.attributes.position, v = p.clone();
    for(let i=0;i<p.count;i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let a = 0, b = 1.4; for(let k=0;k<14;k++){ const c = (a+b)/2; if(dans(x*c,y*c,z*c)) a = c; else b = c; } p.setXYZ(i,x*a,y*a,z*a); } g.computeVertexNormals();
    const lettres = pieces.slice(1).map(l=>{ const q = l.clone(), w = q.attributes.position.clone(); for(let i=0;i<w.count;i++){ const n = hypot(w.getX(i),w.getY(i),w.getZ(i)); w.setXYZ(i,w.getX(i)/n*.9,w.getY(i)/n*.9,w.getZ(i)/n*.9); } q.setAttribute('vers',w); return q; }); g.setAttribute('vers',v); return mergeGeometries([teinter(g,CORPS),...lettres]); };
  // rond : 0 une bulle de message, 1 une boule de rayon 1, rose. Les lettres rentrent dedans
  const matiere = rond => { const m = new T.MeshPhysicalMaterial({ vertexColors:true, roughness:.46, clearcoat:.3, clearcoatRoughness:.3 }); if(!rond) return m;
    m.onBeforeCompile = s => { s.uniforms.rond = rond; s.uniforms.rose = { value:new T.Color(GOMME) }; s.vertexShader = s.vertexShader.replace('#include <common>','#include <common>\nuniform float rond; attribute vec3 vers;')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(mix(normal,normalize(vers),rond));').replace('#include <begin_vertex>','vec3 transformed=mix(position,vers,rond);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nuniform float rond; uniform vec3 rose;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,rose,smoothstep(.15,.85,rond));')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=rose*rond*rond*(.34+.38*max(0.,normal.y*.5+normal.z*.5));'); }; return m; };      // la nuit tombe, elle garde un peu de lumiere : celle de la fete
  const rond = { value:0 }, NB = max(PLACES.large.length,PLACES.haut.length)-1, nuee = new T.InstancedMesh(forme,matiere(),NB), elue = new T.Mesh(gonflee(),matiere(rond)), objet = new T.Group; objet.add(nuee,elue); objet.visible = false; nuee.frustumCulled = elue.frustumCulled = false;
  const O = new T.Object3D, a = new T.Vector3, b = new T.Vector3, d = new T.Vector3;
  // Le point du monde qui se voit au pixel (x, y), a la profondeur z ; et combien de mm y fait un pixel
  const viser = (v,x,y,z,c) => { v.set(x/c.W*2-1,1-y/c.H*2,.5).unproject(c.camera); d.copy(v).sub(c.camera.position); return v.copy(c.camera.position).addScaledVector(d,(z-c.camera.position.z)/d.z); };
  const poser = (o,x,y,z,taille,c) => { viser(a,x,y,z,c); viser(b,x+100,y,z,c); o.position.copy(a); o.scale.setScalar(taille*a.distanceTo(b)/200); };      // taille : la largeur voulue, en pixels ; la forme fait 2 de large
  return { objet,
    placer(k,c){ objet.visible = k>.02&&k<2; if(!objet.visible) return; const { W, H, s, gomme } = c, tel = W<H*.9, L = tel?PLACES.haut:PLACES.large, cote = tel?W:min(H,W*.58), cx = tel?.5:.68, cy = tel?.3:.45;
      for(let i=0;i<=NB;i++){ const o = i?O:elue, p = L[i]; if(!p){ O.scale.setScalar(0); O.updateMatrix(); nuee.setMatrixAt(i-1,O.matrix); continue; }
        // Elles viennent de dehors, chacune a son moment, et repartent par ou elles sont venues
        const retard = i*.37%1*.3, entre = 1-lisse(.12+retard,.68+retard,k), part = i?lisse(1.02,1.40,k):0, ux = p[0]-cx, uy = (p[1]-cy)*H/W, n = hypot(ux,uy)||1, loin = entre*.85+part*.95, f = i*2.4;
        let x = (p[0]+ux/n*loin+.006*sin(s*.5+f))*W, y = p[1]*H+uy/n*loin*W+.011*H*sin(s*.62+f*1.7), t = p[2]*cote, tourne = p[4]+.035*sin(s*.4+f), lacet = .16*sin(s*.36+f*1.3), z = p[3];
        if(!i){ const v = lisse(1.02,1.42,k); rond.value = lisse(1.08,1.38,k); if(v&&gomme){ x += (gomme[0]-x)*v; y += (gomme[1]-y)*v; t += (gomme[2]*2-t)*v; tourne *= 1-v; lacet *= 1-v; } }
        o.rotation.set(-.06+.05*cos(s*.45+f),lacet,tourne); poser(o,x,y,z,t,c); if(i){ O.updateMatrix(); nuee.setMatrixAt(i-1,O.matrix); } }
      nuee.instanceMatrix.needsUpdate = true; nuee.visible = k<1.5; },
    // Tout dessiner une fois d'avance
    montrer(oui){ objet.visible = nuee.visible = oui; } };
}

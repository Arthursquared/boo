// Les quatre personnages, en 3D legere, prets a vivre. Fabriques par sources/personnages/export.py, a partir de personnages-boo, jamais redessines ici.
//   const gens = await chargerPersonnages(charger, ['chignon','lunettes','frange','boucles']);   charger(nom) rend un ArrayBuffer deja decompresse
//   const p = gens.creer('chignon'); scene.add(p.objet);
//   gens.creer('frange',{ haut:'#5E8C6A', bas:'#D9C7A8' })     la meme personne, habillee autrement ; un dernier « true » : trois fois plus legere, pour le fond ou le telephone
//   p.faire('course'); p.vivre(t, dt);          le geste change en douceur ; vivre se rappelle a chaque image
//   p.os.brasD.rotation.x = -1                  pour bouger un os soi-meme : apres vivre()
//   p.visage({ rire:true, yeux:false })         rire ou sourire, yeux ouverts ou fermes (il cligne tout seul)
// Reperes : y en haut, le visage vers +z, pieds a l'origine, 6,3 de haut. Os a zero : debout, bras le long du corps (le modele a les bras ecartes, on les ramene).
// Tourner un os autour de x : vers l'arriere si positif (cuisse, bras), le genou se plie en positif, le coude en negatif.
import * as T from 'three';
const { sin, cos, abs, max, min, PI, exp } = Math;
export const NOMS = ['chignon','lunettes','frange','boucles'];
export const TAILLE = 6.3;

/* ---------- La matiere : une seule pour tout le monde. Couleur, brillance et ombre de contact sont rangees dans les sommets. ---------- */
// 1 : couleurs fideles ; 1.28 : soutenues, pour un rendu AgX, qui palit
export const soutien = { value:1.28 };
export const matiere = new T.MeshStandardMaterial({ roughness:.7 });
matiere.onBeforeCompile = s => { s.uniforms.soutien = soutien;
  s.vertexShader = s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 ton; attribute float grain; varying vec4 vTon; varying float vGrain;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTon=ton; vGrain=grain;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vTon; varying float vGrain; uniform float soutien;')
    .replace('#include <color_fragment>','{ vec3 t=pow(vTon.rgb,vec3(2.2)); diffuseColor.rgb*=max(mix(vec3(dot(t,vec3(.21,.72,.07))),t,soutien),0.); }').replace('#include <roughnessmap_fragment>','float roughnessFactor=vGrain;')
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      { float o=vTon.a; reflectedLight.indirectDiffuse*=o; reflectedLight.indirectSpecular*=o; reflectedLight.directDiffuse*=mix(vec3(.72,.60,.58),vec3(1.),o);
        float bord=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.); reflectedLight.indirectDiffuse+=diffuseColor.rgb*bord*.35*o; }`);
};

/* ---------- Les fichiers ---------- */
function lire(tampon){
  const n = new DataView(tampon).getUint32(0,true), e = JSON.parse(new TextDecoder().decode(new Uint8Array(tampon,4,n))), d = 4+n, lots = {};
  for(const [nom,l] of Object.entries(e.lots)){
    const s = l.s, pos = new Uint16Array(tampon,d+l.pos,s*3), nor = new Int8Array(tampon,d+l.nor,s*3), cou = new Uint8Array(tampon,d+l.cou,s*6), osn = new Uint8Array(tampon,d+l.osn,s*3), osp = new Uint8Array(tampon,d+l.osp,s*3);
    const P = new Float32Array(s*3), N = new Int8Array(s*4), C = new Uint8Array(s*4), I = new Uint8Array(s*4), W = new Uint8Array(s*4);
    for(let i=0;i<s;i++) for(let k=0;k<4;k++){ if(k<3){ P[i*3+k] = l.a[k]+pos[i*3+k]/65535*(l.b[k]-l.a[k]); N[i*4+k] = nor[i*3+k]; C[i*4+k] = cou[i*6+k]; I[i*4+k] = osn[i*3+k]; W[i*4+k] = osp[i*3+k]; } else { N[i*4+3] = cou[i*6+3]>>1; C[i*4+3] = cou[i*6+4]; } }
    const g = lots[nom] = new T.BufferGeometry, n4 = new T.InterleavedBuffer(N,4);
    g.setAttribute('position',new T.BufferAttribute(P,3)); g.setAttribute('normal',new T.InterleavedBufferAttribute(n4,3,0,true)); g.setAttribute('grain',new T.InterleavedBufferAttribute(n4,1,3,true)); g.setAttribute('ton',new T.BufferAttribute(C,4,true));
    if(nom==='corps'||nom==='moyen') g.userData.tenue = Uint8Array.from({ length:s },(_,i)=>cou[i*6+5]);
    g.setAttribute('skinIndex',new T.BufferAttribute(I,4)); g.setAttribute('skinWeight',new T.BufferAttribute(W,4,true)); g.setIndex(new T.BufferAttribute(new Uint16Array(tampon,d+l.tri,l.t*3),1)); g.computeBoundingSphere();
  }
  return { ecart:e.ecart, tenue:e.tenue, os:e.os, lots };
}

/* ---------- Les gestes : t en secondes, chacun rend des angles. h : hauteur du bassin ajoutee, av : penche ---------- */
const R = (x=0,y=0,z=0) => [x,y,z];
// Deux bras en miroir : (avant, ecart, coude)
const bras = (x,z,c,x2=x,z2=z,c2=c) => ({ brasG:R(x,0,-z), avantG:R(-c), brasD:R(x2,0,z2), avantD:R(-c2) });
const foulee = (t,cadence,ampl,genou,leve) => { const f = t*cadence, j = p => ({ c:-ampl*sin(p)-ampl*.12, g:genou*max(0,cos(p))**1.2+.12 }), a = j(f), b = j(f+PI); return { f, cuisseG:R(a.c), tibiaG:R(a.g), piedG:R(-a.c*.35-a.g*.25), cuisseD:R(b.c), tibiaD:R(b.g), piedD:R(-b.c*.35-b.g*.25), h:abs(cos(f))*leve-leve*.55 }; };
export const GESTES = {
  repos(t){ const r = sin(t*1.7); return { ...bras(.03+.02*r,.13+.02*r,.16), hanches:R(0,0,.02*sin(t*.55)), tronc:R(.015*r,.03*sin(t*.4),-.02*sin(t*.55)), cou:R(-.02*r+.03*sin(t*.63),.14*sin(t*.47),.05*sin(t*.38)), h:0 }; },
  regarde(t){ const r = sin(t*1.5), l = sin(t*.9); return { ...bras(.05,.12,.2+.03*r), hanches:R(0,0,.05*l), cuisseG:R(0,0,-.05*l), cuisseD:R(0,0,-.05*l), tronc:R(-.03,0,-.05*l), cou:R(-.20+.02*r,.05*sin(t*.4),.08*l), h:0 }; },
  marche(t){ const m = foulee(t,5.2,.50,.75,.10), s = sin(m.f); return { ...m, ...bras(.45*s,.14,.35,-.45*s,.14,.35), hanches:R(.03,.10*s,.03*s), tronc:R(.03,-.18*s,-.04*s), cou:R(-.04,.08*s,.05*s) }; },
  course(t){ const m = foulee(t,10.5,.92,1.55,.42), s = sin(m.f); return { ...m, ...bras(.95*s,.26,1.45,-.95*s,.26,1.45), hanches:R(.14,.14*s,0), tronc:R(.10,-.30*s,.04*s), cou:R(-.16,.12*s,.08*s) }; },
  coucou(t){ const a = sin(t*8.5); return { brasG:R(.03,0,-.13), avantG:R(-.16), brasD:R(-.12,0,2.35+.10*a), avantD:R(0,0,.42+.38*a), hanches:R(0,0,-.04), tronc:R(0,0,.05+.02*a), cou:R(-.02,0,-.12+.03*a), h:.02*abs(a) }; },
  saute(t){ const p = (t*1.55)%1, v = p<.62?sin(p/.62*PI):0, plie = p<.62?0:sin((p-.62)/.38*PI), g = .85*plie; return { ...bras(-.15,2.3+.35*v-1.2*plie,.35), cuisseG:R(-g,0,-.10*v), cuisseD:R(-g,0,.10*v), tibiaG:R(g*1.9+.5*v), tibiaD:R(g*1.9+.35*v), piedG:R(-g*.9+.4*v), piedD:R(-g*.9+.4*v), hanches:R(.05*plie), tronc:R(.12*plie-.06*v), cou:R(-.12*v+.05*plie,0,.06*sin(t*3)), h:1.15*v-.42*plie }; },
  applaudit(t){ const a = abs(sin(t*9)); return { brasG:R(-.95,0,-.10+.10*a), avantG:R(-.95,0,.42-.20*a), brasD:R(-.95,0,.10-.10*a), avantD:R(-.95,0,-.42+.20*a), hanches:R(), tronc:R(-.02,.04*sin(t*2.2),.03*sin(t*2.2)), cou:R(-.08,0,.08*sin(t*2.2)), h:.05*a }; },
  danse(t){ const s = sin(t*5.2), d = abs(cos(t*5.2)); return { ...bras(-.4-.3*s,.55,1.5,-.4+.3*s,.55,1.5), hanches:R(0,.10*s,.12*s), cuisseG:R(-.18-.12*s,0,-.12*s), cuisseD:R(-.18+.12*s,0,-.12*s), tibiaG:R(.32+.2*s), tibiaD:R(.32-.2*s), piedG:R(-.14-.08*s), piedD:R(-.14+.08*s), tronc:R(.02,-.12*s,-.16*s), cou:R(-.04,.1*s,.16*s), h:-.09-.08*d }; },
  assis(t){ const r = sin(t*1.6), b = sin(t*2.4); return { ...bras(-.52,.10,.42), cuisseG:R(-1.5,0,-.04), cuisseD:R(-1.5,0,.04), tibiaG:R(1.45+.16*b), tibiaD:R(1.45-.16*b), piedG:R(.05), piedD:R(.05), hanches:R(-.03), tronc:R(.05+.015*r), cou:R(-.10,.12*sin(t*.5),.05*sin(t*.7)), h:0 }; },
};
const OS = ['hanches','tronc','cou','brasG','avantG','mainG','brasD','avantD','mainD','cuisseG','tibiaG','piedG','cuisseD','tibiaD','piedD'], NUL = [0,0,0];

// La meme personne, habillee autrement : on ne change que la couleur du haut, du bas ou des baskets
function rhabiller(modele, tenue, lot){
  const g = lot.clone(), vieux = lot.attributes.ton.array, C = new Uint8Array(vieux), lin = h=>new T.Color(h), r = [null,...['haut','bas','basket'].map((n,i)=>{ if(!tenue[n]) return null; const a = lin(modele.tenue[i+1]), b = lin(tenue[n]); return [b.r/max(a.r,.004),b.g/max(a.g,.004),b.b/max(a.b,.004)]; })];
  lot.userData.tenue.forEach((t,i)=>{ if(r[t]) for(let k=0;k<3;k++) C[i*4+k] = min(255,255*(((vieux[i*4+k]/255)**2.2)*r[t][k])**(1/2.2)); }); g.setAttribute('ton',new T.BufferAttribute(C,4,true)); return g;
}

/* ---------- Une personne ---------- */
function creer(modele, rang, tenue, leger){
  const lot = modele.lots[leger?'moyen':'corps'], objet = new T.Group, os = {}, liste = [], inverses = [], m = new T.Matrix4, q = new T.Matrix4;
  modele.os.forEach((o,i)=>{ const b = liste[i] = os[o.n] = new T.Bone, pere = o.p<0?null:modele.os[o.p], bout = /^(avant|main)/.test(o.n), cote = o.n.endsWith('G')?-1:1, a = /^(bras|avant|main)/.test(o.n)?cote*modele.ecart:0; b.name = o.n;
    if(bout) b.position.set(0,-Math.hypot(...o.c.map((c,k)=>c-pere.c[k])),0); else b.position.set(...o.c.map((c,k)=>c-(pere?pere.c[k]:0)));
    if(pere) liste[o.p].add(b); inverses.push(m.makeTranslation(...o.c).multiply(q.makeRotationZ(a)).clone().invert()); });
  const corps = new T.SkinnedMesh(tenue?rhabiller(modele,tenue,lot):lot,matiere); corps.castShadow = corps.receiveShadow = true; corps.frustumCulled = false; objet.add(liste[0],corps); corps.bind(new T.Skeleton(liste,inverses),new T.Matrix4);
  const visages = {}; for(const n of ['ouverts','fermes','sourire','rire']){ const v = visages[n] = new T.Mesh(modele.lots[n],matiere); v.position.set(...modele.os[2].c.map(c=>-c)); v.receiveShadow = true; os.cou.add(v); }
  const base = os.hanches.position.y, etat = {}, but = {}; for(const n of OS) etat[n] = [0,0,0]; etat.h = 0;
  let geste = 'repos', ancien = null, melange = 1, debut = 0, vieux = 0, yeux = true, rire = false, cil = 1+rang*1.3, neuf = false;
  const montrer = ferme => { visages.ouverts.visible = !ferme; visages.fermes.visible = ferme; visages.sourire.visible = !rire; visages.rire.visible = rire; }; montrer(false);
  return { objet, os, decalage:rang*2.37,
    get geste(){ return geste; },
    faire(nom){ if(nom===geste) return this; ancien = geste; vieux = debut; geste = nom; melange = 0; neuf = true; return this; },
    visage(v){ if('rire' in v) rire = v.rire; if('yeux' in v) yeux = v.yeux; return this; },
    vivre(t,dt=.016){ const s = t+this.decalage; melange = min(1,melange+dt*4.5); const k = melange*melange*(3-2*melange), a = GESTES[geste](s), b = k<1&&ancien?GESTES[ancien](s):null;
      for(const n of OS){ const u = a[n]||NUL, w = b?b[n]||NUL:u; os[n].rotation.set(w[0]+(u[0]-w[0])*k,w[1]+(u[1]-w[1])*k,w[2]+(u[2]-w[2])*k); }
      const h = b?b.h+(a.h-b.h)*k:a.h; os.hanches.position.y = base+h;
      if(s>cil+.13) cil = s+1.6+3.2*abs(sin(s*12.9)); montrer(!yeux||s>cil); return this; } };
}
export async function chargerPersonnages(charger, noms = NOMS){
  const modeles = Object.fromEntries(await Promise.all(noms.map(async n=>[n,lire(await charger(n))]))); let rang = 0;
  return { noms, creer:(nom,tenue,leger)=>creer(modeles[nom],rang++,tenue,leger) };
}

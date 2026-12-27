// Le theatre : fait vivre les scenes en 3D dans la page, avec le seul moteur du site (celui de boo.js).
// Chaque scene est un module : creer({ T, charger, personnages, boo }) rend { scene, camera, cadrer(l,h), animer(t,dt), toucher?(x,y), viser?(x,y), exposition?, immobile?, repetition? }, immobile = le moment montre si on a demande moins d'animations ; repetition = les endroits (forcer) a peindre une fois d'avance, pour que rien ne se fabrique en route.
// Elle est preparee d'avance, quand la page est calme (preparer), ou a l'approche si on va plus vite ; elle est calculee seulement quand on la voit, puis copiee dans la toile de sa section.
import * as T from 'three';
import { chargerPersonnages } from './personnages.js';
import { creerCadence } from '../cadence.js';
const { min, round } = Math;
const TROUPE = ['mariniere','chignon','afro','frange','boucles'];      // tout le monde, charge une seule fois pour toutes les scenes

export function creerTheatre(boo){
  const { rendu, fichier } = boo, scenes = [], taille = new T.Vector2; let troupe;
  const lire = nom => fichier(nom,()=>{}), charger = nom => lire('scenes/'+nom+'.txt');
  // section : l'element qui porte la toile ; module : () => import(...)
  // net : sa finesse de depart sur ordinateur, en points par pixel de la page
  // gens : elle a besoin des personnages communs
  // premiere : elle se prepare avant les autres
  // points : la scene se montre en gros points, comme l'ecran de Boo ; c'est leur taille, en pixels de la page
  function monter(section, module, { points=0, net=1.6, gens=true, premiere=false }={}){
    const toile = section.querySelector('canvas'), c = toile.getContext('2d'), s = { vue:false, prete:false, sale:true }; scenes[premiere?'unshift':'push'](s); let W = 0, H = 0, appel; s.cadence = creerCadence(()=>{},{ de:innerWidth<700?2:net, plancher:1 });
    const dimensions = () => { if(!points){ W = toile.clientWidth; H = toile.clientHeight; return; } W = Math.ceil(section.clientWidth/points)*points; H = Math.ceil(section.clientHeight/points)*points; toile.style.width = W+'px'; toile.style.height = H+'px'; section.style.setProperty('--point',points+'px'); };
    const mesurer = () => { dimensions(); s.sale = true; if(s.prete&&W&&H) s.piece.cadrer(W,H); };
    s.appeler = () => appel ??= (async () => { try { const p = gens&&await (troupe ??= chargerPersonnages(n=>lire('gens/'+n+'.txt'),TROUPE)); s.piece = await (await module()).creer({ T, charger, personnages:p, boo }); dimensions(); W ||= innerWidth; H ||= innerHeight; s.piece.cadrer(W,H); rendu.compileAsync&&await Promise.race([rendu.compileAsync(s.piece.scene,s.piece.camera).catch(()=>{}),new Promise(f=>setTimeout(f,5000))]); s.prete = true; s.neuve = s.piece.repetition?.length||2; s.quandPrete?.(); } catch(e){ console.warn('Scene absente :',e.message); } })();
    new IntersectionObserver(([e])=>{ if(e.isIntersecting) s.appeler(); },{ rootMargin:'160% 0px' }).observe(section);
    new IntersectionObserver(([e])=>{ s.vue = e.intersectionRatio>.004; },{ threshold:[0,.005,.02] }).observe(section);
    new ResizeObserver(mesurer).observe(points?section:toile);
    section.addEventListener('click',e=>{ if(!s.prete||!s.piece.toucher) return; const b = toile.getBoundingClientRect(); s.piece.toucher((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2); });
    section.addEventListener('pointermove',e=>{ if(e.pointerType!=='mouse'||!s.prete||!s.piece.viser) return; const b = toile.getBoundingClientRect(); section.style.cursor = s.piece.viser((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2)?'pointer':''; });
    // Rend l'image dans un coin du moteur, a la finesse voulue, puis la copie
    s.peindre = (t,dt,finesse) => {
      rendu.getSize(taille); if(!W||!H||W>taille.x+points+1||H>taille.y+points+1) return;
      const r = rendu.getPixelRatio(), q = points?2/points:min(finesse,r), l = round(W*q), h = round(H*q), ton = rendu.toneMappingExposure, res = rendu.transmissionResolutionScale;
      s.piece.animer(t,dt); s.piece.avant?.(rendu); const L = points?W/points:l, Q = points?H/points:h; if(toile.width!==L||toile.height!==Q){ toile.width = L; toile.height = Q; }
      rendu.toneMappingExposure = s.piece.exposition||1; rendu.transmissionResolutionScale = .5; rendu.setClearColor(0,0); rendu.setViewport(0,0,l/r,h/r); rendu.setScissor(0,0,l/r,h/r); rendu.setScissorTest(true);
      rendu.shadowMap.autoUpdate = s.pair = !s.pair; if(s.pair) rendu.shadowMap.needsUpdate = true; rendu.render(s.piece.scene,s.piece.camera); rendu.shadowMap.autoUpdate = true; rendu.info.render.frame++;      // les ombres une image sur deux ; three compte les images, et sans ce pas de plus les squelettes auraient une image de retard sur les yeux
      ici.tri = [rendu.info.render.triangles,rendu.info.render.calls]; rendu.setScissorTest(false); rendu.setViewport(0,0,taille.x,taille.y); rendu.toneMappingExposure = ton; rendu.transmissionResolutionScale = res;
      c.clearRect(0,0,L,Q); c.drawImage(rendu.domElement,0,rendu.domElement.height-h,l,h,0,0,L,Q); section.classList.add('vivant'); s.sale = false;
    };
    return s;
  }
  const ici = { monter, scenes,
    // Fabrique les scenes l'une apres l'autre, bien avant qu'on y arrive. calmer() rend une promesse : la page ne bouge plus
    async preparer(calmer){ for(const s of scenes){ await calmer(); await s.appeler(); } },
    // Rend vrai si une image a ete calculee. Une scene neuve est peinte deux fois sans qu'on la voie : la carte graphique recoit tout a ce moment-la, pas quand on arrive
    animer(t,dt,calme,tranquille=true,ecart=dt*1000){ let fait = false; for(const s of scenes){ if(!s.prete) continue; if(!s.vue||s.dort){ s.cadence.oublier();      // dort : on passe devant sans la voir
         if(s.neuve&&tranquille&&!fait){ const R = s.piece.repetition; if(R) s.piece.forcer(R[R.length-s.neuve]); s.neuve--; s.peindre(t/1000,.016,s.cadence.finesse); s.sale = true; fait = true; } continue; }
        if(calme&&!s.sale) continue; s.neuve = 0; s.peindre(calme?s.piece.immobile||4:t/1000,dt,s.cadence.finesse); if(!calme) s.cadence.passer(ecart); fait = true; } return fait; } };
  return ici;
}

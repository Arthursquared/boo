// Le theatre : fait vivre les scenes en 3D dans la page, avec le seul moteur du site (celui de boo.js).
// Chaque scene est un module : creer({ T, charger, personnages, boo }) rend { scene, camera, cadrer(l,h), animer(t,dt), toucher?(x,y), viser?(x,y), exposition?, immobile? }, immobile = le moment montre si on a demande moins d'animations.
// Elle est chargee a l'approche, calculee seulement quand on la voit, puis copiee dans la toile de sa section.
import * as T from 'three';
import { chargerPersonnages } from './personnages.js';
const { min, max, round } = Math;

export function creerTheatre(boo){
  const { rendu, fichier } = boo, scenes = [], taille = new T.Vector2; const troupes = {}, fiches = {};
  const lire = nom => fichier(nom,()=>{}), charger = nom => lire('scenes/'+nom+'.txt');
  // section : l'element qui porte la toile ; module : () => import(...)
  function monter(section, module, noms){
    const toile = section.querySelector('canvas'), c = toile.getContext('2d'), s = { vue:false, prete:false, sale:true }; scenes.push(s); let W = 0, H = 0, appelee = false;
    const mesurer = () => { W = toile.clientWidth; H = toile.clientHeight; s.sale = true; if(s.prete&&W&&H) s.piece.cadrer(W,H); };
    const appeler = async () => { if(appelee) return; appelee = true; try { const p = await (troupes[noms||''] ??= chargerPersonnages(n=>fiches[n] ??= lire('gens/'+n+'.txt'),noms)); s.piece = await (await module()).creer({ T, charger, personnages:p, boo }); W = toile.clientWidth; H = toile.clientHeight; s.piece.cadrer(W,H); rendu.compileAsync&&await Promise.race([rendu.compileAsync(s.piece.scene,s.piece.camera).catch(()=>{}),new Promise(f=>setTimeout(f,5000))]); s.prete = true; } catch(e){ console.warn('Scene absente :',e.message); } };
    new IntersectionObserver(([e])=>{ if(e.isIntersecting) appeler(); },{ rootMargin:'160% 0px' }).observe(section);
    new IntersectionObserver(([e])=>{ s.vue = e.isIntersecting; }).observe(section);
    new ResizeObserver(mesurer).observe(toile);
    section.addEventListener('click',e=>{ if(!s.prete||!s.piece.toucher) return; const b = toile.getBoundingClientRect(); s.piece.toucher((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2); });
    section.addEventListener('pointermove',e=>{ if(e.pointerType!=='mouse'||!s.prete||!s.piece.viser) return; const b = toile.getBoundingClientRect(); section.style.cursor = s.piece.viser((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2)?'pointer':''; });
    // Rend l'image dans un coin du moteur, a la finesse voulue, puis la copie
    s.peindre = (t,dt,finesse) => {
      rendu.getSize(taille); if(!W||!H||W>taille.x+1||H>taille.y+1) return;
      const r = rendu.getPixelRatio(), q = min(finesse,r), l = round(W*q), h = round(H*q), ton = rendu.toneMappingExposure, res = rendu.transmissionResolutionScale;
      s.piece.animer(t,dt); if(toile.width!==l||toile.height!==h){ toile.width = l; toile.height = h; }
      rendu.toneMappingExposure = s.piece.exposition||1; rendu.transmissionResolutionScale = .5; rendu.setClearColor(0,0); rendu.setViewport(0,0,l/r,h/r); rendu.setScissor(0,0,l/r,h/r); rendu.setScissorTest(true);
      rendu.shadowMap.autoUpdate = s.pair = !s.pair; if(s.pair) rendu.shadowMap.needsUpdate = true; rendu.render(s.piece.scene,s.piece.camera); rendu.shadowMap.autoUpdate = true; rendu.info.render.frame++;      // les ombres une image sur deux ; three compte les images, et sans ce pas de plus les squelettes auraient une image de retard sur les yeux
      ici.tri = [rendu.info.render.triangles,rendu.info.render.calls]; rendu.setScissorTest(false); rendu.setViewport(0,0,taille.x,taille.y); rendu.toneMappingExposure = ton; rendu.transmissionResolutionScale = res;
      c.clearRect(0,0,l,h); c.drawImage(rendu.domElement,0,rendu.domElement.height-h,l,h,0,0,l,h); section.classList.add('vivant'); s.sale = false;
    };
    return s;
  }
  let finesse = innerWidth<700?2:1.6, lentes = 0, vues = 0;
  const ici = { monter, scenes,
    // Rend vrai si une image a ete calculee.
    animer(t,dt,calme){ let fait = false; for(const s of scenes){ if(!s.vue||!s.prete||calme&&!s.sale) continue; s.peindre(calme?s.piece.immobile||4:t/1000,dt,finesse); fait = true; }
      if(fait&&!calme&&++vues>60){ if(dt>.028) lentes++; if(vues>140){ if(lentes>40) finesse = max(1,finesse*.82); vues = lentes = 0; } } return fait; } };
  return ici;
}

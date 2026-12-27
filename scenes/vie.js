// Sa petite vie : le vrai Boo, avec ses vrais ecrans, qu'on essaie sur la page. Le bouton jaune fait tout, le rose recule, la molette tourne pour choisir et son clic coupe le son, sur l'objet et sur les touches dessous.
// Les ecrans viennent de vrai-ecran.js, fabrique avec la demo du telephone ; « Or let them be » montre ses journees (ecran.js, scene « journee »).
import { creerVraiEcran } from '../vrai-ecran.js';
import { creerFond } from '../famille.js';
import { JOURNEE, pourSoi } from '../ecran.js';
const { sin, exp, PI, min, max, atan2 } = Math;
const PIROUETTE = .8;      // la duree du tour, en secondes
const TOUCHES = { secousse:[['secouer','Shake Boo']], jaune:[['jaune','Open']], reponse:[['jaune','Yes'],['rose','No']], molette:[['tourner','Turn the dial']], choix:[['tourner','Turn the dial'],['jaune','That one']] };

export const creerVie = section => ({ async creer({ T, boo }){
  const scene = new T.Scene, camera = new T.PerspectiveCamera(16,1,50,2000), socle = new T.Group, b = boo.exemplaire('blue'), actes = section.querySelector('.actes'), onglets = [...section.querySelectorAll('[role=tab]')];
  scene.environment = boo.monde.environment; scene.environmentRotation.copy(boo.monde.environmentRotation); scene.environmentIntensity = .85; scene.add(creerFond(T,'#f4f4f3'));
  const lampe = new T.DirectionalLight('#fff4e6',2.2); lampe.position.set(-90,120,140); scene.add(lampe); b.objet.position.y = -2; socle.add(b.objet); scene.add(socle);
  const piece = n => b.objet.getObjectByName(n), jaune = piece('touche1'), rose = piece('touche2'), axe = new T.Group; b.objet.updateMatrixWorld(true); const milieu = o => b.objet.worldToLocal(new T.Box3().setFromObject(o).getCenter(new T.Vector3)); axe.position.copy(milieu(piece('molette_face'))).setZ(0); b.objet.add(axe); axe.updateMatrixWorld(true); for(const n of ['molette_flanc','molette_face']) axe.attach(piece(n));
  for(const o of [jaune,rose]) o.userData = { z:o.position.z, e:0, ou:milieu(o) }; axe.userData.ou = axe.position;

  const ecran = await creerVraiEcran({ base:new URL('../vrais-ecrans/',import.meta.url) }); let moment = '', demande = '', pirouette = -9, choc = -9, tour = 0, vise = 0, sens = 1, t0 = 0, maintenant = 0, regard = { x:0, y:0, vx:0, vy:0 }, heure = -1;
  const bouton = (geste,mot) => { const e = Object.assign(document.createElement('button'),{ type:'button', className:'touche '+geste, textContent:mot }); e.onclick = () => faire(geste); return e; };
  const montrerActes = etat => { const L = TOUCHES[etat.attend]||[], cle = L.join(); if(cle===actes.dataset.cle) return; actes.dataset.cle = cle; const garde = document.activeElement?.parentNode===actes; actes.replaceChildren(...L.map(l=>bouton(...l))); if(garde) actes.querySelector('button')?.focus(); };
  ecran.quand = montrerActes;
  const faire = geste => { if(moment==='journee') return;
    if(geste==='secouer'){ if(ecran.secouer()) choc = maintenant; else if(moment!=='paquet') choc = maintenant; }
    else if(geste==='tourner'){ vise += sens*PI/3; if(!ecran.tourner(sens)&&ecran.etat.phase==='menu'){ sens = -sens; ecran.tourner(sens); vise += sens*2*PI/3; } }
    else if(geste==='cliquer') ecran.cliquer();
    else { (geste==='jaune'?jaune:rose).userData.e = 1; ecran[geste](); } navigator.vibrate?.(12); };
  // Changer d'onglet : Boo fait un tour sur lui-meme, et le nouvel ecran arrive pendant qu'on voit son dos
  const choisir = async nom => { if(nom===demande) return; const avant = moment; demande = nom; for(const o of onglets) o.ariaSelected = o.dataset.moment===nom;
    if(avant){ pirouette = maintenant; if(nom!=='journee') ecran.preparer(nom).catch(()=>{}); await new Promise(f=>setTimeout(f,PIROUETTE*450)); if(demande!==nom) return; } moment = nom; t0 = maintenant; heure = -1; delete actes.dataset.cle; actes.replaceChildren();
    if(nom!=='journee'){ await ecran.montrer(nom).catch(()=>{}); if(moment===nom) montrerActes(ecran.etat); } if(avant&&avant!=='journee'&&avant!==moment) ecran.liberer(avant); };
  await choisir(onglets[0].dataset.moment);

  // Ce qu'on touche sur Boo : l'ecran d'abord, puis les reperes de l'objet, en millimetres
  const rayon = new T.Raycaster, plan = new T.Plane, n = new T.Vector3, p = new T.Vector3;
  const sous = (x,y) => { if(max(Math.abs(x),Math.abs(y))>1) return ''; rayon.setFromCamera({ x, y },camera); socle.updateMatrixWorld(true); n.set(0,0,1).transformDirection(b.objet.matrixWorld); p.set(0,0,9).applyMatrix4(b.objet.matrixWorld); plan.setFromNormalAndCoplanarPoint(n,p); if(!rayon.ray.intersectPlane(plan,p)) return ''; b.objet.worldToLocal(p);
    const loin = o => Math.hypot(p.x-o.userData.ou.x,p.y-o.userData.ou.y); return loin(jaune)<6?'jaune':loin(rose)<6?'rose':loin(axe)<10?(['molette','choix'].includes(ecran.etat.attend)?'tourner':'cliquer'):Math.abs(p.x)<23&&Math.abs(p.y)<28?'secouer':''; };
  const tourner = p => p<=0||p>=1?0:2*PI*(p<.5?4*p*p*p:1-(2-2*p)**3/2);
  return { scene, camera, exposition:1, immobile:3, choisir:i=>choisir(onglets[i].dataset.moment),      // l'onglet vient du defilement (voir la page)
   
    toucher(x,y){ const g = sous(x,y); if(g) faire(g); }, viser(x,y){ regard.vx = min(1,max(-1,x)); regard.vy = min(1,max(-1,y)); return !!sous(x,y); },
    cadrer(l,h){ camera.aspect = l/h; const H = max(64,60/(l/h)); camera.position.set(0,0,H/2/Math.tan(8*PI/180)); camera.lookAt(0,0,0); camera.updateProjectionMatrix(); },
    animer(t,dt){ maintenant = t; const k = t-choc, r = regard; r.x += (r.vx-r.x)*(1-exp(-dt*5)); r.y += (r.vy-r.y)*(1-exp(-dt*5));
      const s = k>=0&&k<1.3?sin(k*26)*exp(-2.6*k):0; socle.rotation.set(-.05-r.y*.08+.015*sin(t*.9),-.20+r.x*.16+.03*sin(t*.7)+tourner((t-pirouette)/PIROUETTE),s*.24+.012*sin(t*.8)); socle.position.set(s*3,.7*sin(t*1.1),0);
      for(const o of [jaune,rose]){ const u = o.userData; u.e *= exp(-dt*9); o.position.z = u.z-1.1*sin(min(1,u.e)*PI/2); } tour += (vise-tour)*(1-exp(-dt*10)); axe.rotation.z = -tour;
      if(moment==='journee'){ b.peindre('journee',t-t0); const i = Math.floor(max(0,t-t0)/JOURNEE.duree)%JOURNEE.L.length; if(i!==heure){ heure = i; const e = document.createElement('p'); e.textContent = pourSoi()&&JOURNEE.L[i][2]||JOURNEE.L[i][1]; actes.replaceChildren(e); } } else b.direct(c=>ecran.peindre(c,t)); } };
} });

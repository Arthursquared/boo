// L'histoire du deuxieme ecran : une suite d'images calculees. Elle est aimantee : on pousse un peu, elle va seule jusqu'au temps fort suivant (ou precedent), et l'attend la. Elle ne touche pas au defilement.
// Quatre paquets par format (paquets.py), du plus grossier au plus fin : histoire/ordi-0.txt a ordi-3.txt, histoire/tel-0.txt... En attendant la suite, on montre l'image la plus proche.
const GARDE = 7, ELAN = .2, IPS = 30;      // images decodees gardees de chaque cote : au dela, on les rend a la memoire du telephone

// ELAN : part d'ecran a faire defiler pour partir vers le temps fort suivant ; IPS : vitesse la plus grande, en images par seconde
// temps : un temps fort par ecran de defilement, { image, vie:[de, a, vitesse, retour] } ; vie = les images rejouees sur place, en boucle ou en aller-retour. textes : les images entre lesquelles chaque phrase se lit
export function creerHistoire(section, { nombre, temps, textes, calme }){
  const toile = section.querySelector('canvas'), c = toile.getContext('2d'), blocs = [...section.querySelectorAll('.dit')];
  let dossier = '', images = [], decodees = new Map, file = [], enCours = 0, pres = false, montree = -1, ici = 0, vitesse = 0, cran = 0, vie = 0, W = 0, H = 0;
  const charger = async () => { if(enCours||!pres) return; enCours = 1; const d = dossier; try { while(pres&&d===dossier&&file.length){ const lignes = (await (await fetch(new URL(`./histoire/${d}-${file[0]}.txt`,import.meta.url))).text()).split('\n'); if(d!==dossier) break; file.shift(); for(const l of lignes){ const k = l.indexOf(' '), i = +l.slice(0,k), im = new Image; im.onload = () => { if(d===dossier){ images[i] = im; montree = -1; } }; im.src = 'data:image/webp;base64,'+l.slice(k+1); } } } catch(e){ console.warn('Histoire incomplete :',e.message); file = []; } enCours = 0; if(d!==dossier) charger(); };
  const choisir = () => { const d = innerWidth>innerHeight*.9?'ordi':'tel'; if(d===dossier) return; dossier = d; images = []; decodees.forEach(b=>b.close?.()); decodees.clear(); montree = -1; file = [0,1,2,3]; charger(); };
  const mesurer = () => { choisir(); const r = Math.min(devicePixelRatio||1,2); W = Math.round(toile.clientWidth*r); H = Math.round(toile.clientHeight*r); montree = -1; };
  const proche = i => { for(let d=0;d<nombre;d++){ if(images[i-d]) return i-d; if(images[i+d]) return i+d; } return -1; };
  const decoder = i => { if(!images[i]||decodees.has(i)||!self.createImageBitmap) return; decodees.set(i,images[i]); createImageBitmap(images[i]).then(b=>{ if(decodees.has(i)) decodees.set(i,b); else b.close(); },()=>{}); };
  new IntersectionObserver(([e])=>{ pres = e.isIntersecting; if(pres) charger(); else { decodees.forEach(b=>b.close?.()); decodees.clear(); } },{ rootMargin:'250% 0px' }).observe(section);
  new ResizeObserver(mesurer).observe(toile); mesurer();
  return {
    // Appelee a chaque image de la page. Rend vrai si l'histoire couvre tout l'ecran.
    animer(dt){
      const b = section.getBoundingClientRect(), h = toile.clientHeight; if(b.top>h||b.bottom<0) return false;
      const l = Math.min(temps.length-1,Math.max(0,-b.top/h)); while(cran<temps.length-1&&l>cran+ELAN) cran++; while(cran>0&&l<cran-ELAN) cran--;
      const la = temps[cran], pres = temps[Math.min(temps.length-1,Math.max(0,cran+Math.sign(l-cran)))], but = b.top>h*.45?0:la.image+(pres.image-la.image)*Math.min(ELAN,Math.abs(l-cran))*.35, reste = but-ici;
      if(calme||b.top>h*.9){ ici = but; vitesse = 0; } else { const max = Math.max(IPS,Math.abs(reste)*.9); vitesse += (reste*16-vitesse*8)*dt; vitesse = Math.max(-max,Math.min(max,vitesse)); ici = Math.max(0,Math.min(nombre-1,ici+vitesse*dt)); }
      // Au repos, la scene continue de vivre
      const repos = !calme&&la.vie&&Math.abs(l-cran)<ELAN*.6&&Math.abs(la.image-ici)<1.2; vie = repos?vie+dt:0; let vue = ici;
      if(repos){ const [de,a,v,retour] = la.vie, n = a-de, x = la.image-de+vie*v; vue = retour?de+n-Math.abs((x%(2*n)+2*n)%(2*n)-n):de+x%n; }
      const i = proche(Math.round(vue)); if(i>=0&&(i!==montree||toile.width!==W)){
        if(toile.width!==W||toile.height!==H){ toile.width = W; toile.height = H; } const im = decodees.get(i)||images[i], l = im.naturalWidth||im.width, t = im.naturalHeight||im.height, k = Math.max(W/l,H/t);
        // On coupe ce qui depasse du cote du vide : le sujet reste entier
        c.drawImage(im,(W-l*k)*(dossier==='ordi'?.35:.5),(H-t*k)*.4,l*k,t*k); montree = i; for(let d=0;d<=GARDE;d++){ decoder(i+d); decoder(i-d); } for(const [j,x] of decodees) if(Math.abs(j-i)>GARDE){ x.close?.(); decodees.delete(j); } }
      blocs.forEach((e,j)=>{ const [de,a] = textes[j]; e.style.opacity = Math.max(0,Math.min(1,j?(ici-de)/4:1,j<blocs.length-1?(a-ici)/4:1)); });
      return b.top<=0&&b.bottom>=h;
    } };
}

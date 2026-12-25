// L'ecran de Boo : des animations peintes point par point, sur 88 x 65 points. Tout depend du temps : la meme image revient toujours au meme instant.
// Le marcheur et les points qui se rassemblent viennent de l'animation de premier demarrage.
export const PX = 88, PY = 65;
const { PI, sin, cos, exp, abs, min, max, floor, round, hypot, sqrt, imul } = Math, TAU = 2*PI, RAD = PI/180;
const borne = (x,a=0,b=1) => min(b,max(a,x)), doux = (a,b,x) => { x = borne((x-a)/(b-a)); return x*x*(3-2*x); }, mix = (a,b,k) => a+(b-a)*k, vif = x => x>=1?1:1-2**(-10*max(0,x));
const hasard = (x,y,g) => { let n = imul(x,374761393)^imul(y,668265263)^imul(g,1442695041); n = imul(n^(n>>>13),1274126177); return ((n^(n>>>16))>>>0)/4294967296; };
const C = { jaune:[255,212,30], bleu:[40,112,255], rouge:[255,40,40], orange:[255,124,28], rose:[255,96,170], turquoise:[22,204,206], violet:[134,74,255], blanc:[255,255,255], fond:[232,0,28] };
const VIVES = [C.jaune,C.bleu,C.orange,C.rose,C.turquoise,C.violet];
const COEUR = ['0110110','1111111','1111111','0111110','0011100','0001000'];

/* Le marcheur : une seule marche, plusieurs silhouettes */
const PAS = .55, S = 46, SOL = 58, COURTE = .56;
const SILHOUETTES = [
  { tete:'rose', haut:'jaune', bas:'bleu', pied:'orange', buste:1, jambe:1, flou:1, amp:1.35, plie:4, penche:-7, bras:'plies' },
  { tete:'orange', haut:'violet', bas:'turquoise', buste:1.1, jambe:1.12, flou:1.5, amp:1.1, plie:12, penche:12, bras:'ballants' },
  { tete:'turquoise', haut:'rose', bas:'violet', pied:'jaune', buste:1, jambe:1, flou:1, amp:1.45, plie:4, penche:-3, bras:'ouverts' },
  { tete:'rose', haut:'turquoise', bas:'orange', buste:1.08, jambe:1.15, flou:1.6, amp:1.15, plie:9, penche:-11, bras:'ballants' },
  { tete:'violet', haut:'orange', bas:'jaune', pied:'bleu', buste:1, jambe:1, flou:1.1, amp:1.4, plie:6, penche:9, bras:'devant' } ];
// Angles d'une vraie marche, en degres, sur un cycle (0 = le talon touche le sol)
const HANCHE = [[0,29],[.12,23],[.3,4],[.5,-17],[.6,-11],[.75,17],[.87,32]], GENOU = [[0,4],[.14,19],[.4,6],[.52,14],[.62,42],[.72,62],[.85,32],[.95,6]], CHEVILLE = [[0,2],[.07,-6],[.3,6],[.47,11],[.62,-19],[.78,2],[.95,3]];
function courbe(P,u){ u -= floor(u); const n = P.length, q = k => { const m = ((k%n)+n)%n; return [P[m][0]+floor(k/n),P[m][1]]; }; let i = n-1; for(let k=0;k<n;k++) if(u>=P[k][0]&&(k===n-1||u<P[k+1][0])) i = k;
  const a = q(i-1), b = q(i), c = q(i+1), d = q(i+2), h = c[0]-b[0], x = (u-b[0])/h, m0 = (c[1]-a[1])/(c[0]-a[0])*h, m1 = (d[1]-b[1])/(d[0]-b[0])*h; return (2*x**3-3*x*x+1)*b[1]+(x**3-2*x*x+x)*m0+(3*x*x-2*x**3)*c[1]+(x**3-x*x)*m1; }
function jambe(u,p){ const h = (courbe(HANCHE,u)-7)*p.amp+7+p.plie, k = max(0,courbe(GENOU,u))+p.plie*2, o = (h-k+courbe(CHEVILLE,u)+p.plie)*RAD, a = h*RAD, b = (h-k)*RAD, g = [sin(a)*.235,cos(a)*.235], c = [g[0]+sin(b)*.225,g[1]+cos(b)*.225];
  const pied = (f,d) => [c[0]+cos(o)*f+sin(o)*d,c[1]-sin(o)*f+cos(o)*d], talon = pied(-.025,.03), pointe = pied(.085,.03); return { g, c, talon, pointe, bas:max(talon[1],pointe[1]) }; }
const appui = (u,p) => { let s = 0; for(let k=-3;k<=3;k++) s += max(jambe(u+k*.016,p).bas,jambe(u+.5+k*.016,p).bas); return s/7; };
const GESTES = { ballants:w=>[w*30,24+14*w], plies:w=>[w*38-8,80+12*w], ouverts:(w,cote)=>cote>0?[-84+14*w,-10]:[84-14*w,10], devant:(w,cote)=>[70+12*w-cote*10,14] };
function corps(p,u){       // des taches allongees : deux bouts, deux rayons, une couleur, un flou
  const hy = -appui(u,p)*COURTE-.02, pen = (p.penche+4*sin(u*TAU*2))*RAD, ep = [sin(pen)*.15,hy-cos(pen)*.15], X = PX/2-ep[0]*.7*S, trait = []; let ombre = 1;
  const seg = (a,b,ra,rb,c,f) => trait.push([X+a[0]*S,SOL+a[1]*S,X+b[0]*S,SOL+b[1]*S,ra*S,rb*S,C[c].map(v=>v*ombre),f*S*p.flou]);
  const uneJambe = v => { const j = jambe(v,p), q = a => [a[0]*COURTE,hy+a[1]*COURTE]; seg([0,hy+.015],q(j.g),.06*p.jambe,.052*p.jambe,p.bas,.022); seg(q(j.g),q(j.c),.052*p.jambe,.046*p.jambe,p.bas,.022); if(p.pied) seg(q(j.talon),q(j.pointe),.028,.026,p.pied,.014); };
  const unBras = (v,cote) => { const [ea,co] = GESTES[p.bras](-cos(v*TAU),cote), a = ea*RAD+pen*.4, b = a+co*RAD, e = [ep[0]+.05*sin(a),ep[1]+.035], c = [e[0]+sin(a)*.085,e[1]+cos(a)*.085], m = [c[0]+sin(b)*.055,c[1]+cos(b)*.055]; seg(e,c,.042,.038,p.haut,.02); seg(c,m,.038,.032,p.haut,.02); const f = [m[0]+sin(b)*.045,m[1]+cos(b)*.045]; seg(f,[f[0]+.006,f[1]+.004],.029,.027,p.tete,.015); };
  ombre = .8; unBras(u+.5,-1); uneJambe(u+.5); ombre = 1; uneJambe(u); seg([ep[0]*.15,hy-.03],[ep[0],ep[1]+.03],.088*p.buste,.096*p.buste,p.haut,.028); unBras(u,1);
  const inc = pen*.8, menton = [ep[0]+.012,ep[1]-.15]; seg(menton,[menton[0]+sin(inc)*.125,menton[1]-cos(inc)*.125],.135,.205,p.tete,.03); return trait;
}

// logo : les 88 x 65 points du mot, 1 allume, 0 eteint
export function creerEcran(logo){
  const N = PX*PY, lum = new Float32Array(N*3), pixels = new ImageData(PX,PY);
  const poser = (x,y,c,a=1) => { x = round(x); y = round(y); if(x<0||y<0||x>=PX||y>=PY||a<=0) return; const i = (y*PX+x)*3; for(let q=0;q<3;q++) lum[i+q] += (c[q]-lum[i+q])*min(1,a); };
  const rect = (x,y,l,h,c,a) => { for(let j=0;j<h;j++) for(let i=0;i<l;i++) poser(x+i,y+j,c,a); };
  function aerographe(traits,t,extra=0,force=1){ const g = floor(t*9)%5;
    for(const [ax,ay,bx,by,ra,rb,c,f0] of traits){ const f = f0*(1+extra), s = max(.5,f*1.1), ext = f*3.2+1, m = max(ra,rb)+ext, vx = bx-ax, vy = by-ay, vv = vx*vx+vy*vy+1e-6;
      for(let y=max(0,floor(min(ay,by)-m));y<=min(PY-1,max(ay,by)+m);y++) for(let x=max(0,floor(min(ax,bx)-m));x<=min(PX-1,max(ax,bx)+m);x++){ const k = borne(((x-ax)*vx+(y-ay)*vy)/vv), d = hypot(x-ax-vx*k,y-ay-vy*k)-mix(ra,rb,k); if(d>ext) continue; const n = hasard(x,y,g); let a = 1-doux(-s,s*1.25,d); a = borne(a+(n-.5)*2*a*(1-a)-(n>.84?.08:0)*a); if(d>0&&n>.8+.2*(d/ext)**.8) a = max(a,.6*(1-d/ext)); poser(x,y,c,a*force); } } }
  // La personne qui offre et celle qui recoit : toujours les memes silhouettes, pour qu'on les reconnaisse d'une image a l'autre
  const TOI = 2, EUX = 0, marcher = (qui,t,extra=0,dx=0,force=1,taille=1) => aerographe(corps(SILHOUETTES[qui],t/PAS/2).map(([ax,ay,bx,by,ra,rb,c,f])=>{ const X = x => PX/2+(x-PX/2)*taille+dx, Y = y => SOL+(y-SOL)*taille; return [X(ax),Y(ay),X(bx),Y(by),ra*taille,rb*taille,c,f*taille]; }),t,extra,force);
  const marche = (t,force=1) => { const n = t/PAS, i = floor(n)%SILHOUETTES.length, f = n-floor(n); aerographe(corps(SILHOUETTES[i],n/2),t,max(0,1-f/.2,1-(1-f)/.14)*.9,force); };
  // Le mot monte d'un bloc derriere un bord invisible, et repart de la meme facon
  const mot = (entree,sortie=0) => { const d = round((1-vif(entree/.63))*PY+borne(sortie/.34)**4*PY); for(let y=0;y<PY;y++) for(let x=0;x<PX;x++) if(logo[y*PX+x]&&y+d<PY) poser(x,y+d,C.blanc); };
  const battre = (t,c) => { const x = ((t%.9)+.9)%.9, k = x<.13||(x>.23&&x<.36)?7:6; COEUR.forEach((r,j)=>[...r].forEach((v,i)=>{ if(v==='1') rect(round((PX-7*k)/2)+i*k,round((PY-6*k)/2)+j*k,k,k,c); })); };
  // Des points de couleur flottent, puis se rassemblent en coeur
  const CASES = []; COEUR.forEach((r,j)=>[...r].forEach((v,i)=>{ if(v==='1') for(let a=0;a<6;a++) for(let b=0;b<6;b++) if((a+b)%2===0) CASES.push([23+i*6+a,14+j*6+b]); }));
  const essaim = CASES.map((b,i)=>({ b, an:hasard(i,1,5)*TAU, ray:sqrt(-2*Math.log(1-.97*hasard(i,2,5))), r:hasard(i,3,5), s:hasard(i,4,5)*TAU, c:VIVES[floor(hasard(i,6,5)*VIVES.length)] }));
  function flotter(t,rassemble){ for(const p of essaim){ const w = doux(p.r*.3,.6+p.r*.3,t-rassemble), an = p.an+t*(.5+1.2*p.r), e = doux(0,.35,t); poser(mix(PX/2+cos(an)*p.ray*15*e,p.b[0],w),mix(PY/2+sin(an)*p.ray*12*e,p.b[1],w),p.c.map((v,q)=>mix(v,C.rouge[q],w)),.55+.45*sin(t*6+p.s)**2); } }
  const voix = t => { for(let i=0;i<15;i++){ const o = abs(sin(t*5.1+i*.9))*.55+abs(sin(t*8.3-i*1.7))*.45, h = max(2,round(o*(1-abs(i-7)/9.5)*44)); rect(8+i*5,round((PY-h)/2),3,h,C.blanc); } };
  const SCENES = {
    logo(){ mot(9); },
    marche,
    voix,
    coeur(t){ rect(0,0,PX,PY,C.fond); battre(t,C.blanc); },
    // La surprise : des points s'agitent, deviennent un coeur, puis Boo parle
    surprise(t){ if(t<1.75) flotter(t,.75); else if(t<3.4) SCENES.coeur(t-1.75); else SCENES.bonjour(t-3.4); },
    // La molette : une couronne de crans, celui du haut suit la page
    crans(t,angle){ const n = 24, u = angle/TAU*n; for(let i=0;i<n;i++){ const a = i/n*TAU-PI/2, e = abs(((i-u)%n+n*1.5)%n-n/2), k = max(0,1-e/3.2), r = 24; const x = PX/2+cos(a)*r, y = PY/2+sin(a)*r; for(let j=-1;j<=1;j++) for(let l=-1;l<=1;l++) if(k>.6||!(j&&l)) poser(x+j,y+l,k>0?C.jaune.map(v=>v*(.35+.65*k)):[70,70,74]); } battre(.5,C.rouge); },
    // Un telephone s'approche : des ondes
    ondes(t){ for(let y=0;y<PY;y++) for(let x=0;x<PX;x++){ const d = hypot(x-PX/2+.5,y-PY/2+.5), p = ((d-t*22)%16+16)%16; if(d<5) poser(x,y,C.blanc); else if(p<3&&d<40) poser(x,y,C.turquoise,1-d/42); } },
    toi(t){ marcher(TOI,t*.8); },
    eux(t){ marcher(EUX,t*.8); },
    // La petite maison : vide et eteinte, puis une lumiere y entre, et quelqu'un y habite. Simple expres : le style des personnages n'est pas choisi
    maison(t,plein=1){ const k = borne(plein), jour = doux(.2,.9,k), la = doux(.55,.95,k), teinte = (a,b,q=jour) => a.map((v,i)=>mix(v,b[i],q)), mur = teinte([62,66,80],C.jaune), piece = teinte([9,10,15],[112,66,14]);
      for(let y=4;y<22;y++){ const l = round((y-3)*1.9); rect(PX/2-l,y,l*2,1,piece); rect(PX/2-l-2,y,3,1,mur); rect(PX/2+l-1,y,3,1,mur); }
      rect(12,22,64,37,piece); rect(10,22,2,37,mur); rect(76,22,2,37,mur); rect(6,59,76,2,mur); rect(58,30,12,12,mur); rect(60,32,8,8,teinte([16,18,28],[40,112,255])); rect(63,32,2,8,mur); rect(60,35,8,2,mur);
      // La lampe se balance, un peu plus quand on vient d'arriver ; allumee, elle eclaire la piece
      const penche = sin(t*1.7)*(1.6+2.4*jour*(1-la)), bout = PX/2-.5+penche; for(let y=6;y<13;y++) poser(PX/2-.5+penche*(y-6)/7,y,mur);
      if(jour>0) for(let y=16;y<59;y++){ const l = 4+(y-16)*.55; for(let x=-l;x<=l;x++) poser(bout+x,y,[255,190,80],.17*jour*(1-abs(x)/l)); }
      rect(round(bout)-2,13,5,3,teinte([40,42,52],[255,244,200]));
      // Vide : la lune a la fenetre, et de la poussiere qui retombe
      if(jour<1){ rect(65,33,2,2,[200,206,226],(1-jour)*.9); for(let i=0;i<16;i++){ const x = 14+hasard(i,4,9)*60+sin(t*.5+i)*3, y = 24+(hasard(i,5,9)*34+t*(.9+hasard(i,6,9)))%34; poser(x,y,[150,156,180],(1-jour)*(.25+.35*sin(t*1.3+i)**2)); } }
      // Habitee : un coeur est accroche au mur
      if(la>.9) COEUR.forEach((r,j)=>[...r].forEach((v,i)=>{ if(v==='1') poser(17+i,27+j,C.rouge,(la-.9)*10); }));
      if(k>.02&&la<1) for(let i=0;i<70;i++){ const a = i*2.4+t*(.8+hasard(i,1,9)), r = (3+hasard(i,2,9)*17)*(1-la*.7); if(hasard(i,3,9)<k*2) poser(38+cos(a)*r,42+sin(a)*r*.8,i%3?C.turquoise:C.blanc,(1-la)*(.5+.5*sin(t*6+i)**2)); }
      // Les cartons se posent un par un
      const carton = (x,y,l,h,quand) => { const v = borne((la-quand)/.2); if(v<=0) return; y -= round((1-v)*9); rect(x,y,l,h,[196,131,63],v); rect(x+(l>>1)-1,y,2,h,[243,220,174],v); rect(x,y+2,l,1,[120,74,30],v); };
      carton(48,48,13,11,.3); carton(62,51,11,8,.5); carton(50,38,10,9,.7);
      if(la>0) marcher(TOI,t*.7,(1-la)*1.4,-16,la,.72); },
    // La meme maison qui se remplit toute seule, en boucle
    emmenager(t){ t %= 6; SCENES.maison(t,doux(.6,3.6,t)*(1-doux(5.7,6,t))); },
    // La porte de la petite maison, avec de la lumiere dessous. coups : combien de fois on a toque ; depuis : le temps ecoule depuis le dernier
    porte(t,{ coups=0, depuis=9 }={},ouverte=0){ const v = depuis<.28?round(sin(depuis*70)*1.6*(1-depuis/.28)):0, x = 31+v, l = round(26*(1-ouverte)), chaud = [255,206,96], lueur = .75+.25*min(3,coups)+.15*sin(t*2.2);
      rect(28,7,32,2,[96,100,118]); rect(28,7,2,52,[96,100,118]); rect(58,7,2,52,[96,100,118]);
      if(ouverte>0){ rect(30,9,28,50,chaud,ouverte); marcher(TOI,t*.7,(1-ouverte)*1.2,0,doux(.35,.9,ouverte),.78); }
      if(l>0){ rect(x-1,9,l+2,49,[126,34,44]); if(l>9) for(const y of [13,35]) rect(x+3,y,max(0,l-6),18,[158,50,58]); if(l>7) rect(x+l-4,33,2,3,C.jaune); }
      for(let i=0;i<54;i++) for(let j=0;j<6;j++) poser(17+i,59+j,chaud,(lueur+ouverte)*(1-j/6)*(1-abs(i-26.5)/(15+j*2.6))); if(l>0){ rect(x,57,l,2,chaud,min(1,lueur)); if(!ouverte){ const p = 44+sin(t*.9)*8, q = sin(t*7)>0?1:0; rect(round(p)-4,57-q,3,2+q,[60,34,16]); rect(round(p)+2,57-1+q,3,3-q,[60,34,16]); } }      // deux pieds passent derriere la porte
      if(depuis<.5) for(let i=0;i<3;i++) for(const s of [-1,1]){ const r = 4+depuis*22+i*3; for(let q=-3;q<=3;q++) poser(44+s*(18+r-abs(q)*.5),28+q*2,C.blanc,(1-depuis/.5)*(1-i*.3)); } },
    toquer(t){ t %= 5; const c = [.8,1.3,1.8].filter(x=>t>x), depuis = c.length?t-c.at(-1):9; SCENES.porte(t,{ coups:c.length, depuis },doux(2.3,3,t)*(1-doux(4.8,5,t))); },
    // La porte s'ouvre, la personne sort et parle
    revelation(t){ if(t<1.5) SCENES.porte(t,{ coups:3 },doux(.1,.75,t)); else { const k = doux(1.5,2.1,t); if(k<1) rect(0,0,PX,PY,[255,206,96],(1-k)); marcher(TOI,t*.7,0,-14*k,1,mix(.78,1,k)); if(k>=1) for(let i=0;i<5;i++){ const h = max(2,round(abs(sin(t*6.1+i*1.3))*(18-abs(i-2)*4))); rect(52+i*5,round(30-h/2),3,h,C.blanc); } } },
    // Elle entre et parle
    bonjour(t){ const dx = -round((1-vif(t%6/.9))*50)-14; marcher(TOI,t,0,dx); if(t%6>.8) for(let i=0;i<5;i++){ const h = max(2,round(abs(sin(t*6.1+i*1.3))*(18-abs(i-2)*4))); rect(52+i*5,round(30-h/2),3,h,C.blanc); } },
    // On essaie plusieurs silhouettes, et on garde la bonne
    photo(t){ t %= 7.6; const D = 1.9, i = min(2,floor(t/D)), f = t-i*D, qui = [3,0,TOI][i], v = 26-round(3*(1-vif(f/.5))); aerographe(corps(SILHOUETTES[qui],.12),t,max(0,1-f/.35)*.9);
      for(const a of [-1,1]) for(const b of [-1,1]){ const x = PX/2+a*(v+4), y = PY/2+b*v; for(let k=0;k<9;k++) for(let e=0;e<2;e++){ poser(x-a*k,y-b*e,C.blanc); poser(x-a*e,y-b*k,C.blanc); } }
      if((i<2||f>3.68)&&f>D-.12||(i&&f<.22)) rect(0,0,PX,PY,C.blanc,f>1?1:1-f/.22); },
    // Un paquet s'agite, son couvercle saute, un coeur en sort
    cadeau(t){ t %= 4; const o = vif((t-1.5)/.7)*(1-doux(3.5,3.9,t)), s = t<1.5&&t>.5?round(sin(t*38)*1.6):0, x = 26+s, y = 33;
      if(o>.02){ const h = round(o*20); COEUR.forEach((r,j)=>[...r].forEach((v,i)=>{ if(v==='1') rect(33+i*3,y+2-h+j*3,3,3,C.rose); })); }
      const l = round(o*6), m = round(o*18); rect(x,y,36,26,C.bleu); rect(x+15,y,6,26,C.jaune); rect(x-2+l,y-8-m,40,8,C.bleu.map(v=>min(255,v*1.2))); rect(x+15+l,y-8-m,6,8,C.jaune); rect(x+9+l,y-13-m,7,5,C.jaune); rect(x+20+l,y-13-m,7,5,C.jaune); },
    // Une lettre arrive et vibre : il y a du nouveau
    lettre(t){ t %= 3; const v = t>.7&&t<1.9?round(sin(t*46)*2):0, y = round(17-(1-vif(t/.6))*60), x = 20+v; rect(x,y,48,32,C.blanc);
      for(let k=0;k<24;k++) for(let e=0;e<2;e++) for(const a of [x+k,x+47-k]) poser(a,y+round(k*.75)+e,[120,120,126]); rect(x+21,y+15,6,6,C.rouge);
      if(v) for(const a of [x-7,x+53]) rect(a,y+8,2,16,C.turquoise); },
    // Ce que l'ecran montre au repos : le mot, le marcheur, les points, le coeur
    film(t){ t %= 11; if(t<2.4) mot(t-.15,t-2.05); else if(t<5.7) marcher(TOI,t,0,0,doux(0,.3,t-2.4)*(1-doux(3,3.3,t-2.4))); else if(t<7.6) flotter(t-5.7,.85); else if(t<10.3) battre(t-7.6,C.rouge); },
  };
  return {
    // Peint une image de la scene dans un contexte 2D de 88 x 65
    peindre(c,scene,t,info){ lum.fill(0); SCENES[scene](t,info); const d = pixels.data; for(let i=0;i<N;i++){ d[i*4] = lum[i*3]; d[i*4+1] = lum[i*3+1]; d[i*4+2] = lum[i*3+2]; d[i*4+3] = 255; } c.putImageData(pixels,0,0); },
  };
}

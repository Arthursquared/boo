// L'ecran de Boo : quelqu'un, dans un lieu, qui dit quelque chose. Les images sortent de sources/ecrans.py. 244 x 180 points.
export const PX = 244, PY = 180;
const { PI, sin, min, max, floor, round, abs } = Math, borne = x => min(1,max(0,x)), doux = (a,b,x) => { x = borne((x-a)/(b-a)); return x*x*(3-2*x); };
// Les lieux : de vraies suites d'images, l'une sous l'autre (sources/bandes.py et sources/gens.py). n : combien ; ips : par seconde ; repos : secondes d'attente avant de recommencer (un geste entier), sinon la suite se lit en aller-retour
const suite = (n=24,ips=10,repos=0) => ({ n, ips, repos }), salut = () => suite(12,7,1.6);
const LIEUX = { maison:salut(), vide:suite(1), rue:salut(), ponton:salut(), cafe:suite(), frites:suite(), plage:suite(), bowling:suite(), toit:suite(), amis:suite(), foret:suite(), laverie:suite(), chat:suite(), japon:suite(), skate:suite(), matin:suite(), cinema:suite() };
for(const l in LIEUX) LIEUX[l].nom = l;
const mot = (lieu,dit) => ({ lieu:LIEUX[lieu], dit });
// Tout ce que Boo dit sur le site, et ou
const MOTS = [
  mot('cafe','I got two coffees. Yours is getting cold.'),
  mot('laverie','I washed your hoodie. It\u2019s mine now.'),
  mot('plage','I saved you a seat. It has your name on it.'),
  mot('frites','I kept you the last fry. Then I ate it. Sorry.'),
  mot('toit','Look up. Same moon.'),
  mot('japon','Guess who made it to Japan.'),
  mot('bowling','Strike! You missed it. I\u2019ll do it again.'),
  mot('foret','I should be working. I\u2019m thinking about you.'),
  mot('chat','I found a cat. Can we keep him?'),
  mot('amis','Everybody says hi. I say I miss you.'),
  mot('matin','Good morning. Drink some water. Love, me.'),
  mot('cinema','I miss your terrible singing.'),
  mot('skate','I fell. Everybody saw. I\u2019m fine.'),
];
// La famille : trois Boos, trois personnes, trois mondes
const BONJOUR = mot('maison','Hey, you. Miss me?'), AUTRES = { marche:mot('rue','I\u2019m right outside.'), coeur:mot('ponton','I can\u2019t sleep. Talk to me.'), voix:mot('plage','I saved you a seat. It has your name on it.') };
// Une de ses journees, quand on la laisse vivre
export const JOURNEE = { duree:5.4, L:[['matin','8:10. Up. Sort of.'],['cafe','9:30. Coffee.'],['foret','11:00. Working, more or less.'],['chat','17:45. Met someone.'],['amis','20:00. Dinner with friends.'],['toit','23:20. Thinking about you.']] };
const toile = (l,h) => Object.assign(document.createElement('canvas'),{ width:l, height:h }), POLICE = '500 15px Geist, sans-serif';
const ouvrir = async lieu => { const r = await fetch(new URL(`./ecrans/${lieu.nom}.webp`,import.meta.url)); if(!r.ok) throw Error(r.status); const im = await createImageBitmap(await r.blob()); lieu.n = Math.floor(im.height/PY);
  // Le verre de la bulle : le lieu, reduit puis agrandi, donc flou, sans filtre de canvas (Safari)
  const a = toile(30,22), b = toile(60,44), ca = a.getContext('2d'), cb = b.getContext('2d'); ca.imageSmoothingQuality = cb.imageSmoothingQuality = 'high'; cb.drawImage(im,0,0,PX,PY,0,0,60,44); for(let i=0;i<3;i++){ ca.drawImage(b,0,0,30,22); cb.drawImage(a,0,0,60,44); } lieu.flou = b; lieu.im = im; lieu.la = 1; };
// Un lieu se charge quand on en a besoin ; on n'en garde que quelques-uns, les plus anciens laissent la place
const GARDES = 4, TOUJOURS = new Set([LIEUX.maison,LIEUX.vide,LIEUX.rue,LIEUX.ponton]);
const charger = lieu => { lieu.vu = performance.now(); if(!lieu.la&&!lieu.vient) lieu.vient = ouvrir(lieu).catch(()=>{}).then(()=>{ lieu.vient = null; lieu.la ||= -1; const L = Object.values(LIEUX).filter(l=>l.im&&!TOUJOURS.has(l)).sort((a,b)=>b.vu-a.vu); for(const l of L.slice(GARDES)) if(l!==lieu&&performance.now()-l.vu>3000){ l.im.close(); l.im = null; l.la = 0; } }); return lieu.vient; };
// Un mot au hasard, jamais deux fois de suite le meme ; le suivant est deja choisi, pour que son lieu soit pret
const tirer = sauf => { let m; do m = MOTS[floor(Math.random()*MOTS.length)]; while(m===sauf); charger(m.lieu); return m; };
let suivant = null; export const piocher = () => { const m = suivant||tirer(); suivant = tirer(m); return m; };
// Sans une image, l'ecran reste noir a cet endroit : jamais une raison d'arreter la page
export const pret = Promise.all([...TOUJOURS,LIEUX.plage].map(charger).concat(new FontFace('Geist',`url(${new URL('./polices/geist.woff2',import.meta.url)})`,{ weight:'100 900' }).load().then(f=>document.fonts.add(f)).catch(()=>{})));

const lignes = (c,m) => { if(m.lignes) return m.lignes; c.font = POLICE; const L = [[]], esp = c.measureText(' ').width; let x = 0, n = 0;
  for(const u of m.dit.split(' ')){ const l = c.measureText(u).width; if(x&&x+l>184){ L.push([]); x = 0; } L.at(-1).push({ mot:u, x, l, n:n++ }); x += l+esp; }
  L.large = max(...L.map(g=>g.at(-1).x+g.at(-1).l)); return m.lignes = L; };
// La bulle de verre : elle grandit d'en bas, puis les mots s'eclairent avec la voix
function bulle(c,dit,t){ const { lieu } = dit; if(t<=0||!lieu.im) return; const L = lignes(c,dit), w = L.large+28, h = L.length*20+14, x = (PX-w)/2, y = PY-8-h, i = borne(t/.45), k = .6+.4*(1-(1-i)**3*Math.cos(i*5));
  c.save(); c.globalAlpha = borne(t/.15); c.translate(PX/2,PY-8); c.scale(k,k); c.translate(-PX/2,-(PY-8));
  c.save(); c.beginPath(); c.roundRect(x,y,w,h,17); c.clip(); c.drawImage(lieu.flou,0,0,PX,PY); c.fillStyle = 'rgba(28,24,38,.56)'; c.fillRect(x,y,w,h); c.restore();
  c.beginPath(); c.roundRect(x+.5,y+.5,w-1,h-1,16.5); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; c.stroke();
  c.font = POLICE; c.textBaseline = 'middle'; c.fillStyle = '#fff'; const base = c.globalAlpha;
  L.forEach((g,j)=>{ for(const u of g){ c.globalAlpha = base*(.42+.58*doux(0,.2,t-.35-u.n*.26)); c.fillText(u.mot,x+14+u.x,y+7+j*20+10.5); } }); c.restore(); }
// La secousse est bien recue : une petite vague passe sur la scene, sans jamais la cacher. t : secondes
function onde(c,im,t){ if(!im||t<=0||t>=1.2) return; const sommet = PY*(1.25-t*1.35);
  for(let y=0;y<PY;y+=2){ const d = (y-sommet)/26, k = Math.exp(-d*d); if(k<.03) continue; const x = 7*k*sin(d*4.2), b = 4; c.drawImage(im,0,y,PX,2,x,y,PX,2); if(x>0) c.drawImage(im,0,y,b,2,0,y,x,2); else if(x<0) c.drawImage(im,PX-b,y,b,2,PX+x,y,-x,2); c.fillStyle = `rgba(255,255,255,${.22*k*(1-t/1.2)})`; c.fillRect(0,y,PX,2); } }
// Une petite lettre, dans un coin : un mot attend qu'on appuie
function lettre(c,force,t){ if(force<=0) return; const x = PX-32, y = PY-26+2.2*sin(t*4), l = 34, h = 24; c.globalAlpha = force; c.beginPath(); c.roundRect(x-l/2,y-h/2,l,h,5); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#2f6bff'; c.lineWidth = 2.4; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(x-l/2+4,y-h/2+5); c.lineTo(x,y+2.5); c.lineTo(x+l/2-4,y-h/2+5); c.stroke(); c.globalAlpha = 1; }
// L'image d'un lieu a l'instant t
const vue = (l,t) => { if(l.n<2) return 0; const k = floor(max(0,t)*l.ips); if(l.repos){ const i = k%(l.n+round(l.repos*l.ips)); return i<l.n?i:0; } const c = 2*l.n-2, i = k%c; return i<l.n?i:c-i; };

export function creerEcran(logo){
  const nom = toile(PX,PY); { const c = nom.getContext('2d'), im = c.createImageData(PX,PY); for(let i=0;i<PX*PY;i++){ im.data[i*4] = im.data[i*4+1] = im.data[i*4+2] = logo[i]?205:0; im.data[i*4+3] = 255; } c.putImageData(im,0,0); }
  const noir = c => { c.fillStyle = '#000'; c.fillRect(0,0,PX,PY); };
  const lieu = (c,l,t,force=1) => { charger(l); if(!l.im||force<=0) return; c.globalAlpha = min(1,force); c.drawImage(l.im,0,PY*vue(l,t),PX,PY,0,0,PX,PY); c.globalAlpha = 1; };
  const parler = (c,m,t,des=.8) => { lieu(c,m.lieu,t); bulle(c,m,t-des); };
  // De la lumiere sous la porte, jusqu'a une hauteur
  const rai = (c,haut) => { const h = haut*PY, g = c.createLinearGradient(0,PY-h,0,PY); g.addColorStop(0,'rgba(255,214,150,0)'); g.addColorStop(min(.9,3/h),'rgb(255,222,164)'); g.addColorStop(1,'rgb(255,236,200)'); c.fillStyle = g; c.fillRect(0,PY-h,PX,h); };
  const SCENES = {
    logo(c){ c.drawImage(nom,0,0); },
    // Le fragment entre : le jour se leve sur un lieu vide ; la personne n'est la qu'a la fin
    maison(c,t,plein){ lieu(c,LIEUX.vide,0,plein**1.6); lieu(c,LIEUX.maison,plein>=1?t:0,doux(.95,1,plein)); },
    porte(c,t,{ coups, depuis }){ rai(c,.035+.02*coups+(depuis<.25?.05*sin(depuis/.25*PI):0)); },
    // La porte se leve, et le jour entre
    revelation(c,t){ const k = .09+.91*doux(.15,1.25,t), y = PY*(1-k); c.save(); c.beginPath(); c.rect(0,y,PX,PY); c.clip(); lieu(c,LIEUX.maison,t); c.globalAlpha = 1-doux(.5,1.4,t); c.fillStyle = 'rgb(255,232,190)'; c.fillRect(0,y,PX,PY); c.restore(); },
    bonjour(c,t){ parler(c,BONJOUR,t,1.2); },
    // On secoue : la vague passe, puis une lettre attend le clic
    secousse(c,t){ const l = BONJOUR.lieu; lieu(c,l,0); onde(c,l.im,t-.1); lettre(c,doux(1.1,1.4,t),t); },
    // On clique : le mot se dit
    surprise(c,t,m){ lieu(c,BONJOUR.lieu,0); const f = doux(0,.3,t); lieu(c,m.lieu,t,f); bulle(c,m,t-.35); },
    // Au repos : le nom, puis un lieu apres l'autre
    film(c,t){ const k = floor(t/11), m = MOTS[k%MOTS.length]; t %= 11; if(t>7) charger(MOTS[(k+1)%MOTS.length].lieu); if(t<3.4) return SCENES.logo(c); t -= 3.4; const f = doux(0,.7,t)*(1-doux(7,7.5,t)); lieu(c,m.lieu,t,f); if(f>=1) bulle(c,m,t-1); },
    // Le grand decor de la page : toujours quelqu'un, jamais le nom
    monde(c,t){ const m = MOTS[(floor(t/7)+4)%MOTS.length]; t %= 7; const f = doux(0,.5,t)*(1-doux(6.6,7,t)); lieu(c,m.lieu,t,f); if(f>=1) bulle(c,m,t-.7); },
    vallee(c,t,mot){ lieu(c,mot.lieu,t,doux(0,.35,t)*(1-doux(8.1,8.5,t))); if(t>.35&&t<8.1) bulle(c,mot,t-.7); },
    journee(c,t){ const { duree:d, L } = JOURNEE, i = floor(t/d), u = t-i*d, l = LIEUX[L[i%L.length][0]]; if(u>d-3) charger(LIEUX[L[(i+1)%L.length][0]]); if(u<.6&&i) lieu(c,LIEUX[L[(i-1)%L.length][0]],u+d); lieu(c,l,u,i?doux(0,.6,u):1); },
    autre(c,t){ t %= 9; const f = doux(0,.6,t)*(1-doux(8.5,9,t)); lieu(c,AUTRES.marche.lieu,t,f); if(f>=1) bulle(c,AUTRES.marche,t-1); },
    marche(c,t){ parler(c,AUTRES.marche,t); }, coeur(c,t){ parler(c,AUTRES.coeur,t); }, voix(c,t){ parler(c,AUTRES.voix,t); },
  };
  return { peindre(c,scene,t,info){ c.globalAlpha = 1; noir(c); SCENES[scene](c,t,info); } };
}

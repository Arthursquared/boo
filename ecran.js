// L'ecran de Boo : quelqu'un, dans un lieu, qui dit quelque chose. Les images sortent de sources/ecrans.py. 244 x 180 points.
export const PX = 244, PY = 180;
const { PI, sin, min, max, floor, round, abs } = Math, borne = x => min(1,max(0,x)), doux = (a,b,x) => { x = borne((x-a)/(b-a)); return x*x*(3-2*x); };
// Les lieux : trois poses par image, l'une sous l'autre (debout, la main a droite, la main a gauche). Changer de personne, c'est changer ces images
const LIEUX = { collines:'collines-boucles', cafe:'cafe-boucles', rue:'rue-boucles', coin:'coin-boucles', parc:'parc-boucles', vide:'collines-vide', autreRue:'rue-lunettes', autresCollines:'collines-chignon' };
for(const l in LIEUX) LIEUX[l] = { image:LIEUX[l] };
const mot = (lieu,dit) => ({ lieu:LIEUX[lieu], dit });
// Tout ce que Boo dit sur le site, et ou
const MOTS = [
  mot('cafe','I got two coffees. Yours is getting cold.'),
  mot('rue','I still have your hoodie. No, you can\u2019t have it back.'),
  mot('parc','This bench is way too big for one.'),
  mot('coin','I saved you the last bite. Then I ate it. Sorry.'),
  mot('collines','Look up. OK, now smile. Perfect.'),
  mot('rue','I like you more than pizza. Slightly.'),
  mot('coin','You were right. Don\u2019t get used to it.'),
  mot('parc','I miss your terrible singing.'),
  mot('cafe','Drink some water. Love, me.'),
  mot('collines','Text me when you\u2019re home. Always.'),
];
const BONJOUR = mot('collines','Hey, you. Miss me?'), AUTRES = { marche:mot('autreRue','Look up. I am waving at you.'), coeur:mot('autresCollines','Shake me again. I dare you.'), voix:mot('parc','This bench is way too big for one.') };
// Un mot au hasard, jamais deux fois de suite le meme
let dernier = -1; export const piocher = () => { let k; do k = floor(Math.random()*MOTS.length); while(k===dernier); return MOTS[dernier = k]; };
const toile = (l,h) => Object.assign(document.createElement('canvas'),{ width:l, height:h }), POLICE = '500 15px Geist, sans-serif';
const charger = async lieu => { const im = new Image(); im.src = new URL(`./ecrans/${lieu.image}.webp`,import.meta.url); await im.decode(); lieu.im = im;
  // Le verre de la bulle : le lieu, reduit puis agrandi, donc flou, sans filtre de canvas (Safari)
  const a = toile(30,22), b = toile(60,44), ca = a.getContext('2d'), cb = b.getContext('2d'); ca.imageSmoothingQuality = cb.imageSmoothingQuality = 'high'; cb.drawImage(im,0,0,PX,PY,0,0,60,44); for(let i=0;i<3;i++){ ca.drawImage(b,0,0,30,22); cb.drawImage(a,0,0,60,44); } lieu.flou = b; };
// Sans une image, l'ecran reste noir a cet endroit : jamais une raison d'arreter la page
export const pret = Promise.all(Object.values(LIEUX).map(l=>charger(l).catch(()=>{})).concat(new FontFace('Geist',`url(${new URL('./polices/geist.woff2',import.meta.url)})`,{ weight:'100 900' }).load().then(f=>document.fonts.add(f)).catch(()=>{})));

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
const salue = t => t%4.2<1.8?1+floor(t/.3)%2:0;

export function creerEcran(logo){
  const nom = toile(PX,PY); { const c = nom.getContext('2d'), im = c.createImageData(PX,PY); for(let i=0;i<PX*PY;i++){ im.data[i*4] = im.data[i*4+1] = im.data[i*4+2] = logo[i]?205:0; im.data[i*4+3] = 255; } c.putImageData(im,0,0); }
  const noir = c => { c.fillStyle = '#000'; c.fillRect(0,0,PX,PY); };
  const lieu = (c,l,pose,force=1) => { if(!l.im||force<=0) return; c.globalAlpha = min(1,force); c.drawImage(l.im,0,PY*pose,PX,PY,0,0,PX,PY); c.globalAlpha = 1; };
  const parler = (c,m,t,des=.8) => { lieu(c,m.lieu,salue(t)); bulle(c,m,t-des); };
  // De la lumiere sous la porte, jusqu'a une hauteur
  const rai = (c,haut) => { const h = haut*PY, g = c.createLinearGradient(0,PY-h,0,PY); g.addColorStop(0,'rgba(255,214,150,0)'); g.addColorStop(min(.9,3/h),'rgb(255,222,164)'); g.addColorStop(1,'rgb(255,236,200)'); c.fillStyle = g; c.fillRect(0,PY-h,PX,h); };
  const SCENES = {
    logo(c){ c.drawImage(nom,0,0); },
    // Le fragment entre : le jour se leve sur un lieu vide ; la personne n'est la qu'a la fin
    maison(c,t,plein){ lieu(c,LIEUX.vide,0,plein**1.6); lieu(c,LIEUX.collines,plein>=1?salue(t):0,doux(.95,1,plein)); },
    porte(c,t,{ coups, depuis }){ rai(c,.035+.02*coups+(depuis<.25?.05*sin(depuis/.25*PI):0)); },
    // La porte se leve, et le jour entre
    revelation(c,t){ const k = .09+.91*doux(.15,1.25,t), y = PY*(1-k); c.save(); c.beginPath(); c.rect(0,y,PX,PY); c.clip(); lieu(c,LIEUX.collines,salue(t)); c.globalAlpha = 1-doux(.5,1.4,t); c.fillStyle = 'rgb(255,232,190)'; c.fillRect(0,y,PX,PY); c.restore(); },
    bonjour(c,t){ parler(c,BONJOUR,t,1.2); },
    // On secoue : l'image vacille, puis un autre lieu et d'autres mots.
    surprise(c,t,m){ if(t<.9) lieu(c,m.lieu,0,.12+.4*abs(sin(t*23)*sin(t*7.3))); else parler(c,m,t-.9,.25); },
    // Au repos : le nom, puis un lieu apres l'autre
    film(c,t){ const m = MOTS[floor(t/11)%MOTS.length]; t %= 11; if(t<3.4) return SCENES.logo(c); t -= 3.4; const f = doux(0,.7,t)*(1-doux(7,7.5,t)); lieu(c,m.lieu,salue(t),f); if(f>=1) bulle(c,m,t-1); },
    // Le grand decor de la page : toujours quelqu'un, jamais le nom
    monde(c,t){ const m = MOTS[(floor(t/7)+4)%MOTS.length]; t %= 7; const f = doux(0,.5,t)*(1-doux(6.6,7,t)); lieu(c,m.lieu,salue(t),f); if(f>=1) bulle(c,m,t-.7); },
    vallee(c,t,mot){ lieu(c,mot.lieu,salue(t),doux(0,.35,t)*(1-doux(8.1,8.5,t))); if(t>.35&&t<8.1) bulle(c,mot,t-.7); },
    autre(c,t){ t %= 9; const f = doux(0,.6,t)*(1-doux(8.5,9,t)); lieu(c,AUTRES.marche.lieu,salue(t),f); if(f>=1) bulle(c,AUTRES.marche,t-1); },
    marche(c,t){ parler(c,AUTRES.marche,t); }, coeur(c,t){ parler(c,AUTRES.coeur,t); }, voix(c,t){ parler(c,AUTRES.voix,t); },
  };
  return { peindre(c,scene,t,info){ c.globalAlpha = 1; noir(c); SCENES[scene](c,t,info); } };
}

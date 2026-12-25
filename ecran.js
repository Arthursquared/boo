// L'ecran de Boo, direction 2 : une seule chose y vit, une lumiere, et quelqu'un devant. 88 x 65 points.
export const PX = 88, PY = 65;
const { PI, sin, cos, min, max, hypot, round } = Math, borne = x => min(1,max(0,x)), doux = (a,b,x) => { x = borne((x-a)/(b-a)); return x*x*(3-2*x); };
// Quelqu'un tout pres, a contre-jour : une fois par position de la main, dessine en grand puis reduit
const capsule = (x,y,ax,ay,bx,by,r) => { const vx = bx-ax, vy = by-ay, k = borne(((x-ax)*vx+(y-ay)*vy)/(vx*vx+vy*vy)); return hypot(x-ax-vx*k,y-ay-vy*k)<r; };
const quelquun = [0,1].map(p=>{ const o = new Float32Array(PX*PY), X = 39, t = p?4:-2, mx = X+30+t, my = 31, a = p?-.15:-.1;
  const dedans = (x,y) => { const dx = x-X, dy = y-39, u = dx*cos(a)-dy*sin(a), v = dx*sin(a)+dy*cos(a);
    return hypot(u/10,(v+14)/12)<1||hypot((u+1)/11.2,(v+19)/8)<1||capsule(x,y,X,34,X,44,4.6)||capsule(x,y,X-12,54,X+12,54,8.6)||(y>54&&Math.abs(x-X)<20.6)||capsule(x,y,X+15,54,X+29,58,5.2)||capsule(x,y,X+29,58,mx,my,3.7)||hypot(x-mx,(y-my+1)/1.15)<4.1||[[-4.3,-8.7],[-1.6,-11.3],[1.3,-11.3],[3.9,-9.3]].some(([i,j])=>capsule(x,y,mx+i*.7,my-2,mx+i+t*.15,my+j,1.1))||capsule(x,y,mx-2,my+1,mx-6.6,my-3.3,1.15); };
  for(let y=0;y<PY;y++) for(let x=0;x<PX;x++){ let n = 0; for(let j=0;j<4;j++) for(let i=0;i<4;i++) n += dedans(x+(i+.5)/4,y+(j+.5)/4)?1:0; o[y*PX+x] = n/16; } return o; });
export function creerEcran(logo){
  const im = new ImageData(PX,PY), d = im.data;
  // haut : jusqu'ou la lumiere monte, de 0 (rien) a 1 (tout l'ecran) ; force ; present : la personne, de 0 a 1
  const lumiere = (haut,force,present,pose) => { for(let y=0;y<PY;y++) for(let x=0;x<PX;x++){ const i = (y*PX+x)*4, bord = borne((y-(PY-haut*(PY+4)))/2), r = hypot((x-PX/2)/(PX*.75),(y-PY*.5)/(PY*.85)), l = bord*force*(1.05-.4*r*r), q = quelquun[pose][y*PX+x]*present; d[i] = min(255,255*l*(1-q)+20*q*bord); d[i+1] = min(255,222*l*(1-q)+7*q*bord); d[i+2] = min(255,164*l*(1-q)+6*q*bord); d[i+3] = 255; } };
  const main = t => t%3.2<1.9?round(t/.3)%2:0;
  const SCENES = {
    logo(){ for(let i=0;i<PX*PY;i++){ d[i*4] = d[i*4+1] = d[i*4+2] = logo[i]?205:0; d[i*4+3] = 255; } },
    // Le fragment entre : la lumiere se leve avec ce qu'on donne ; la personne n'est la qu'a la fin
    maison(t,plein){ lumiere(1,plein**1.6,doux(.97,1,plein),main(t)); },
    // De la lumiere sous la porte. Elle tremble a chaque coup
    porte(t,{ coups, depuis }){ lumiere(.035+.02*coups+(depuis<.25?.05*sin(depuis/.25*PI):0),.95,0,0); },
    // La porte se leve
    revelation(t){ lumiere(.09+.91*doux(.15,1.25,t),1,1,main(t)); },
  };
  Object.assign(SCENES,{
    // Quelqu'un est la, et fait signe
    bonjour(t){ lumiere(1,1,1,main(t)); },
    // On secoue : la lumiere vacille, puis la personne revient et parle, plus ou moins fort
    surprise(t){ if(t<1.2) lumiere(1,.18+.22*Math.abs(sin(t*23)*sin(t*7.3)),0,0); else lumiere(1,.72+.33*Math.abs(sin(t*9.1)*sin(t*3.7+1)),doux(1.2,1.5,t),main(t)); },
    // Au repos : le nom, puis la lumiere se leve et quelqu'un passe dire bonjour
    film(t){ t %= 11; if(t<4.5) SCENES.logo(); else lumiere(doux(4.7,5.6,t)*(1-doux(10.1,10.9,t)),1,1,main(t)); },
  });
  SCENES.marche = SCENES.coeur = SCENES.voix = SCENES.bonjour;
  return { peindre(c,scene,t,info){ SCENES[scene](t,info); c.putImageData(im,0,0); } };
}

// La gamme : tout ce qu'on peut choisir, a un seul endroit. Ajouter une couleur ici suffit pour qu'elle existe partout.
// pastille : le rond de la page produit ; coque : la teinte que prend la lumiere en traversant ; masse : la teinte de surface.
export const COQUES = {
  blue:   { nom:'Blue',       pastille:'#2f8af0', coque:'#1f97ff', masse:'#4aa8f7', touches:'red-yellow',    corde:'red' },
  neon:   { nom:'Neon green', pastille:'#8df02a', coque:'#8cff1f', masse:'#96f52c', touches:'pink-black',    corde:'blue' },
  yellow: { nom:'Yellow',     pastille:'#ffd42a', coque:'#ffdd3a', masse:'#ffd52e', touches:'violet-coral',  corde:'red' },
  orange: { nom:'Orange',     pastille:'#ff7f1f', coque:'#ff8a1c', masse:'#ff8b26', touches:'blue-pink',     corde:'blue' },
  red:    { nom:'Red',        pastille:'#ee2b2b', coque:'#ff3a30', masse:'#fb3f38', touches:'white-yellow',  corde:'yellow' },
  pink:   { nom:'Pink',       pastille:'#f955a8', coque:'#ff52ac', masse:'#ff74bb', touches:'teal-yellow',   corde:'green' },
  violet: { nom:'Violet',     pastille:'#7d3cf0', coque:'#8a3dff', masse:'#9a62f5', touches:'orange-yellow', corde:'yellow' },
  clear:  { nom:'Clear',      pastille:'#f3f5f5', coque:'#eef6f8', masse:'#f1f6f7', touches:'black-white',   corde:'red' },
};
export const TOUCHES = {
  'red-yellow':   { nom:'Red, yellow',    a:'#e30f19', b:'#ffc000' },
  'pink-black':   { nom:'Pink, black',    a:'#ff2f92', b:'#17181b' },
  'violet-coral': { nom:'Violet, coral',  a:'#6a22e0', b:'#ff4a3d' },
  'blue-pink':    { nom:'Blue, pink',     a:'#1238d8', b:'#ff4f9a' },
  'white-yellow': { nom:'White, yellow',  a:'#f1f0ec', b:'#ffc000' },
  'teal-yellow':  { nom:'Teal, yellow',   a:'#00a5bd', b:'#ffc000' },
  'orange-yellow':{ nom:'Orange, yellow', a:'#ff5a00', b:'#ffc000' },
  'black-white':  { nom:'Black, white',   a:'#17181b', b:'#f1f0ec' },
};
// temoin : le petit fil d'une autre couleur dans la tresse
export const CORDES = {
  red:    { nom:'Red',    teinte:'#d0101b', temoin:'#ffc000' },
  blue:   { nom:'Blue',   teinte:'#1238d8', temoin:'#ff4f9a' },
  yellow: { nom:'Yellow', teinte:'#ffc000', temoin:'#1b1c1f' },
  green:  { nom:'Green',  teinte:'#00873a', temoin:'#ffc000' },
};
// Une tenue = une coque, deux boutons, une corde. Chaque coque a son accord d'origine.
export const tenue = coque => ({ coque, touches:COQUES[coque].touches, corde:COQUES[coque].corde });
// Les prix, en euros. un : un seul Boo ; deux : chacun, si on en prend deux ; corde et cordes : une corde en plus, ou deux
export const PRIX = { un:119, deux:100, corde:12, cordes:20 };
export const total = (boos,cordes) => (boos>1?boos*PRIX.deux:PRIX.un)+Math.floor(cordes/2)*PRIX.cordes+cordes%2*PRIX.corde;

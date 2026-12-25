// La gamme : tout ce qu'on peut choisir, a un seul endroit. Trois Boos : chacun vient avec ses deux boutons.
// pastille : le rond de la page produit ; coque : la teinte que prend la lumiere en traversant ; masse : la teinte de surface.
// Reglees pour ce moteur, a l'oeil, sur les images validees : ce ne sont pas les valeurs du rendu Blender. boutons : gauche, droite. corde : celle qui lui va le mieux, portee dans le recit.
export const COQUES = {
  clear: { nom:'Clear',      pastille:'#f3f5f6', coque:'#f4f9fb', masse:'#fbfdfe', boutons:['#bda4f3','#9fe3c4'], corde:'lilac' },
  green: { nom:'Neon green', pastille:'#3df235', coque:'#35ff28', masse:'#4dfa42', boutons:['#ff5a14','#8f62f7'], corde:'orange' },
  blue:  { nom:'Sky blue',   pastille:'#4cc0fb', coque:'#40c4ff', masse:'#66d0ff', boutons:['#ffd21c','#f551c2'], corde:'pink' },
};
// La corde est un accessoire, vendu a part : Boo n'a de base que son petit crochet.
// temoin : le petit fil d'une autre couleur dans la tresse
export const CORDES = {
  lilac:  { nom:'Lilac',  teinte:'#bda4f3', temoin:'#9fe3c4' },
  orange: { nom:'Orange', teinte:'#ff5a14', temoin:'#8f62f7' },
  pink:   { nom:'Pink',   teinte:'#f551c2', temoin:'#ffd21c' },
  yellow: { nom:'Yellow', teinte:'#ffd21c', temoin:'#f551c2' },
};
// Une tenue = une coque et une corde
export const tenue = coque => ({ coque, corde:COQUES[coque].corde });
// Les prix, en euros. un : un seul Boo ; deux : chacun, si on en prend deux ; corde et cordes : une corde, ou deux
export const PRIX = { un:119, deux:100, corde:12, cordes:20 };
export const total = (boos,cordes) => (boos>1?boos*PRIX.deux:PRIX.un)+Math.floor(cordes/2)*PRIX.cordes+cordes%2*PRIX.corde;

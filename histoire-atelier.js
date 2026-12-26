// L'atelier de l'histoire : recoit les paquets d'images et les ouvre une a une, dans son coin (un Worker), pour que la page n'attende jamais. Sans Worker, le meme code tourne dans la page.
//   { dossier, adresse, paquets }   d'ou viennent les images ; repond { dossier, arrivees:[numeros] } a chaque paquet
//   { veux:[numeros] }              les images a ouvrir, la plus pressee d'abord ; repond { dossier, i, image }. Une nouvelle liste remplace l'ancienne
const ENSEMBLE = 3;      // images ouvertes en meme temps
const octets = s => Uint8Array.from(atob(s),c=>c.charCodeAt(0));

export function creerAtelier(rendre){
  let dossier = '', images = new Map, veux = [], ouvertes = new Set;
  const ouvrir = () => { while(ouvertes.size<ENSEMBLE){ const i = veux.find(i=>images.has(i)&&!ouvertes.has(i)); if(i===undefined) return; const d = dossier; ouvertes.add(i); veux = veux.filter(v=>v!==i);
    createImageBitmap(images.get(i)).then(image=>{ if(d===dossier) rendre({ dossier:d, i, image },[image]); else image.close(); },()=>{}).then(()=>{ if(d===dossier){ ouvertes.delete(i); veux = veux.filter(v=>v!==i); ouvrir(); } }); } };
  const chercher = async ({ adresse, paquets }) => { const d = dossier; for(const n of paquets){ const r = await fetch(`${adresse}${d}-${n}.txt`); if(!r.ok) throw Error(r.status); const lignes = (await r.text()).split('\n'), arrivees = []; if(d!==dossier) return;
    for(const l of lignes){ const k = l.indexOf(' '); if(k<1) continue; const i = +l.slice(0,k); images.set(i,new Blob([octets(l.slice(k+1))],{ type:'image/webp' })); arrivees.push(i); } rendre({ dossier:d, arrivees }); ouvrir(); } };
  return m => { if(m.dossier){ dossier = m.dossier; images = new Map; veux = []; ouvertes = new Set; chercher(m).catch(e=>console.warn('Histoire incomplete :',e.message)); } if(m.veux){ veux = m.veux; ouvrir(); } };
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){ const recevoir = creerAtelier((m,donner)=>postMessage(m,donner)); onmessage = e => recevoir(e.data); }

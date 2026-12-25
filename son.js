// Le son du recit : tout est fabrique ici, sans fichier a charger. Coupe par defaut ; il ne demarre que si on le demande.
// Une seule gamme (la majeur pentatonique) : quoi qu'on fasse, tout sonne ensemble.
const NOTES = [220,246.94,277.18,329.63,369.99,440,493.88,554.37,659.26,739.99,880];
let c = null, sortie, souffle, tenue = null, actif = false;
function preparer(){
  c = new (self.AudioContext||self.webkitAudioContext)(); sortie = c.createDynamicsCompressor(); const v = c.createGain(); v.gain.value = .5; sortie.connect(v).connect(c.destination);
  souffle = c.createBuffer(1,c.sampleRate,c.sampleRate); const d = souffle.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
}
// Une note qui s'eteint : forme, hauteur de depart et d'arrivee, force, duree
function note(f,{ quand=0, vers=f, force=.2, duree=.5, forme='sine' }={}){
  const t = c.currentTime+quand, o = c.createOscillator(), g = c.createGain(); o.type = forme; o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(vers,t+duree*.5);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(force,t+.006); g.gain.exponentialRampToValueAtTime(.0008,t+duree); o.connect(g).connect(sortie); o.start(t); o.stop(t+duree+.02);
}
function bruit(f,{ quand=0, force=.2, duree=.08, q=1 }={}){
  const t = c.currentTime+quand, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = souffle; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(force,t); g.gain.exponentialRampToValueAtTime(.0008,t+duree); s.connect(b).connect(g).connect(sortie); s.start(t,Math.random()*.5,duree+.05);
}
const si = f => (...a) => { if(actif&&c.state==='running') f(...a); };
export const son = {
  get actif(){ return actif; },
  basculer(){ if(!c) preparer(); actif = !actif; if(actif) c.resume().then(()=>{ note(NOTES[5],{ force:.12, duree:.35 }); note(NOTES[8],{ quand:.09, force:.12, duree:.5 }); }); else son.tenir(0,false,true); return actif; },
  // Rester appuye : un accord grave qui monte avec ce qu'on donne
  tenir(don,appuie,couper){
    if(!c||!(actif||couper)) return;
    if(appuie&&!tenue){ const g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.Q.value = 3; const o = [110,164.81,220.6].map((h,i)=>{ const x = c.createOscillator(); x.type = i?'triangle':'sawtooth'; x.frequency.value = h; x.connect(f); x.start(); return x; }); f.connect(g).connect(sortie); tenue = { g, f, o }; }
    if(!tenue) return; const t = c.currentTime;
    if(appuie){ tenue.g.gain.setTargetAtTime(.05+.13*don,t,.08); tenue.f.frequency.setTargetAtTime(180+1900*don*don,t,.06); tenue.o.forEach((x,i)=>x.detune.setTargetAtTime(don*(700+i*4),t,.06)); }
    else { tenue.g.gain.setTargetAtTime(0,t,.07); for(const x of tenue.o) x.stop(t+.5); tenue = null; }
  },
  recu:si(()=>{ note(110,{ vers:55, force:.4, duree:.5 }); [5,7,8,10].forEach((n,i)=>note(NOTES[n],{ quand:i*.07, force:.13, duree:1.5 })); }),
  toquer:si(n=>{ note(190+n*14,{ vers:88, force:.5, duree:.13, forme:'triangle' }); bruit(1500,{ force:.35, duree:.035, q:.8 }); bruit(420,{ force:.4, duree:.07, q:2 }); }),
  ouvrir:si(()=>{ [3,5,7,8,10].forEach((n,i)=>note(NOTES[n],{ quand:.12+i*.055, force:.15, duree:1.7 })); for(let i=0;i<14;i++) note(NOTES[5+i%6]*2,{ quand:.35+i*.06, force:.035, duree:.25 }); }),
  secouer:si(()=>{ for(let i=0;i<9;i++) bruit(2600+i%3*700,{ quand:i*.062, force:.16*(1-i*.07), duree:.04, q:3 }); }),
  // Il parle : de petits sons de console, un par syllabe
  parler:si(mots=>{ const n = Math.min(16,Math.ceil(mots.length/3.2)); for(let i=0;i<n;i++) note(NOTES[4+(mots.charCodeAt(i*3)||0)%6],{ quand:i*.085+Math.floor(i/4)*.05, force:.05, duree:.09, forme:'square' }); }),
};

// One deal per game. Both paws, a moving pass, a nuzzle and a real
// stroke appear in every deal. Never ask for the same action twice in a row.
export const ROUND_COUNT=6;
const moves=['stroke','sniff','roll'];
function deal(random) {
  const pick=list=>list[Math.floor(random()*list.length)];
  const lead=pick([0,1]);
  const middle=[...moves];
  const next=()=>middle.splice(Math.floor(random()*middle.length),1)[0];
  const sequence=['paw',next(),next(),'paw',next()];
  sequence.push(pick(moves.filter(move=>move!==sequence[4])));
  const sides={paw:lead,sniff:1-lead,roll:lead,stroke:0};
  return sequence.map(kind=>{
    const side=sides[kind];
    sides[kind]=1-side;
    return {kind,side};
  });
}

export class HanaChallenge {
  constructor(random=Math.random) {
    this.deck=deal(random);
    this.results=[];
    this.score=this.chain=this.bestChain=0;
    this.paused=false;
    this.beginRound();
  }
  get round() { return this.results.length; }
  get hits() { return this.results.filter(Boolean).length; }
  get ratio() { return this.phase==='ready' ? 1 : Math.max(0,1-this.elapsed/this.limit); }
  get playing() { return !this.paused && this.phase==='play'; }
  beginRound() {
    this.phase='ready';
    this.cue=this.deck[this.round];
    this.elapsed=0;
    this.limit=8-this.round*.6+(this.cue.kind==='sniff' ? 1 : 0);
    this.grace=0;
  }
  tick(dt,attempt=false) {
    if (this.paused || this.phase==='end' || !(dt>0)) return;
    this.elapsed+=dt;
    if (this.phase==='ready') {
      if (this.elapsed>=.72) { this.phase='play'; this.elapsed=0; }
    } else if (this.phase==='play') {
      if (this.elapsed>=this.limit) {
        // A ball already on its way or a paw already in a hand gets time
        // to make physical contact. No new attempts after the deadline.
        if (attempt && this.elapsed<this.limit+1.25) this.grace=1;
        else this.finish(false);
      }
    } else if (this.elapsed>=(this.cue.kind==='roll' && this.phase==='hit' ? 1.08 : .86)) {
      if (this.round===ROUND_COUNT) this.phase='end';
      else this.beginRound();
    }
  }
  respond(kind) {
    if (!this.playing || kind!==this.cue.kind) return false;
    this.finish(true);
    return true;
  }
  finish(hit) {
    const bonus=Math.round(this.ratio*50);
    const gain=hit ? 100+bonus+10*this.chain : 0;
    this.results.push(gain);
    this.score+=gain;
    this.chain=hit ? this.chain+1 : 0;
    this.bestChain=Math.max(this.bestChain,this.chain);
    this.elapsed=0;
    this.phase=hit ? 'hit' : 'miss';
  }
  summary() {
    if (this.phase!=='end') return null;
    const earned=kind=>this.deck.some((cue,i)=>cue.kind===kind && this.results[i]);
    return {score:this.score,chain:this.bestChain,hits:this.hits,ball:earned('roll'),
      touch:earned('paw') || earned('sniff') || earned('stroke')};
  }
}

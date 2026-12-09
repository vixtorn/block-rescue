// Development-only bounded comparison; placements follow GameSession's slot rules.
// Run with: node tests/puzzle-analysis.cjs
const shapes=require('./fixtures/original-level.json').pieces;
const levels=[{name:'original',rows:require('./fixtures/original-level.json').rows,count:9},{name:'tiling',rows:['########','########','#......#','#.......','###.##..','###.....','########','########'],count:7},{name:'pockets',rows:['.##..#..','..#.##..','########','...##.##','#####..#','...#####','########','..######'],count:7}];
function analyze(level){let cells=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(level.rows[r][c]==='.')cells.push([r,c]);let index=new Map(cells.map(([r,c],i)=>[`${r},${c}`,i]));let full=(2**cells.length)-1;let placements=shapes.slice(0,level.count).map(shape=>{let p=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++){let bits=0,coords=[];for(let [dr,dc] of shape){let v=index.get(`${r+dr},${c+dc}`);if(v===undefined){bits=-1;break;}bits|=1<<v;coords.push([r+dr,c+dc]);}if(bits>=0)p.push({r,c,bits,coords});}return p;});
 function moves(mask,slots){let result=[];for(let slot=0;slot<slots.length;slot++)for(const p of placements[slots[slot]])if(!(mask&p.bits))result.push({slot,id:slots[slot],...p});return result;}
 function step(mask,slots,next,m){let a=slots.slice(); if(next<level.count){a[m.slot]=next;next++;}else a.splice(m.slot,1);return [mask|m.bits,a,next];}
 let memo=new Map(),visits=0,limit=Number(process.env.PUZZLE_SEARCH_LIMIT || 200000);function can(mask,slots,next){if(mask===full)return true;let key=mask+':'+slots.join(',')+':'+next;if(memo.has(key))return memo.get(key);if(++visits>limit)return null;let unknown=false;for(const m of moves(mask,slots)){let [b,s,n]=step(mask,slots,next,m),v=can(b,s,n);if(v===true){memo.set(key,true);return true;}if(v===null)unknown=true;}if(!unknown)memo.set(key,false);return unknown?null:false;}
 let initial=moves(0,[0,1,2]),safe=0,unsafe=0,unknown=0;for(const m of initial){let [b,s,n]=step(0,[0,1,2],3,m),v=can(b,s,n);if(v===true)safe++;else if(v===false)unsafe++;else unknown++;}
 let seed=53921;function rnd(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed / 4294967296 * n);}let stats={uniform:0,edge:0};let exampleWin=null,exampleLoss=null,earliest=99,lossEmpty=0;for(const policy of ['uniform','edge'])for(let trial=0;trial<2000;trial++){let mask=0,slots=[0,1,2],next=3,path=[];while(mask!==full){let opts=moves(mask,slots);if(!opts.length)break;let opts2=opts;if(policy==='edge'){let score=m=>m.coords.reduce((v,[r,c])=>v+[[0,1],[0,-1],[1,0],[-1,0]].filter(([dr,dc])=>{let k=index.get(`${r+dr},${c+dc}`);return k===undefined||!!(mask&(1<<k));}).length,0);let high=Math.max(...opts.map(score));opts2=opts.filter(m=>score(m)===high);}let m=opts2[rnd(opts2.length)];path.push([`P${m.id+1}`,m.r,m.c]);[mask,slots,next]=step(mask,slots,next,m);}if(mask===full){stats[policy]++;exampleWin??=path;}else{if (!exampleLoss) { exampleLoss=path; lossEmpty=cells.length-mask.toString(2).replace(/0/g,'').length; } earliest=Math.min(earliest,path.length);}}
 let exact = null;
 if (level.name === 'pockets') {
   const cache = new Map(), terminals = new Map();
   function count(mask, slots, next, depth) {
     const key = mask + ':' + slots.join(',') + ':' + next;
     if (cache.has(key)) return cache.get(key);
     if (mask === full) { cache.set(key, 1); return 1; }
     const options = moves(mask, slots);
     if (!options.length) { terminals.set(key, { depth, empty: cells.length - mask.toString(2).replace(/0/g,'').length }); cache.set(key, 0); return 0; }
     let wins = 0;
     for (const move of options) { const [b,s,n] = step(mask,slots,next,move); wins += count(b,s,n,depth+1); }
     cache.set(key,wins); return wins;
   }
   const winningSequences = count(0,[0,1,2],3,0);
   exact = { uniqueStates:cache.size, winningSequences, terminalLosingStates:terminals.size, earliestTerminalLoss:Math.min(...Array.from(terminals.values(),x=>x.depth)), lossEmptyRange:[Math.min(...Array.from(terminals.values(),x=>x.empty)),Math.max(...Array.from(terminals.values(),x=>x.empty))] };
 }
 return {exact,name:level.name,rows:level.rows,occupied:64-cells.length,pieces:level.count,initial:initial.length,safe,unsafe,unknown,searchVisits:visits,searchLimit:limit,simTrials:2000,seed:53921,wins:stats,earliestTerminalLoss:earliest,representativeLossEmpty:lossEmpty,win:exampleWin,loss:exampleLoss};}
for(const l of levels)console.log(JSON.stringify(analyze(l)));

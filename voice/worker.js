/* התמלול רץ כאן, בצד, כדי שהמסך לא ייתקע. שום דבר לא יוצא מהטלפון */
'use strict';
importScripts('core.js');
const CACHE='kesef-voice-1';
let E=null,chunks=[],cost=0,heardMs=0,slow=false,done='',opt={};
const bytes=async f=>{
  const c=await caches.open(CACHE),r=await c.match(new URL(f,location.href).href);if(!r)throw new Error('missing '+f);
  let b=await r.arrayBuffer();const h=new Uint8Array(b,0,2);
  if(h[0]===0x1f&&h[1]===0x8b)b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new Uint8Array(b);
};
async function load(wasm){
  if(E)return;
  const [w,asr,vad]=await Promise.all([bytes(wasm),bytes('he.tzf.gz'),bytes('silero_vad.onnx.gz')]);
  const {instance}=await WebAssembly.instantiate(w,{env:{now:()=>performance.now()/1000}});
  const e=VOICE.make(instance.exports);e.load(asr,vad);E=e;
}
const join=()=>{const n=chunks.reduce((t,c)=>t+c.length,0),o=new Float32Array(n);let i=0;for(const c of chunks){o.set(c,i);i+=c.length}return o};
const txt=ws=>ws.map(w=>w.text).join(' ');
const on={
  async start(d){opt=d;chunks=[];cost=heardMs=0;slow=false;done='';await load(d.wasm);E.live.start(d.ctx);postMessage({t:'ready',id:d.id})},
  pcm(d){
    chunks.push(d.pcm);if(slow||!E)return;
    const t=performance.now(),ev=E.live.push(d.pcm);cost+=performance.now()-t;heardMs+=d.pcm.length/16;
    if(heardMs>2000&&cost>heardMs*.9){slow=true;E.live.stop();postMessage({t:'slow',id:d.id});return}
    let open='',end=false,any=false;
    for(const e of ev){if(e.type==='commit'){any=end=true;done=(done+' '+txt(e.words)).trim()}else if(e.type==='partial'){any=true;open=[...e.open,...e.tail]}}
    if(any)postMessage({t:'live',id:d.id,text:(done+' '+(open?txt(open):'')).trim(),end:end&&!open.length});
  },
  stop(d){
    E.live.stop();const t=performance.now(),pcm=join();chunks=[];let pk=0;for(const v of pcm){const a=v<0?-v:v;if(a>pk)pk=a}
    if(pk>0&&pk<.15){const g=.3/pk;for(let i=0;i<pcm.length;i++)pcm[i]*=g}
    const r=pcm.length?E.hear(pcm,{ctx:opt.ctx,cur:opt.cur}):{text:'',sure:true};
    postMessage({t:'text',id:d.id,...r,ms:Math.round(performance.now()-t)});
  },
  cancel(){if(E)E.live.stop();chunks=[]},
};
let chain=Promise.resolve();
onmessage=({data:d})=>{chain=chain.then(()=>on[d.t](d)).catch(e=>postMessage({t:'error',id:d.id,msg:String(e&&e.message||e)}))};

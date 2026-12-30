/* מנוע הדיבור של "כסף בטיול".
   התמלול עצמו: TinyASR (github.com/dkaraush/tinyasr, רישיון Apache 2.0, ראו LICENSE ו-NOTICE.md).
   מה שנוסף כאן: רמזים של מילות טיול, ושחזור אפסים שהמודל בולע (הוא כותב 4000 גם כשנאמר "ארבעים אלף"). */
'use strict';
const VOICE=(()=>{
  const enc=new TextEncoder(),dec=new TextDecoder();

  /* קובץ המודל (TZF7): איפה ההטיה של שכבת הפלט, ומה כל טוקן */
  function scan(b){
    const v=new DataView(b.buffer,b.byteOffset,b.byteLength);let o=4,n;
    const u32=()=>{const x=v.getUint32(o,true);o+=4;return x},str=()=>{const l=v.getUint16(o,true);o+=2;const s=dec.decode(b.subarray(o,o+l));o+=l;return s},al=()=>{o=(o+3)&~3};
    n=u32();while(n--){str();o+=4}
    n=u32();while(n--){str();str()}
    let bias=null;n=u32();
    while(n--){
      const k=str(),int=b[o++]===1,nd=b[o++],d=[];for(let i=0;i<nd;i++)d.push(u32());const N=d.reduce((a,x)=>a*x,1);
      if(!int){al();if(k==='joiner.output_linear.bias')bias={off:o,n:N};o+=N*4;continue}
      const bits=b[o++],g=u32(),st=b[o++];al();const tot=d[0]*Math.ceil(N/d[0]/g)*g;o+=bits===8?tot:Math.ceil(tot/2);al();o+=tot/g*(st===1?2:4);
    }
    n=u32();const pieces=[];while(n--)pieces.push(str());
    return {bias,pieces};
  }

  function make(x){ // x: מה שהמודול של WebAssembly מייצא
    const mem=()=>new Uint8Array(x.memory.buffer);
    const put=b=>{const p=x.tinyasr_alloc(b.length);mem().set(b,p);return [p,b.length]},cs=s=>put(enc.encode(s+'\0')),free=([p,n])=>x.tinyasr_dealloc(p,n);
    const str=p=>{if(!p)return null;const m=mem();let e=p;while(m[e])e++;return dec.decode(m.slice(p,e))};
    const err=x.tinyasr_alloc(256);let m=0,ban=null,ses=0;
    const feed=(f,pcm)=>{const p=x.tinyasr_alloc(pcm.length*4);new Float32Array(x.memory.buffer,p,pcm.length).set(pcm);const r=f(p,pcm.length);x.tinyasr_dealloc(p,pcm.length*4);return r};

    function load(asr,vad){
      const a=put(asr),v=put(vad);m=x.tinyasr_load(a[0],a[1],v[0],v[1],err,256);free(a);free(v);
      if(!m)throw new Error(str(err));
      // ההטיה של שכבת הפלט, בתוך הזיכרון של המודל: כדי לתמלל פעם שנייה במילים בלבד
      try{
        const s=scan(asr);if(!s.bias)return;
        const key=asr.subarray(s.bias.off,s.bias.off+48),M=mem();let at=-1;
        for(let i=(asr.byteOffset&0);i+s.bias.n*4<=M.length;i+=4){if(M[i]!==key[0]||M[i+1]!==key[1]||M[i+4]!==key[4])continue;let j=0;while(j<48&&M[i+j]===key[j])j++;
          // המקור עצמו כבר שוחרר, אבל תוכנו עוד בזיכרון: לוקחים את המופע האחרון שאינו בתוכו
          if(j===48&&!(i>=a[0]&&i<a[0]+a[1]))at=i}
        if(at<0)return;
        const ids=[];s.pieces.forEach((p,i)=>{if(i&&i<s.bias.n&&/[\da-zA-Z\-–—]/.test(p))ids.push(i)});
        const f=new Float32Array(x.memory.buffer,at,s.bias.n);ban={at,n:s.bias.n,ids,was:ids.map(i=>f[i])};
      }catch(e){ban=null}
    }
    const setBan=on=>{const f=new Float32Array(x.memory.buffer,ban.at,ban.n);ban.ids.forEach((i,k)=>{f[i]=on?-1e4:ban.was[k]})};

    /* תמלול של קטע שלם. words: רק במילים, בלי ספרות */
    function file(pcm,{beam=4,ctx='',score=2.5,words=false}={}){
      if(words&&!ban)return null;
      const l=cs('he'),f=x.tinyasr_file_new(m,l[0],beam,err,256);free(l);if(!f)throw new Error(str(err));
      if(ctx){const c=cs(ctx);x.tinyasr_file_set_context(f,c[0],0,0,score);free(c)}
      if(words)setBan(true);
      try{
        const out=[],drain=()=>{for(let r;(r=x.tinyasr_file_next(f));)out.push(...JSON.parse(str(r)))};
        feed((p,n)=>x.tinyasr_file_push(f,p,n),pcm);drain();x.tinyasr_file_finish(f);drain();
        return out.map(w=>w.text).join(' ').replace(/\s+/g,' ').trim();
      }finally{if(words)setBan(false);x.tinyasr_file_free(f)}
    }
    /* תמלול חי, תוך כדי דיבור */
    const live={
      start(ctx='',score=2.5){live.stop();const l=cs('he');ses=x.tinyasr_session_new(m,l[0],x.tinyasr_clock?x.tinyasr_clock():0,1,0,err,256);free(l);if(!ses)throw new Error(str(err));if(ctx){const c=cs(ctx);x.tinyasr_session_set_context(ses,c[0],0,0,score);free(c)}},
      push(pcm){return ses?JSON.parse(str(feed((p,n)=>x.tinyasr_session_push(ses,p,n),pcm))||'[]'):[]},
      stop(){if(ses){x.tinyasr_session_free(ses);ses=0}},
    };
    /* התוצאה הסופית: תמלול, ואם יש סכום עגול באלפים, גם שמיעה שנייה במילים */
    function hear(pcm,{ctx='',score=2.5,cur=''}={}){
      const text=file(pcm,{ctx,score});if(!LOST.test(text))return {text,sure:true};
      return zeros(text,file(pcm,{ctx,score,words:true})||'',cur);
    }
    return {load,file,hear,live,get two(){return !!ban}};
  }

  /* ---------- האפסים ----------
     בתמלולים שהמודל למד מהם קיצרו כל תו שחוזר יותר משלוש פעמים, ולכן 40000, 400000 ו-4000 נכתבים אצלו אותו דבר: 4000.
     בשמיעה השנייה הוא אומר "ארבעים אלף", "ארבע מאות אלף" או "ארבעת אלפים", ומזה יודעים. */
  const LOST=/(?<![\d.,])\d{0,2}[1-9],?000(?![\d.,]*\d)/,LOSTG=new RegExp(LOST.source,'g');
  const TENS=[[/ע?שרים$/,20],[/לושים$/,30],[/רבעים$/,40],[/ח?מישים$/,50],[/שישים$/,60],[/שבעים$/,70],[/מונים$/,80],[/תשעים$/,90]];
  const UNIT=[[/אח(ד|ת)$/,1],[/שני(י?ם)?$|שתי(י?ם)?$/,2],[/לוש(ה|ת)?$/,3],[/א?רבע(ה|ת)?$/,4],[/חמי?ש(ה|ת)?$/,5],[/(^|[ובלכמ])שי?ש(ה|ת)?$/,6],[/שבע(ה|ת)?$/,7],[/מונ(ה|ת)$/,8],[/תשע(ה|ת)?$/,9]];
  const CHEAP={VND:1,LAK:1,KHR:1}; // מטבעות שבהם כמעט אין סכום של אלפים בודדים
  const is=(L,w)=>(L.find(([r])=>r.test(w||''))||[])[1]||0;
  /* המספר שנגמר במילה i, למשל "ארבע מאות וחמישים". אפס: אין שם מספר */
  function upto(t,i){
    let n=0,w=t[i]||'';
    if(/^[ובלכמ]?עשרת?$|^[ובלכמ]?עשרה$/.test(w)){n=10;const u=is(UNIT,t[i-1]);if(u){n+=u;i--}i--}
    else{const u=is(UNIT,w);if(u){n=u;i--;if(/^ו/.test(w)&&is(TENS,t[i])){n+=is(TENS,t[i]);i--}}else if(is(TENS,w)){n=is(TENS,w);i--}}
    const and=!n||/^ו/.test(t[i+1]||''),h=t[i]||'';
    if(!and)return n;
    if(/מאתיים$/.test(h))return n+200;
    if(/מאה$/.test(h))return n+100;
    if(/מאות$/.test(h)){const u=is(UNIT,t[i-1]);return u?n+u*100:0}
    return n;
  }
  /* כל סכום באלפים או במיליונים שנשמע, במספר */
  function said(words,cur){
    const t=words.split(/\s+/).map(w=>w.replace(/[.,!?:"'״׳]/g,'')).filter(Boolean),out=[];let mil=0,at=-9;
    t.forEach((w,i)=>{
      if(/^[ובלמכ]*מיליון$/.test(w)){const n=upto(t,i-1)||1;out.push(n*1e6+(/^וחצי$/.test(t[i+1]||'')?5e5:0));mil=1;at=i;return}
      if(/אלפיים$/.test(w)){out.push(2000);return}
      if(!/אלפים$/.test(w)&&!/^[ובלכמ]?אלף$/.test(w))return;
      const one=/אלף$/.test(w),k=upto(t,i-1),n=k*1000||(one?1000:0);
      if(mil&&i-at<=5&&/^ו/.test(t[at+1]||'')){out[out.length-1]+=n;mil=0;return} // "מיליון ומאתיים אלף": סכום אחד
      // "שמונה אלף" הוא כנראה "שמונה מאות אלף" שנבלעה בו מילה (אומרים "שמונת אלפים"), ו"אלף" לבד במטבע זול אינו סביר
      out.push(one&&((k>1&&k<10)||(!k&&CHEAP[cur]))?0:n);
    });
    return out;
  }
  /* לכל סכום חשוד בתמלול מחפשים, לפי הסדר, סכום שנאמר ושיש בו אותן ספרות. נמצא: זה המספר. לא נמצא: מציעים ושואלים */
  function zeros(text,words,cur){
    const S=said(words,cur).map(n=>n>=1e6&&/מיליון/.test(text)?0:n),bare=n=>String(n).replace(/0+$/,'');let sure=true,k=0;const alts=[];
    const fixed=text.replace(LOSTG,s=>{
      const v=+s.replace(/,/g,''),j=S.findIndex((n,i)=>i>=k&&n>=v&&n<=v*1000&&bare(n)===bare(v));
      if(j>=0){k=j+1;return String(S[j])}
      sure=false;const r=v<10000&&CHEAP[cur]?v*10:v;alts.push({v:r,opts:[v,v*10,v*100].filter(x=>x<1e6&&x!==r)});
      return String(r);
    });
    return {text:fixed,sure,words,alts};
  }
  return {make,zeros,said,scan,LOST};
})();
if(typeof module!=='undefined')module.exports=VOICE;

(function(root,factory){const e=factory();if(typeof module==='object'&&module.exports)module.exports=e;else root.QuranLens=e})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const LABELS={hafs:'حفص عن عاصم',warsh:'ورش عن نافع',qaloon:'قالون عن نافع',shouba:'شعبة عن عاصم',doori:'الدوري عن أبي عمرو',soosi:'السوسي عن أبي عمرو'};
function tokenize(text,mode='base'){
 let s=String(text??'').normalize('NFC').replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu,'').replace(/\p{N}+/gu,' ').replace(/ـ/gu,'').replace(/[\u06dd\u06de\u06e9\u06d4]/gu,' ');
 // Preserve the original source separately; only the lookup representation is normalized.
 if(mode==='expanded'){s=s.replace(/\u0670/gu,'ا')}
 if(mode!=='strict'){s=s.replace(/[\u0671\u0672\u0673\u0675]/gu,'ا').replace(/[\u06cc\u06d2\u0649]/gu,'ي').replace(/[\u06e5\u06e6]/gu,'').replace(/\p{M}+/gu,'')}
 // Unicode Arabic marks are included for strict script match.
 return s.split(/[^\p{Script=Arabic}\p{M}]+/gu).map(x=>x.trim()).filter(x=>/[\p{L}]/u.test(x));
}
function makeIndex(raw){
 const db={};const modes=['strict','base','expanded'];
 for(const [id,rows] of Object.entries(raw)){
  if(!LABELS[id]||!Array.isArray(rows))continue;
  const surahs=new Map();
  for(const r of rows){
   const surah=Number(r.sura_no??r.sora),ayah=Number(r.aya_no);
   if(!Number.isInteger(surah)||surah<1||surah>114||!Number.isInteger(ayah)||!r.aya_text)throw Error('Invalid data row '+id);
   if(!surahs.has(surah))surahs.set(surah,{name:String(r.sura_name_ar??r.sora_name_ar).trim(),lines:Object.fromEntries(modes.map(m=>[m,{text:' ',offsets:[]}])) ,rows:[]});
   const rec=surahs.get(surah),row={surah,ayah,page:String(r.page??''),text:r.aya_text};rec.rows.push(row);
   for(const m of modes){
    const line=rec.lines[m],tokens=tokenize(r.aya_text,m);
    if(!tokens.length)continue;
    line.offsets.push({start:line.text.length,row});
    line.text+=tokens.join(' ')+' ';
   }
  }
  db[id]={count:rows.length,surahs};
 }
 return db;
}
function sourceRow(offsets,pos){let lo=0,hi=offsets.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(offsets[mid].start<=pos)lo=mid;else hi=mid-1}return offsets[lo]?.row}
function search(db,input){
 const q=String(input??'').trim();
 if(!q||q.length>12000)return {verdict:'too-short',candidates:[]};
 const queries={strict:tokenize(q,'strict'),base:tokenize(q,'base'),expanded:tokenize(q,'expanded')};
 if(queries.base.length<3||queries.base.join('').length<10)return {verdict:'too-short',candidates:[]};
 const candidates=[];
 for(const [id,d] of Object.entries(db)){
  const found=new Map();
  for(const [mode,w] of Object.entries(queries)){
   if(!w.length)continue;
   const phrase=' '+w.join(' ')+' ';
   for(const [surah,rec] of d.surahs){
    const line=rec.lines[mode];let pos=0;
    while((pos=line.text.indexOf(phrase,pos))>=0){
     const a=sourceRow(line.offsets,pos+1),b=sourceRow(line.offsets,pos+phrase.length-2);
     pos+=1;
     if(!a||!b)continue;
     const k=surah+':'+a.ayah+':'+b.ayah;
     if(found.has(k))continue;
     const rows=rec.rows.filter(r=>r.ayah>=a.ayah&&r.ayah<=b.ayah);
     found.set(k,{surah:a.surah,name:rec.name,startAyah:a.ayah,endAyah:b.ayah,page:a.page,mode,text:rows.map(r=>r.text).join(' ')});
    }
   }
  }
  const hits=[...found.values()];
  candidates.push({id,label:LABELS[id],count:hits.length,hits:hits.slice(0,5)});
 }
 const matches=candidates.filter(c=>c.count>0);
 // These are textual matches to available editions, never a recitation certificate.
 return {verdict:matches.length===0?'no-match':matches.length===1?'single-candidate':'ambiguous',candidates};
}
return {LABELS,tokenize,makeIndex,search};
});

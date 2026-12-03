// Re-draws the bottom band of a photo so any old date/time stamp is removed (keeps reg. no. + photo name)
async function cleanStamp(o,txt){
  try{
    const im=await loadImg(o.img); const w=im.naturalWidth,h=im.naturalHeight;
    const fs=Math.max(12,Math.round(w/48)), bh=Math.round(fs*1.9);
    const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d');
    x.drawImage(im,0,0,w,h-bh,0,0,w,h-bh);
    x.drawImage(im,0,h-bh-2,w,2,0,h-bh,w,bh);           // stretch the line just above the old band
    x.fillStyle='rgba(0,0,0,.55)'; x.fillRect(0,h-bh,w,bh);
    x.fillStyle='#fff'; x.font=`600 ${fs}px "IBM Plex Sans",Arial,sans-serif`; x.textBaseline='middle';
    x.fillText(txt,Math.round(fs*0.6),h-bh/2,w-fs);
    return Object.assign({},o,{img:c.toDataURL('image/jpeg',0.8),w,h});
  }catch(e){ return o }
}
var HALL={};async function hallLoad(){if(HALL.ok)return;const get=u=>fetch(u).then(x=>x.ok?x.blob():null).then(b=>b?new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.readAsDataURL(b)}):null).catch(()=>null);HALL.mark=await get('/hallmark.jpg');HALL.sig=await get('/stamp_sign.jpg');HALL.ok=1}
async function buildPDF(r,photos){ await hallLoad();
  if(!window.jspdf||!window.jspdf.jsPDF) throw new Error('PDF library did not load — check your internet connection and reload.');
  const {jsPDF}=window.jspdf; const doc=new jsPDF({unit:'mm',format:'a4'});
  // make each uploaded walk-around video playable from the PDF link (view only, anyone with the link)
  for(const x of (r.videos||[]).filter(x=>x.st==='done'&&x.f&&!x.sh)){ try{ if(Store.mode==='drive'){ const q=await Store.call({action:'piShareVideo',id:r.id,f:x.f}); x.sh=1; if(q&&q.url) x.url=q.url; try{scheduleSave()}catch(e){} } }catch(e){ console.warn('video link',e) } }
  if(typeof doc.autoTable!=='function') throw new Error('PDF table module did not load — reload the page.');
  const W=210,H=297,M=11,CW=W-2*M; const NAVY=[11,58,91], AMB=[232,163,23];
  const v=r.veh||{}, i=r.insp||{}, p=r.prop||{}, s=r.sum||{};
  const T=pdfTxt;
  // header: white brand row + navy title band
  let lx=M; const lg=bImg('logo');
  if(lg){ try{ const ip=doc.getImageProperties(lg); const lh=12.5, lw=Math.min(48,lh*ip.width/ip.height); doc.addImage(lg,imgFmt(lg),M,6.2,lw,lh); lx=M+lw+5; doc.setDrawColor(205,214,224); doc.setLineWidth(0.3); doc.line(lx-2.5,5.5,lx-2.5,20.5); doc.setLineWidth(0.2) }catch(e){} }
  doc.setTextColor(11,58,91); doc.setFont('helvetica','bold'); doc.setFontSize(13.5); doc.text(T(bTxt('agency')),lx,10.6);
  doc.setFont('helvetica','normal'); doc.setFontSize(8.2); doc.setTextColor(50,64,80); doc.text(T(bTxt('line1')),lx,15.2);
  doc.setFontSize(7.4); doc.setTextColor(110,122,135); doc.text(T([bTxt('line2'),settings.phone,settings.email].filter(Boolean).join('  |  ')).slice(0,120),lx,19.4);
  doc.setFillColor(...NAVY); doc.rect(0,24,W,9,'F'); doc.setFillColor(...AMB); doc.rect(0,33,W,0.9,'F');
  doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(11); doc.text('MOTOR PRE-INSPECTION REPORT',M,30);
  doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.text(T(`Ref: ${i.refNo||''}     Inspected: ${fmtDT(i.dt)}`),W-M,30,{align:'right'});
  let y=37;
  // strip
  const rec=s.rec||'Recommendation pending';
  const rc={'Recommended':[31,138,76],'Recommended with pre-existing damage excluded':[183,121,31],'Referred to underwriter':[43,108,176],'Not recommended':[197,48,48]}[s.rec]||[113,128,150];
  doc.setDrawColor(223,229,236); doc.setFillColor(246,248,250); doc.roundedRect(M,y,CW,18,2,2,'FD');
  doc.setTextColor(15,34,51); doc.setFont('courier','bold'); doc.setFontSize(14); doc.text(T(v.regNo||'REG. NO. N/A'),M+4,y+7.5);
  doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(74,93,112);
  doc.text(T([(VT[r.vtype]||{}).l, v.bodyType, [v.make,v.model,v.variant].filter(Boolean).join(' ')].filter(Boolean).join('  |  ')).slice(0,80),M+4,y+13);
  doc.setFont('helvetica','bold'); doc.setFontSize(8.5); const rw=Math.min(78,doc.getTextWidth(T(rec))+8);
  doc.setFillColor(...rc); doc.roundedRect(W-M-rw-3,y+2.5,rw,7,1.5,1.5,'F'); doc.setTextColor(255,255,255); doc.text(T(rec),W-M-3-rw/2,y+7.2,{align:'center',maxWidth:rw-2});
  if(s.value){ doc.setTextColor(15,34,51); doc.setFont('helvetica','bold'); doc.setFontSize(9.5); doc.text(T(`Recommended IDV: Rs. ${inr(s.value)}`),W-M-3,y+15,{align:'right'}) }
  y+=23;
  const sect=(t)=>{ if(y>H-30){doc.addPage(); y=M+4} doc.setFillColor(...NAVY); doc.rect(M,y,1.6,5,'F'); doc.setTextColor(11,58,91); doc.setFont('helvetica','bold'); doc.setFontSize(9.5); doc.text(T(t).toUpperCase(),M+3.5,y+3.9); y+=7 };
  const tbl=(opt)=>{ doc.autoTable(Object.assign({startY:y,margin:{left:M,right:M,top:M+4,bottom:16},theme:'grid',styles:{fontSize:7.5,cellPadding:1.1,textColor:[15,34,51],lineColor:[214,221,229],lineWidth:0.15,overflow:'linebreak'},headStyles:{fillColor:[230,236,242],textColor:[11,58,91],fontStyle:'bold'}},opt)); y=doc.lastAutoTable.finalY+5 };
  const kv=(pairs)=>{ const rows=[]; const f=pairs.filter(x=>x); for(let k=0;k<f.length;k+=2){ const a=f[k],b=f[k+1]||['','']; rows.push([T(a[0]),T(a[1]||'-'),T(b[0]),T(b[0]?(b[1]||'-'):'')]) }
    tbl({body:rows,columnStyles:{0:{cellWidth:34,fillColor:[246,248,250],fontStyle:'bold',textColor:[74,93,112]},1:{cellWidth:CW/2-34},2:{cellWidth:34,fillColor:[246,248,250],fontStyle:'bold',textColor:[74,93,112]},3:{cellWidth:CW/2-34}}}) };
  sect('Inspection & proposer');
  kv([['Reference no.',i.refNo],['Date & time',fmtDT(i.dt)],['Place',i.place],['Purpose',i.purpose],['Insurer',i.insurer],['Agent / broker',i.agent],['Proposer',p.name],['Mobile',p.mobile]]);
  sect('Vehicle details');
  const hr=r.vtype==='tractor'||r.vtype==='misc';
  const evp=/Electric/.test(v.fuel||'');
  kv([['Registration no.',v.regNo],['Vehicle class',[(VT[r.vtype]||{}).l,v.bodyType].filter(Boolean).join(' - ')],['Make / model',[v.make,v.model,v.variant].filter(Boolean).join(' ')],['Mfg. year',v.mfgYear],
      ['Chassis no.',v.chassisNo],['Engine no.',v.engineNo],['Fuel',v.fuel+(/CNG|LPG/.test(v.fuel||'')&&v.kitType?(' ('+v.kitType+')'):'')],[evp?'Motor power (kW)':'Cubic capacity (cc)',v.cc?inr(v.cc):''],
      [hr?'Hour meter':'Odometer (km)',v.odometer?inr(v.odometer):''],['Colour',v.colour],['Date of registration',fmtD(v.regDate)],['Vehicle age',vehAge(r)],v.gvw?['GVW (kg)',inr(v.gvw)]:null,
      ['PUC valid upto',v.pucUpto?fmtD(v.pucUpto):''],isCom(r.vtype)&&v.fitnessUpto?['Fitness valid upto',fmtD(v.fitnessUpto)]:null]);
  // findings
  sect('Inspection findings');
  const pl=partList(r), dm=damages(r);
  const assessed=pl.filter(x=>r.parts[x]&&r.parts[x].c).length;
  const tp=tyrePositions(r); const badT=tp.filter(t=>r.tyres[t]&&/Below|Damaged|Missing/.test(r.tyres[t].t||''));
  const tyreTxt=badT.length?badT.map(t=>t+': '+r.tyres[t].t).join(', '):(tp.some(t=>r.tyres[t]&&r.tyres[t].t)?'All tyres in usable condition':'Not recorded');
  const accTot=r.acc.reduce((a2,x)=>a2+(Number(x.value)||0),0);
  const accTxt=r.acc.length?r.acc.map(x=>x.name).filter(Boolean).join(', ')+(accTot?` (Rs. ${inr(accTot)})`:''):'None';
  const vids=(r.videos||[]).filter(x=>x.st==='done');
  kv([['Overall condition',s.overall],['Accessories',accTxt],vids.length?['Walk-around video',`${vids.length} video(s) - click the link below to play`]:null]);
  const vl=vids.filter(x=>x.f||x.url);
  if(vl.length){ const bh=9+vl.length*6.5; if(y+bh>H-18){doc.addPage(); y=M+4}
    doc.setFillColor(232,243,252); doc.setDrawColor(43,108,176); doc.setLineWidth(0.3); doc.roundedRect(M,y,CW,bh,2,2,'FD');
    doc.setTextColor(11,58,91); doc.setFont('helvetica','bold'); doc.setFontSize(8.6); doc.text('WALK-AROUND VIDEO OF THE VEHICLE',M+4,y+5.6);
    doc.setFont('helvetica','normal'); doc.setFontSize(7.2); doc.setTextColor(74,93,112); doc.text('Click to play in the browser (Google Drive). No sign-in needed.',W-M-4,y+5.6,{align:'right'});
    vl.forEach((x,k)=>{ const yy=y+11.6+k*6.5, u=x.f?('https://drive.google.com/file/d/'+x.f+'/view'):x.url, lab='>  Play video '+(k+1)+'  -  '+T(x.name);
      doc.setFont('helvetica','bold'); doc.setFontSize(9.4); doc.setTextColor(26,92,170); doc.textWithLink(lab,M+5,yy,{url:u});
      const tw=doc.getTextWidth(lab); doc.setDrawColor(26,92,170); doc.setLineWidth(0.25); doc.line(M+5,yy+0.9,M+5+tw,yy+0.9);
      doc.setFont('helvetica','normal'); doc.setFontSize(7.2); doc.setTextColor(110,122,135); doc.text(T(u),W-M-4,yy,{align:'right',maxWidth:70}) });
    y+=bh+4; doc.setLineWidth(0.2) }
  if(dm.length){
    const cell=d=>T(`${CL[d.c]}${d.rm?': '+d.rm.slice(0,55):''}`);
    const rows=[]; const half=Math.ceil(dm.length/2);
    for(let k=0;k<half;k++){ const a1=dm[k], b1=dm[k+half]; rows.push([T(a1.p),cell(a1),b1?T(b1.p):'',b1?cell(b1):'']) }
    tbl({head:[['Pre-existing damage','Nature / details','Pre-existing damage','Nature / details']],body:rows,styles:{fontSize:7.4,cellPadding:1.2,textColor:[15,34,51],lineColor:[214,221,229],lineWidth:0.15},headStyles:{fillColor:[253,228,228],textColor:[155,30,30],fontStyle:'bold'},
      columnStyles:{0:{cellWidth:36,fontStyle:'bold'},1:{cellWidth:CW/2-36},2:{cellWidth:36,fontStyle:'bold'}}});
  } else {
  }
  tbl({head:[['Inspection observations']],body:[[T(v.extraNotes||'No observations recorded.')]],styles:{fontSize:7.6,cellPadding:1.3,textColor:[15,34,51]},headStyles:{fillColor:[230,236,242],textColor:[11,58,91],fontStyle:'bold'}});
  const sgImg=(typeof HALL!=='undefined'&&HALL.sig)||bImg('sig')||r.sign.insp, seal=null;
  let sealD=27, sgH=24, sgW=(()=>{ try{ const ip=doc.getImageProperties(sgImg); return Math.min(52,sgH*ip.width/ip.height) }catch(e){ return 46 } })();
  if(sgW>52){ sgH*=52/sgW; sgW=52 }
  const sigCol=Math.max(sgW,40)+5, yDisc=y, pgDisc=doc.internal.getNumberOfPages();
  tbl({margin:{left:M,right:M+sigCol,top:M+4,bottom:16},head:[['Break-in inspection - scope, limitation & disclaimer']],body:SCOPE.map((t2,k)=>[T(`${k+1}. ${t2}`)]),theme:'plain',
    styles:{fontSize:6.5,cellPadding:{top:0.35,bottom:0.35,left:1.5,right:1.5},textColor:[50,64,80]},headStyles:{fillColor:[230,236,242],textColor:[11,58,91],fontStyle:'bold',fontSize:7.8,cellPadding:1.5},
    tableLineColor:[214,221,229],tableLineWidth:0.15});
  // inspector signature + seal (bottom right of page 1)
  let blkW=Math.max(sgW,40), sh=sgH, dy;
  if(doc.internal.getNumberOfPages()===pgDisc){ doc.setPage(pgDisc); dy=yDisc+6 }   // beside the disclaimer, same page
  else { dy=Math.max(y+2, H-14-sh-11); if(dy+sh+11>H-11){ doc.addPage(); dy=M+4 } }
  const bx=W-M-blkW;
  if(seal){ try{ doc.addImage(seal,imgFmt(seal),bx,dy,sealD,sealD) }catch(e){} }
  if(sgImg){ try{ doc.addImage(sgImg,imgFmt(sgImg),W-M-sgW,dy,sgW,sgH) }catch(e){} }
  doc.setDrawColor(190,200,212); doc.line(bx,dy+sh+1.5,W-M,dy+sh+1.5);
  doc.setTextColor(15,34,51); doc.setFont('helvetica','bold'); doc.setFontSize(8); doc.text('Inspector / Surveyor',W-M-blkW/2,dy+sh+5.2,{align:'center'});
  doc.setFont('helvetica','normal'); doc.setFontSize(7.2); doc.setTextColor(110,122,135); doc.text(T(fmtD(i.dt)),W-M-blkW/2,dy+sh+8.8,{align:'center'});
  if(settings.disclaimer){ doc.setFontSize(6.3); doc.setTextColor(130,140,150); const ll=doc.splitTextToSize(T(settings.disclaimer),CW).slice(0,3); doc.text(ll,M,Math.max(y,dy+sh+12)) }
  // photos from page 2: 6 per page (2 x 3), card style
  const slots=photoSlots(r.vtype).map(x=>[x[0],x[1],0]).concat(r.extras.map(e=>[e.slot,e.label||'Damage close-up',1]));
  const ph=slots.filter(x=>photos[x[0]]&&photos[x[0]].img);
  photos=Object.assign({},photos);
  for(const x of ph){ photos[x[0]]=await cleanStamp(photos[x[0]],`${v.regNo||'REG NO. N/A'} | ${photos[x[0]].label||x[1]}`) }
  if(ph.length){
    const per=6, gap=6, cw=(CW-gap)/2, ch=cw*0.75, capH=9, cardH=ch+capH, vgap=7;
    const pages=Math.ceil(ph.length/per);
    let top=0;
    ph.forEach((x,k)=>{
      const idx=k%per, c=idx%2, row=Math.floor(idx/2);
      if(idx===0){
        doc.addPage();
        doc.setFillColor(...NAVY); doc.rect(0,0,W,13,'F'); doc.setFillColor(...AMB); doc.rect(0,13,W,0.9,'F');
        let tx=M;
        doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(10.5); doc.text('VEHICLE PHOTOGRAPHS',tx,8.4);
        doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.text(T(`${v.regNo||''}   |   ${i.refNo||''}   |   Sheet ${Math.floor(k/per)+1} of ${pages}`),W-M,8.4,{align:'right'});
        top=20;
      }
      const px=M+c*(cw+gap), py=top+row*(cardH+vgap); const o=photos[x[0]];
      // card
      doc.setDrawColor(205,214,224); doc.setLineWidth(0.3); doc.setFillColor(236,240,244); doc.roundedRect(px,py,cw,cardH,1.6,1.6,'FD');
      try{ const iw=o.w||4, ih=o.h||3; const sc=Math.min((cw-1.2)/iw,(ch-0.6)/ih); const dw=iw*sc, dh=ih*sc; doc.addImage(o.img,imgFmt(o.img),px+(cw-dw)/2,py+0.6+(ch-0.6-dh)/2,dw,dh,undefined,'FAST') }catch(e){}
      // caption band
      doc.setFillColor(255,255,255); doc.rect(px+0.3,py+ch,cw-0.6,capH-0.3,'F'); doc.setDrawColor(223,229,236); doc.line(px,py+ch,px+cw,py+ch);
      const dmg=x[2]===1; const bc=dmg?[197,48,48]:NAVY;
      doc.setFillColor(...bc); doc.circle(px+5,py+ch+capH/2,2.8,'F');
      doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(7.2); doc.text(String(k+1),px+5,py+ch+capH/2+1.05,{align:'center'});
      doc.setTextColor(...(dmg?[155,30,30]:[15,34,51])); doc.setFontSize(8.6); doc.text(T((dmg?'DAMAGE: ':'')+x[1]).slice(0,44),px+9.5,py+ch+capH/2+1.2);
    });
    doc.setLineWidth(0.2);
  }
  // footer + draft watermark
  const n=doc.internal.getNumberOfPages(); const hm=(typeof HALL!=='undefined'&&HALL.mark)||bImg('seal');
  for(let k=1;k<=n;k++){
    doc.setPage(k);
    doc.setDrawColor(223,229,236); doc.line(M,H-10,W-M,H-10);
    doc.setFontSize(7); doc.setTextColor(130,140,150); doc.setFont('helvetica','normal');
    doc.text(T(`${i.refNo||''}  |  ${v.regNo||''}`),M,H-6);
    doc.text(`Page ${k} of ${n}`,W-M,H-6,{align:'right'});
    if(hm){ try{ doc.saveGraphicsState(); doc.setGState(new doc.GState({opacity:0.07})); doc.addImage(hm,imgFmt(hm),W/2-60,H/2-60,120,120,'hallmark','FAST'); doc.restoreGraphicsState() }catch(e){} }
    if(r.status!=='completed'){ try{ doc.saveGraphicsState(); doc.setGState(new doc.GState({opacity:0.1})); doc.setFont('helvetica','bold'); doc.setFontSize(90); doc.setTextColor(197,48,48); doc.text('DRAFT',W/2,H/2+20,{align:'center',angle:35}); doc.restoreGraphicsState() }catch(e){} }
  }
  return doc.output('blob');
}

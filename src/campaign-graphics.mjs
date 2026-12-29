export function campaignGraphics() {
  const layouts=['auto','cover','editorial','product','poster'];
  const formats=['feed','square','story','wide'];
  const maxSource=120000;
  const fits=['auto','cover','contain'];
  function normalize(value={}) {
    const position=name=>Number.isInteger(value[name])?Math.min(100,Math.max(0,value[name])):50;
    const source=value.source??'';
    if(typeof source!=='string'||source.length>maxSource||(source&&!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(source)))
      throw Error('La foto originale deve essere un JPEG compresso.');
    return {layout:layouts.includes(value.layout)?value.layout:'auto',format:formats.includes(value.format)?value.format:'feed',
      x:position('x'),y:position('y'),
      ...(fits.includes(value.fit)&&value.fit!=='auto'?{fit:value.fit}:{}),
      ...(typeof value.headline==='string'&&value.headline.trim()?{headline:value.headline.trim().slice(0,120)}:{}),
      ...(source?{source}:{})};
  }

  function imagePlacement(width,height,frameWidth,frameHeight,fit='auto',protect=false,x=50,y=50) {
    const cover=Math.max(frameWidth/width,frameHeight/height);
    const contain=Math.min(frameWidth/width,frameHeight/height);
    const preserve=fit==='contain'||(fit==='auto'&&protect&&contain/cover<.87);
    const scale=preserve?contain:cover;
    const w=width*scale,h=height*scale;
    return {width:w,height:h,left:(frameWidth-w)*(preserve?.5:x/100),top:(frameHeight-h)*(preserve?.5:y/100),preserve};
  }
  function headline(override,publication,offer,defaultVariant,mode) {
    if(override)return override;
    if(mode==='savings'&&offer&&(!publication||publication===defaultVariant))return offer.trim().slice(0,120);
    return (publication||offer||'').trim().slice(0,120);
  }
  function amounts(offer,mode,euro) {
    if(mode!=='savings'||offer?.price==null)return {};
    return {price:euro(offer.price),...(offer.saving>0?{saving:'Risparmi '+euro(offer.saving)}:{})};
  }

  function draw(canvas,options) {
    const {width:w,height:h,image,title,brand,logo,identity,direction,benefit,period,callToAction,price,saving}=options;
    const {layout,x,y,fit='auto'}=normalize(options);
    const style=layout==='auto'?(saving?'poster':direction?.type==='product'?'product':'cover'):layout;
    const ctx=canvas.getContext('2d');
    canvas.width=w;canvas.height=h;
    const wide=w/h>1.3,story=h/w>1.5;
    const unit=Math.min(w,h);
    const pad=Math.round(unit*.075);
    const dark=identity?.background||direction?.background||'#17352f';
    const accent=identity?.accent||direction?.accent||'#e4ed98';
    const paper='#f8f2e7';
    const display=direction?.type==='product'?'system-ui, sans-serif':'Georgia, serif';
    const text='system-ui, sans-serif';
    const rect=(color,left,top,width,height)=>{
      ctx.fillStyle=color;ctx.fillRect(left,top,width,height);
    };
    const rgba=(hex,alpha)=>{
      const code=Number.parseInt(hex.slice(1),16);
      return 'rgba('+[code>>16,(code>>8)&255,code&255,alpha].join(',')+')';
    };
    function contrast(color) {
      const channels=color.slice(1).match(/.{2}/g).map(value=>Number.parseInt(value,16)/255);
      const luminance=channels.reduce((sum,c,i)=>sum+(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)*[.2126,.7152,.0722][i],0);
      return luminance>.179?'#171a16':'#fffaf0';
    }
    const label=(value,left,top,width,size,color,weight=650)=>{
      ctx.fillStyle=color;ctx.font=weight+' '+Math.round(size)+'px '+text;
      ctx.fillText(value,left,top,width);
    };
    function wrapped(value,width,keepPhrases=false) {
      const lines=[];
      let line='';
      const source=value.trim().replace(/\s+/g,' ');
      const words=(keepPhrases?source.replace(/\b(a|al|da|dal|del|di|in|un|una|e|o|con) /gi,'$1\u00a0'):source).split(' ');
      for(const word of words){
        const next=line?line+' '+word:word;
        if(line&&ctx.measureText(next).width>width){lines.push(line);line=word;}
        else line=next;
      }
      if(line)lines.push(line);
      return lines;
    }
    function photo(left,top,width,height,protect=false) {
      if(!image)return false;
      const frame=imagePlacement(image.width,image.height,width,height,fit,protect,x,y);
      ctx.save();ctx.beginPath();ctx.rect(left,top,width,height);ctx.clip();
      if(frame.preserve)rect(dark,left,top,width,height);
      ctx.drawImage(image,left+frame.left,top+frame.top,frame.width,frame.height);
      ctx.restore();
      return frame.preserve;
    }
    function gradient(left,top,width,height,stops,horizontal=false) {
      const ramp=ctx.createLinearGradient(left,top,horizontal?left+width:left,horizontal?top:top+height);
      for(const [offset,color] of stops)ramp.addColorStop(offset,color);
      rect(ramp,left,top,width,height);
    }
    function brandMark(left,top,width,color) {
      const height=unit*.042;
      if(logo){
        const scale=Math.min(width*.52/logo.width,height*1.35/logo.height);
        ctx.drawImage(logo,left,top,logo.width*scale,logo.height*scale);
      }else label(brand,left,top,width,height*.68,color,750);
    }
    function composition(left,top,width,height,{ink,highlight,position='middle',maxFont=.122,poster=false,maxLines=Infinity}={}) {
      const rule=unit*.004;
      const small=unit*.031;
      const supporting=benefit?.trim();
      const eyebrow=period?.trim();
      const withPrice=Boolean(price);
      const footerHeight=callToAction?small*2.45:0;
      const topHeight=eyebrow?small*1.9:rule*4;
      const benefitHeight=supporting?small*3.2:0;
      const stackPrice=poster&&saving&&width<small*15;
      const priceHeight=withPrice?small*(stackPrice?4.45:poster?3.05:2.57):0;
      let size=Math.floor(Math.min(unit*maxFont,width*.22));
      let lines=[];
      for(;size>=15;size=Math.floor(size*.91)){
        ctx.font='700 '+size+'px '+display;
        lines=wrapped(title||brand,width,poster);
        if(lines.length<=maxLines&&lines.length*size*1.01<=height-topHeight-benefitHeight-priceHeight-footerHeight&&
          (!poster||lines.every(line=>ctx.measureText(line).width<=width)))break;
      }
      const step=size*1.01;
      const block=topHeight+lines.length*step+benefitHeight+priceHeight+footerHeight;
      let at=top+Math.max(0,(height-block)*(position==='bottom'?1:position==='top'?0:.5));
      if(eyebrow)label(eyebrow,left,at,width,small,ink);
      else rect(highlight,left,at,unit*.11,rule);
      at+=topHeight;
      ctx.font='700 '+size+'px '+display;ctx.fillStyle=ink;
      for(const line of lines){ctx.fillText(line,left,at,width);at+=step;}
      if(supporting){
        const leading=small*1.17;
        ctx.font='500 '+Math.round(small)+'px '+text;
        const copy=wrapped(supporting,width);
        if(copy.length>2){
          const last=copy[1];let end=last.length;
          while(end&&ctx.measureText(last.slice(0,end)+'…').width>width)end--;
          copy[1]=last.slice(0,end).trimEnd()+'…';
        }
        copy.slice(0,2).forEach((line,index)=>label(line,left,at+small*.31+leading*index,width,small,ink,500));
        at+=benefitHeight;
      }
      if(withPrice){
        if(poster){
          const priceSize=small*1.82;
          ctx.font='800 '+Math.round(priceSize)+'px '+text;
          const priceWidth=Math.min(width*.60,ctx.measureText(price).width);
          label(price,left,at+small*.19,saving&&!stackPrice?priceWidth:width,priceSize,ink,800);
          if(saving){
            const badgeLeft=stackPrice?left:left+priceWidth+small*.55;
            const badgeTop=at+small*(stackPrice?2.45:.35);
            const badgeWidth=left+width-badgeLeft;
            ctx.font='750 '+Math.round(small*.95)+'px '+text;
            const pillWidth=Math.min(badgeWidth,ctx.measureText(saving).width+small*1.22);
            rect(highlight,badgeLeft,badgeTop,pillWidth,small*1.57);
            label(saving,badgeLeft+small*.60,badgeTop+small*.23,Math.max(1,pillWidth-small*1.20),small*.95,contrast(highlight),750);
          }
        }else label([price,saving].filter(Boolean).join(' · '),left,at+small*.24,width,small*1.30,ink,800);
        at+=priceHeight;
      }
      if(callToAction){
        ctx.font='750 '+Math.round(small*.92)+'px '+text;
        const ctaWidth=Math.min(width,ctx.measureText(callToAction).width+small*1.42);
        if(poster){
          rect(highlight,left,at+small*.46,small*.14,small*1.20);
          label(callToAction,left+small*.45,at+small*.44,width-small*.45,small,ink,750);
        }else{
          ctx.fillStyle=highlight;ctx.beginPath();
          ctx.roundRect(left,at+small*.30,ctaWidth,small*1.77,small*.88);ctx.fill();
          label(callToAction,left+small*.68,at+small*.63,Math.max(1,ctaWidth-small*1.36),small*.92,contrast(highlight),750);
        }
      }
    }
    ctx.textBaseline='top';
    if(style==='poster'){
      rect(dark,0,0,w,h);
      const ink=contrast(dark);
      const inset=pad*.76;
      const safeTop=story?h*.11:inset;
      const safeBottom=story?h*.12:inset;
      const split=Boolean(image&&(wide||(!story&&fit!=='cover'&&image.width/image.height<.82)));
      const textWidth=split?w*.52-inset*1.7:w-inset*2;
      const frame=split?{left:w*.52,top:inset,width:w*.48-inset,height:h-inset*2}:
        {left:inset,top:safeTop+unit*.064,width:w-inset*2,height:h*(story?.53:.49)-safeTop};
      brandMark(inset,safeTop,textWidth,ink);
      if(image){
        const placed=imagePlacement(image.width,image.height,frame.width,frame.height,fit,true);
        if(placed.preserve){
          frame.left+=split?frame.width-placed.width:placed.left;
          frame.top+=placed.top;frame.width=placed.width;frame.height=placed.height;
          ctx.drawImage(image,frame.left,frame.top,frame.width,frame.height);
        }else photo(frame.left,frame.top,frame.width,frame.height);
        rect(accent,frame.left-unit*.016,frame.top,unit*.016,frame.height);
      }
      const start=image&&!split?frame.top+frame.height+unit*.039:safeTop+unit*.09;
      composition(inset,start,textWidth,h-start-safeBottom,{ink,highlight:accent,maxFont:.131,poster:true,maxLines:split?3:Infinity});
      return;
    }
    if(style==='editorial'){
      rect(paper,0,0,w,h);
      const frame=wide?{left:w*.51,top:pad,width:w*.49-pad,height:h-pad*2}:
        {left:pad,top:pad*1.65,width:w-pad*2,height:h*(story?.45:.38)};
      brandMark(pad,pad*.52,w-pad*2,dark);
      if(image&&!wide&&image.width<image.height&&fit!=='cover'){
        // Give a portrait its own frame and reserve at least a third of the design for the copy.
        frame.height=Math.min(h*.54,h*.65-frame.top-pad*.65);
        frame.width=frame.height*image.width/image.height;
        frame.left=(w-frame.width)*.5;
        ctx.drawImage(image,frame.left,frame.top,frame.width,frame.height);
      }else if(image)photo(frame.left,frame.top,frame.width,frame.height,true);
      else{
        const edge=wide?w*.53:w;
        gradient(edge*.54,wide?0:frame.top,edge*.46,wide?h:frame.height,[[0,rgba(accent,0)],[1,rgba(accent,.48)]],true);
      }
      const start=image&&!wide?frame.top+frame.height+pad*.65:pad*1.76;
      composition(pad,start,wide?w*.45-pad:w-pad*2,h-start-pad,{ink:'#211e1a',highlight:accent,maxFont:.107});
      return;
    }
    if(style==='product'){
      rect(dark,0,0,w,h);
      const ink=contrast(dark);
      if(image&&!wide&&!story&&image.width/image.height<.8&&fit!=='cover'){
        const left=pad*.72;
        const photoWidth=w*.475;
        const photoHeight=Math.min(h-pad*1.35,photoWidth*image.height/image.width);
        const photoX=w-left-photoWidth;
        const photoY=(h-photoHeight)*.46;
        rect(accent,photoX-unit*.012,photoY-unit*.012,photoWidth+unit*.024,photoHeight+unit*.024);
        photo(photoX,photoY,photoWidth,photoHeight,true);
        const column=photoX-left-pad*.43;
        brandMark(left,pad,column,ink);
        composition(left,pad*1.85,column,h-pad*2.7,{ink,highlight:accent,maxFont:.091,position:'middle'});
        return;
      }
      const division=wide?w*.48:h*.51;
      if(image){
        if(wide)photo(division,0,w-division,h,true);
        else photo(0,0,w,division,true);
      }else{
        const inset=unit*.07;
        ctx.strokeStyle=rgba(accent,.35);ctx.lineWidth=unit*.003;
        ctx.strokeRect(inset,inset,w-inset*2,h-inset*2);
        gradient(w*.37,h*.15,w*.63,h*.7,[[0,rgba(accent,0)],[1,rgba(accent,.16)]],true);
      }
      const top=image&&!wide?division+pad*.51:pad*(image?1.05:1.55);
      const width=(wide&&image?division:w)-pad*(image?2:2.8);
      const left=image?pad:pad*1.4;
      brandMark(left,top,width,ink);
      composition(left,top+pad*.84,width,h-top-pad*(image?1.65:2.1),{ink,highlight:accent,maxFont:.108,position:'middle'});
      return;
    }
    rect(dark,0,0,w,h);
    if(image){
      photo(0,0,w,h);
      gradient(0,0,w,h,[[0,'#0009'],[.21,'#0001'],[.41,'#0001'],[.64,'#0008'],[1,'#000f']]);
      if(wide)gradient(0,0,w,h,[[0,'#000b'],[.65,'#0002'],[1,'#0000']],true);
    }else{
      gradient(0,0,w,h,[[0,rgba(accent,.39)],[.48,rgba(accent,.10)],[1,rgba(accent,0)]],true);
      ctx.strokeStyle=rgba(accent,.28);ctx.lineWidth=unit*.002;
      ctx.beginPath();ctx.arc(w*.84,h*.26,unit*.36,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.arc(w*.84,h*.26,unit*.29,0,Math.PI*2);ctx.stroke();
    }
    const ink=image?'#fffaf0':contrast(dark);
    brandMark(pad,pad,w-pad*2,ink);
    composition(pad,h*(wide?.24:.42),w*(wide?.74:1)-pad*2,h*(wide?.76:.58)-pad,
      {ink,highlight:accent,position:'bottom',maxFont:wide?.136:.124});
  }

  const motionTemplates=['reel','story'];
  function motion(value={}) {
    const raw=value?.duration===''||value?.duration==null?NaN:Number(value.duration);
    const duration=Number.isFinite(raw)&&raw>0?Math.min(15,Math.max(5,Math.round(raw))):8;
    return {template:motionTemplates.includes(value?.template)?value.template:'reel',duration};
  }

  function motionFrame(canvas,options={},progress=1) {
    const {width:w=720,height:h=1280,template='reel',image,title,brand,logo,identity,direction,callToAction,price,saving}=options;
    const ctx=canvas.getContext('2d');
    canvas.width=w;canvas.height=h;
    const story=motion({template}).template==='story';
    const value=Number(progress);
    const t=Math.min(1,Math.max(0,Number.isFinite(value)?value:1));
    const unit=Math.min(w,h);
    const pad=Math.round(unit*.075);
    const color=(input,fallback)=>{
      if(typeof input==='string'&&/^#[0-9a-f]{6}$/i.test(input))return input;
      if(typeof input==='string'&&/^#[0-9a-f]{3}$/i.test(input))return '#'+input.slice(1).split('').map(c=>c+c).join('');
      return fallback;
    };
    const dark=color(identity?.background||direction?.background,'#17352f');
    const accent=color(identity?.accent||direction?.accent,'#e4ed98');
    const tone=input=>{
      const hex=color(input,'#17352f'),code=Number.parseInt(hex.slice(1),16);
      const channels=[code>>16,(code>>8)&255,code&255].map(value=>value/255);
      const luminance=channels.reduce((sum,c,i)=>sum+(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)*[.2126,.7152,.0722][i],0);
      return luminance>.179?'#171a16':'#fffaf0';
    };
    const ink=tone(dark),onAccent=tone(accent),light='#fffaf0';
    const shade=tone(dark)==='#fffaf0'?dark:'#101a17';
    const rgba=(input,alpha)=>{
      const hex=color(input,'#17352f'),code=Number.parseInt(hex.slice(1),16);
      return 'rgba('+[code>>16,(code>>8)&255,code&255,alpha].join(',')+')';
    };
    const display=direction?.type==='product'?'system-ui, sans-serif':'Georgia, serif';
    const sans='system-ui, sans-serif';
    const phase=(start,end)=>Math.min(1,Math.max(0,(t-start)/(end-start)));
    const ease=value=>1-(1-value)**3;
    const fill=(colorValue,left,top,width,height)=>{ctx.fillStyle=colorValue;ctx.fillRect(left,top,width,height);};
    const width=w-pad*2;
    const brandMark=(alpha,top,size,colorValue)=>{
      if(alpha<=.01)return;
      ctx.save();ctx.globalAlpha=Math.min(1,alpha);ctx.textBaseline='top';
      if(logo){
        const scale=Math.min(width*.52/logo.width,size*1.35/logo.height);
        if(scale>0)ctx.drawImage(logo,pad,top,logo.width*scale,logo.height*scale);
      }else if(brand){
        ctx.fillStyle=colorValue;ctx.font='750 '+Math.round(size)+'px '+sans;
        ctx.fillText(String(brand),pad,top,width);
      }
      ctx.restore();
    };
    const measure=text=>{
      const source=String(text??'').trim().replace(/\s+/g,' ');
      return source?source.split(' '):[];
    };
    const fitTitle=(text,maxLines,maxHeight,maxSize,minSize)=>{
      let size=maxSize,lines=[];
      for(;size>=minSize;size=Math.floor(size*.92)){
        ctx.font='700 '+size+'px '+display;
        lines=[];let line='';
        for(const word of measure(text)){
          const next=line?line+' '+word:word;
          if(line&&ctx.measureText(next).width>width){lines.push(line);line=word;}
          else line=next;
        }
        if(line)lines.push(line);
        if(lines.length<=maxLines&&lines.length*size*1.06<=maxHeight)return {size,lines};
      }
      if(!lines.length)return {size:minSize,lines:[]};
      lines=lines.slice(0,maxLines);
      let last=lines[maxLines-1];
      while(last.length>1&&ctx.measureText(last+'…').width>width)last=last.slice(0,-1);
      lines[maxLines-1]=last.trimEnd()+'…';
      return {size:Math.max(minSize,size),lines};
    };
    const fitFont=(text,size,weight)=>{
      let current=size;
      ctx.font=weight+' '+Math.round(current)+'px '+sans;
      while(current>12&&ctx.measureText(text).width>width){
        current=Math.floor(current*.92);ctx.font=weight+' '+Math.round(current)+'px '+sans;
      }
      return Math.max(12,Math.round(current));
    };
    const drawTitle=(block,top,colorValue,visible,offset)=>{
      if(visible<=.01||!block.lines.length)return;
      const step=block.size*1.06;
      ctx.save();ctx.globalAlpha=Math.min(1,visible);ctx.fillStyle=colorValue;ctx.textBaseline='top';
      ctx.font='700 '+block.size+'px '+display;
      block.lines.forEach((line,index)=>ctx.fillText(line,pad,top+offset+index*step,width));
      ctx.restore();
    };
    const drawPrice=(box,visible)=>{
      if(!box||visible<=.01)return;
      const scale=1-(1-visible)*.12;
      ctx.save();ctx.globalAlpha=Math.min(1,visible);ctx.textBaseline='top';
      ctx.translate(pad,box.top+box.size*.55);ctx.scale(scale,scale);
      ctx.fillStyle=accent;ctx.font='800 '+box.size+'px '+sans;
      ctx.fillText(box.text,0,-box.size*.55,width/scale);
      ctx.restore();
    };
    const drawCta=(box,visible,offset,size,padX,colorValue)=>{
      if(!box||visible<=.01)return;
      const top=box.top+(1-visible)*offset;
      ctx.save();ctx.globalAlpha=Math.min(1,visible);ctx.textBaseline='top';
      ctx.fillStyle=colorValue;ctx.beginPath();ctx.roundRect(box.left,top,box.width,box.height,box.height/2);ctx.fill();
      ctx.fillStyle=onAccent;ctx.font='750 '+Math.round(size)+'px '+sans;
      ctx.fillText(box.text,box.left+padX,top+(box.height-size)/2-size*.06,box.width-padX*2);
      ctx.restore();
    };
    const ctaSize=unit*.036,ctaPadX=unit*.05,ctaHeight=ctaSize*2.15;
    const priceText=[price,saving].filter(Boolean).join(' · ');
    const ctaBox=(cursor,offset=unit*.045)=>{
      if(!callToAction)return {box:null,cursor};
      const text=String(callToAction);
      ctx.font='750 '+Math.round(ctaSize)+'px '+sans;
      const boxWidth=Math.min(width,ctx.measureText(text).width+ctaPadX*2);
      return {box:{left:pad,top:cursor-ctaHeight,width:boxWidth,height:ctaHeight,text},cursor:cursor-ctaHeight-offset};
    };
    const priceBox=(cursor,size,fallback)=>{
      if(!priceText)return {box:null,cursor};
      const fitted=fitFont(priceText,size,'800');
      const box={text:priceText,size:fitted,top:cursor-fitted*1.12};
      return {box,cursor:box.top-fallback};
    };
    if(story){
      fill(dark,0,0,w,h);
      const wash=ctx.createLinearGradient(0,0,w,h);
      wash.addColorStop(0,rgba(accent,.24));
      wash.addColorStop(.45,rgba(accent,.06));
      wash.addColorStop(1,rgba(accent,0));
      ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
      ctx.strokeStyle=rgba(accent,.22);ctx.lineWidth=unit*.002;
      ctx.beginPath();ctx.arc(w*.86,h*.11,unit*.36,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.arc(w*.86,h*.11,unit*.29,0,Math.PI*2);ctx.stroke();
      const barLeft=pad,barTop=Math.round(pad*.55),barWidth=width,barHeight=Math.max(3,Math.round(unit*.006));
      ctx.fillStyle=rgba(ink,.2);ctx.beginPath();ctx.roundRect(barLeft,barTop,barWidth,barHeight,barHeight/2);ctx.fill();
      if(t>0){ctx.fillStyle=accent;ctx.beginPath();ctx.roundRect(barLeft,barTop,Math.max(barHeight,barWidth*t),barHeight,barHeight/2);ctx.fill();}
      brandMark(ease(phase(0,.14)),pad*1.6,unit*.04,ink);
      const card={left:pad,top:h*.165,width,height:h*.355};
      const visible=ease(phase(.04,.32));
      if(visible>.01){
        const offset=(1-visible)*h*.055,radius=unit*.055,top=card.top+offset,scale=.94+.06*visible;
        const centerX=card.left+card.width/2,centerY=top+card.height/2;
        ctx.save();ctx.globalAlpha=Math.min(1,visible);
        ctx.translate(centerX,centerY);ctx.scale(scale,scale);ctx.translate(-centerX,-centerY);
        ctx.beginPath();ctx.roundRect(card.left,top,card.width,card.height,radius);ctx.clip();
        fill(dark,card.left,top,card.width,card.height);
        if(image){
          const zoom=1.04-.03*ease(t);
          const ratio=Math.max(card.width/image.width,card.height/image.height)*zoom;
          const iw=image.width*ratio,ih=image.height*ratio;
          ctx.drawImage(image,card.left+(card.width-iw)/2,top+(card.height-ih)/2,iw,ih);
        }else{
          const cardWash=ctx.createLinearGradient(card.left,top,card.left+card.width,top+card.height);
          cardWash.addColorStop(0,rgba(accent,.34));
          cardWash.addColorStop(1,rgba(accent,.06));
          ctx.fillStyle=cardWash;ctx.fillRect(card.left,top,card.width,card.height);
          ctx.strokeStyle=rgba(accent,.35);ctx.lineWidth=unit*.003;
          ctx.beginPath();ctx.arc(card.left+card.width*.78,top+card.height*.32,unit*.17,0,Math.PI*2);ctx.stroke();
        }
        ctx.restore();
        ctx.save();ctx.globalAlpha=Math.min(1,visible);ctx.strokeStyle=rgba(accent,.6);ctx.lineWidth=unit*.003;
        ctx.beginPath();ctx.roundRect(card.left,top,card.width,card.height,radius);ctx.stroke();ctx.restore();
      }
      let cursor=h-h*.10;
      const cta=ctaBox(cursor);const ctaBoxAt=cta.box;cursor=cta.cursor;
      const pricePart=priceBox(cursor,unit*.062,unit*.05);cursor=pricePart.cursor;
      const floor=card.top+card.height+unit*.055;
      const available=Math.max(unit*.16,cursor-floor);
      const titleBlock=fitTitle(title||brand||'',3,available,unit*.102,unit*.052);
      const titleStep=titleBlock.size*1.06;
      const titleTop=cursor-titleBlock.lines.length*titleStep;
      const titleVisible=ease(phase(.22,.46));
      drawTitle(titleBlock,titleTop,ink,titleVisible,(1-titleVisible)*unit*.04);
      if(pricePart.box)drawPrice(pricePart.box,ease(phase(.42,.66)));
      if(ctaBoxAt)drawCta(ctaBoxAt,ease(phase(.6,.84)),unit*.045,ctaSize,ctaPadX,accent);
      return;
    }
    fill(dark,0,0,w,h);
    if(image){
      const zoom=1.1-.08*ease(t);
      const ratio=Math.max(w/image.width,h/image.height)*zoom;
      const drawWidth=image.width*ratio,drawHeight=image.height*ratio;
      ctx.save();ctx.globalAlpha=Math.min(1,phase(0,.16));
      ctx.drawImage(image,(w-drawWidth)/2,(h-drawHeight)/2,drawWidth,drawHeight);
      ctx.restore();
      const fade=ctx.createLinearGradient(0,0,0,h);
      fade.addColorStop(0,rgba(shade,.16));
      fade.addColorStop(.38,rgba(shade,.04));
      fade.addColorStop(.64,rgba(shade,.68));
      fade.addColorStop(1,rgba(shade,.96));
      ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
    }else{
      const glow=ctx.createLinearGradient(0,0,w,h);
      glow.addColorStop(0,rgba(accent,.34));
      glow.addColorStop(.52,rgba(accent,.07));
      glow.addColorStop(1,rgba(accent,0));
      ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
      ctx.strokeStyle=rgba(accent,.24);ctx.lineWidth=unit*.002;
      ctx.beginPath();ctx.arc(w*.82,h*.22,unit*.33,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.arc(w*.82,h*.22,unit*.26,0,Math.PI*2);ctx.stroke();
    }
    brandMark(ease(phase(0,.14)),pad,unit*.042,image?light:ink);
    let cursor=h-h*.125;
    const cta=ctaBox(cursor);const reelCta=cta.box;cursor=cta.cursor;
    const pricePart=priceBox(cursor,unit*.066,unit*.055);cursor=pricePart.cursor;
    const ceiling=Math.max(unit*.16,cursor-h*.12);
    const titleBlock=fitTitle(title||brand||'',3,ceiling,unit*.118,unit*.062);
    const titleStep=titleBlock.size*1.06;
    const titleTop=cursor-titleBlock.lines.length*titleStep;
    const titleVisible=ease(phase(.08,.38));
    drawTitle(titleBlock,titleTop,image?light:ink,titleVisible,(1-titleVisible)*unit*.05);
    if(pricePart.box)drawPrice(pricePart.box,ease(phase(.34,.6)));
    if(reelCta)drawCta(reelCta,ease(phase(.56,.82)),unit*.045,ctaSize,ctaPadX,accent);
  }

  return {normalize,draw,motion,motionFrame,maxSource,imagePlacement,headline,amounts};
}

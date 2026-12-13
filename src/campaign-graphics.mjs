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

  return {normalize,draw,maxSource,imagePlacement,headline,amounts};
}

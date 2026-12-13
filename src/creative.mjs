export function drawCreative(canvas, {brand,title,width,height,theme='blue',image,identity,logo,direction}) {
  canvas.width=width;
  canvas.height=height;
  const context=canvas.getContext('2d');
  let [background,foreground,accent]={
    blue:['#1538bc','#fff','#f6d54d'],sun:['#f6d54d','#162755','#fff'],sea:['#083c48','#fff','#8be3d3']
  }[theme];
  if(direction){
    background=direction.background;
    accent=direction.accent;
  }
  if(identity?.background)background=identity.background;
  if(identity?.accent)accent=identity.accent;
  if(direction||identity?.background){
    const rgb=background.slice(1).match(/.{2}/g).map(value=>parseInt(value,16)/255);
    const linear=value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4;
    foreground=rgb.map(linear).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0)>.179?'#000':'#fff';
  }
  context.fillStyle=background;
  context.fillRect(0,0,width,height);
  if(direction){
    const editorial=direction.type==='editorial';
    const wide=width>=height*1.35;
    const inset=Math.round(Math.min(width,height)*.08);
    const splitX=image&&!editorial&&wide?Math.round(width*.53):width;
    const splitY=image&&!editorial&&!wide?Math.round(height*.57):height;
    if(image){
      const cover=(x,y,w,h)=>{
        const scale=Math.max(w/image.width,h/image.height);
        context.save();context.beginPath();context.rect(x,y,w,h);context.clip();
        context.drawImage(image,x+(w-image.width*scale)/2,y+(h-image.height*scale)/2,image.width*scale,image.height*scale);
        context.restore();
      };
      if(editorial){
        cover(0,0,width,height);
        const shade=context.createLinearGradient(0,0,0,height);
        shade.addColorStop(0,'#0009');shade.addColorStop(.24,'#0002');
        shade.addColorStop(.46,'#0003');shade.addColorStop(1,'#000e');
        context.fillStyle=shade;context.fillRect(0,0,width,height);
        foreground='#fff';
      }else if(wide)cover(splitX,0,width-splitX,height);
      else cover(0,0,width,splitY);
    }
    const headerY=image&&!editorial&&!wide?splitY+inset:inset;
    const maxWidth=splitX-inset*2;
    const bottom=height-inset;
    context.textBaseline='top';
    context.fillStyle=accent;
    context.fillRect(inset,headerY,Math.round(inset*.9),Math.max(4,inset*.10));
    context.fillStyle=foreground;
    context.font='650 '+Math.round(inset*.47)+'px system-ui, sans-serif';
    if(logo){
      const scale=Math.min(inset*1.4/logo.width,inset*.65/logo.height);
      context.drawImage(logo,inset,headerY+inset*.35,logo.width*scale,logo.height*scale);
    }else context.fillText(brand,inset,headerY+inset*.35,maxWidth);

    const words=title.trim().split(/\s+/);
    const maxHeight=bottom-headerY-inset*1.3;
    let size=Math.floor(Math.min(maxWidth*.115,height*.12));
    let lines=[];
    for(;size>=13;size=Math.floor(size*.91)){
      context.font=(editorial?'700 ':'800 ')+size+'px '+(editorial?'Georgia, serif':'system-ui, sans-serif');
      lines=[];let line='';
      for(const word of words){
        const next=line?line+' '+word:word;
        if(line&&context.measureText(next).width>maxWidth){lines.push(line);line=word;}
        else line=next;
      }
      if(line)lines.push(line);
      if(lines.length*size*1.17<=maxHeight)break;
    }
    const step=size*1.17;
    const top=bottom-lines.length*step;
    lines.forEach((line,index)=>context.fillText(line,inset,top+index*step,maxWidth));
    return;
  }
  if (image) {
    const scale=Math.max(width/image.width,height/image.height);
    context.drawImage(image,(width-image.width*scale)/2,(height-image.height*scale)/2,image.width*scale,image.height*scale);
    context.fillStyle='rgba(0,0,0,0.64)';
    context.fillRect(0,0,width,height);
  }
  const inset=Math.round(width*0.075);
  const maxWidth=width-2*inset;
  context.fillStyle=accent;
  context.fillRect(inset,inset,105,14);
  context.fillStyle=image ? '#fff' : foreground;
  context.textBaseline='top';
  context.font='600 35px system-ui, sans-serif';
  if(logo){
    const scale=Math.min(105/logo.width,65/logo.height);
    context.drawImage(logo,inset,inset+28,logo.width*scale,logo.height*scale);
  } else context.fillText(brand,inset,inset+42,maxWidth);
  const size=Math.round(Math.min(width*0.095,height*0.15));
  context.font='750 '+size+'px system-ui, sans-serif';
  let line='';
  let y=Math.round(height*0.32);
  for (const word of title.trim().split(/\s+/)) {
    const candidate=line ? line+' '+word : word;
    if (line && context.measureText(candidate).width>maxWidth) {
      context.fillText(line,inset,y,maxWidth);
      y+=size*1.17;
      line=word;
    } else line=candidate;
  }
  if (line) context.fillText(line,inset,y,maxWidth);
}

export function encodeCreative(canvas) {
  for (const quality of [0.86,0.72,0.56,0.42]) {
    const jpeg=canvas.toDataURL('image/jpeg',quality).split(',')[1];
    if (jpeg?.length<=350000 && jpeg.startsWith('/9j/')) return jpeg;
  }
  throw Error('La grafica è troppo grande. Prova con una foto più leggera.');
}

export const creativePath = id => '/media/campaigns/'+id+'.jpg';

export async function publicCreative(id,env,headers) {
  const response=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/active_campaign_jpeg',{
    method:'POST',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,'content-type':'application/json'},
    body:JSON.stringify({target:id}),signal:AbortSignal.timeout(6000)
  });
  if (!response.ok) throw Error('Campaign image read failed');
  const jpeg=await response.json();
  if (!jpeg) return new Response(null,{status:404,headers});
  const bytes=Uint8Array.from(atob(jpeg),char=>char.charCodeAt(0));
  return new Response(bytes,{headers:{...headers,'content-type':'image/jpeg'}});
}

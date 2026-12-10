export function drawCreative(canvas, {brand,title,width,height,theme='blue',image}) {
  canvas.width=width;
  canvas.height=height;
  const context=canvas.getContext('2d');
  const [background,foreground,accent]={
    blue:['#1538bc','#fff','#f6d54d'],sun:['#f6d54d','#162755','#fff'],sea:['#083c48','#fff','#8be3d3']
  }[theme];
  context.fillStyle=background;
  context.fillRect(0,0,width,height);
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
  context.fillText(brand,inset,inset+42,maxWidth);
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

export function bookingInsights() {
  const sources={
    instagram:'Instagram',facebook:'Facebook',whatsapp:'WhatsApp',
    email:'Email',google:'Google',web:'Sito web',direct:'Diretto o senza canale'
  };
  const states={new:'Nuova',replied:'Risposto',confirmed:'Confermata',closed:'Chiusa'};
  const source=value=>typeof value==='string' && Object.hasOwn(sources,value)?value:'direct';
  const date=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
  const campaign=item=>item.campaignId?'id:'+item.campaignId:'name:'+(item.campaign||'');
  function select(rows,{channel='',stage='',campaignKey='',due=false,unassigned=false,today=''}) {
    return rows.filter(item=>
      (!channel||source(item.source)===channel) &&
      (!stage||(item.status||'new')===stage) &&
      (!campaignKey||campaign(item)===campaignKey) &&
      (!unassigned||(!item.assignee&&['new','replied'].includes(item.status||'new'))) &&
      (!due||(item.followUp && item.followUp<=today && ['new','replied'].includes(item.status||'new'))));
  }
  function summarize(rows) {
    const groups=new Map();
    for(const item of rows) {
      const key=source(item.source);
      const group=groups.get(key)??{label:sources[key],total:0,confirmed:0};
      group.total++;
      if(item.status==='confirmed')group.confirmed++;
      groups.set(key,group);
    }
    return [...groups.values()].sort((a,b)=>b.total-a.total||a.label.localeCompare(b.label,'it'));
  }
  function summarizeVariants(rows){
    return [['experience','Esperienza'],['savings','Risparmio']].flatMap(([key,label])=>{
      const group=rows.filter(item=>item.variant===key);
      return group.length?[{label,total:group.length,confirmed:group.filter(item=>item.status==='confirmed').length}]:[];
    });
  }
  return {sources,states,source,date,campaign,select,summarize,summarizeVariants};
}

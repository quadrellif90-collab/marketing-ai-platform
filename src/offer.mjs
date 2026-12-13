export function offerEngine() {
  const modes = [
    {id:'experience',name:'Valore prima del prezzo',theme:'blue'},
    {id:'savings',name:'Risparmio visibile',theme:'sun'},
    {id:'booking',name:'Invito alla prenotazione',theme:'sea'}
  ];
  const currency = new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'});
  const euro = cents => currency.format(cents/100);
  const percent = value => new Intl.NumberFormat('it-IT',{maximumFractionDigits:1}).format(value)+'%';

  function cents(input, label) {
    const value=String(input??'').trim();
    if (!value) return null;
    if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(value)) throw Error(label+' deve essere un importo in euro con al massimo due decimali.');
    const [whole,fraction='']=value.split(/[.,]/);
    return Number(whole)*100+Number(fraction.padEnd(2,'0'));
  }

  function build(input,profile) {
    const price=cents(input.price,'Il prezzo');
    const list=cents(input.list,'Il listino');
    const floor=cents(input.floor,'Il prezzo minimo');
    const cost=cents(input.cost,'Il costo');
    const marginText=String(input.margin??'').trim();
    if (marginText && !/^\d{1,2}(?:[.,]\d{1,2})?$/.test(marginText)) throw Error('Inserisci un margine minimo tra 0 e 99,99%.');
    const target=marginText ? Number(marginText.replace(',','.')) : null;
    if (target!==null && (cost===null || !price)) throw Error('Per verificare il margine minimo servono il costo e un prezzo superiore a zero.');
    if (price!==null && floor!==null && price<floor) throw Error('Il prezzo proposto è sotto il minimo impostato.');
    if (price!==null && cost!==null && price<cost) throw Error('Il prezzo proposto è sotto il costo indicato.');
    const margin=price>0 && cost!==null ? (price-cost)*100/price : null;
    if (target!==null && margin<target) throw Error('Il prezzo proposto non raggiunge il margine minimo.');
    const saving=price!==null && list!==null && list>price && input.comparable===true ? list-price : null;
    const offer=input.offer.trim();
    const brand=input.brand.trim();
    if (!offer || !brand) throw Error('Compila azienda e nome dell’offerta.');
    const benefit=input.benefit?.trim();
    const audience=input.audience?.trim();
    const period=input.period?.trim();
    const conditions=input.conditions?.trim();
    const total=price===null ? '' : 'Prezzo totale '+euro(price)+'.';
    const discount=saving===null ? null : saving*100/list;
    const spend=saving!==null ? 'Listino comparabile '+euro(list)+'. Risparmi '+euro(saving)+' ('+percent(discount)+').' : '';
    const eligibility=[period && 'Periodo '+period+'.',conditions].filter(Boolean).join(' ');
    const sectorCTA=profile?.creative?profile.request[0]+'.':'';
    const cta=input.goal==='return' ? 'Scrivici per organizzare il tuo ritorno.' :
      input.goal==='sell' ? (profile?.goal==='sell'&&sectorCTA||'Chiedi informazioni per acquistare.') :
      sectorCTA||'Chiedi disponibilità per prenotare.';
    return {
      price,list,saving,margin,discount,
      variants:modes.map((mode,index)=>{
        const headline=index===0 ? offer+' da '+brand : index===1 && saving!==null ?
          'Risparmia '+euro(saving)+' su '+offer : index===1 ? (price===null ? 'Scopri '+offer : offer+' a '+euro(price)) :
          price!==null && saving!==null ? offer+' a '+euro(price) : offer+(input.goal==='sell' ? ' · Chiedi informazioni' : input.goal==='return' ? ' · Torna a trovarci' : ' · Richiedi disponibilità');
        const opening=benefit || offer+' da '+brand+'.';
        const text=[index===1 && spend ? spend : opening,index===1 && spend && benefit ? benefit : '',
          (index===1 || index===2 && saving!==null) && total,eligibility,cta].filter(Boolean).join(' ');
        const name=index===1 && saving===null ? (price===null ? 'Scopri l’offerta' : 'Prezzo in evidenza') :
          index===2 && saving!==null ? 'Prezzo del pacchetto' : index===2 && input.goal==='sell' ? 'Invito all’acquisto' : index===2 && input.goal==='return' ? 'Invito a tornare' : mode.name;
        return {...mode,name,headline,body:[text,audience && 'Proposta pensata per '+audience+'.'].filter(Boolean).join('\n\n'),short:text,cta};
      })
    };
  }
  return {euro,percent,build};
}

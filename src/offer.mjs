export function offerEngine() {
  const modes = [
    {id:'experience',name:'Valore prima del prezzo',theme:'blue'},
    {id:'savings',name:'Risparmio visibile',theme:'sun'},
    {id:'booking',name:'Invito alla prenotazione',theme:'sea'}
  ];
  const currency = new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'});
  const euro = cents => currency.format(cents/100);
  const percent = value => new Intl.NumberFormat('it-IT',{maximumFractionDigits:1}).format(value)+'%';

  function cents(input, label, required=false) {
    const value=String(input??'').trim();
    if (!value && !required) return null;
    if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(value)) throw Error(label+' deve essere un importo in euro con al massimo due decimali.');
    const [whole,fraction='']=value.split(/[.,]/);
    return Number(whole)*100+Number(fraction.padEnd(2,'0'));
  }

  function build(input) {
    const price=cents(input.price,'Il prezzo',true);
    const list=cents(input.list,'Il listino');
    const floor=cents(input.floor,'Il prezzo minimo');
    const cost=cents(input.cost,'Il costo');
    const marginText=String(input.margin??'').trim();
    if (marginText && !/^\d{1,2}(?:[.,]\d{1,2})?$/.test(marginText)) throw Error('Inserisci un margine minimo tra 0 e 99,99%.');
    const target=marginText ? Number(marginText.replace(',','.')) : null;
    if (target!==null && (cost===null || price===0)) throw Error('Per verificare il margine minimo servono il costo e un prezzo superiore a zero.');
    if (floor!==null && price<floor) throw Error('Il prezzo proposto è sotto il minimo impostato.');
    if (cost!==null && price<cost) throw Error('Il prezzo proposto è sotto il costo indicato.');
    const margin=price>0 && cost!==null ? (price-cost)*100/price : null;
    if (target!==null && margin<target) throw Error('Il prezzo proposto non raggiunge il margine minimo.');
    const saving=list!==null && list>price && input.comparable===true ? list-price : null;
    const offer=input.offer.trim();
    const brand=input.brand.trim();
    if (!offer || !brand) throw Error('Compila azienda e nome dell’offerta.');
    const benefit=input.benefit?.trim();
    const audience=input.audience?.trim();
    const period=input.period?.trim();
    const conditions=input.conditions?.trim();
    const total='Prezzo totale '+euro(price)+'.';
    const spend=saving!==null ? 'Listino comparabile '+euro(list)+'. Risparmi '+euro(saving)+'.' : '';
    const eligibility=[period && 'Periodo '+period+'.',conditions].filter(Boolean).join(' ');
    const cta=input.goal==='return' ? 'Scrivici per organizzare il tuo ritorno.' :
      input.goal==='sell' ? 'Chiedi informazioni per acquistare.' : 'Chiedi disponibilità per prenotare.';
    return {
      price,list,saving,margin,discount:saving===null ? null : saving*100/list,
      variants:modes.map((mode,index)=>{
        const headline=index===0 ? offer+' da '+brand : index===1 && saving!==null ?
          'Risparmia '+euro(saving)+' su '+offer : index===1 ? offer+' a '+euro(price) : offer+' · Richiedi disponibilità';
        const opening=benefit || offer+' da '+brand+'.';
        const text=[index===1 && spend ? spend : opening,index===1 && spend && benefit ? benefit : '',
          total,eligibility,cta].filter(Boolean).join(' ');
        return {...mode,headline,body:[text,audience && 'Proposta pensata per '+audience+'.'].filter(Boolean).join('\n\n'),short:text,cta};
      })
    };
  }
  return {euro,percent,build};
}

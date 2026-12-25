export function catalogImportBrowser({get,el,bind,parser,api,target,canEdit,readCatalog,saveCatalog,runAI}) {
  const panel=get('catalog-import'),form=get('catalog-import-form');
  const status=get('catalog-import-status'),results=get('catalog-import-results');
  const save=get('catalog-import-save'), selectAll=get('catalog-import-select-all');
  let displayed=null, run=0;
  let fields=[];
  const normalized=value=>value instanceof Date?value.toISOString().slice(0,10):String(value??'');

  function checkTarget(initial) {
    const current=target();
    if(!initial||!canEdit()||initial.company!==current?.company||initial.profile!==current.profile)
      throw Error('Azienda o profilo cambiati. Analizza di nuovo la fonte per questo listino.');
  }

  const reader=name=>import('/laboratorio/lettori/'+name);

  async function pdfText(file) {
    const {getDocument,GlobalWorkerOptions}=await reader('pdf.mjs');
    GlobalWorkerOptions.workerSrc='/laboratorio/lettori/pdf.worker.mjs';
    const loading=getDocument({data:new Uint8Array(await file.arrayBuffer()),useWasm:false,isEvalSupported:false});
    try {
      const doc=await loading.promise;
      if(doc.numPages>40)throw Error('Il PDF contiene più di 40 pagine. Carica solo le pagine del listino.');
      const lines=[];
      let size=0;
      for(let index=1;index<=doc.numPages&&size<parser.maxText;index++){
        const page=await doc.getPage(index);
        const {items}=await page.getTextContent();
        let line='',height;
        const flush=()=>{if(line.trim()){lines.push(line);size+=line.length;}line='';};
        for(const item of items){
          if(!item.str)continue;
          const y=item.transform[5];
          if(line&&Math.abs(y-height)>2)flush();
          height=y;
          line+=(line?' ':'')+item.str;
          if(item.hasEOL)flush();
        }
        flush();
        page.cleanup();
      }
      if(!lines.length)throw Error('Non trovo testo nel PDF. Per le scansioni, usa un PDF con testo selezionabile o una copia CSV.');
      return lines.join('\n');
    } finally {await loading.destroy();}
  }

  async function readSource(initial) {
    const file=form.elements.document.files[0];
    const url=form.elements.url.value.trim();
    const paste=form.elements.paste.value.trim();
    if([file,url,paste].filter(Boolean).length!==1)throw Error('Scegli una sola fonte per ogni importazione.');
    if(url){
      const page=await api('aziende/'+initial.company+'/listino/leggi-fonte','POST',{url,profileId:initial.profile||undefined});
      return [{label:page.url,text:page.text}];
    }
    if(!file)return [{label:'Testo incollato',text:paste}];
    if(file.size>5_000_000)throw Error('Carica un file fino a 5 MB.');
    if(/\.pdf$/i.test(file.name))return [{label:file.name,text:await pdfText(file)}];
    if(/\.xlsx$/i.test(file.name)){
      const {default:read}=await reader('xlsx.mjs');
      const sheets=await read(file,{worker:false});
      if(sheets.length>12)throw Error('Il file contiene più di 12 fogli. Conserva solo quelli da importare.');
      return sheets.map(sheet=>{
        const table=sheet.data.slice(0,350).map(row=>row.map(normalized));
        return {label:file.name+' · '+sheet.sheet,table,text:table.map(row=>row.join(' · ')).join('\n')};
      });
    }
    if(!/\.(csv|tsv|txt)$/i.test(file.name))throw Error('Scegli un file PDF, XLSX, CSV, TSV o TXT.');
    const text=await file.text();
    return [{label:file.name,text,...(/\.(csv|tsv)$/i.test(file.name)?{table:parser.csv(text.slice(0,parser.maxText))}:{})}];
  }

  function field(row,label,value,inputType,limit) {
    const input=el('input',undefined,el('label',label,row));
    input.type=inputType;input.value=value??'';
    if(limit)input.maxLength=limit;
    return input;
  }

  function render(rows,initial) {
    results.replaceChildren();
    fields=[];
    const existing=new Set(readCatalog().map(parser.identity));
    const seen=new Set();
    for(const entry of rows){
      const identity=parser.identity(entry);
      if(seen.has(identity)||fields.length>=100)continue;
      seen.add(identity);
      const row=el('article',undefined,results);
      row.className='card flow';
      const title=el('label','Includi '+entry.name,row);title.className='inline';
      const checked=el('input',undefined,title);checked.type='checkbox';
      const documented=el('div',undefined,row);documented.className='hint';
      el('strong',entry.source,documented);
      el('p',entry.evidence,documented);
      if(existing.has(identity))el('p','Una voce con questo nome e prezzo è già nel listino.',documented);
      const pair=el('div',undefined,row);pair.className='pair';
      const name=field(pair,'Voce',entry.name,'text',160);
      const price=field(pair,'Prezzo (€)',String(entry.price/100).replace('.',','),'text',16);
      price.inputMode='decimal';
      const dates=el('div',undefined,row);dates.className='pair';
      const validFrom=field(dates,'Valida dal',entry.validFrom,'date');
      const validUntil=field(dates,'Valida fino al',entry.validUntil,'date');
      const conditions=el('textarea',undefined,el('label','Condizioni',row));
      conditions.value=entry.conditions;conditions.rows=2;conditions.maxLength=500;
      fields.push({checked,name,price,validFrom,validUntil,conditions});
    }
    displayed=initial;
    save.hidden=selectAll.hidden=!fields.length;
  }

  function reset() {
    run++;
    displayed=null;fields=[];results.replaceChildren();status.textContent='';form.reset();
    save.hidden=selectAll.hidden=true;
    panel.hidden=!canEdit();
  }

  bind(form,'submit',async()=>{
    const initial=target();
    checkTarget(initial);
    const currentRun=++run;
    const useAI=form.elements.ai.checked;
    results.replaceChildren();displayed=null;save.hidden=selectAll.hidden=true;
    status.textContent='Lettura della fonte…';
    try {
      const sources=await readSource(initial);
      if(currentRun!==run)return;
      checkTarget(initial);
      const candidates=sources.flatMap(source=>{
        if(source.table)return parser.fromTable(source.table,source.label);
        const lines=parser.sourceLines(source.text);
        const table=lines.filter(line=>line.includes(' | ')).map(line=>line.split(' | '));
        return [...parser.fromTable(table,source.label),...parser.fromText(lines,source.label)];
      });
      let aiError='';
      if(useAI){
        const lines=parser.sourceLines(sources.map(source=>source.text).join('\n'));
        if(lines.length){
          status.textContent='Analisi con il motore AI…';
          try {
            const answer=await runAI(initial,parser.prompt(lines));
            for(const proposed of parser.fromAI(answer,lines,sources.length===1?sources[0].label:'File selezionato')){
              const known=candidates.find(row=>parser.identity(row)===parser.identity(proposed));
              if(!known){candidates.push(proposed);continue;}
              const missing=['conditions','validFrom','validUntil'].filter(key=>!known[key]&&proposed[key]);
              if(missing.length){
                for(const key of missing)known[key]=proposed[key];
                known.evidence=proposed.evidence;
              }
            }
          } catch(error) {aiError=error.message;}
        }
      }
      if(currentRun!==run)return;
      checkTarget(initial);
      render(candidates,initial);
      status.textContent=(fields.length?fields.length+' voci trovate. Controlla le fonti e seleziona quelle da aggiungere.':
        'Nessuna voce con prezzo riconoscibile. Prova colonne Voce e Prezzo oppure copia il testo del listino.')
        +(aiError?' Il motore AI non ha completato l’analisi. '+aiError:'');
    } catch(error){
      if(currentRun===run)status.textContent=error.message;
    }
  });

  bind(selectAll,'click',()=>{
    for(const row of fields)row.checked.checked=true;
  });
  bind(save,'click',async()=>{
    if(!displayed)throw Error('Analizza prima una fonte.');
    checkTarget(displayed);
    const selected=fields.filter(row=>row.checked.checked);
    if(!selected.length)throw Error('Seleziona almeno una voce.');
    const incoming=selected.map(({name,price,validFrom,validUntil,conditions})=>({
      name:name.value,price:parser.cents(price.value),validFrom:validFrom.value,validUntil:validUntil.value,conditions:conditions.value
    }));
    const previous=readCatalog();
    const merged=parser.merge(previous,incoming);
    const added=merged.length-previous.length;
    if(added)await saveCatalog(merged);
    checkTarget(displayed);
    const skipped=selected.length-added;
    reset();
    status.textContent=added+' voci aggiunte al listino.'+(skipped?' '+skipped+' voci già presenti o duplicate.':'');
  });
  return {reset};
}

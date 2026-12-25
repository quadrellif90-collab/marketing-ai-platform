import { readFile } from 'node:fs/promises';

const pdfFiles={
  'pdf.mjs':'pdf.min.mjs',
  'pdf.worker.mjs':'pdf.worker.min.mjs'
};
const xlsxFile='xlsx.mjs';
let xlsx,assets={};

export function setCatalogReaderAssets(values={}) {
  assets=values&&typeof values==='object'?values:{};
}

export async function buildCatalogXlsx() {
  const { build }=await import('esbuild');
  const result=await build({stdin:{contents:"export {default} from 'read-excel-file/browser';",resolveDir:process.cwd()},
    platform:'browser',format:'esm',bundle:true,minify:true,write:false,target:'safari15.4'});
  return result.outputFiles[0].contents;
}

export async function catalogReaderAsset(name) {
  if(!Object.hasOwn(pdfFiles,name)&&name!==xlsxFile)return null;
  if(typeof assets[name]==='string')return assets[name];
  try {return await readFile(new URL('./catalog-readers/'+name,import.meta.url));}
  catch(error) {if(error.code!=='ENOENT')throw error;}
  if(name===xlsxFile){
    xlsx??=buildCatalogXlsx().catch(error=>{xlsx=null;throw error;});
    return xlsx;
  }
  return readFile(new URL('../node_modules/pdfjs-dist/legacy/build/'+pdfFiles[name],import.meta.url));
}

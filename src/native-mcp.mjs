import { boundedText } from './request-body.mjs';

const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
const tools=[
  {name:'list_workspaces',description:'Elenca le aziende accessibili.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'list_campaigns',description:'Elenca le campagne di un’azienda, dieci per pagina.',inputSchema:{
    type:'object',properties:{workspace_id:{type:'string'},after:{type:'string'},paged:{type:'boolean'}},required:['workspace_id'],additionalProperties:false}}
];
const validID=value=>typeof value==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}$/.test(value);

export async function nativeMcp(request,studio,{tokenPattern=/^[\w-]+\.[\w-]+\.[\w-]+$/}={}) {
  const origin=request.headers.get('origin');
  if (origin && origin!==new URL(request.url).origin) return new Response(null,{status:403,headers});
  if (request.method!=='POST') return new Response(null,{status:405,headers:{...headers,allow:'POST'}});
  const token=/^Bearer ([A-Za-z0-9._~-]{1,4096})$/.exec(request.headers.get('authorization')??'')?.[1];
  if (!token || !tokenPattern.test(token)) return new Response(null,{status:401,headers:{...headers,'www-authenticate':'Bearer'}});
  const raw=await boundedText(request,16000);
  if (raw===null) return new Response(null,{status:413,headers});
  const json=value=>Response.json(value,{headers});
  const fail=(id,code,message)=>json({jsonrpc:'2.0',id,error:{code,message}});
  let call;
  try {call=JSON.parse(raw);}
  catch {return fail(null,-32700,'Parse error');}
  const id=call?.id??null;
  if (call?.jsonrpc!=='2.0' || typeof call.method!=='string' || (id!==null && !['string','number'].includes(typeof id))) {
    return fail(null,-32600,'Invalid request');
  }
  const parameters=call.params?.arguments??{};
  let path='me';
  if (call.method==='tools/call') {
    if (call.params?.name==='list_workspaces') path='aziende';
    else if (call.params?.name==='list_campaigns' && validID(parameters.workspace_id) &&
      (parameters.after===undefined || validID(parameters.after))&&(parameters.paged===undefined||typeof parameters.paged==='boolean')) {
      const params=new URLSearchParams();
      if(parameters.paged)params.set('pagina','1');
      if(parameters.after)params.set('after',parameters.after);
      path='aziende/'+parameters.workspace_id+'/campagne'+(params.size?'?'+params:'');
    } else return fail(id,-32602,'Unknown tool or invalid workspace');
  }
  const result=await studio(path,token);
  if (result.status===401) return new Response(null,{status:401,headers:{...headers,'www-authenticate':'Bearer'}});
  if (!result.ok && path==='me') return new Response(null,{status:result.status,headers});
  if (id===null) return new Response(null,{status:202,headers});
  const success=result=>json({jsonrpc:'2.0',id,result});
  switch (call.method) {
    case 'initialize':
      return success({protocolVersion:['2025-03-26','2025-06-18','2025-11-25'].includes(call.params?.protocolVersion)
        ? call.params.protocolVersion : '2025-11-25',capabilities:{tools:{}},serverInfo:{name:'studio55',version:'0.3.0'}});
    case 'ping': return success({});
    case 'tools/list': return success({tools});
    case 'tools/call':
      return success({isError:!result.ok,content:[{type:'text',text:result.ok?JSON.stringify(await result.json()):'Dati non accessibili.'}]});
    default: return fail(id,-32601,'Method not found');
  }
}

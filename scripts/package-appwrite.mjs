import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export async function packageAppwrite(destination) {
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
  if(git('status','--porcelain'))throw Error('Commit or set aside local changes before packaging Studio55.');
  const revision=git('rev-parse','HEAD');
  const work=await mkdtemp(join(tmpdir(),'studio55-package-'));
  try {
    const source=execFileSync('git',['archive',revision,'appwrite.mjs','src'],{maxBuffer:10_000_000});
    execFileSync('tar',['-xf','-','-C',work],{input:source});
    await writeFile(join(work,'studio55-revision.txt'),revision+'\n');
    await writeFile(join(work,'package.json'),JSON.stringify({name:'studio55',type:'module',private:true}));
    execFileSync('tar',['-czf',resolve(destination),'-C',work,'package.json','appwrite.mjs','studio55-revision.txt','src']);
    return revision;
  } finally {
    await rm(work,{recursive:true,force:true});
  }
}

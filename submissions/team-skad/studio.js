import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {runGates,policyCanary} from './src/gates/index.js'
import {createDeliverySimulator,inspectPairs} from './src/pilot/evidence/index.js'

export const hash = bytes => createHash('sha256').update(bytes).digest('hex')
export const digest = async file => hash(await readFile(file))
export const pack = {workspace_id:'daily_mind_fuel', language:'en', banned_claims:['guaranteed overnight success','miracle cure']}

export function judge(job,probes){
  const checks=runGates({...job,...pack},probes)
  const canary=policyCanary({...pack,job_id:job.id})
  const pass=checks.length===8 && checks.every(r=>r.result==='pass') &&
    canary.result==='fail' && canary.reason_code==='banned_claim'
  return {checks,canary,pass}
}

// A seeded illustration keeps the source image identical across both cuts.
export function landscape(seed){
  const w=960,h=800, data=Buffer.alloc(w*h*3)
  const phase=parseInt(hash(seed).slice(0,4),16)/65535*4
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const u=x/w, v=y/h, d=Math.hypot(u-.59,(v-.39)*h/w)
    const light=Math.min(1,v*1.25+.46*Math.exp(-d*5))
    let rgb=d<.112?[255,237,177]:[31+224*light,32+118*light,89+20*light]
    for(let i=0;i<5;i++){
      const edge=.51+.087*i+.061*Math.sin(u*7+i+phase)+.031*Math.cos(u*17+i*3)+.009*Math.sin(u*77+i)
      if(v>edge) rgb=[104-21*i,67-11*i,112-16*i]
    }
    for(let k=0;k<3;k++) data[(y*w+x)*3+k]=rgb[k]
  }
  return Buffer.concat([Buffer.from('P6\n960 800\n255\n'),data])
}

export function rehearsal(){
  const client=createDeliverySimulator()
  const plan={workspace:'studio',account:'demo',revision:'cut1',intent:'release',visibility:'private'}
  const lost=client.click(plan,'demo')
  const retry=client.click(plan,'demo')
  const remote={session:lost.session,account:'other',postId:'sample',processed:true,visibility:'private'}
  const wrong=client.reconcile(plan,remote)
  const resolved=client.reconcile(plan,{...remote,account:'demo'})
  const pairs=inspectPairs([],{workspace:'studio',account:'demo',metricVersion:'v1',windowHours:48,now:new Date().toISOString()})
  return {lost,retry,wrong,resolved,eligible:pairs.eligible.length}
}

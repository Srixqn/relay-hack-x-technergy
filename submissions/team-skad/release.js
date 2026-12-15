import fs from 'node:fs/promises'
import {setTimeout as sleep} from 'node:timers/promises'
import {probeVideo} from './src/render/index.js'
import {judge,digest,hash} from './studio.js'
import {createYouTubeClient,publishVideo} from './src/publish/youtube.js'
import {verifyYouTubeVideo} from './src/publish/readback.js'

const [id,arm,mode,at]=process.argv.slice(2)
if(!/^[a-f0-9]{8}-[a-f0-9]{3}$/.test(id||'') || !['A','B'].includes(arm) ||
   !['local','youtube-private'].includes(mode) || (at && !Number.isFinite(Date.parse(at))))
  throw Error('Use node release.js RUN_ID A|B local|youtube-private [ISO_TIME]')
const dir='runs/'+id
const channel=mode==='local'?'local':process.env.SPANDA_CHANNEL
if(!channel) throw Error('Set SPANDA_CHANNEL to your authorized YouTube channel ID.')
const review=await fs.readFile(dir+'/review.json')
const {job,hashes}=JSON.parse(review)
const decision=JSON.stringify({id,arm,mode,channel,at:at||null,review:hash(review)})
const approval=dir+'/approval.json'
try {await fs.writeFile(approval,decision,{flag:'wx'})}
catch(e){
  if(e.code!=='EEXIST'||(await fs.readFile(approval,'utf8'))!==decision)
    throw Error('This run already has a different approval. Generate a fresh run.')
}
if(at) console.log('Scheduled for '+at+'. Leave this process open until delivery.')
while(at && Date.parse(at)>Date.now()) await sleep(Math.min(30000,Date.parse(at)-Date.now()))
const lock=dir+'/delivery.lock'
await fs.writeFile(lock,String(process.pid),{flag:'wx'})
try {
  const files=['A','B'].map(a=>dir+'/'+a+'.mp4')
  const index=arm==='A'?0:1
  const variant=job.variants[index]
  const probes=await Promise.all(files.map(probeVideo))
  if(job.id!==id || variant.draft_id!==arm || !judge(job,probes).pass ||
     (await digest(files[0]))!==hashes[0] || (await digest(files[1]))!==hashes[1])
    throw Error('Review or media changed. Release blocked.')
  const receipt={id,arm,mode,sha256:hashes[index],verified_live:false}
  if(mode==='local'){
    const output=dir+'/approved.mp4'
    try {await fs.copyFile(files[index],output,fs.constants.COPYFILE_EXCL)}
    catch(e){if(e.code!=='EEXIST') throw e}
    if(await digest(output)!==receipt.sha256) throw Error('Local copy differs from the approved file.')
    receipt.state='local_export_verified'
  } else {
    const client=createYouTubeClient({ledgerPath:dir+'/session.json'})
    const accounts=await client.apiRequest('channels',{part:'id',mine:'true'})
    if(accounts.items?.length!==1 || accounts.items[0].id!==channel) throw Error('Channel mismatch. Upload blocked.')
    const upload=await publishVideo({client,filePath:files[index],idempotencyKey:'spanda-'+id,
      metadata:{snippet:{title:variant.hook,description:variant.draft_text+'\n\n'+variant.caption},status:{privacyStatus:'private'}}})
    receipt.state='uncertain'
    if(upload.video?.id){
      receipt.post_id=upload.video.id
      Object.assign(receipt,await verifyYouTubeVideo({client,videoId:receipt.post_id,expectedChannelId:channel,expectedPrivacy:'private'}))
    }
    if(!receipt.verified_live) process.exitCode=1
  }
  receipt.checked_at=new Date().toISOString()
  await fs.writeFile(dir+'/receipt.json',JSON.stringify(receipt,null,2))
  console.log(receipt)
} finally {await fs.unlink(lock)}

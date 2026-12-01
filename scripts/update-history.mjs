import {readFile, writeFile, rename} from 'node:fs/promises'
import {markets, mergeHistory, parseDaily, shanghaiDate, startDate} from './lib/market.js'

const site = new URL('../', import.meta.url)
const cases = JSON.parse(await readFile(new URL('src/cases.json', site)))
const today = shanghaiDate(Date.now())
let requests = 0

async function fetchHistory(item, platform) {
  const key = process.env.STEAMDT_API_KEY
  if (!key) throw Error('同步新行情需要 STEAMDT_API_KEY')
  const response = await fetch('https://open.steamdt.com/open/cs2/item/v1/kline', {
    method:'POST', signal:AbortSignal.timeout(20000), redirect:'error',
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({marketHashName:item.market,platform,type:2})
  })
  requests++
  if (!response.ok) throw Error(item.name+' / '+platform+' HTTP '+response.status)
  const body = await response.json()
  if (!body.success) throw Error(item.name+' / '+platform+' SteamDT 错误 '+Number(body.errorCode))
  const data = parseDaily(body.data)
  if (![...data.keys()].some(date=> date>=shanghaiDate(Date.now()-86400000) && date<=today)) {
    throw Error(item.name+' / '+platform+' 尚无最近两天的日线')
  }
  return data
}

for (const item of cases) {
  const path = new URL('public/history/'+item.slug+'.json',site)
  let previous
  try {previous=JSON.parse(await readFile(path,'utf8'))}
  catch(error){if(error.code!=='ENOENT')throw error}
  if (previous?.asOf===today) continue
  const updates = {}
  for (const market of markets) updates[market]=await fetchHistory(item,market)
  const history=mergeHistory(previous,updates,today)
  const output='{"asOf":'+JSON.stringify(today)+',"rows":[\n'+history.rows.map(row=>JSON.stringify(row)).join(',\n')+'\n]}\n'
  const temp=new URL(path.href+'.tmp')
  await writeFile(temp,output)
  await rename(temp,path)
  console.log(item.name, ...markets.map(k=>k+' '+(history.rows.find(r=>r[k]!=null)?.date??'无数据')))
}
console.log('归档起点',startDate,'本次请求',requests)

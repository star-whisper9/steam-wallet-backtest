const dayMs = 86400000
export function shanghaiDate(time) {
  return new Date(time + 8 * 3600000).toISOString().slice(0,10)
}

export function parseDaily(rows) {
  if (!Array.isArray(rows) || !rows.length) throw Error('SteamDT 返回了空行情')
  const byDay = new Map()
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 5) throw Error('SteamDT 日线格式异常')
    const [stamp, , close] = row.map(Number)
    const time = stamp < 1e11 ? stamp * 1000 : stamp
    if (!Number.isFinite(time) || !Number.isFinite(close) || close <= 0) throw Error('SteamDT 日线数值异常')
    const date = shanghaiDate(time)
    if (byDay.has(date)) throw Error('返回的行情不是日线')
    byDay.set(date, close)
  }
  const dates = [...byDay.keys()].sort()
  if (!dates.slice(1).some((d,i) => Date.parse(d) - Date.parse(dates[i]) === dayMs)) throw Error('无法确认行情的日线周期')
  return byDay
}

export const startDate = '2026-06-21'
export const markets = ['STEAM', 'YOUPIN', 'BUFF']

export function mergeHistory(previous, updates, today) {
  const saved = new Map((previous?.rows ?? []).map(row => [row.date, row]))
  const rows = []
  for (let time = Date.parse(startDate); time <= Date.parse(today); time += dayMs) {
    const date = new Date(time).toISOString().slice(0, 10)
    const row = {date}
    for (const market of markets) {
      const old = saved.get(date)?.[market]
      const fresh = updates[market]?.get(date)
      row[market] = date < previous?.asOf && old != null ? old : fresh ?? old ?? null
    }
    rows.push(row)
  }
  for (const [i, row] of rows.entries()) {
    const future = rows[i + 7]
    row.net = future?.STEAM ? future.STEAM / 1.15 : null
    row.saleDate = future?.date ?? null
    row.discount = row.net && row.YOUPIN ? 10 * row.YOUPIN / row.net : null
  }
  return {asOf:today, rows}
}

import React, { useState, useRef, useLayoutEffect } from 'react'

export const lines = [
  ['STEAM', 'Steam 市场', '#4ea1ff', 'price'],
  ['YOUPIN', '悠悠有品', '#2dd4bf', 'price'],
  ['BUFF', 'BUFF 市场', '#f59e0b', 'price'],
  ['discount', 'T+7 挂刀折算', '#fb7185', 'discount']
]

export const formatPrice = n => (n == null ? '—' : '¥' + n.toFixed(2))
export const formatDiscount = n => (n == null ? '无折扣数据' : n.toFixed(2) + ' 折')
const fmt = (k, n) => (k === 'discount' ? formatDiscount(n) : formatPrice(n))

function scale(values) {
  if (!values.length) return [0, 1]
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = Math.max((hi - lo) * 0.14, hi * 0.015, 0.01)
  return [Math.max(0, lo - pad), hi + pad]
}

export function Plot({ rows, visible, onInspect }) {
  const ref = useRef(null)
  const [width, setWidth] = useState(880)
  const [hover, setHover] = useState(null)

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width)
      setHover(null)
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  const h = 360
  const left = 58
  const right = Math.max(left + 120, width - 54)
  const top = 26
  const bottom = h - 36

  const active = lines.filter(([k]) => visible.includes(k))
  const hasPrice = active.some(([k]) => k !== 'discount')
  const hasDiscount = active.some(([k]) => k === 'discount')

  const domain = isDiscount =>
    scale(
      rows
        .flatMap(r =>
          active
            .filter(([id]) => (id === 'discount') === isDiscount)
            .map(([id]) => r[id])
            .filter(Number.isFinite)
        )
    )

  const prices = domain(false)
  const discounts = domain(true)

  const x = i => (rows.length <= 1 ? left : left + ((right - left) * i) / (rows.length - 1))
  const y = (k, v) => {
    const [a, b] = k === 'discount' ? discounts : prices
    return bottom - ((v - a) / (b - a || 1)) * (bottom - top)
  }

  const row = hover && rows[hover.i]
  const guide = hover?.key && row?.[hover.key] != null

  const cooldownStartIdx = rows.findIndex(r => r.saleDate == null)
  const showCooldownZone = hasDiscount && cooldownStartIdx >= 0
  const parityY =
    hasDiscount && discounts[0] < 10 && discounts[1] > 10 ? y('discount', 10) : null

  function move(e) {
    const box = ref.current.getBoundingClientRect()
    const px = e.clientX - box.left
    const py = e.clientY - box.top
    if (px < left || px > right || py < top || py > bottom || !rows.length) {
      setHover(null)
      onInspect?.(null)
      return
    }
    const t = ((px - left) / (right - left)) * (rows.length - 1)
    const i = Math.max(0, Math.min(rows.length - 1, Math.round(t)))
    let best = 14
    let key = null
    for (const [k] of active) {
      if (rows[i]?.[k] == null) continue
      const a = Math.max(0, Math.floor(t))
      const b = Math.min(rows.length - 1, Math.ceil(t))
      const v1 = rows[a]?.[k]
      const v2 = rows[b]?.[k]
      const dist =
        v1 != null && v2 != null
          ? Math.abs(py - y(k, v1 + (v2 - v1) * (t - a)))
          : Math.hypot(px - x(i), py - y(k, rows[i][k]))
      if (dist < best) {
        best = dist
        key = k
      }
    }
    const next = { px, py, i, key }
    setHover(next)
    onInspect?.(rows[i])
  }

  function leave() {
    setHover(null)
    onInspect?.(null)
  }

  function axisBadge(px, py, text, w, isDiscount) {
    return (
      <g className="axis-tag">
        <rect
          x={px - w / 2}
          y={py - 10}
          width={w}
          height="20"
          rx="3"
          fill={isDiscount ? '#3b1822' : '#162334'}
          stroke={isDiscount ? '#fb718580' : '#4ea1ff80'}
          strokeWidth="1"
        />
        <text x={px} y={py + 3.5} textAnchor="middle" fill={isDiscount ? '#fecdd3' : '#dbeafe'}>
          {text}
        </text>
      </g>
    )
  }

  const tickStep = Math.max(1, Math.ceil(rows.length / (width < 640 ? 4 : 8)))

  return (
    <div ref={ref} className="plot" onPointerMove={move} onPointerLeave={leave}>
      <svg width="100%" height={h} role="img" aria-label="武器箱日线走势与 T+7 挂刀折算曲线">
        <defs>
          <pattern id="cooldown-hatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#ffffff08" strokeWidth="3" />
          </pattern>
        </defs>

        {showCooldownZone && (
          <g>
            <rect
              x={x(cooldownStartIdx)}
              y={top}
              width={Math.max(0, right - x(cooldownStartIdx))}
              height={bottom - top}
              fill="url(#cooldown-hatch)"
            />
            <line
              x1={x(cooldownStartIdx)}
              y1={top}
              x2={x(cooldownStartIdx)}
              y2={bottom}
              stroke="#fb718540"
              strokeDasharray="2 3"
            />
            {right - x(cooldownStartIdx) > 56 && (
              <text
                x={right - 6}
                y={top + 13}
                textAnchor="end"
                className="zone-label"
              >
                7日冷却未到期
              </text>
            )}
          </g>
        )}

        {Array.from({ length: 5 }, (_, i) => {
          const yy = bottom - (i * (bottom - top)) / 4
          const pVal = prices[0] + (i * (prices[1] - prices[0])) / 4
          const dVal = discounts[0] + (i * (discounts[1] - discounts[0])) / 4
          return (
            <g key={i}>
              <line x1={left} y1={yy} x2={right} y2={yy} className="gridline" />
              {hasPrice && (
                <text x={left - 8} y={yy + 4} textAnchor="end" className="axis-num">
                  ¥{pVal.toFixed(2)}
                </text>
              )}
              {hasDiscount && (
                <text x={right + 8} y={yy + 4} className="axis-num axis-num-right">
                  {dVal.toFixed(1)}折
                </text>
              )}
            </g>
          )
        })}

        {parityY != null && (
          <g>
            <line
              x1={left}
              y1={parityY}
              x2={right}
              y2={parityY}
              stroke="#fb718545"
              strokeDasharray="5 4"
            />
            <text x={left + 6} y={parityY - 5} className="parity-label">
              10.0折 平价基准线（高于此线倒挂）
            </text>
          </g>
        )}

        {rows.map(
          (r, i) =>
            (i === 0 ||
              i === rows.length - 1 ||
              (i % tickStep === 0 && i < rows.length - Math.ceil(tickStep * 0.6))) && (
              <text key={r.date} x={x(i)} y={h - 9} textAnchor="middle" className="axis-date">
                {r.date.slice(5)}
              </text>
            )
        )}

        {active.map(([k, , color]) => {
          let path = ''
          rows.forEach((r, i) => {
            if (r[k] != null) {
              path += (i === 0 || rows[i - 1]?.[k] == null ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(k, r[k]).toFixed(1) + ' '
            }
          })
          const isFocused = hover?.key === k
          const isDisc = k === 'discount'
          return (
            <g key={k}>
              <path
                d={path}
                stroke={color}
                strokeWidth={isFocused ? 2.8 : isDisc ? 2 : 1.85}
                strokeDasharray={isDisc ? '5 3' : undefined}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={hover?.key && !isFocused ? 0.55 : 1}
              />
              {rows.map(
                (r, i) =>
                  r[k] != null &&
                  rows[i - 1]?.[k] == null &&
                  rows[i + 1]?.[k] == null && (
                    <circle key={i} cx={x(i)} cy={y(k, r[k])} r="2.5" fill={color} />
                  )
              )}
            </g>
          )
        })}

        {row && (
          <g>
            <line x1={x(hover.i)} x2={x(hover.i)} y1={top} y2={bottom} className="guide" />
            {active.map(
              ([k, , color]) =>
                row[k] != null && (
                  <circle
                    key={k}
                    cx={x(hover.i)}
                    cy={y(k, row[k])}
                    r={hover.key === k ? 4.5 : 3}
                    fill="#0c0f14"
                    stroke={color}
                    strokeWidth={hover.key === k ? 2.5 : 1.8}
                  />
                )
            )}
            {guide && (
              <>
                <line
                  x1={left}
                  x2={right}
                  y1={y(hover.key, row[hover.key])}
                  y2={y(hover.key, row[hover.key])}
                  className="guide"
                />
                {axisBadge(
                  hover.key === 'discount' ? right + 26 : left - 28,
                  y(hover.key, row[hover.key]),
                  hover.key === 'discount' ? row[hover.key].toFixed(2) + '折' : '¥' + row[hover.key].toFixed(2),
                  52,
                  hover.key === 'discount'
                )}
              </>
            )}
            {axisBadge(x(hover.i), h - 13, row.date.slice(5), 46, false)}
          </g>
        )}
      </svg>

      {row && (
        <div
          className="tip"
          style={{
            left: Math.max(8, hover.px + 228 > width ? hover.px - 220 : hover.px + 14),
            top: Math.max(8, Math.min(hover.py - 10, h - 190))
          }}
        >
          <div className="tip-head">
            <b>{row.date}</b>
            <span>{row.saleDate != null ? '已满7日冷却' : '冷却未满7天'}</span>
          </div>
          <div className="tip-list">
            {lines.map(([k, name, color]) => (
              <div key={k} className="tip-row" data-active={hover.key === k || undefined}>
                <span>
                  <i style={{ background: color }} data-dashed={k === 'discount' || undefined} />
                  {name}
                </span>
                <strong>{fmt(k, row[k])}</strong>
              </div>
            ))}
          </div>
          <div className="tip-foot">
            {row.discount != null ? (
              <>
                <span>{row.saleDate.slice(5)} Steam 预计到账</span>
                <b>{formatPrice(row.net)}</b>
              </>
            ) : (
              <span>{row.saleDate == null ? '七天后卖出日尚未到达' : '买入日或卖出日缺少报价'}</span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

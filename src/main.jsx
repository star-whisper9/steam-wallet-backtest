import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter,
  Link,
  Route,
  Routes,
  useParams,
  Navigate,
} from "react-router-dom";
import { motion, MotionConfig } from "motion/react";
import { SlidersHorizontal, RotateCcw } from "lucide-react";
import { Button } from "./components/ui/button";
import { Plot, lines, formatPrice, formatDiscount } from "./Plot";
import cases from "./cases.json";
import "./style.css";

const groups = {
  regular: "周常掉落箱",
  special: "特殊武器箱",
};

const shortGroup = {
  regular: "周常",
  special: "特殊",
};

const presetWindows = [14, 30, 60, 90];

const noticeKey = "steamdt-case-tracker:hide-hanging-notice";

function HangingNotice() {
  const [visible, setVisible] = useState(() => {
    try {
      return localStorage.getItem(noticeKey) !== "1";
    } catch (error) {
      if (error.name !== "SecurityError") throw error;
      return true;
    }
  });
  const [saveFailed, setSaveFailed] = useState(false);

  function dismissPermanently() {
    try {
      localStorage.setItem(noticeKey, "1");
      setVisible(false);
    } catch {
      setSaveFailed(true);
    }
  }

  if (!visible) return null;
  return (
    <aside className="hanging-notice" aria-label="实时挂刀行情提示">
      <p>
        本站仅供回顾历史走势，实时挂刀请到
        <a href="https://www.steamdt.com/hanging" target="_blank" rel="noopener noreferrer">
          SteamDT 挂刀榜
        </a>
        查看最新报价和成交量。
      </p>
      <div className="notice-actions">
        <Button type="button" variant="ghost" size="sm" onClick={() => setVisible(false)}>关闭</Button>
        <Button type="button" variant="ghost" size="sm" onClick={dismissPermanently}>不再提醒</Button>
      </div>
      {saveFailed && <p role="status">浏览器无法保存偏好，可点「关闭」收起提示。</p>}
    </aside>
  );
}

function Dashboard() {
  const params = useParams();
  const group = params.group;
  const slug = params.slug;
  const list = cases.filter((c) => !group || c.group === group);
  const item = list.find((c) => c.slug === slug) || list[0];
  const [requestedDays, setDays] = useState(30);
  const [visible, setVisible] = useState(lines.map((l) => l[0]));
  const [coverage, setCoverage] = useState(null);

  const maxDays = coverage?.slug === item?.slug ? coverage.days : null;
  const days = Math.min(requestedDays, maxDays ?? requestedDays);

  if (!item || (slug && item.slug !== slug)) return <Navigate to="/" replace />;

  const nav = [
    ["/", "全部箱型", cases.length],
    [
      "/regular",
      groups.regular,
      cases.filter((c) => c.group === "regular").length,
    ],
    [
      "/special",
      groups.special,
      cases.filter((c) => c.group === "special").length,
    ],
  ];

  function toggleSeries(key) {
    setVisible((old) => {
      if (old.includes(key)) {
        return old.filter((id) => id !== key);
      }
      return [...old, key];
    });
  }

  return (
    <main>
      <header>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            CS2
          </span>
          <div className="brand-text">
            <span className="brand-title">武器箱日线与挂刀看板</span>
            <span className="brand-sub">
              STEAM / 悠悠有品 / BUFF 跨平台价差与 T+7 余额折算
            </span>
          </div>
        </div>
        <nav aria-label="主导航">
          {nav.map(([url, label, count]) => (
            <Link
              key={url}
              aria-current={url === "/" + (group ?? "") ? "page" : undefined}
              to={url}
            >
              <span>{label}</span>
              <em>{count}</em>
            </Link>
          ))}
        </nav>
      </header>

      <section className="picker" aria-label="武器箱选择">
        <div className="picker-bar">
          <h2>{groups[group] ?? "全部收录箱型"}</h2>
          <span className="picker-hint">
            切换箱型查看三平台日线走势与 7 日冷却后折算率
          </span>
        </div>
        <motion.div
          className="cards"
          key={group ?? "all"}
          initial={{ opacity: 0.65 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
        >
          {list.map((c) => (
            <Link
              key={c.slug}
              to={group ? "/" + group + "/" + c.slug : "/all/" + c.slug}
              aria-current={item.slug === c.slug ? "true" : undefined}
            >
              <span className="card-tag" data-group={c.group}>
                {shortGroup[c.group]}
              </span>
              <img
                src={import.meta.env.BASE_URL + "cases/" + c.slug + ".png"}
                alt=""
              />
              <strong className="card-name">{c.name}</strong>
              <small className="card-en">
                {c.market.replace(/ Case$/, "")}
              </small>
            </Link>
          ))}
        </motion.div>
      </section>

      <motion.section
        className="chartbox"
        key={item.slug}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
      >
        <div className="charthead">
          <div className="title-block">
            <div className="title-meta">
              <span className="pool-pill" data-group={item.group}>
                {groups[item.group]}
              </span>
              <span className="marketname">{item.market}</span>
            </div>
            <h1>{item.name}</h1>
          </div>

          <div className="controls">
            <div className="presets" role="group" aria-label="常用周期">
              {presetWindows.map((d) => (
                <button
                  key={d}
                  type="button"
                  className="preset-btn"
                  data-active={days === d || undefined}
                  disabled={maxDays != null && d > maxDays}
                  onClick={() => setDays(d)}
                >
                  {d}天
                </button>
              ))}
              {maxDays != null && (
                <button
                  type="button"
                  className="preset-btn"
                  data-active={days === maxDays || undefined}
                  onClick={() => setDays(maxDays)}
                >
                  全部({maxDays}天)
                </button>
              )}
            </div>

            <details className="filter">
              <summary>
                <SlidersHorizontal size={14} />
                <span>窗口 {days} 天</span>
              </summary>
              <label>
                <div className="range-head">
                  <span>自定义跨度</span>
                  <output>{days} 天</output>
                </div>
                <input
                  aria-label="显示天数"
                  type="range"
                  min="14"
                  max={maxDays ?? days}
                  disabled={maxDays == null}
                  value={days}
                  onChange={(e) => setDays(+e.target.value)}
                />
                <div className="range-Ticks">
                  <span>14天</span>
                  <span>{maxDays ?? 90}天</span>
                </div>
              </label>
            </details>
          </div>
        </div>

        <Graph
          onCoverage={setCoverage}
          item={item}
          days={days}
          visible={visible}
          onToggleSeries={toggleSeries}
        />
      </motion.section>
    </main>
  );
}

function Graph({ item, days, visible, onCoverage, onToggleSeries }) {
  const [state, setState] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    setState(null);
    async function fetchData() {
      try {
        const response = await fetch(
          import.meta.env.BASE_URL + "history/" + item.slug + ".json",
          {
            signal: ac.signal,
          },
        );
        if (!response.ok)
          throw Error("行情归档读取失败（HTTP " + response.status + "）");
        const data = await response.json();
        if (ac.signal.aborted) return;
        onCoverage({ slug: item.slug, days: data.rows.length });
        setState(data);
      } catch (e) {
        if (!ac.signal.aborted) setState({ error: e.message });
      }
    }
    fetchData();
    return () => ac.abort();
  }, [item.slug, retry, onCoverage]);

  if (!state || state.error) {
    return (
      <div className="status" role="status">
        {state?.error ? (
          <>
            <b>{state.error}</b>
            <Button variant="outline" onClick={() => setRetry((v) => v + 1)}>
              <RotateCcw size={14} />
              重新加载日线
            </Button>
          </>
        ) : (
          "正在同步本地日线归档…"
        )}
      </div>
    );
  }

  const slice = state.rows.slice(-days);
  const latest = slice[slice.length - 1] ?? {};
  const first = slice[0] ?? {};
  const settledRows = slice.filter((r) => r.discount != null);
  const latestSettled = settledRows[settledRows.length - 1];
  const avgDiscount =
    settledRows.length > 0
      ? settledRows.reduce((acc, r) => acc + r.discount, 0) / settledRows.length
      : null;

  const pctChange = (key) => {
    const a = first[key];
    const b = latest[key];
    if (a == null || b == null || a === 0) return null;
    return ((b - a) / a) * 100;
  };

  const formatDelta = (val) => {
    if (val == null) return "—";
    const sign = val > 0 ? "+" : "";
    return sign + val.toFixed(1) + "%";
  };

  const steamNetToday = latest.STEAM != null ? latest.STEAM / 1.15 : null;
  const instantRatio =
    latest.YOUPIN != null && steamNetToday != null
      ? (10 * latest.YOUPIN) / steamNetToday
      : null;

  return (
    <>
      <div className="metrics" aria-label="最新日线核心指标">
        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Steam 日线收盘值</span>
            <span
              className="metric-delta"
              data-trend={
                pctChange("STEAM") > 0
                  ? "up"
                  : pctChange("STEAM") < 0
                    ? "down"
                    : undefined
              }
            >
              {days}日 {formatDelta(pctChange("STEAM"))}
            </span>
          </div>
          <div className="metric-val">{formatPrice(latest.STEAM)}</div>
          <div className="metric-sub">
            扣费后预计到账 <b>{formatPrice(steamNetToday)}</b>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">悠悠有品日线收盘值</span>
            <span
              className="metric-delta"
              data-trend={
                pctChange("YOUPIN") > 0
                  ? "up"
                  : pctChange("YOUPIN") < 0
                    ? "down"
                    : undefined
              }
            >
              {days}日 {formatDelta(pctChange("YOUPIN"))}
            </span>
          </div>
          <div className="metric-val">{formatPrice(latest.YOUPIN)}</div>
          <div className="metric-sub">
            按同日收盘值估算{" "}
            <b>
              {instantRatio != null ? instantRatio.toFixed(2) + " 折" : "—"}
            </b>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">BUFF 日线收盘值</span>
            <span
              className="metric-delta"
              data-trend={
                pctChange("BUFF") > 0
                  ? "up"
                  : pctChange("BUFF") < 0
                    ? "down"
                    : undefined
              }
            >
              {days}日 {formatDelta(pctChange("BUFF"))}
            </span>
          </div>
          <div className="metric-val">{formatPrice(latest.BUFF)}</div>
          <div className="metric-sub">
            与悠悠价差{" "}
            <b>
              {latest.BUFF != null && latest.YOUPIN != null
                ? (latest.BUFF - latest.YOUPIN >= 0 ? "+" : "") +
                  "¥" +
                  (latest.BUFF - latest.YOUPIN).toFixed(2)
                : "—"}
            </b>
          </div>
        </div>

        <div className="metric-card metric-card-accent">
          <div className="metric-top">
            <span className="metric-label">最近 T+7 折扣估算</span>
            <span className="metric-badge">
              {latestSettled ? `${latestSettled.date.slice(5)} 买入` : "—"}
            </span>
          </div>
          <div className="metric-val">
            {formatDiscount(latestSettled?.discount)}
          </div>
          <div className="metric-sub">
            区间平均折扣{" "}
            <b>{avgDiscount != null ? avgDiscount.toFixed(2) + " 折" : "—"}</b>
          </div>
        </div>
      </div>

      <div className="toolbar">
        <div className="legend" role="group" aria-label="曲线显隐开关">
          {lines.map(([k, label, color, kind]) => (
            <Button
              key={k}
              variant="ghost"
              aria-pressed={visible.includes(k)}
              onClick={() => onToggleSeries(k)}
            >
              <i
                style={{
                  background: kind === "discount" ? "transparent" : color,
                  borderColor: color,
                }}
                data-kind={kind}
              />
              <span>{label}</span>
              <small>{kind === "discount" ? "右轴" : "左轴"}</small>
            </Button>
          ))}
        </div>

        <div className="axes">
          <span>左轴：平台日收盘价 (¥)</span>
          <span>右轴：T+7 余额折算 (折)</span>
        </div>
      </div>

      <Plot key={days} rows={slice} visible={visible} />

      <footer>
        <span>
          日线归档截至 <b>{state.asOf ?? latest.date}</b> · 数据源 SteamDT
          开放平台
        </span>
        <span>
          余额折扣（折）= 10 × 买入日悠悠日线收盘值 ÷（七天后 Steam 日线收盘值 ÷
          1.15）
        </span>
      </footer>
    </>
  );
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <HangingNotice />
      <HashRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/all/:slug" element={<Dashboard />} />
          <Route path="/:group/:slug?" element={<Dashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </MotionConfig>
  );
}

createRoot(document.getElementById("root")).render(<App />);

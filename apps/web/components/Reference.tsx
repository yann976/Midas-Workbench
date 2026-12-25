import { useState, useEffect } from "react";
import { ArrowUpRight, Globe2 } from "lucide-react";
const dow = "https://www.longtermtrends.com/dow-gold-ratio/";
const sp = "https://www.investmentvisual.com/visuals/gold-vs-sp-500";
export default function Reference() {
  const [state, set] = useState<"loading" | "loaded" | "failed">(() =>
    typeof navigator !== "undefined" && !navigator.onLine
      ? "failed"
      : "loading",
  );
  useEffect(() => {
    const offline = () => set("failed");
    window.addEventListener("offline", offline);
    const timer = setTimeout(
      () => set((s) => (s === "loading" ? "failed" : s)),
      12000,
    );
    return () => {
      clearTimeout(timer);
      window.removeEventListener("offline", offline);
    };
  }, [state]);
  return (
    <section className="reference">
      <h2>
        <Globe2 size={19} />
        外部参照
      </h2>
      <p>仅供交叉核验，不参与本地计算。外站的金价口径与更新日期可能不同。</p>
      <div className="pair">
        <article>
          <a href={dow} target="_blank" rel="noreferrer">
            LongtermTrends · 道琼斯 / 黄金 <ArrowUpRight />
          </a>
          {state === "failed" ? (
            <div className="fallback">
              外部图表暂不可用，请检查网络或打开原站。
              <button onClick={() => set("loading")}>重试</button>
            </div>
          ) : (
            <>
              {state === "loading" && <p>正在加载外部图表…</p>}
              <iframe
                sandbox="allow-scripts allow-same-origin"
                title="LongtermTrends Dow Gold"
                loading="eager"
                src={dow + "?embed=1&chart=dow-gold-ratio"}
                onLoad={(e) => {
                  let blocked = false;
                  try {
                    blocked =
                      !!e.currentTarget.contentDocument &&
                      e.currentTarget.contentWindow?.location.href ===
                        "about:blank";
                  } catch {
                    /* 跨域页面已响应 */
                  }
                  set(blocked ? "failed" : "loaded");
                }}
                onError={() => set("failed")}
              />
              <button className="help" onClick={() => set("failed")}>
                图表未显示？
              </button>
            </>
          )}
        </article>
        <article>
          <a href={sp} target="_blank" rel="noreferrer">
            InvestmentVisual · 黄金与标普 500 <ArrowUpRight />
          </a>
          <div className="fallback">
            <strong>Gold vs. S&P 500</strong>
            <p>
              在原站查看黄金与标普 500
              的长期对比。核对时请留意比率方向、股息和基准日期。
            </p>
            <a href={sp} target="_blank" rel="noreferrer">
              打开外部图表 <ArrowUpRight size={16} />
            </a>
          </div>
        </article>
      </div>
    </section>
  );
}

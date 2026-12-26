"use client";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Calendar,
  Check,
  ChevronDown,
  Coins,
  Compass,
  FileText,
  GitCompareArrows,
  Globe2,
  Landmark,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import type { Overview } from "../server/router";
import { themes, themeIds, type ThemeId } from "../lib/themes";
import Chart from "./Chart";

const navGroups = [
  {
    label: "市场与周期",
    items: [
      { id: "cycles", name: "资产大周期", icon: Compass, active: true },
      { id: "overview", name: "全球总览", icon: Globe2, active: false },
    ],
  },
  {
    label: "宏观与资产",
    items: [
      { id: "macro", name: "增长与通胀", icon: Activity, active: false },
      { id: "rates", name: "利率与信用", icon: Landmark, active: false },
      { id: "fx", name: "汇率与大宗", icon: Coins, active: false },
    ],
  },
  {
    label: "研究工具",
    items: [
      {
        id: "compare",
        name: "多序列对比",
        icon: GitCompareArrows,
        active: false,
      },
      { id: "calendar", name: "经济日历", icon: Calendar, active: false },
      { id: "notes", name: "研究笔记", icon: FileText, active: false },
    ],
  },
] as const;

export default function Desk({
  data,
  selected,
}: {
  data: Overview;
  selected?: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [maximized, setMaximized] = useState<"dow" | "sp" | null>(null);
  const [theme, setTheme] = useState<ThemeId>("light");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const saved =
      document.documentElement.dataset.theme ??
      window.localStorage.getItem("midas-theme");
    if (saved && themeIds.has(saved)) {
      setTheme(saved as ThemeId);
    }
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);
  function selectTheme(next: ThemeId) {
    setTheme(next);
    setMenuOpen(false);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem("midas-theme", next);
    } catch {
      /* 忽略无痕模式存储限制 */
    }
  }
  const activeTheme = themes.find((t) => t.id === theme) ?? themes[0];
  useEffect(() => {
    if (!maximized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) {
        setMaximized(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [maximized]);
  const imported = data.sources.filter(
    (s) =>
      s.provider === "local_csv" && s.last_updated_at && s.frequency === "D",
  );
  const delayed = data.failed.length > 0;
  return (
    <div className="shell">
      <header>
        <div className="topbar row">
          <div className="brand-group">
            <div className="brand">
              <svg viewBox="0 0 40 32" width="34" height="32" aria-hidden>
                <path
                  fill="#be8731"
                  d="M0 28 10 4h6l-5 12-5 12zm10 0L20 4h6L16 28zm10 0L30 4h5l5 24h-7l-2.5-13L26 28z"
                />
              </svg>
              <span>MIDAS</span>
            </div>
            <span className="brandtext">金融工作台</span>
          </div>
          <span className="grow" />
          <div className="theme-menu" ref={menuRef}>
            <button
              type="button"
              className="theme-trigger"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="显示模式"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <Palette />
              <span>{activeTheme.name}</span>
              <ChevronDown className={menuOpen ? "open" : ""} />
            </button>
            {menuOpen && (
              <div className="theme-popover" role="menu" aria-label="显示模式">
                {themes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={theme === t.id}
                    className={
                      "theme-option" + (theme === t.id ? " active" : "")
                    }
                    onClick={() => selectTheme(t.id)}
                  >
                    <span className="theme-swatches" aria-hidden>
                      {t.swatch.map((c, idx) => (
                        <span key={idx} style={{ background: c }} />
                      ))}
                    </span>
                    <span className="theme-meta">
                      <strong>{t.name}</strong>
                      <small>{t.desc}</small>
                    </span>
                    {theme === t.id && <Check className="theme-check" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>
      <div className={"workspace" + (collapsed ? " rail-collapsed" : "")}>
        <aside className="sidebar" aria-label="功能模块">
          <div className="sidebar-head">
            <span className="sidebar-title">模块导航</span>
            <button
              className="collapse-btn"
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? "展开导航栏" : "收起导航栏"}
              aria-label={collapsed ? "展开导航栏" : "收起导航栏"}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
          </div>
          <nav className="sidebar-nav">
            {navGroups.map((group) => (
              <div className="nav-group" key={group.label}>
                <div className="nav-group-label">{group.label}</div>
                {group.items.map(({ id, name, icon: Icon, active }) => (
                  <button
                    key={id}
                    type="button"
                    className={"nav-item" + (active ? " active" : "")}
                    aria-current={active ? "page" : undefined}
                    disabled={!active}
                    title={active ? name : name + "（规划中）"}
                  >
                    <Icon />
                    <span className="nav-name">{name}</span>
                    {!active && <span className="nav-soon">规划中</span>}
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </aside>
        <main className={"content" + (maximized ? " has-maximized" : "")}>
          <div className="content-inner">
            {!maximized && (
              <div className="heading row">
                <h1>股市 / 黄金比率</h1>
              </div>
            )}
            {delayed && (
              <p className="notice" role="alert">
                数据更新延迟 · {data.failed.join("、")}{" "}
                尚未成功采集。仍显示本地已有观测。
              </p>
            )}
            {!maximized && imported.length > 0 && (
              <label className="csv-picker">
                历史来源{" "}
                <select
                  value={selected ?? ""}
                  onChange={(e) =>
                    (window.location.search = e.target.value
                      ? "?csv=" + encodeURIComponent(e.target.value)
                      : "")
                  }
                >
                  <option value="">公开序列</option>
                  {imported.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.asset} / {s.frequency}
                    </option>
                  ))}
                </select>{" "}
                使用同日原始报价
              </label>
            )}
            {maximized !== "sp" && (
              <Chart
                series={data.dowGold}
                dow={true}
                theme={theme}
                maximized={maximized === "dow"}
                onToggleMaximize={() =>
                  setMaximized(maximized === "dow" ? null : "dow")
                }
              />
            )}
            {maximized !== "dow" && (
              <Chart
                series={data.sp500Gold}
                dow={false}
                theme={theme}
                maximized={maximized === "sp"}
                onToggleMaximize={() =>
                  setMaximized(maximized === "sp" ? null : "sp")
                }
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

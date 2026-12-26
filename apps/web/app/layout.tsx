import "./style.css";
export const metadata = {
  title: "股市 / 黄金 · Midas 金融工作台",
  description: "道琼斯与标普 500 的黄金计价历史",
};
const initTheme = `try{var t=localStorage.getItem("midas-theme");if(t==="light"||t==="dark"||t==="paper"||t==="amber"||t==="mono")document.documentElement.dataset.theme=t;}catch{}`;
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initTheme }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

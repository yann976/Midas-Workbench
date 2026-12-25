import "./style.css";
export const metadata = {
  title: "股市 / 黄金 · Midas 金融工作台",
  description: "道琼斯与标普 500 的黄金计价历史",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

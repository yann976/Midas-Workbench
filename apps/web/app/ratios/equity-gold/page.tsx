import { queries } from "../../../server/router";
import Desk from "../../../components/Desk";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ csv?: string }>;
}) {
  const { csv } = await searchParams;
  return <Desk data={await queries.ratios.equityGold(csv)} selected={csv} />;
}

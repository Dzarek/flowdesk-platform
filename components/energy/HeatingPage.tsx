import EnergyDeviceDashboard from "./EnergyDeviceDashboard";
import { getEnergyDeviceDashboard } from "@/app/(app)/energia/actions";

export default async function HeatingPage() {
  const data = await getEnergyDeviceDashboard("HEATING");

  return <EnergyDeviceDashboard category="HEATING" data={data} />;
}

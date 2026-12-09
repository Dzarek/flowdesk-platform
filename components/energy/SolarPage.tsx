import EnergyDeviceDashboard from "./EnergyDeviceDashboard";
import { getEnergyDeviceDashboard } from "@/app/(app)/energia/actions";

export default async function SolarPage() {
  const data = await getEnergyDeviceDashboard("SOLAR");

  return <EnergyDeviceDashboard category="SOLAR" data={data} />;
}

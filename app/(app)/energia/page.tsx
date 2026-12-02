import EnergyPageContent from "@/components/energy/EnergyPageContent";
import { getEnergyData } from "./actions";

export default async function EnergiaPage() {
  const energyData = await getEnergyData();

  return <EnergyPageContent initialData={energyData} />;
}

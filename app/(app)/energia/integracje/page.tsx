import EnergyIntegrations from "@/components/energy/EnergyIntegrations";

export default function IntegracjePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#19483D]">Integracje</h1>
        <p className="mt-1 text-sm text-[#718078]">
          Zarządzaj połączeniem Home Assistant i urządzeniami energetycznymi.
        </p>
      </div>

      <EnergyIntegrations />
    </div>
  );
}

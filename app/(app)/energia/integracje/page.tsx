import EnergyIntegrations from "@/components/energy/EnergyIntegrations";

export default function IntegracjePage() {
  return (
    <div className="space-y-6 px-2 py-5 xl:px-0 xl:py-0">
      <div className="text-center xl:text-left">
        <h1 className="text-2xl font-bold text-[#19483D]">Integracje</h1>
        <p className="mt-1 text-sm text-[#718078]">
          Zarządzaj połączeniem Home Assistant <br className="xl:hidden" /> i
          urządzeniami energetycznymi.
        </p>
      </div>

      <EnergyIntegrations />
    </div>
  );
}

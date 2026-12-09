"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MdOutlineElectricBolt,
  MdOutlineSolarPower,
  MdThermostat,
  MdCloudSync,
} from "react-icons/md";

const tabs = [
  {
    label: "Liczniki",
    href: "/energia/liczniki/",
    icon: MdOutlineElectricBolt,
  },
  {
    label: "Fotowoltaika",
    href: "/energia/fotowoltaika/",
    icon: MdOutlineSolarPower,
  },
  {
    label: "Ogrzewanie",
    href: "/energia/ogrzewanie/",
    icon: MdThermostat,
  },
  {
    label: "Integracje",
    href: "/energia/integracje/",
    icon: MdCloudSync,
  },
];

export default function EnergyNavigation() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-wrap xl:mt-10 justify-center xl:justify-start items-center gap-5 overflow-x-auto  pb-3">
      {tabs.map(({ label, href, icon: Icon }) => {
        const active = pathname === href;

        return (
          <Link
            key={href}
            href={href}
            className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
              active
                ? "bg-[var(--greenText)] text-white shadow-sm"
                : "bg-[#FEFEFA] text-[#718078] hover:bg-[#E2F0EB] hover:text-[#19483D]"
            }`}
          >
            <Icon size={20} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

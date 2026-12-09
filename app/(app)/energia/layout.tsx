import type { ReactNode } from "react";
import EnergyNavigation from "@/components/energy/EnergyNavigation";
import { MdOutlineSolarPower } from "react-icons/md";
import Image from "next/image";

export default function EnergiaLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6 pb-8">
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#F5F6EE] p-6 sm:px-8 lg:px-10">
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-[#E2EBD9]/60 -z-10" />
        <div className="pointer-events-none absolute -bottom-24 right-36 h-48 w-48 rounded-full bg-[#E2F0EB]/60 -z-10" />
        <div className="z-10 flex flex-col xl:grid items-center gap-2 px-2 xl:px-5 lg:min-h-[250px] lg:grid-cols-[1.5fr_1fr]">
          <div className="">
            <div className="mb-10 flex items-center ml-2 xl:ml-0 gap-2 text-sm font-semibold text-[var(--greenTextLight)]">
              <MdOutlineSolarPower size={20} />
              <span>Inteligentny dom</span>
            </div>
            <h1 className="text-2xl uppercase text-center xl:text-left font-bold xl:font-extrabold tracking-tight text-[var(--greenText)] sm:text-4xl">
              Energia i media
            </h1>
            <p className="mt-4 text-center xl:text-left max-w-xl mx-auto xl:mx-0 text-base leading-7 text-[#647069]">
              Kontroluj ogrzewanie, produkcję energii i zużycie mediów.
              Wszystkie najważniejsze informacje o Twoim domu w jednym miejscu.
            </p>
            <Image
              src="/images/energyHeader.svg"
              alt="Energia i instalacje domowe"
              width={400}
              height={400}
              priority
              className="h-full w-4/5 my-10 mx-auto object-contain lg:hidden"
            />
            <EnergyNavigation />
          </div>
          <div className="relative xl:h-[80%] hidden lg:block ml-auto mr-10">
            <Image
              src="/images/energyHeader.svg"
              alt="Energia i instalacje domowe"
              width={400}
              height={400}
              priority
              className="h-full w-full xl:w-full mx-auto object-contain"
            />
          </div>
        </div>
      </section>

      {children}
    </div>
  );
}

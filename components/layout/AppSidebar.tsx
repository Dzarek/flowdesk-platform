"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { FaDatabase, FaWindowClose } from "react-icons/fa";
import { MdLogout, MdSettings } from "react-icons/md";

import NavMain from "./NavMain";
import LogoNav from "./LogoNav";
import { RiSettings4Fill } from "react-icons/ri";

type UserRole = "USER" | "ADMIN";

type AppSidebarProps = {
  role: UserRole;

  user: {
    name: string;
    role: UserRole;
  };

  isMobileOpen: boolean;
  onMobileClose: () => void;
};

export default function AppSidebar({
  role,
  user,
  isMobileOpen,
  onMobileClose,
}: AppSidebarProps) {
  const pathname = usePathname();

  const handleLogout = async () => {
    await signOut({
      callbackUrl: "/",
    });
  };

  const handleNavigation = () => {
    onMobileClose();
  };

  return (
    <>
      {/* Mobile overlay */}

      {isMobileOpen && (
        <button
          type="button"
          aria-label="Zamknij menu"
          onClick={onMobileClose}
          className="fixed inset-0  lg:hidden"
        />
      )}

      {/* Sidebar */}

      <aside
        className={`
    fixed left-0 top-0 z-30
     h-screen w-screen 
    bg-[#0c1311] lg:bg-[var(--greenBg)]  text-slate-100
    transition-transform duration-300
    
    lg:w-[260px]
    lg:translate-x-0
    ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
  `}
      >
        <video
          autoPlay
          muted
          loop
          playsInline
          className="fixed -z-1 inset-0 h-screen w-screen object-cover opacity-[1] lg:hidden"
        >
          <source src="/videos/videoBg6.webm" type="video/webm" />
        </video>
        {/* Mobile header */}
        <div className="z-1 bg-[#0c1311]/90 w-full h-full pl-4 pr-4 xl:pr-0 py-6 flex flex-col overflow-y-auto sidebar-scroll">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link
              href="/dashboard"
              onClick={handleNavigation}
              className="flex items-center gap-3"
            >
              <LogoNav />
            </Link>

            <button
              type="button"
              onClick={onMobileClose}
              aria-label="Zamknij menu"
              className="
              flex items-center justify-center
              rounded-xl text-[#eae3d0]
            "
            >
              <FaWindowClose size={26} />
            </button>
          </div>

          {/* Desktop logo */}

          <Link
            href="/dashboard"
            onClick={handleNavigation}
            className="mb-4 hidden items-center gap-3 px-2 lg:flex"
          >
            <LogoNav />
          </Link>

          {/* Navigation */}
          <div className="flex flex-1 flex-col justify-between lg:justify-start lg:h-[200px]">
            <NavMain handleNavigation={handleNavigation} />
            {/* Administracja */}
            <div className="">
              <Link
                href="/ustawienia"
                className={`hidden lg:flex items-center gap-4 font-semibold p-4 py-2.5 hover:bg-[#111] hover:text-white duration-300 rounded-lg ${pathname === "/ustawienia" ? "bg-[#5b755b] text-white" : "bg-zinc-200 text-[#31513a]"} `}
              >
                <RiSettings4Fill />
                <span className="text-sm"> Ustawienia</span>
              </Link>
              {role === "ADMIN" && (
                <Link
                  href="/admin"
                  onClick={handleNavigation}
                  className={`flex mt-2 items-center font-semibold gap-4 p-4 py-2.5 hover:bg-[#111] hover:text-white duration-300 rounded-lg ${pathname === "/admin" ? "bg-[#5b755b] text-white" : "bg-zinc-200 text-[#31513a]"} `}
                >
                  <FaDatabase />
                  <span className="text-sm">Panel Admina</span>
                </Link>
              )}
              {/* Mobile user */}

              <div className="flex flex-col items-start w-full justify-start mb-6 rounded-2xl border border-white/10 bg-white/5 p-3 lg:hidden mt-10 gap-2">
                <Link
                  href="/konto"
                  onClick={handleNavigation}
                  className="flex items-center gap-2"
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-white">
                    <MdSettings size={18} />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zinc-200">
                      {user.name} - Edytuj Profil
                    </p>
                  </div>
                </Link>
                <div className="h-[2px] w-full bg-zinc-600"></div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="
               flex items-center justify-start gap-2
              rounded-xl 
              text-sm font-semibold text-red-200
              transition hover:bg-red-500/10 
            "
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-900/30 text-white">
                    <MdLogout size={18} />
                  </div>
                  Wyloguj się
                </button>
              </div>
              {/* Bottom */}

              <div className="border-t border-white/10 pt-3 mt-5">
                <p className="mt-4 text-center text-sm italic font-semibold text-[#667666]">
                  Jedna przestrzeń - Cała rodzina
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

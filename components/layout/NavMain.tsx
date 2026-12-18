import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavigationItem } from "@/types/navigation";
import { RiDashboardHorizontalFill, RiSettings4Fill } from "react-icons/ri";
import {
  MdFamilyRestroom,
  MdOutlineContactPhone,
  MdOutlineSolarPower,
  MdSecurity,
} from "react-icons/md";
import { FaCalendarAlt, FaTasks, FaShoppingCart } from "react-icons/fa";
import { ImTable } from "react-icons/im";
import { FaEarthAmericas } from "react-icons/fa6";

const mainNavigation: NavigationItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: RiDashboardHorizontalFill,
  },
  {
    title: "Rodzina",
    href: "/rodzina",
    icon: MdFamilyRestroom,
  },
  {
    title: "Kalendarz",
    href: "/kalendarz",
    icon: FaCalendarAlt,
  },
  {
    title: "Zadania",
    href: "/zadania",
    icon: FaTasks,
  },
  {
    title: "Zakupy",
    href: "/zakupy",
    icon: FaShoppingCart,
  },
  {
    title: "Harmonogram",
    href: "/harmonogram",
    icon: ImTable,
  },
  {
    title: "Kontakty",
    href: "/kontakty",
    icon: MdOutlineContactPhone,
  },
  {
    title: "Bezpieczeństwo",
    href: "/bezpieczenstwo",
    icon: MdSecurity,
  },
  {
    title: "Energia",
    href: "/energia/liczniki",
    icon: MdOutlineSolarPower,
  },
  {
    title: "Podróże",
    href: "/podroze",
    icon: FaEarthAmericas,
  },
  // {
  //   title: "Ustawienia",
  //   href: "/ustawienia",
  //   icon: RiSettings4Fill,
  // },
];

const NavMain = ({ handleNavigation }: { handleNavigation: () => void }) => {
  const pathname = usePathname();
  return (
    <ul className="lg:flex-1 lg:overflow-y-auto lg:pr-3 flex flex-wrap lg:flex-nowrap justify-center lg:justify-start lg:flex-col gap-3 lg:gap-1 min-[1600px]:gap-2  mt-3 mb-5 lg:mb-20 text-zinc-100 tracking-wider">
      {mainNavigation.map((item) => {
        const isActive =
          pathname === item.href + "/" ||
          (item.href === "/energia" && pathname.startsWith("/energia/"));

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={handleNavigation}
            className={`flex items-center w-[30%] h-[70px] min-[400px]:h-[100px] m lg:w-auto lg:h-auto shrink-0 text-center lg:text-left flex-col justify-center lg:justify-start lg:flex-row gap-2 min-[400px]:gap-4 lg:gap-4 p-4 py-2.5 hover:bg-[#31513a]/40 duration-300 rounded-lg ${
              isActive ? "bg-[#4a604a]" : "bg-[#31513a]/10"
            }`}
          >
            <item.icon className="min-[400px]:text-2xl lg:text-sm" />
            <span className="text-[10px] min-[400px]:text-xs lg:text-sm">
              {item.title}
            </span>
          </Link>
        );
      })}
      <Link
        key="/ustawienia"
        href="/ustawienia"
        onClick={handleNavigation}
        className={`flex lg:hidden items-center w-[30%] h-[70px] min-[400px]:h-[100px] m lg:w-auto lg:h-auto shrink-0 text-center lg:text-left flex-col justify-center lg:justify-start lg:flex-row gap-2 min-[400px]:gap-4 lg:gap-4 p-4 py-2.5 hover:bg-[#31513a]/40 duration-300 rounded-lg ${
          pathname === "/ustawienia/" ? "bg-[#4a604a]" : "bg-[#31513a]/10"
        }`}
      >
        <RiSettings4Fill className="min-[400px]:text-2xl lg:text-sm" />
        <span className="text-[10px] min-[400px]:text-xs lg:text-sm">
          Ustawienia
        </span>
      </Link>
    </ul>
  );
};

export default NavMain;

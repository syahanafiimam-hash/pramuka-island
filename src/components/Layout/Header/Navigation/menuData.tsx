import { HeaderItem } from "@/types/menu";

export const headerData: HeaderItem[] = [
  { label: "Homepage", href: "/" },
  { label: "Historical", href: "/historical" },
  { label: "Data", href: "/data" },
  {
    label: "Map",
    href: "/map",
    submenu: [
      { label: "2D Map", href: "/map" },
      { label: "3D Point Cloud", href: "/map/map3d" },
    ],
  },
  { label: "Overview", href: "/overview" },
  { label: "Documentation", href: "/documentation" },
];  
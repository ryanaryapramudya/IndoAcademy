"use client";
import { usePathname } from "next/navigation";
import PublicNavbar from "@/components/PublicNavbar";

export default function PublicNavWrapper() {
  const pathname = usePathname();
  if (pathname === "/") return <PublicNavbar variant="landing" />;
  if (pathname === "/kelas-terbuka") return <PublicNavbar variant="page" active="kelas" />;
  return null;
}

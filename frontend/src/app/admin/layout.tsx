import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Admin Workspace — Media4Sport.com",
  description: "Trung tâm quản trị sự kiện, album, đơn hàng, doanh thu và tải ảnh đa nguồn.",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}

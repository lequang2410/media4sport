import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f4f7fa] px-4 text-center">
      <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-brand-navy">
          <SearchX className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-brand-navy">Không tìm thấy trang (404)</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          Liên kết bạn truy cập có thể đã thay đổi hoặc sự kiện không còn khả dụng.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-blue"
        >
          <ArrowLeft className="h-4 w-4" /> Quay về trang chủ Media4Sport
        </Link>
      </div>
    </main>
  );
}

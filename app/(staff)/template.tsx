import type { ReactNode } from "react";

// Dicipta semula setiap navigasi: kandungan halaman muncul dengan pudar ringkas (200ms).
// Dimatikan bila pengguna pilih kurangkan gerakan.
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-in duration-200 fade-in motion-reduce:animate-none">{children}</div>;
}

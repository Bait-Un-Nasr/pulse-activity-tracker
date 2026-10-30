import { headers } from "next/headers";

import { getSessionUser } from "@/src/lib/session";
import { AdminHeader } from "./_components/admin-header";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser(await headers());

  return (
    <div className="min-h-dvh bg-canvas p-3 sm:p-5 md:p-6">
      <div className="mx-auto max-w-[1400px]">
        <AdminHeader user={user} />
        <main>{children}</main>
      </div>
    </div>
  );
}

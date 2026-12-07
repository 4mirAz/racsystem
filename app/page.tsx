import { redirect } from "next/navigation";

import { homePathFor } from "@/lib/navigation";
import { requireUser } from "@/lib/session";

// FR1.5: Staff ke /calendar, Admin ke /reports (PRD v2.6).
export default async function RootPage() {
  const user = await requireUser();
  redirect(homePathFor(user.role));
}

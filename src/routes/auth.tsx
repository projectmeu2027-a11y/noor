import { createFileRoute, redirect } from "@tanstack/react-router";

import { safeInternalPath } from "@/lib/child-auth";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => {
    const redirectPath = safeInternalPath(search["redirect"]);
    return redirectPath ? { redirect: redirectPath } : {};
  },
  beforeLoad: ({ search }) => {
    const target = safeInternalPath(search.redirect);
    throw redirect({
      to: "/login",
      search: {
        role: target === "/parent" || target === "/admin" ? "parent" : "child",
        ...(target ? { redirect: target } : {}),
      },
    });
  },
});

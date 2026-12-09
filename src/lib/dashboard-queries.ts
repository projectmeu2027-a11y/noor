import { queryOptions } from "@tanstack/react-query";

import { getAdminAccess, getChildDashboard, getParentDashboard } from "./noor.functions";

export const childDashboardQueryOptions = queryOptions({
  queryKey: ["child-dashboard"],
  queryFn: () => getChildDashboard(),
});

export const parentDashboardQueryOptions = queryOptions({
  queryKey: ["parent-dashboard"],
  queryFn: () => getParentDashboard(),
});

export const adminAccessQueryOptions = queryOptions({
  queryKey: ["admin-access"],
  queryFn: () => getAdminAccess(),
});

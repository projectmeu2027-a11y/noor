import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { render } from "@testing-library/react";

import { routeTree } from "@/routeTree.gen";

// The root head loads the web fonts from a remote stylesheet, and React waits for
// that stylesheet before it finishes rendering — which jsdom never does. Dropping the
// head links keeps the real pages with their AppShell header and footer, and lets the
// router finish loading.
const testTree = routeTree.update({ head: () => ({ meta: [] }) });

/** Renders the real app at a path, through the same router the browser uses. */
export function renderAt(path: string) {
  const router = createRouter({
    routeTree: testTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient: new QueryClient() },
    defaultPreload: false,
  });

  return render(<RouterProvider router={router} />);
}

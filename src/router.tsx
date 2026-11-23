import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient, initialClientOnly: false },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  router.update({
    context: router.options.context,
    dehydrate: () => ({ initialClientOnly: router.state.matches.some(match => match.ssr === false) }),
    hydrate: data => {
      router.options.context.initialClientOnly = data['initialClientOnly'] === true;
    },
  });

  return router;
};

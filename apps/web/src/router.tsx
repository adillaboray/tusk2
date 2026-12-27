import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppFooter } from "./components/app-footer";
import { AppHeader } from "./components/app-header";
import { FirstSyncSplash } from "./components/first-sync-splash";
import { TaskCreateHost } from "./components/tasks/task-create-host";
import { AuthPage } from "./pages/auth";
import { OrganizePage } from "./pages/organize";
import { TasksPage } from "./pages/tasks";
import { loadSession, subscribeSession, type StoredUser } from "./lib/auth-store";

function RootLayout() {
  const [user, setUser] = useState<StoredUser | null>(null);

  useEffect(() => {
    const refresh = () => {
      void loadSession().then((s) => setUser(s.user));
    };
    refresh();
    return subscribeSession(refresh);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader user={user} />
      <main className="relative mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-8">
        <FirstSyncSplash />
        <Outlet />
      </main>
      <AppFooter />
      <TaskCreateHost />
    </div>
  );
}

const rootRoute = createRootRoute({
  component: RootLayout,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: TasksPage,
});

const organizeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/organize",
  component: OrganizePage,
});

const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/auth",
  component: AuthPage,
});

const routeTree = rootRoute.addChildren([indexRoute, organizeRoute, authRoute]);

export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

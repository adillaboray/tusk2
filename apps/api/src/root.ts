import { authRouter } from "./routers/auth";
import { blobsRouter } from "./routers/blobs";
import { syncRouter } from "./routers/sync";
import { tasksRouter } from "./routers/tasks";
import { router } from "./trpc";

export const appRouter = router({
  auth: authRouter,
  tasks: tasksRouter,
  sync: syncRouter,
  blobs: blobsRouter,
});

export type AppRouter = typeof appRouter;

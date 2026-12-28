// Run only as the child process of the two-phone test. The app and database
// have no test-mode switches. Pin only the child's clock, never the host's.
import { mock } from "node:test";
mock.timers.enable({ apis: ["Date"], now: new Date(process.argv[2]) });
await import("../apps/api/migrate.ts");
await import("../apps/api/server.ts");

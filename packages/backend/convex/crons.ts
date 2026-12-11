import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Keep stored Pro entitlements re-verified against Clerk Billing so a lapsed
// subscription is relocked even if the learner never opens the app again.
crons.interval(
  "refresh stale pro entitlements",
  { hours: 1 },
  internal.entitlementsNode.refreshStaleProEntitlements,
  {}
);

export default crons;

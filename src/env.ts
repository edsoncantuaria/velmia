/** Demo só liga com SEED_DEMO=1; em produção exige ALLOW_DEMO_IN_PRODUCTION=1 de propósito. */
export function shouldSeedDemo(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.SEED_DEMO !== "1") return false;
  return env.NODE_ENV !== "production" || env.ALLOW_DEMO_IN_PRODUCTION === "1";
}

/** Seed manual (`npm run seed`) também não roda em produção sem liberação explícita. */
export const demoBlockedInProduction = (env: NodeJS.ProcessEnv = process.env): boolean =>
  env.NODE_ENV === "production" && env.ALLOW_DEMO_IN_PRODUCTION !== "1";

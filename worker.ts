// @ts-ignore `.open-next/worker.js` is generated at build time
import { default as handler } from "./.open-next/worker.js";

export default {
  fetch: handler.fetch,

  // Cron trigger: call our own retry route with the shared secret.
  async scheduled(_controller, env, ctx) {
    const res = await handler.fetch(
      new Request(`${env.SITE_URL}/api/cron/alerts`, { method: "POST", headers: { authorization: `Bearer ${env.CRON_SECRET}` } }),
      env,
      ctx,
    );
    if (!res.ok) console.error("alerts: cron", res.status);
  },
} satisfies ExportedHandler<CloudflareEnv>;

// The NEXT_CACHE_DO_QUEUE binding needs this class exported from the main module.
// @ts-ignore `.open-next/worker.js` is generated at build time
export { DOQueueHandler } from "./.open-next/worker.js";

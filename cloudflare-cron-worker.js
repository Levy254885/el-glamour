// Paste into a NEW Cloudflare Worker (Workers & Pages -> Create -> Worker -> Edit code).
// Then: Settings -> Variables and Secrets: add SITE_URL (https://your-site) and CRON_SECRET (same value as your site's CRON_SECRET).
// Settings -> Triggers -> Cron Triggers: add "0 3 * * *" (daily).  Replaces vercel.json cron, which Cloudflare does not read.
export default {
  async scheduled(event, env, ctx) {
    const res = await fetch(`${env.SITE_URL}/api/cron/release-reservations`, { headers: { Authorization: `Bearer ${env.CRON_SECRET}` } });
    console.log("daily cleanup:", res.status, await res.text());
  },
};

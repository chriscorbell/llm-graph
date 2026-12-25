// Rebuilds the site on a schedule by calling its Cloudflare Pages deploy hook.
// GitHub's scheduled workflows can run many hours late, so this does the regular refresh.
export default {
  async scheduled(_event, env) {
    const res = await fetch(env.DEPLOY_HOOK, { method: "POST" });
    // Throwing marks the run as failed in the Worker's cron history.
    if (!res.ok) throw new Error(`Deploy hook returned ${res.status}`);
    console.log("Triggered a build");
  },
};

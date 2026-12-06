const cron = require('node-cron');
const { syncEvents } = require("./syncEvents");
const { settleMarkets } = require("./settleMarkets");

// syncEvents is run at startup, then every five minutes
function startJobs() {
  async function runSync() {
    try {
      await syncEvents();
      await settleMarkets(); // run directly after syncEvents
    } catch (error) {
      console.error("Sync or settlement failed:", error);
    }
  }

  runSync();

  cron.schedule(
    process.env.ESPN_SYNC_CRON || "*/5 * * * *",
    runSync,
    { noOverlap: true }
  );
}

module.exports = { startJobs };
// this job will run after syncEvents() and check the events DB to determine if a game is final,
// where it will then settle the markets
async function settleMarkets() {
    const { getMarketsReadyForSettlement } = require("../services/events");

    const markets = await getMarketsReadyForSettlement();

    console.log(`Found ${markets.length} markets awaiting settlement`)

    for (const market of markets) {
        console.log("Settlement candidate:", market);
    }
}

module.exports = { settleMarkets };
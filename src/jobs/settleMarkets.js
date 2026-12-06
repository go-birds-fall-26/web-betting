// this job will run after syncEvents() and check the events DB to determine if a game is final,
// where it will then settle the markets
async function settleMarkets() {
    const { getMarketsReadyForSettlement } = require("../services/events");
    const {
        getMarketOutcome,
        saveMarketOutcome,
        markMarketSettled
    } = require("../services/settlement");

    const { payOutMarket } = require("../services/payouts");

    const markets = await getMarketsReadyForSettlement();

    console.log(`Found ${markets.length} markets awaiting settlement`)

    for (const market of markets) {
        try {
            const outcome = getMarketOutcome(market);

            if (outcome === null) {
                console.log(`Market ${market.market_id} is not ready to settle`);
                continue;
            }

            const savedOutcome = await saveMarketOutcome(
                market.market_id,
                outcome
            );

            const counts = await payOutMarket(
                market.market_id,
                savedOutcome
            );

            await markMarketSettled(market.market_id);

            console.log(
                `Settled market ${market.market_id}: ${savedOutcome}`,
                counts
            );
        } catch (error) {
            console.error(
                `Failed to settle market ${market.market_id}:`,
                error
            );
        }
}
}

module.exports = { settleMarkets };
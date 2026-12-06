const pool = require("../db/pool");
const { MarketTemplate } = require("./markets");
const { getMarketStrategy } = require("../strategies/marketStrategies");

// returns yes, no, or tie for "will the home team win?"
// expects a final game, a null winner means it is a tie
function getHomeWinResult(market) {
    if (market.winner_team_id === null) {
        return "tie";
    }

    if (market.winner_team_id === market.home_team_id) {
        return "yes";
    }

    if (market.winner_team_id === market.away_team_id) {
        return "no";
    }

    throw new Error(`Unexpected winner for market ${market.market_id}`);
}

// determines a market's outcome using its template and stored event data
// returns null when the market can't be resolved yet
function getMarketOutcome(market) {
    if (market.event_status !== "final") {
        return null;
    }

    const event = {
        status: market.event_status,
        home_team_id: market.home_team_id,
        away_team_id: market.away_team_id,
        home_score: market.home_score,
        away_score: market.away_score
    };

    const strategy = getMarketStrategy(market.template);

    strategy.validateMarket(event, market);

    if (market.template === MarketTemplate.HOME_WINS) {
        return getHomeWinResult(market);
    }

    const gameResult = {
        status: market.event_status
    };

    return strategy.determineOutcome(event, market, gameResult);
}

// closes the market, inserts an outcome if needed, and returns the stored result
async function saveMarketOutcome(marketId, outcome, client = pool) {
    
    // updates market in MARKETS to closed, and returns the affected market's ID
    const updated = await client.query(
        `UPDATE markets
         SET status = 'closed'
         WHERE id = $1 AND status IN ('open', 'closed')
         RETURNING id`,
        [marketId]
    );

    if (updated.rowCount !== 1) {
        throw new Error(`Market ${marketId} is missing or already settled`);
    }

    // inserts the market's result in markets_outcomes if an outcome doesn't already exist
    await client.query(
        `INSERT INTO markets_outcomes (market_id, result)
         VALUES ($1, $2)
         ON CONFLICT (market_id) DO NOTHING`,
        [marketId, outcome]
    );

    const saved = await client.query(
        `SELECT result
         FROM markets_outcomes
         WHERE market_id = $1`,
        [marketId]
    );

    return saved.rows[0].result;
}

// marks the market settled only when no open bets remain.
async function markMarketSettled(marketId, client = pool) {
    const updated = await client.query(
        `UPDATE markets
         SET status = 'settled'
         WHERE id = $1
           AND status IN ('closed', 'settled')
           AND NOT EXISTS (
               SELECT 1
               FROM bets
               WHERE market_id = $1 AND status = 'open'
           )
         RETURNING id`,
        [marketId]
    );

    if (updated.rowCount !== 1) {
        throw new Error(`Market ${marketId} could not be marked settled`);
    }
}

module.exports = { getHomeWinResult, getMarketOutcome, saveMarketOutcome, markMarketSettled };
const pool = require("../db/pool");

const MarketTemplate = Object.freeze({
  HOME_WINS: "home_wins",
  TEAM_POINTS: "team_points",
  GAME_TOTAL: "game_total",
});

const BetSide = Object.freeze({
  YES: "yes",
  NO: "no",
});

// Returns default home-win market (creates one if it doesn't exit)
async function createHomeWinMarket(eventId, client = pool) {
  return findOrCreateMarket(eventId, MarketTemplate.HOME_WINS, {}, null, client);
}

async function findOrCreateMarket(eventId, template, params, userId, client = pool) {
  const { getMarketStrategy } = require("../strategies/marketStrategies");

  if (!Number.isInteger(eventId) || eventId <= 0) {
    throw new Error("Invalid event ID");
  }

  // Look up the event in the events table
  let result = await client.query(
    `SELECT e.*, h.name AS home_name, a.name AS away_name 
        FROM events e 
        JOIN teams h on h.id = e.home_team_id 
        JOIN teams a on a.id = e.away_team_id
        WHERE e.id = $1`,
    [eventId],
  );
  if (result.rows.length === 0) {
    throw new Error(`Event ${eventId} not found`);
  }
  let event = result.rows[0];

  // Figure out what strategy to use
  let marketStrategy = getMarketStrategy(template);
  marketStrategy.validateMarket(event, { template, params });
  let question = marketStrategy.buildQuestion(event, params);

  let insertResult = await client.query(
    `INSERT INTO markets (event_id, created_by, question, template, params)
    VALUES ($1, $2, $3, $4, $5) 
    ON CONFLICT (event_id, template, params) DO NOTHING
    RETURNING *`,
    [event.id, userId, question, template, params],
  );

  // if market is already created, return the existing market instead.
  if (insertResult.rows.length === 0) {
    let existingMarket = await client.query(
      `SELECT * FROM markets
      WHERE event_id = $1 AND template = $2 AND params = $3`,
      [event.id, template, params],
    );

    return existingMarket.rows[0];
  }

  return insertResult.rows[0];
}

module.exports = { MarketTemplate, BetSide, createHomeWinMarket, findOrCreateMarket };

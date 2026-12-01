const pool = require("../db/pool");
const { buildQuestion } = require("../strategies/marketStrategies/homeWins");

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
  if (!Number.isInteger(eventId) || eventId <= 0) {
    throw new Error("Invalid event ID");
  }

  // Look up the event in the events table
  let result = await client.query(
    `SELECT e.id, h.name AS home_name, a.name AS away_name 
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
  let question = buildQuestion(event, {})

  let insertResult = await client.query(
    `INSERT INTO markets (event_id, created_by, question, template, params)
    VALUES ($1, NULL, $2, $3, $4) 
    ON CONFLICT (event_id, template, params) DO NOTHING
    RETURNING *`,
    [event.id, question, MarketTemplate.HOME_WINS, {}],
  );

  // if market is already created, return the existing market instead.
  if (insertResult.rows.length === 0) {
    let existingMarket = await client.query(
      `SELECT * FROM markets
      WHERE event_id = $1 AND template = $2 AND params = $3`,
      [event.id, MarketTemplate.HOME_WINS, {}],
    );

    return existingMarket.rows[0];
  }

  return insertResult.rows[0];
}

module.exports = { MarketTemplate, BetSide, createHomeWinMarket };

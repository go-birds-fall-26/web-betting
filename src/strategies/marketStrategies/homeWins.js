// Determine if the home team won
const AppError = require("../../errors/AppError");
const { MarketTemplate } = require("../../services/markets");

function validateMarket(event, market) {
  if (market.template !== MarketTemplate.HOME_WINS) {
    throw new AppError("Invalid market template");
  }

  if (!event.home_team_id || !event.away_team_id) {
    throw new AppError("Event must have both a home and away team");
  }
  if (event.home_team_id === event.away_team_id) {
    throw new AppError("Home and away teams cannot be the same");
  }

  if (
    !market.params ||
    typeof market.params !== "object" ||
    Array.isArray(market.params) ||
    Object.keys(market.params).length !== 0
  ) {
    throw new AppError("Invalid home-win market parameters");
  }
}

function buildQuestion(event, params) {
  return `Will the ${event.home_name} beat the ${event.away_name}?`;
}

// Returns 'yes' | 'no' | 'tie', or null if the game is not ready to settle.
function determineOutcome(event, market, gameResult) {
  if (!gameResult || gameResult.status === "not_final") {
    return null;
  }
  if (gameResult.status === "tie") {
    return "tie";
  }
  if (gameResult.status !== "final" || !gameResult.winnerTeamId) {
    return null;
  }

  return String(gameResult.winnerTeamId) === String(event.home_team_id)
    ? "yes"
    : "no";
}

module.exports = {
  validateMarket,
  buildQuestion,
  determineOutcome,
};

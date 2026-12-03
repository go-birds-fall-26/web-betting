// Determine if combined score is over threshold
const AppError = require("../../errors/AppError");
const { MarketTemplate } = require("../../services/markets");

function validateMarket(event, market) {
  if (market.template !== MarketTemplate.GAME_TOTAL) {
    throw new AppError("Invalid market template");
  }

  let params = market.params || {};
  let threshold = Number(params.threshold);

  if (!Number.isFinite(threshold) || threshold <= 0) {
    throw new AppError("Invalid game total parameters");
  }
}

function buildQuestion(event, params) {
  validateMarket(event, { template: MarketTemplate.GAME_TOTAL, params });
  return `Will the total score be over ${params.threshold} points?`;
}

// Returns 'yes' | 'no' | 'tie', or null if not ready.
function determineOutcome(event, market, gameResult) {
  if (!gameResult || gameResult.status === "not_final") {
    return null;
  }
  if (gameResult.status !== "final" && gameResult.status !== "tie") {
    return null;
  }

  let total = Number(event.home_score) + Number(event.away_score);
  let threshold = Number(market.params.threshold);

  if (!Number.isFinite(total)) {
    return null;
  }

  if (total > threshold) return "yes";
  if (total < threshold) return "no";
  return "tie";
}

module.exports = {
  validateMarket,
  buildQuestion,
  determineOutcome,
};

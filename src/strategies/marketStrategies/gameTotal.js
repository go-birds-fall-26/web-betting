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

// Will be implemented later on once game event scores are synced to db
function determineOutcome(event, market, gameResult) {}

module.exports = {
  validateMarket,
  buildQuestion,
  determineOutcome,
};

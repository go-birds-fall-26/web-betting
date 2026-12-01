// Determine if team X scored at least threshold points
const AppError = require("../../errors/AppError");
const { MarketTemplate } = require("../../services/markets");

function validateMarket(event, market) {
  if (market.template !== MarketTemplate.TEAM_POINTS) {
    throw new AppError("Invalid market template");
  }

  let params = market.params || {};
  let teamId = params.teamId != null ? String(params.teamId) : null;
  let threshold = Number(params.threshold);

  if (!teamId || !Number.isFinite(threshold) || threshold <= 0) {
    throw new AppError("Invalid team points parameters");
  }

  let validTeams = [String(event.home_team_id), String(event.away_team_id)];
  if (!validTeams.includes(teamId)) {
    throw new AppError("Team must belong to the event");
  }
}

function buildQuestion(event, params) {
  validateMarket(event, { template: MarketTemplate.TEAM_POINTS, params });
  let teamId = String(params.teamId);
  let teamName = teamId === String(event.home_team_id) ? event.home_name : event.away_name;
  return `Will the ${teamName} score over ${params.threshold} points?`;
}

// Will be implemented later on once game event scores are synced to db
function determineOutcome(event, market, gameResult) {}

module.exports = {
  validateMarket,
  buildQuestion,
  determineOutcome,
};

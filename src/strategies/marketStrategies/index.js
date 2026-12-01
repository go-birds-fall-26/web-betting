const AppError = require("../../errors/AppError");
const homeWins = require("./homeWins");
const teamPoints = require("./teamPoints")

const strategies = {
  home_wins: homeWins,
  team_points: teamPoints,
};

function getMarketStrategy(strategyName) {
  let strategy = strategies[strategyName];
  if (!strategy) {
    throw new AppError(`Unsupported market strategy name ${strategyName}`);
  }
  return strategy;
}

module.exports = { getMarketStrategy };

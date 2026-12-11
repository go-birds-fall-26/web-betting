const assert = require("node:assert/strict");
const path = require("node:path");
const { getMarketOutcome } = require("../services/settlement");
const scenarios = require("./mocks/espn/scenarios/summary.json");

for (const scenario of scenarios["over-under"]) {
  const summary = require(path.join(__dirname, "..", scenario.fixture));
  const competition = summary.header.competitions[0];
  const home = competition.competitors.find((team) => team.homeAway === "home");
  const away = competition.competitors.find((team) => team.homeAway === "away");

  const market = {
    market_id: Number(scenario.gameId),
    template: scenario.market.template,
    params: scenario.market.params,
    event_status: competition.status.type.completed ? "final" : "in_progress",
    home_team_id: home.team.id,
    away_team_id: away.team.id,
    home_score: Number(home.score),
    away_score: Number(away.score),
  };

  assert.equal(getMarketOutcome(market), scenario.expectedOutcome, scenario.description);
  console.log(`ok: ${scenario.description}`);
}
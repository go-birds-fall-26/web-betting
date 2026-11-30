// "will the home team win?"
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
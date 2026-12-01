const pool = require("../db/pool");

const TABS = [
    { id: "open", name: "Open", statuses: ["open"] },
    { id: "won", name: "Won", statuses: ["won"] },
    { id: "lost", name: "Lost", statuses: ["lost"] },
    { id: "cashed-out", name: "Cashed out", statuses: ["cashed_out"] },
    { id: "refunded", name: "Refunded", statuses: ["refunded"] },
];

async function getUserBets(userId, client = pool) {
    let result = await client.query(
        `SELECT b.id, b.status, b.side, b.quantity, b.price_cents, b.fee_cents,
                m.question, e.id AS event_id,
                h.abbreviation AS home_abbreviation, a.abbreviation AS away_abbreviation,
                COALESCE(SUM(t.amount_cents), 0) AS net_cents
         FROM bets b
         JOIN markets m ON m.id = b.market_id
         JOIN events e ON e.id = m.event_id
         JOIN teams h ON h.id = e.home_team_id
         JOIN teams a ON a.id = e.away_team_id
         LEFT JOIN wallet_transactions t ON t.bet_id = b.id
         WHERE b.user_id = $1
         GROUP BY b.id, m.question, e.id, h.abbreviation, a.abbreviation
         ORDER BY b.created_at DESC`,
        [userId]
    );

    return result.rows;
}

function toPosition(bet) {
    return {
        event: `${bet.question} (${bet.away_abbreviation} @ ${bet.home_abbreviation})`,
        gameId: bet.event_id,
        side: bet.side === "yes" ? "Yes" : "No",
        contracts: bet.quantity,
        avgPriceCents: bet.price_cents,
        totalPriceCents: bet.price_cents * bet.quantity + bet.fee_cents,
        profitCents: bet.status === "open" ? null : Number(bet.net_cents),
    };
}

function toTabs(bets) {
    return TABS.map((tab) => ({
        id: tab.id,
        name: tab.name,
        positions: bets.filter((bet) => tab.statuses.includes(bet.status)).map(toPosition),
    }));
}

function getSummary(bets) {
    let open = bets.filter((bet) => bet.status === "open");
    let settled = bets.filter((bet) => bet.status === "won" || bet.status === "lost");
    let won = settled.filter((bet) => bet.status === "won");

    return {
        inOpenBetsCents: open.reduce((sum, bet) => sum + bet.quantity * bet.price_cents + bet.fee_cents, 0),
        profitCents: settled.reduce((sum, bet) => sum + Number(bet.net_cents), 0),
        winRate: settled.length === 0 ? 0 : Math.round((won.length / settled.length) * 100),
    };
}

module.exports = { getUserBets, toTabs, getSummary };

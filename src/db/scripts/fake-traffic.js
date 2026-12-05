const pool = require("../pool");
const { buyContracts } = require("../../services/betting");
const { getYesPriceCents } = require("../../services/pricing");
const { hash } = require("../../utils/hash");

const NAMES = ["Ash", "Bob", "Cindy", "Dad", "Evelyn", "Frankenstein", "Gindy", "Hank", "Irene", "Jolinda"];
const PASSWORD = "password";
const BALANCE_CENTS = 1000000;
const HOUR = 60 * 60 * 1000;
const TIME_BETWEEN_BETS = 2 * HOUR;
const WEEK = 7 * 24 * HOUR;

async function makeUsers() {
    let passwordHash = await hash(PASSWORD);
    let ids = [];

    for (let name of NAMES) {
        let result = await pool.query(
            `INSERT INTO users (first_name, last_name, email, password_hash, balance_cents)
             VALUES ($1, 'Fake', $2, $3, $4)
             ON CONFLICT (email) DO UPDATE SET balance_cents = $4
             RETURNING id`,
            [name, `${name.toLowerCase()}@fake.com`, passwordHash, BALANCE_CENTS]
        );

        ids.push(result.rows[0].id);
    }

    return ids;
}

// get ESPN odds of the home team winning
async function getHomeChance(espnGameId) {
    try {
        let response = await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${espnGameId}`);
        let data = await response.json();
        let chance = Number(data.predictor.homeTeam.gameProjection) / 100;

        if (chance > 0 && chance < 1) {
            return chance;
        }
    } catch (error) {
        console.log(`No ESPN prediction for game ${espnGameId}, making one up`);
    }

    return 0.3 + Math.random() * 0.4;
}

async function addBets(market, userIds) {
    // start where the last script run left off or start a week ago
    let last = await pool.query(
        "SELECT MAX(created_at) AS time FROM bets WHERE market_id = $1 AND user_id = ANY($2)",
        [market.id, userIds]
    );

    let now = Date.now();
    let start = last.rows[0].time ? last.rows[0].time.getTime() : now - WEEK;
    let count = Math.floor((now - start) / TIME_BETWEEN_BETS);

    if (count === 0) {
        return 0;
    }

    await pool.query(
        "UPDATE markets SET created_at = LEAST(created_at, $2) WHERE id = $1", 
        [market.id, new Date(start)]
    );

    let ESPNHomeChance = await getHomeChance(market.espn_game_id);
    let yesCount = market.yes_count;
    let noCount = market.no_count;

    for (let i = 1; i <= count; i++) {
        // make random user (mostly) buy the side that would push the price to ESPN odds
        let isCurrentHomeChanceLow = getYesPriceCents(yesCount, noCount) < ESPNHomeChance * 100;
        let side = Math.random() < (isCurrentHomeChanceLow ? 0.75 : 0.25) ? "yes" : "no";
        let quantity = 1 + Math.floor(Math.random() * 20);
        let userId = userIds[Math.floor(Math.random() * userIds.length)];

        let bet = await buyContracts(userId, market.id, side, quantity);

        let time = new Date(start + ((now - start) * i) / count);
        await pool.query("UPDATE bets SET created_at = $2 WHERE id = $1", [bet.id, time]);
        await pool.query("UPDATE wallet_transactions SET created_at = $2 WHERE bet_id = $1", [bet.id, time]);

        if (side === "yes") {
            yesCount += quantity;
        } else {
            noCount += quantity;
        }
    }

    return count;
}

async function run() {
    try {
        let userIds = await makeUsers();

        let markets = await pool.query(
            `SELECT m.id, m.yes_count, m.no_count, e.espn_game_id
             FROM markets m
             JOIN events e ON e.id = m.event_id
             WHERE m.status = 'open' AND m.template = 'home_wins'
               AND e.status = 'scheduled' AND e.start_time > NOW()`
        );

        let total = 0;

        for (let market of markets.rows) {
            total += await addBets(market, userIds);
        }

        console.log(`Added ${total} fake bets for ${markets.rows.length} games`);
    } catch (error) {
        console.error("Fake traffic failed:", error);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

run();

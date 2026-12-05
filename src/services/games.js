const pool = require("../db/pool");
const { getUpcomingEvents, getEventById } = require("./events");
const { getYesPriceCents, getNoPriceCents } = require("./pricing");
const { formatGameTime, formatCountdown } = require("../utils/gameTime");
const { MarketTemplate } = require("./markets");

// ESPN mapping for playoff weeks
const PLAYOFF_NAMES = {
    1: "Wild Card",
    2: "Divisional Round",
    3: "Conference Championship",
    5: "Super Bowl",
};

function getWeekName(event) {
    if (event.season_type === 3) {
        return PLAYOFF_NAMES[event.week] ?? "Playoffs";
    }

    return `Week ${event.week}`;
}

// i stole this code from online but basically it picks the team color that contrasts well
function pickColor(color, alternateColor) {
    let isBright = (hex) => {
        let [red, green, blue] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
        return Math.max(red, green, blue) > 100;
    };

    let options = [color, alternateColor].filter(isBright);
    return `#${options[0] ?? "f4f1e6"}`;
}

function toTeam(event, side, chance) {
    return {
        id: event[`${side}_team_id`],
        name: `${event[`${side}_location`]} ${event[`${side}_name`]}`,
        abbreviation: event[`${side}_abbreviation`],
        logo: event[`${side}_logo`],
        color: pickColor(event[`${side}_color`], event[`${side}_alternate_color`]),
        chance,
    };
}

function getStatusLabel(event) {
    if (event.status === "in_progress") {
        return "Live";
    }

    if (event.status === "scheduled") {
        return event.start_time > Date.now() ? `Begins in ${formatCountdown(event.start_time)}` : "Starting soon";
    }

    return event.status === "final" ? "Final" : "Cancelled";
}

function toGame(event) {
    let homeChance = getYesPriceCents(event.yes_count ?? 0, event.no_count ?? 0);
    let awayChance = getNoPriceCents(event.yes_count ?? 0, event.no_count ?? 0);

    return {
        id: event.id,
        marketId: event.market_id,
        status: getStatusLabel(event),
        timeLabel: formatGameTime(event.start_time),
        away: toTeam(event, "away", awayChance),
        home: toTeam(event, "home", homeChance),
    };
}

// returns weeks in shape [{ id, name, games }]
async function getUpcomingWeeks() {
    let events = await getUpcomingEvents();
    let weeks = new Map();

    for (let event of events) {
        let id = `week-${event.season_type}-${event.week}`;

        if (!weeks.has(id)) {
            weeks.set(id, { id, name: getWeekName(event), games: [] });
        }

        weeks.get(id).games.push(toGame(event));
    }

    return [...weeks.values()];
}

async function getGame(id) {
    let event = await getEventById(id);

    return event ? toGame(event) : null;
}

// home team's chance over time, one point per bet, shape [{ time, value }]
// time is in seconds because that's what the chart wants
async function getPriceHistory(game, client = pool) {
    if (!game.marketId) {
        return [];
    }

    let market = await client.query("SELECT created_at FROM markets WHERE id = $1", [game.marketId]);

    // running total of contracts bought on each side, after every bet
    let bets = await client.query(
        `SELECT created_at,
                SUM(CASE WHEN side = 'yes' THEN quantity ELSE 0 END) OVER w AS yes_count,
                SUM(CASE WHEN side = 'no' THEN quantity ELSE 0 END) OVER w AS no_count
         FROM bets
         WHERE market_id = $1
         WINDOW w AS (ORDER BY created_at, id)
         ORDER BY created_at, id`,
        [game.marketId]
    );

    let points = [{ time: toSeconds(market.rows[0].created_at), value: getYesPriceCents(0, 0) }];

    for (let bet of bets.rows) {
        let point = {
            time: toSeconds(bet.created_at),
            value: getYesPriceCents(Number(bet.yes_count), Number(bet.no_count)),
        };
        let last = points[points.length - 1];

        // the chart can't have two points at the same time, so the newer one wins
        if (point.time === last.time) {
            last.value = point.value;
        } else {
            points.push(point);
        }
    }

    // extend the line to now so it ends at the current price
    let now = toSeconds(new Date());
    if (now > points[points.length - 1].time) {
        points.push({ time: now, value: game.home.chance });
    }

    return points;
}

function toSeconds(date) {
    return Math.floor(date.getTime() / 1000);
}

async function getGameMarkets(game, client = pool) {
    let othersResult = await client.query(
        `SELECT id, question, yes_count, no_count
         FROM markets
         WHERE event_id = $1 AND template <> $2
         ORDER BY created_at`,
        [game.id, MarketTemplate.HOME_WINS],
    );

    return {
        teams: [
            { team: game.away, question: `${game.away.name} win`, side: "no", cents: game.away.chance },
            { team: game.home, question: `${game.home.name} win`, side: "yes", cents: game.home.chance },
        ],
        others: othersResult.rows.map((market) => ({
            id: market.id,
            question: market.question,
            yes: getYesPriceCents(market.yes_count, market.no_count),
            no: getNoPriceCents(market.yes_count, market.no_count),
        })),
    };
}

module.exports = { getUpcomingWeeks, getGame, getGameMarkets, getPriceHistory };

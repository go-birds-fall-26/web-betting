const { getUpcomingEvents, getEventById } = require("./events");
const { getYesPriceCents, getNoPriceCents } = require("./pricing");
const { formatGameTime, formatCountdown } = require("../utils/gameTime");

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

function toMarket(question, yesCount = 0, noCount = 0) {
    return {
        question,
        yes: getYesPriceCents(yesCount, noCount),
        no: getNoPriceCents(yesCount, noCount),
    };
}

// win market is real, the others are fake until over/under markets exist
// both teams buy from the one win market
// the away team is its No side
function getGameMarkets(game) {
    return {
        teams: [
            { team: game.away, question: `${game.away.name} win`, side: "no", cents: game.away.chance },
            { team: game.home, question: `${game.home.name} win`, side: "yes", cents: game.home.chance },
        ],
        others: [
            toMarket(`${game.home.name} score over 24.5 points`),
            toMarket(`${game.away.name} score over 20.5 points`),
            toMarket("Total points over 44.5"),
        ],
    };
}

module.exports = { getUpcomingWeeks, getGame, getGameMarkets };

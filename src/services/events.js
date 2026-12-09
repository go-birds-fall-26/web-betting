const pool = require("../db/pool");

const EVENTS_WITH_TEAMS = `
    SELECT e.*,
           h.location AS home_location, h.name AS home_name, h.abbreviation AS home_abbreviation,
           h.logo_url AS home_logo, h.color AS home_color, h.alternate_color AS home_alternate_color,
           a.location AS away_location, a.name AS away_name, a.abbreviation AS away_abbreviation,
           a.logo_url AS away_logo, a.color AS away_color, a.alternate_color AS away_alternate_color,
           m.id AS market_id, m.yes_count, m.no_count
    FROM events e
    JOIN teams h ON h.id = e.home_team_id
    JOIN teams a ON a.id = e.away_team_id
    LEFT JOIN markets m ON m.event_id = e.id AND m.template = 'home_wins'`;

async function getUpcomingEvents(client = pool) {
    let result = await client.query(
        `${EVENTS_WITH_TEAMS}
         WHERE e.status IN ('scheduled', 'in_progress')
         ORDER BY e.season_type, e.week, e.start_time`
    );

    return result.rows;
}

async function getEventById(id, client = pool) {
    let result = await client.query(`${EVENTS_WITH_TEAMS} WHERE e.id = $1`, [id]);

    return result.rows[0];
}

// creates an event in the events DB
// if the event already exists in the DB, update it
async function upsertEvent(event, client = pool) {
    const values = [
        event.espn_game_id, event.season_type, event.week,
        event.home_team_id, event.away_team_id, event.start_time,
        event.status, event.home_score, event.away_score,
        event.winner_team_id
    ];

    const result = await client.query(
        `INSERT INTO events (
            espn_game_id, season_type, week,
            home_team_id, away_team_id, start_time,
            status, home_score, away_score, winner_team_id,
            last_synced_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
        ON CONFLICT (espn_game_id) DO UPDATE SET
            season_type = EXCLUDED.season_type,
            week = EXCLUDED.week,
            home_team_id = EXCLUDED.home_team_id,
            away_team_id = EXCLUDED.away_team_id,
            start_time = EXCLUDED.start_time,
            status = CASE WHEN events.status = 'final' THEN events.status ELSE EXCLUDED.status END,
            home_score = CASE WHEN events.status = 'final' THEN events.home_score ELSE EXCLUDED.home_score END,
            away_score = CASE WHEN events.status = 'final' THEN events.away_score ELSE EXCLUDED.away_score END,
            winner_team_id = CASE WHEN events.status = 'final' THEN events.winner_team_id ELSE EXCLUDED.winner_team_id END,
            last_synced_at = NOW()
        RETURNING *`,
        values
    );

    return result.rows[0];
}

async function setGameResult(eventId, homeScore, awayScore, client = pool) {
    let result = await client.query(
        `UPDATE events
         SET status = 'final',
             home_score = $2::int,
             away_score = $3::int,
             winner_team_id = CASE
                 WHEN $2::int > $3::int THEN home_team_id
                 WHEN $3::int > $2::int THEN away_team_id
             END
         WHERE id = $1 AND status <> 'final'
         RETURNING *`,
        [eventId, homeScore, awayScore]
    );

    return result.rows[0];
}

// finds events that are final and still need to be settled
async function getMarketsReadyForSettlement(client = pool) {
    const result = await client.query(`
        SELECT
            m.id AS market_id,
            m.status AS market_status,
            m.template,
            m.params,
            e.status AS event_status,
            e.home_team_id,
            e.away_team_id,
            e.winner_team_id,
            e.home_score,
            e.away_score
        FROM markets m
        JOIN events e ON e.id = m.event_id
        WHERE e.status = 'final'
          AND m.template IN ('home_wins', 'team_points', 'game_total')
          AND m.status IN ('open', 'closed')
    `);

    return result.rows;
}

module.exports = {
    getUpcomingEvents,
    getEventById,
    upsertEvent,
    setGameResult,
    getMarketsReadyForSettlement
};

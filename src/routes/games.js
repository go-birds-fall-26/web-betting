const router = require("express").Router();
const { getGame, getGameMarkets } = require("../services/games");

// fake chance of the home team winning until we keep real price history
const PLACEHOLDER_PRICE_HISTORY = [
    { time: "2026-11-09", value: 50 },
    { time: "2026-11-10", value: 53 },
    { time: "2026-11-11", value: 51 },
    { time: "2026-11-12", value: 58 },
    { time: "2026-11-13", value: 56 },
    { time: "2026-11-14", value: 61 },
    { time: "2026-11-15", value: 59 },
];

router.get("/:id", async (req, res) => {
    try {
        let id = Number(req.params.id);
        let game = Number.isInteger(id) ? await getGame(id) : null;

        if (!game) {
            return res.status(404).send("Game not found");
        }

        res.render("games/show", {
            title: `${game.away.abbreviation} @ ${game.home.abbreviation}`,
            game,
            markets: await getGameMarkets(game),
            lines: [
                { color: game.away.color, points: PLACEHOLDER_PRICE_HISTORY.map(point => ({ time: point.time, value: 100 - point.value })) },
                { color: game.home.color, points: PLACEHOLDER_PRICE_HISTORY },
            ],
        });
    } catch (error) {
        console.error("Failed to load game:", error);
        res.status(500).send("Could not load game");
    }
});

module.exports = router;

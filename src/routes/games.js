const router = require("express").Router();
const { getGame, getGameMarkets, getPriceHistory } = require("../services/games");
const { setGameResult } = require("../services/events");
const { settleMarkets } = require("../jobs/settleMarkets");

router.get("/:id", async (req, res) => {
    try {
        let id = Number(req.params.id);
        let game = Number.isInteger(id) ? await getGame(id) : null;

        if (!game) {
            return res.status(404).send("Game not found");
        }

        let history = await getPriceHistory(game);

        res.render("games/show", {
            title: `${game.away.abbreviation} @ ${game.home.abbreviation}`,
            game,
            markets: await getGameMarkets(game),
            lines: [
                { color: game.away.color, points: history.map(point => ({ time: point.time, value: 100 - point.value })) },
                { color: game.home.color, points: history },
            ],
        });
    } catch (error) {
        console.error("Failed to load game:", error);
        res.status(500).send("Could not load game");
    }
});

// SUPER SECRET RESOLVE PAGE FOR THE DEMO
router.get("/:id/resolve", async (req, res) => {
    try {
        let id = Number(req.params.id);
        let game = Number.isInteger(id) ? await getGame(id) : null;

        if (!game) {
            return res.status(404).send("Game not found");
        }

        res.render("games/resolve", { title: "Resolve game", game });
    } catch (error) {
        console.error("Failed to load resolve page:", error);
        res.status(500).send("Could not load page");
    }
});

router.post("/:id/resolve", async (req, res) => {
    try {
        let id = Number(req.params.id);
        let homeScore = Number(req.body.homeScore);
        let awayScore = Number(req.body.awayScore);

        if (![id, homeScore, awayScore].every(Number.isInteger) || homeScore < 0 || awayScore < 0) {
            return res.status(400).send("Bad request");
        }

        await setGameResult(id, homeScore, awayScore);
        await settleMarkets();
        res.redirect(303, `/games/${id}`);
    } catch (error) {
        console.error("Failed to resolve game:", error);
        res.status(500).send("Could not resolve game");
    }
});

module.exports = router;

const router = require("express").Router();
const testEspnRouter = require("./testEspn");

router.use("/", require("./home"));
router.use("/bets", require("./bets"));
router.use("/account", require("./account"));
router.use("/", require("./auth"));
router.use("/markets", require("./markets"));
router.use("/games", require("./games"));

if (process.env.NODE_ENV !== "production") {
  router.use("/test/espn", testEspnRouter);
}

module.exports = router;

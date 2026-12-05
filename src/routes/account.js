const router = require("express").Router();
const stripe = require("../services/stripe");

const {
  depositMoney,
  withdrawMoney,
  getUserTransactions,
  validateDepositAmount,
} = require("../services/wallet");

const AppError = require("../errors/AppError");
const { getUserInformation } = require("../services/users");
const { getAmountCents, formatAmountCents } = require("../utils/money");
const { getUserBets, toTabs, getSummary, getValueHistory } = require("../services/bets");

router.get("/", async (req, res) => {
  try {
    let userId = getUserId(req);
    let user = await getUserInformation(userId);
    let transactions = await getUserTransactions(userId);
    let bets = await getUserBets(userId);

    res.render("account", {
      title: "Account",
      user,
      transactions,
      portfolio: {
        summary: getSummary(bets),
        valueHistory: await getValueHistory(userId),
        tabs: toTabs(bets),
      },
      formatAmountCents,
      error: req.query.error,
    });
  } catch (error) {
    handleWalletError(res, error);
  }
});

router.post("/deposit", async (req, res) => {
  try {
    let userId = getUserId(req);
    let amountCents = getAmountCents(req.body.amount);
    await validateDepositAmount(userId, amountCents);

    if (process.env.STRIPE_ENABLED !== "true") {
      let balance = await depositMoney(userId, amountCents);
      return res.redirect(303, "/account");
    }
    await useStripeCheckout(userId, amountCents, req, res);
  } catch (error) {
    return handleWalletError(res, error);
  }
});

router.post("/withdraw", async (req, res) => {
  try {
    let userId = getUserId(req);
    let amountCents = getAmountCents(req.body.amount);
    let balance = await withdrawMoney(userId, amountCents);
    return res.redirect(303, "/account");
  } catch (error) {
    return handleWalletError(res, error);
  }
});

function getUserId(req) {
  // TO DO: Add some error handling
  return Number(req.session.userId);
}

function handleWalletError(res, error) {
  let message = error instanceof AppError ? error.message : "Internal server error";
  if (!(error instanceof AppError)) {
    console.error("Unexpected Wallet error:", error);
  }
  return res.redirect(303, `/account?error=${encodeURIComponent(message)}#wallet`)
}

async function useStripeCheckout(userId, amountCents, req, res) {
  let session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: "Web-Betting Test Credits",
          },
          unit_amount: amountCents,
        },
        quantity: 1,
      },
    ],

    metadata: {
      userId: String(userId),
    },

    success_url: `${process.env.APP_URL}/account?deposit=success`,
    cancel_url: `${process.env.APP_URL}/account?deposit=cancel`,
  });

  return res.redirect(303, session.url);
}

module.exports = router;

const pool = require("../db/pool");
const AppError = require("../errors/AppError");
const { processPayout, processRefund } = require("./wallet");

const ValidResults = new Set(["yes", "no", "tie", "cancelled"]);

// bet: a row from the bets table. result: 'yes', 'no', 'tie', 'cancelled'
// returns { status, amountCents, type } type: 'payout', 'refund', null
function getPayoutForBet(bet, result) {
  if (!ValidResults.has(result)) {
    throw new AppError(`Invalid result "${result}".`);
  }

  // Default values (would be in `else` case)
  let statusVal = "lost";
  let cents = 0;
  let typeVal = null;

  if (result === "cancelled") {
    statusVal = "refunded";
    cents = bet.quantity * bet.price_cents;
    typeVal = "refund";
  }
  else if (result === "tie") {
    statusVal = "won";
    cents = bet.quantity * 50;
    typeVal = "payout";
  }
  else if (result === bet.side) {
    statusVal = "won";
    cents = bet.quantity * 100;
    typeVal = "payout";
  }

  return { status: statusVal, amountCents: cents, type: typeVal };
}

async function payOutMarket(marketId, result, client) {
  if (!Number.isSafeInteger(marketId) || marketId <= 0) {
    throw new AppError("MarketId must be a positive integer");
  }
  else if (!ValidResults.has(result)) {
    throw new AppError(`Invalid result "${result}".`);
  }

  const ownClient = !client;
  if (ownClient) {
    client = await pool.connect();
  }

  try {
    if (ownClient) {
      await client.query("BEGIN");
    }

    const bets = await client.query(
      `SELECT
          id, user_id, side, quantity, price_cents
        FROM bets
        WHERE market_id = $1 AND status = 'open'
        FOR UPDATE`,
      [marketId]
    );
    const counts = { won: 0, lost: 0, refunded: 0 };

    for (const bet of bets.rows) {
      const payout = getPayoutForBet(bet, result);
      await client.query(
        `UPDATE bets
        SET status = $1,
        closed_at = NOW()
        WHERE id = $2`,
        [payout.status, bet.id]
      );

      if (payout.type === "payout") {
        await processPayout(bet.user_id, bet.id, payout.amountCents, client);
      }
      else if (payout.type === "refund") {
        await processRefund(bet.user_id, bet.id, payout.amountCents, client);
      }

      counts[payout.status]++;
    }
    
    if (ownClient) {
      await client.query("COMMIT");
    }
    return counts;
  } catch (error) {
    if (ownClient) {
      await client.query("ROLLBACK");
    }
    throw error;
  } finally {
    if (ownClient) {
      client.release();
    }
  }
}

module.exports = { payOutMarket, getPayoutForBet };

import { drawLineChart } from './chart.js';

const chartElement = document.getElementById('price-chart');

drawLineChart(chartElement, JSON.parse(chartElement.dataset.lines));

const sideButtons = document.querySelectorAll('.side');
const quantityInput = document.getElementById('quantity');

const buyButton = document.getElementById('slip-buy');
const message = document.getElementById('slip-message');

let selected = null; // current selected Yes/No button
let priceCents = 0;

function formatDollars(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function updateTotals() {
  const quantity = Number(quantityInput.value) || 0;
  const feeCents = Math.ceil((7 * quantity * priceCents * (100 - priceCents)) / 10000);

  document.getElementById('slip-fee').textContent = formatDollars(feeCents);
  document.getElementById('slip-cost').textContent = formatDollars(quantity * priceCents + feeCents);
  document.getElementById('slip-payout').textContent = formatDollars(quantity * 100);
}

function pickSide(button) {
  sideButtons.forEach(other => {
    other.setAttribute('aria-pressed', other === button);
  });

  selected = button;
  priceCents = Number(button.dataset.price);

  document.getElementById('slip-question').textContent = button.dataset.question;
  document.getElementById('slip-side').textContent = button.dataset.label;
  document.getElementById('slip-price').textContent = `${priceCents}¢`;
  document.getElementById('slip-empty').hidden = true;
  document.getElementById('slip-fields').hidden = false;

  // only the win market can be bought for now
  if (buyButton) {
    buyButton.disabled = !selected.dataset.market;
    message.textContent = selected.dataset.market ? '' : "This market isn't open yet.";
  }

  updateTotals();
}

async function buy() {
  buyButton.disabled = true;

  const response = await fetch('/markets/buy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      marketId: selected.dataset.market,
      side: selected.dataset.side,
      quantity: quantityInput.value,
    }),
  });

  if (response.ok) {
    window.location.href = '/account#portfolio';
    return;
  }

  const data = await response.json();
  message.textContent = data.error;
  buyButton.disabled = false;
}

sideButtons.forEach(button => {
  button.addEventListener('click', () => pickSide(button));
});

quantityInput.addEventListener('input', updateTotals);

document.getElementById('bet-slip').addEventListener('submit', event => {
  event.preventDefault();
  buy();
});

const gameTimeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

// formats date into format like "10/1 @ 3:00 PM" (Eastern time)
function formatGameTime(date) {
  return gameTimeFormat.format(date).replace(',', ' @');
}

// formats so we can get countdowns like "3 days", "5 hours", or "less than an hour"
function formatCountdown(date) {
  let hours = Math.floor((date - Date.now()) / (60 * 60 * 1000));

  if (hours >= 24) {
    return `${Math.floor(hours / 24)} days`;
  }

  return hours >= 1 ? `${hours} hours` : 'less than an hour';
}

module.exports = { formatGameTime, formatCountdown };

const gameDropdown = document.getElementById("game");
const teamDropdown = document.getElementById("team");
const teamField = document.getElementById("team-field");
const betTypeDropdown = document.getElementById("bet-type");
const thresholdInput = document.getElementById("threshold");
const form = document.getElementById("create-market");
const message = document.getElementById("create-message");

// Which fields each bet type needs (MARKETS.md step 6 style)
const BET_TYPES = {
  team_points: { needsTeam: true },
  game_total: { needsTeam: false },
};

function addTeamOption(name, id) {
  const option = document.createElement("option");
  option.value = id;
  option.textContent = name;
  teamDropdown.appendChild(option);
}

function updateTeamDropdown() {
  teamDropdown.options.length = 1;

  if (gameDropdown.value === "") {
    teamDropdown.disabled = true;
    return;
  }

  teamDropdown.disabled = false;
  const teamData = gameDropdown.selectedOptions[0].dataset;
  addTeamOption(teamData.awayName, teamData.awayId);
  addTeamOption(teamData.homeName, teamData.homeId);
}

function updateBetTypeFields() {
  const config = BET_TYPES[betTypeDropdown.value] || BET_TYPES.team_points;
  teamField.hidden = !config.needsTeam;
  teamDropdown.required = config.needsTeam;
  teamDropdown.disabled = !config.needsTeam || gameDropdown.value === "";
}

function buildParams() {
  const threshold = Number(thresholdInput.value);
  const template = betTypeDropdown.value;

  if (template === "team_points") {
    return { teamId: teamDropdown.value, threshold };
  }

  return { threshold };
}

async function createMarket(event) {
  event.preventDefault();
  if (!message) return;

  message.textContent = "";

  const eventId = Number(gameDropdown.value);
  const template = betTypeDropdown.value;
  const params = buildParams();

  const response = await fetch("/markets/create", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ eventId, template, params }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    message.textContent = data.error || "Could not create market.";
    return;
  }

  window.location.href = `/games/${eventId}`;
}

gameDropdown.addEventListener("change", () => {
  updateTeamDropdown();
  updateBetTypeFields();
});

betTypeDropdown.addEventListener("change", updateBetTypeFields);

if (form && message) {
  form.addEventListener("submit", createMarket);
}

updateTeamDropdown();
updateBetTypeFields();

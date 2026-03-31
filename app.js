const GRID_SIZE = 10;
const ENCOUNTER_RATE = 0.28;
const MAX_POKEMON_ID = 151;

const state = {
  map: [],
  playerPos: { x: 0, y: 0 },
  playerPokemon: null,
  enemyPokemon: null,
  inBattle: false,
  busy: false,
};

const gridEl = document.getElementById("grid");
const battleStatusEl = document.getElementById("battleStatus");
const attackBtn = document.getElementById("attackBtn");
const runBtn = document.getElementById("runBtn");
const logEl = document.getElementById("log");

const playerSpriteEl = document.getElementById("playerSprite");
const playerNameEl = document.getElementById("playerName");
const playerHpEl = document.getElementById("playerHp");

const enemySpriteEl = document.getElementById("enemySprite");
const enemyNameEl = document.getElementById("enemyName");
const enemyHpEl = document.getElementById("enemyHp");

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function createMap() {
  return Array.from({ length: GRID_SIZE }, (_, y) =>
    Array.from({ length: GRID_SIZE }, (_, x) => {
      if (x === 0 && y === 0) {
        return "path";
      }
      return Math.random() < 0.36 ? "grass" : "path";
    })
  );
}

function drawMap() {
  gridEl.innerHTML = "";
  state.map.forEach((row, y) => {
    row.forEach((cell, x) => {
      const tile = document.createElement("div");
      tile.className = `tile ${cell}`;
      tile.textContent = cell === "grass" ? "G" : ".";

      if (state.playerPos.x === x && state.playerPos.y === y) {
        tile.classList.add("player");
        tile.textContent = "P";
      }

      gridEl.appendChild(tile);
    });
  });
}

function setStatus(text) {
  battleStatusEl.textContent = text;
}

function addLog(text) {
  const li = document.createElement("li");
  li.textContent = text;
  logEl.prepend(li);
}

function updateBattleUi() {
  const hasPlayer = Boolean(state.playerPokemon);
  const hasEnemy = Boolean(state.enemyPokemon);

  playerSpriteEl.src = hasPlayer ? state.playerPokemon.sprite : "";
  playerNameEl.textContent = hasPlayer ? state.playerPokemon.name : "-";
  playerHpEl.textContent = hasPlayer ? `HP: ${state.playerPokemon.hp}` : "HP: -";

  enemySpriteEl.src = hasEnemy ? state.enemyPokemon.sprite : "";
  enemyNameEl.textContent = hasEnemy ? state.enemyPokemon.name : "-";
  enemyHpEl.textContent = hasEnemy ? `HP: ${state.enemyPokemon.hp}` : "HP: -";

  attackBtn.disabled = !(state.inBattle && !state.busy);
  runBtn.disabled = !(state.inBattle && !state.busy);
}

async function fetchPokemon(id) {
  const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
  if (!response.ok) {
    throw new Error(`PokeAPI request failed with ${response.status}`);
  }

  const data = await response.json();
  const hpStat = data.stats.find((s) => s.stat.name === "hp");
  const attackStat = data.stats.find((s) => s.stat.name === "attack");

  return {
    name: data.name,
    hp: hpStat ? hpStat.base_stat : 40,
    attack: attackStat ? attackStat.base_stat : 20,
    sprite:
      data.sprites.front_default ||
      data.sprites.other?.["official-artwork"]?.front_default ||
      "",
  };
}

function applyDamage(target, amount) {
  target.hp = Math.max(target.hp - amount, 0);
}

async function tryEncounter() {
  const tile = state.map[state.playerPos.y][state.playerPos.x];
  if (tile !== "grass" || Math.random() >= ENCOUNTER_RATE) {
    return;
  }

  state.busy = true;
  updateBattleUi();
  setStatus("A wild Pokémon appears...");

  try {
    const enemyId = randomInt(1, MAX_POKEMON_ID);
    state.enemyPokemon = await fetchPokemon(enemyId);
    state.inBattle = true;
    addLog(`A wild ${state.enemyPokemon.name} appeared!`);
    setStatus(`Battle started against ${state.enemyPokemon.name}.`);
  } catch (error) {
    setStatus("Could not reach PokeAPI. Try again in a moment.");
    addLog("Encounter failed due to network/API issue.");
  } finally {
    state.busy = false;
    updateBattleUi();
  }
}

function endBattle(message) {
  setStatus(message);
  state.inBattle = false;
  state.enemyPokemon = null;
  updateBattleUi();
}

function enemyTurn() {
  if (!state.inBattle || !state.enemyPokemon || !state.playerPokemon) {
    return;
  }

  const damage = Math.max(4, Math.floor(state.enemyPokemon.attack * (0.18 + Math.random() * 0.22)));
  applyDamage(state.playerPokemon, damage);
  addLog(`${state.enemyPokemon.name} hits for ${damage}.`);

  if (state.playerPokemon.hp <= 0) {
    endBattle(`Your ${state.playerPokemon.name} fainted! Refresh to try again.`);
  }
}

function handleAttack() {
  if (!state.inBattle || !state.playerPokemon || !state.enemyPokemon || state.busy) {
    return;
  }

  const damage = Math.max(5, Math.floor(state.playerPokemon.attack * (0.2 + Math.random() * 0.25)));
  applyDamage(state.enemyPokemon, damage);
  addLog(`${state.playerPokemon.name} attacks for ${damage}.`);

  if (state.enemyPokemon.hp <= 0) {
    addLog(`Wild ${state.enemyPokemon.name} fainted.`);
    endBattle(`You won the battle against ${state.enemyPokemon.name}!`);
  } else {
    enemyTurn();
    updateBattleUi();
  }

  updateBattleUi();
}

function handleRun() {
  if (!state.inBattle || state.busy) {
    return;
  }

  addLog("You got away safely.");
  endBattle("You ran from the battle.");
}

function movePlayer(dx, dy) {
  if (state.inBattle || state.busy) {
    return;
  }

  const nextX = state.playerPos.x + dx;
  const nextY = state.playerPos.y + dy;

  if (nextX < 0 || nextX >= GRID_SIZE || nextY < 0 || nextY >= GRID_SIZE) {
    return;
  }

  state.playerPos = { x: nextX, y: nextY };
  drawMap();
  tryEncounter();
}

function handleKeydown(event) {
  switch (event.key.toLowerCase()) {
    case "arrowup":
    case "w":
      movePlayer(0, -1);
      break;
    case "arrowdown":
    case "s":
      movePlayer(0, 1);
      break;
    case "arrowleft":
    case "a":
      movePlayer(-1, 0);
      break;
    case "arrowright":
    case "d":
      movePlayer(1, 0);
      break;
    default:
      break;
  }
}

async function initGame() {
  state.map = createMap();
  drawMap();
  setStatus("Loading your starter Pokémon...");

  try {
    state.playerPokemon = await fetchPokemon(randomInt(1, 9));
    setStatus(`Starter ready: ${state.playerPokemon.name}. Explore the grass!`);
    addLog(`You chose ${state.playerPokemon.name} as your starter.`);
  } catch (error) {
    setStatus("Failed to load starter from PokeAPI. Please refresh.");
    addLog("Starter load failed due to network/API issue.");
  }

  updateBattleUi();
}

attackBtn.addEventListener("click", handleAttack);
runBtn.addEventListener("click", handleRun);
window.addEventListener("keydown", handleKeydown);

initGame();

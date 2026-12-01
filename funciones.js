
const $ = id => document.getElementById(id);

const ships = [
    {
        id: "explorer",
        name: "EXPLORADORA",
        emoji: "🚀",
        price: 0,
        speed: 1,
        description: "La nave inicial. Equilibrada y confiable."
    },
    {
        id: "comet",
        name: "COMETA AZUL",
        emoji: "🛸",
        price: 150,
        speed: 1.15,
        description: "Ligera y veloz para esquivar peligros."
    },
    {
        id: "phoenix",
        name: "FÉNIX ROJO",
        emoji: "🚀",
        price: 300,
        speed: 1.25,
        description: "Una nave de gran potencia y velocidad."
    },
    {
        id: "nebula",
        name: "NÉBULA",
        emoji: "🛸",
        price: 500,
        speed: 1.35,
        description: "Tecnología avanzada para exploradores."
    },
    {
        id: "shadow",
        name: "SOMBRA GALÁCTICA",
        emoji: "👾",
        price: 750,
        speed: 1.45,
        description: "Una nave misteriosa de alta velocidad."
    },
    {
        id: "legend",
        name: "SUPERNOVA",
        emoji: "🌟",
        price: 1200,
        speed: 1.6,
        description: "La nave definitiva de los exploradores."
    }
];

const upgradeInfo = {
    shield: {
        max: 5,
        base: 100,
        name: "Escudo de energía"
    },
    magnet: {
        max: 5,
        base: 100,
        name: "Imán galáctico"
    },
    engine: {
        max: 5,
        base: 100,
        name: "Motor de fotones"
    },
    bonus: {
        max: 5,
        base: 100,
        name: "Recolector de créditos"
    }
};

const defaultData = {
    coins: 0,
    record: 0,
    games: 0,
    totalStars: 0,
    xp: 0,
    ownedShips: ["explorer"],
    selectedShip: "explorer",
    upgrades: {
        shield: 0,
        magnet: 0,
        engine: 0,
        bonus: 0
    }
};

let savedData = {};

try {
    savedData = JSON.parse(
        localStorage.getItem("galaxyAdventureSave")
    ) || {};
} catch (error) {
    savedData = {};
}

let data = {
    ...defaultData,
    ...savedData,
    upgrades: {
        ...defaultData.upgrades,
        ...(savedData.upgrades || {})
    },
    ownedShips: Array.isArray(savedData.ownedShips)
        ? [...new Set(["explorer", ...savedData.ownedShips])]
        : ["explorer"]
};

if (!ships.some(ship => ship.id === data.selectedShip)) {
    data.selectedShip = "explorer";
}

if (!data.ownedShips.includes(data.selectedShip)) {
    data.selectedShip = "explorer";
}

for (const key of Object.keys(upgradeInfo)) {
    data.upgrades[key] = Math.max(
        0,
        Math.min(
            upgradeInfo[key].max,
            Number(data.upgrades[key]) || 0
        )
    );
}

let score = 0;
let lives = 3;
let time = 90;
let level = 1;
let gameCoins = 0;
let playerPosition = 50;

let gameRunning = false;
let paused = false;
let gameFinished = false;

let objects = [];
let animationFrame = null;
let countdownTimer = null;
let spawnTimer = null;
let lastFrameTime = 0;

let shieldCharges = 0;
let audioContext = null;
let soundEnabled = true;
let keys = {
    left: false,
    right: false
};

const gameArea = $("game-area");
const player = $("player");
const gameOverlay = $("game-overlay");

function saveData() {
    try {
        localStorage.setItem(
            "galaxyAdventureSave",
            JSON.stringify(data)
        );
    } catch (error) {
        console.warn("No se pudo guardar el progreso.");
    }
}

function getSelectedShip() {
    return ships.find(ship => ship.id === data.selectedShip)
        || ships[0];
}

function updateWallet() {
    $("wallet").textContent = data.coins;
    $("game-coins").textContent = gameCoins;
}

function updateProfile() {
    const profileLevel = Math.floor(data.xp / 100) + 1;
    const xpProgress = data.xp % 100;

    const ranks = [
        "CADETE",
        "PILOTO",
        "EXPLORADOR",
        "COMANDANTE",
        "LEYENDA",
        "MAESTRO"
    ];

    const rank = ranks[
        Math.min(Math.floor((profileLevel - 1) / 2), ranks.length - 1)
    ];

    $("best-score").textContent = data.record;
    $("games-played").textContent = data.games;
    $("stars-total").textContent = data.totalStars;

    $("profile-level").textContent = "NIVEL " + profileLevel;
    $("profile-rank").textContent = rank;
    $("profile-xp").textContent = xpProgress + " / 100 XP";
    $("xp-bar").style.width = xpProgress + "%";
}

function updateHomeShip() {
    const ship = getSelectedShip();

    $("preview-ship").textContent = ship.emoji;
    $("hangar-preview").textContent = ship.emoji;
    $("selected-ship-name").textContent = ship.name;
    $("selected-ship-description").textContent = ship.description;
}

function showPage(pageName) {
    if (pageName !== "game" && gameRunning) {
        stopGame(false);
    }

    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    const target = $(pageName + "-page");

    if (target) {
        target.classList.add("active");
    }

    document.querySelectorAll(".nav-button").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageName
        );
    });

    if (pageName === "shop") renderShop();
    if (pageName === "upgrades") renderUpgrades();

    updateHomeShip();
}

document.querySelectorAll(".nav-button").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.page);
    });
});

document.querySelectorAll("[data-goto]").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.goto);
    });
});

function renderShop() {
    const catalog = $("ship-catalog");

    catalog.innerHTML = "";

    ships.forEach(ship => {
        const owned = data.ownedShips.includes(ship.id);
        const selected = data.selectedShip === ship.id;

        const card = document.createElement("article");
        card.className = "ship-card";

        const art = document.createElement("div");
        art.className = "ship-art";

        const emoji = document.createElement("span");
        emoji.textContent = ship.emoji;
        art.appendChild(emoji);

        const details = document.createElement("div");
        details.className = "ship-details";

        const title = document.createElement("h3");
        title.textContent = ship.name;

        const description = document.createElement("p");
        description.textContent = ship.description;

        const stats = document.createElement("div");
        stats.className = "ship-stat";

        const speed = document.createElement("span");
        speed.textContent = "VELOCIDAD";

        const speedValue = document.createElement("strong");
        speedValue.textContent = Math.round(ship.speed * 100) + "%";

        stats.append(speed, speedValue);

        const price = document.createElement("div");
        price.className = "ship-price";
        price.textContent = owned
            ? "✓ DESBLOQUEADA"
            : "🪙 " + ship.price + " MONEDAS";

        const button = document.createElement("button");
        button.className = "ship-action";

        if (selected) {
            button.textContent = "✓ EQUIPADA";
            button.classList.add("equipped");
            button.disabled = true;
        } else if (owned) {
            button.textContent = "EQUIPAR NAVE";
            button.classList.add("purchased");
            button.addEventListener("click", () => selectShip(ship.id));
        } else {
            button.textContent = "COMPRAR NAVE";
            button.disabled = data.coins < ship.price;
            button.addEventListener("click", () => buyShip(ship.id));
        }

        details.append(title, description, stats, price, button);
        card.append(art, details);
        catalog.appendChild(card);
    });
}

function buyShip(shipId) {
    const ship = ships.find(item => item.id === shipId);

    if (!ship || data.ownedShips.includes(shipId)) return;

    if (data.coins < ship.price) {
        showNotification("NO TIENES SUFICIENTES MONEDAS");
        return;
    }

    data.coins -= ship.price;
    data.ownedShips.push(shipId);

    saveData();
    playSound(750, 0.15);

    updateWallet();
    renderShop();

    showNotification("🚀 ¡NAVE DESBLOQUEADA!");
}

function selectShip(shipId) {
    if (!data.ownedShips.includes(shipId)) return;

    data.selectedShip = shipId;

    saveData();
    updateHomeShip();
    renderShop();

    playSound(600, 0.12);
    showNotification("¡NAVE EQUIPADA!");
}

function renderUpgrades() {
    const names = {
        shield: "shield",
        magnet: "magnet",
        engine: "engine",
        bonus: "bonus"
    };

    for (const key of Object.keys(names)) {
        const level = data.upgrades[key];
        const info = upgradeInfo[key];
        const price = info.base * (level + 1);

        $(key + "-level").textContent = level;
        $(key + "-progress").style.width =
            (level / info.max * 100) + "%";

        const button = $(key + "-buy");

        if (level >= info.max) {
            button.textContent = "✓ NIVEL MÁXIMO";
            button.disabled = true;
        } else {
            button.textContent = "MEJORAR · 🪙 " + price;
            button.disabled = data.coins < price;
        }
    }
}

function buyUpgrade(type) {
    const info = upgradeInfo[type];

    if (!info) return;

    const level = data.upgrades[type];

    if (level >= info.max) return;

    const price = info.base * (level + 1);

    if (data.coins < price) {
        showNotification("MONEDAS INSUFICIENTES");
        return;
    }

    data.coins -= price;
    data.upgrades[type]++;

    saveData();
    updateWallet();
    renderUpgrades();

    playSound(850, 0.2);

    showNotification("⚡ ¡MEJORA ADQUIRIDA!");
}

document.querySelectorAll(".buy-upgrade").forEach(button => {
    button.addEventListener("click", () => {
        buyUpgrade(button.dataset.upgrade);
    });
});

function showNotification(text) {
    const notification = document.createElement("div");

    notification.className = "notification";
    notification.textContent = text;

    document.body.appendChild(notification);

    setTimeout(() => notification.remove(), 2300);
}

function initializeAudio() {
    if (!soundEnabled) return;

    const AudioClass =
        window.AudioContext || window.webkitAudioContext;

    if (!audioContext && AudioClass) {
        audioContext = new AudioClass();
    }

    if (audioContext && audioContext.state === "suspended") {
        audioContext.resume();
    }
}

function playSound(frequency, duration, type = "sine") {
    if (!soundEnabled || !audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(0.07, audioContext.currentTime);

    gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
}

function playCollectSound() {
    playSound(720, 0.12);
    setTimeout(() => playSound(980, 0.13), 65);
}

function updateHUD() {
    $("score").textContent = score;
    $("lives").textContent = lives;
    $("time").textContent = time;
    $("level").textContent = level;
    $("game-coins").textContent = gameCoins;

    $("mission-text").textContent = score + " / 500";

    $("mission-bar").style.width =
        Math.min(score / 500 * 100, 100) + "%";
}

function updateLevel() {
    const newLevel = Math.min(
        Math.floor(score / 100) + 1,
        5
    );

    if (newLevel !== level) {
        level = newLevel;
        showGameMessage("🌟 ¡NIVEL " + level + "!");
        playSound(650, 0.25, "triangle");
    }
}

function createGameBackground() {
    const container = $("game-stars");

    container.innerHTML = "";

    for (let i = 0; i < 60; i++) {
        const star = document.createElement("span");

        star.textContent = Math.random() > .5 ? "✦" : "·";

        star.style.position = "absolute";
        star.style.left = Math.random() * 100 + "%";
        star.style.top = Math.random() * 100 + "%";
        star.style.color = "#ffffff";
        star.style.opacity = Math.random() * .8 + .2;
        star.style.fontSize = Math.random() * 12 + 5 + "px";

        container.appendChild(star);
    }
}

function createObject() {
    if (!gameRunning || paused) return;

    const random = Math.random();

    let type;

    if (random < .59) {
        type = "star";
    } else if (random < .72) {
        type = "gem";
    } else if (random < .82) {
        type = "coin";
    } else {
        type = "meteor";
    }

    const symbols = {
        star: "⭐",
        gem: "💎",
        coin: "🪙",
        meteor: "☄️"
    };

    const element = document.createElement("div");

    element.className = "falling-object " + type + "-object";
    element.textContent = symbols[type];

    const x = Math.random() * (gameArea.clientWidth - 45);

    element.style.left = x + "px";
    element.style.top = "-45px";

    gameArea.appendChild(element);

    objects.push({
        element,
        x,
        y: -45,
        type,
        speed: type === "meteor"
            ? 2.7 + level * .45
            : 2 + level * .3,
        remove: false
    });
}

function startSpawning() {
    clearInterval(spawnTimer);

    spawnTimer = setInterval(() => {
        if (!paused && gameRunning) createObject();
    }, Math.max(380, 800 - level * 65));
}

function startCountdown() {
    clearInterval(countdownTimer);

    countdownTimer = setInterval(() => {
        if (!gameRunning || paused) return;

        time--;

        updateHUD();

        if (time <= 0) {
            endGame("time");
        }
    }, 1000);
}

function getPlayerSpeed() {
    const ship = getSelectedShip();

    return .43 *
        ship.speed *
        (1 + data.upgrades.engine * .12);
}

function movePlayer(deltaTime) {
    const speed = getPlayerSpeed();

    if (keys.left) {
        playerPosition -= speed * deltaTime;
    }

    if (keys.right) {
        playerPosition += speed * deltaTime;
    }

    playerPosition = Math.max(5, Math.min(95, playerPosition));

    player.style.left = playerPosition + "%";
}

function updateObjects(deltaTime) {
    const areaHeight = gameArea.clientHeight;

    objects.forEach(object => {
        if (object.remove) return;

        const multiplier = deltaTime / 16.67;

        object.y += object.speed * multiplier;

        const magnetLevel = data.upgrades.magnet;

        if (
            object.type === "star" &&
            magnetLevel > 0 &&
            object.y > areaHeight * .25
        ) {
            const playerX = gameArea.clientWidth * playerPosition / 100;
            const objectCenter = object.x + 20;
            const distance = Math.abs(playerX - objectCenter);

            const radius = magnetLevel * 30;

            if (distance < radius) {
                object.x += (playerX - objectCenter) * .035 * magnetLevel;
                object.element.style.left = object.x + "px";
            }
        }

        object.element.style.top = object.y + "px";

        if (object.y > areaHeight + 50) {
            removeObject(object);
        }
    });

    objects = objects.filter(object => !object.remove);
}

function removeObject(object) {
    if (object.remove) return;

    object.remove = true;
    object.element.remove();
}

function checkCollisions() {
    const playerRect = player.getBoundingClientRect();

    objects.forEach(object => {
        if (object.remove) return;

        const rect = object.element.getBoundingClientRect();

        const collision =
            playerRect.left + 10 < rect.right - 7 &&
            playerRect.right - 10 > rect.left + 7 &&
            playerRect.top + 10 < rect.bottom - 7 &&
            playerRect.bottom - 10 > rect.top + 7;

        if (!collision) return;

        removeObject(object);

        if (object.type === "star") {
            collectStar();
        }

        if (object.type === "gem") {
            collectGem();
        }

        if (object.type === "coin") {
            collectCoin();
        }

        if (object.type === "meteor") {
            hitMeteor(rect);
        }
    });

    objects = objects.filter(object => !object.remove);
}

function addCoins(amount) {
    data.coins += amount;
    gameCoins += amount;

    updateWallet();
    updateHUD();
    saveData();
}

function collectStar() {
    if (!gameRunning) return;

    score += 10;

    data.totalStars++;

    data.xp += 10;

    const coins = 3 + data.upgrades.bonus * 2;

    addCoins(coins);

    updateLevel();
    updateHUD();
    updateProfile();
    updateRecord();

    showGameMessage("⭐ +10 PUNTOS");

    playCollectSound();

    if (score >= 500) {
        endGame("victory");
    }
}

function collectGem() {
    score += 25;
    data.xp += 20;

    addCoins(15 + data.upgrades.bonus * 3);

    updateLevel();
    updateHUD();
    updateProfile();
    updateRecord();

    showGameMessage("💎 ¡GEMA ESPECIAL!");

    playSound(1100, .2, "sine");

    if (score >= 500) {
        endGame("victory");
    }
}

function collectCoin() {
    addCoins(10 + data.upgrades.bonus * 2);

    showGameMessage("🪙 ¡MONEDAS!");

    playSound(850, .1);
}

function updateRecord() {
    if (score > data.record) {
        data.record = score;
        $("best-score").textContent = data.record;
        saveData();
    }
}

function createExplosion(rect) {
    const explosion = document.createElement("div");

    explosion.className = "explosion";
    explosion.textContent = "💥";

    const areaRect = gameArea.getBoundingClientRect();

    explosion.style.position = "absolute";
    explosion.style.left = (rect.left - areaRect.left) + "px";
    explosion.style.top = (rect.top - areaRect.top) + "px";
    explosion.style.zIndex = "12";
    explosion.style.fontSize = "30px";
    explosion.style.pointerEvents = "none";

    gameArea.appendChild(explosion);

    setTimeout(() => explosion.remove(), 600);
}

function hitMeteor(rect) {
    if (!gameRunning) return;

    if (shieldCharges > 0) {
        shieldCharges--;

        player.classList.remove("shielded");

        showGameMessage("🛡️ ¡ESCUDO ACTIVADO!");

        playSound(500, .25, "triangle");

        return;
    }

    lives--;

    updateHUD();

    createExplosion(rect);

    showGameMessage("💥 ¡IMPACTO!");

    playSound(120, .25, "sawtooth");

    player.style.filter = "drop-shadow(0 0 20px red)";

    setTimeout(() => {
        player.style.filter = "";
    }, 350);

    if (lives <= 0) {
        endGame("lives");
    }
}

function showGameMessage(text) {
    const message = $("game-message");

    message.textContent = text;
    message.classList.remove("show");

    void message.offsetWidth;

    message.classList.add("show");
}

function clearObjects() {
    objects.forEach(object => object.element.remove());

    objects = [];

    gameArea.querySelectorAll(".explosion").forEach(
        item => item.remove()
    );
}

function stopGameSystems() {
    clearInterval(countdownTimer);
    clearInterval(spawnTimer);
    cancelAnimationFrame(animationFrame);
}

function gameLoop(currentTime) {
    if (!gameRunning) return;

    animationFrame = requestAnimationFrame(gameLoop);

    if (paused) {
        lastFrameTime = currentTime;
        return;
    }

    const deltaTime = Math.min(currentTime - lastFrameTime, 50);

    lastFrameTime = currentTime;

    movePlayer(deltaTime);
    updateObjects(deltaTime);
    checkCollisions();
}

function startGame() {
    initializeAudio();

    stopGameSystems();
    clearObjects();

    score = 0;
    lives = 3;
    time = 90;
    level = 1;
    gameCoins = 0;
    playerPosition = 50;

    shieldCharges = data.upgrades.shield;

    gameRunning = true;
    paused = false;
    gameFinished = false;

    keys.left = false;
    keys.right = false;

    const ship = getSelectedShip();

    $("player-ship").textContent = ship.emoji;

    player.style.left = "50%";

    player.classList.toggle("shielded", shieldCharges > 0);

    $("game-overlay").style.display = "none";

    $("game-status").textContent = "MISIÓN ACTIVA";

    $("pause-game").textContent = "⏸ PAUSAR";

    updateHUD();

    updateWallet();

    createGameBackground();

    startCountdown();
    startSpawning();

    lastFrameTime = performance.now();

    animationFrame = requestAnimationFrame(gameLoop);
}

function togglePause() {
    if (!gameRunning || gameFinished) return;

    paused = !paused;

    keys.left = false;
    keys.right = false;

    if (paused) {
        $("modal-title").textContent = "⏸ MISIÓN EN PAUSA";

        $("modal-description").textContent =
            "Tu nave está esperando. Puedes continuar cuando estés listo.";

        $("start-game").textContent = "▶ CONTINUAR";

        $("game-status").textContent = "PAUSADO";

        $("pause-game").textContent = "▶ CONTINUAR";

        $("game-overlay").style.display = "flex";
    } else {
        $("game-overlay").style.display = "none";

        $("game-status").textContent = "MISIÓN ACTIVA";

        $("pause-game").textContent = "⏸ PAUSAR";

        lastFrameTime = performance.now();
    }
}

function endGame(reason) {
    if (!gameRunning) return;

    gameRunning = false;
    paused = false;
    gameFinished = true;

    stopGameSystems();

    keys.left = false;
    keys.right = false;

    clearObjects();

    updateRecord();

    const bonus = Math.floor(score / 20) + 10;

    addCoins(bonus);

    data.games++;

    saveData();

    updateProfile();
    updateWallet();

    let title;
    let description;
    let icon;

    if (reason === "victory") {
        title = "¡MISIÓN COMPLETADA!";
        description = "¡Has conquistado el desafío espacial!";
        icon = "🏆";
        playSound(900, .4);
    } else if (reason === "lives") {
        title = "¡NAVE DESTRUIDA!";
        description = "Has perdido tus tres vidas. ¡Intenta nuevamente!";
        icon = "💥";
    } else {
        title = "¡TIEMPO AGOTADO!";
        description = "La misión ha terminado. ¡Supera tu puntuación!";
        icon = "⏰";
    }

    $("modal-title").textContent = icon + " " + title;

    $("modal-description").innerHTML =
        description +
        "<br><br>RESULTADO: <strong>" + score +
        " PUNTOS</strong><br>RECOMPENSA: <strong>+" +
        bonus + " MONEDAS</strong>";

    $("start-game").textContent = "🔄 JUGAR NUEVAMENTE";

    $("game-status").textContent = "MISIÓN TERMINADA";

    $("pause-game").textContent = "⏸ PAUSAR";

    $("game-overlay").style.display = "flex";
}

function stopGame(returnHome = true) {
    if (gameRunning) {
        gameRunning = false;
        paused = false;
        stopGameSystems();
        clearObjects();
    }

    keys.left = false;
    keys.right = false;

    if (returnHome) {
        showPage("home");
    }
}

function beginMission() {
    showPage("game");

    $("modal-title").textContent = "¡DESPEGA, EXPLORADOR!";

    $("modal-description").textContent =
        "Recoge estrellas, consigue monedas y evita los meteoritos.";

    $("start-game").textContent = "🚀 INICIAR MISIÓN";

    $("game-overlay").style.display = "flex";

    $("game-status").textContent = "EN ESPERA";
}

$("play-button").addEventListener("click", beginMission);

$("start-game").addEventListener("click", () => {
    if (gameRunning && paused) {
        togglePause();
    } else {
        startGame();
    }
});

$("pause-game").addEventListener("click", togglePause);

$("exit-game").addEventListener("click", () => {
    stopGame(true);
});

document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (["arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
    }

    if (key === "arrowleft" || key === "a") {
        keys.left = true;
    }

    if (key === "arrowright" || key === "d") {
        keys.right = true;
    }

    if (key === "escape" && gameRunning) {
        togglePause();
    }
});

document.addEventListener("keyup", event => {
    const key = event.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
        keys.left = false;
    }

    if (key === "arrowright" || key === "d") {
        keys.right = false;
    }
});

window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
});

function setupTouch(buttonId, direction) {
    const button = $(buttonId);

    button.addEventListener("pointerdown", event => {
        event.preventDefault();

        if (direction === "left") keys.left = true;
        if (direction === "right") keys.right = true;
    });

    const release = () => {
        if (direction === "left") keys.left = false;
        if (direction === "right") keys.right = false;
    };

    button.addEventListener("pointerup", release);
    button.addEventListener("pointerleave", release);
    button.addEventListener("pointercancel", release);
}

setupTouch("left-control", "left");
setupTouch("right-control", "right");

function initializeGame() {
    updateWallet();
    updateProfile();
    updateHomeShip();
    renderShop();
    renderUpgrades();
    updateHUD();
    createGameBackground();
}

initializeGame();

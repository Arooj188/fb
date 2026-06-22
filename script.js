const homePage = document.getElementById('homePage');
const gamePage = document.getElementById('gamePage');
const gameOverPage = document.getElementById('gameOverPage');
const startButton = document.getElementById('startButton');
const restartButton = document.getElementById('restartButton');
const menuButton = document.getElementById('menuButton');
const pauseButton = document.getElementById('pauseButton');
const soundButton = document.getElementById('soundButton');
const difficultyButtons = document.querySelectorAll('.difficulty-btn');
const scoreDisplay = document.getElementById('scoreDisplay');
const highScoreDisplay = document.getElementById('highScoreDisplay');
const bestScoreDisplay = document.getElementById('bestScoreDisplay');
const finalScore = document.getElementById('finalScore');
const overlayBest = document.getElementById('overlayBest');
const gameArea = document.getElementById('gameArea');
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let difficulty = 'easy';
let gameState = 'menu';
let isPaused = false;
let score = 0;
let highScore = 0;
let bird = { x: 90, y: 200, radius: 18, velocity: 0 };
let gravity = 500;
let jumpForce = -230;
let pipeSpeed = 150;
let gapHeight = 190;
let spawnDelay = 1800;
const pipeWidth = 84;
const groundHeight = 70;
let pipes = [];
let lastTime = null;
let spawnTimer = 0;
let animationFrameId = null;
let soundEnabled = true;
let audioContext = null;

function resizeCanvas() {
  const rect = gameArea.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * scale);
  canvas.height = Math.floor(rect.height * scale);
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}

function setDifficulty(level) {
  difficulty = level;
  difficultyButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.level === level);
  });

  if (level === 'easy') {
    pipeSpeed = 120;
    gapHeight = 220;
    spawnDelay = 1900;
    gravity = 420;
    jumpForce = -200;
  } else if (level === 'medium') {
    pipeSpeed = 160;
    gapHeight = 170;
    spawnDelay = 1600;
    gravity = 500;
    jumpForce = -230;
  } else if (level === 'hard') {
    pipeSpeed = 200;
    gapHeight = 140;
    spawnDelay = 1400;
    gravity = 580;
    jumpForce = -260;
  }
}

function loadHighScore() {
  const stored = localStorage.getItem('flappy-highscore');
  highScore = stored ? Number(stored) : 0;
  highScoreDisplay.textContent = highScore;
  bestScoreDisplay.textContent = highScore;
}

function saveHighScore() {
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('flappy-highscore', String(highScore));
  }
}

function showPage(page) {
  homePage.classList.remove('active');
  gamePage.classList.remove('active');
  gameOverPage.classList.remove('active');
  page.classList.add('active');
}

function resetGame() {
  const height = gameArea.clientHeight;
  score = 0;
  bird = {
    x: 90,
    y: Math.max(40, Math.min(height - groundHeight - 40, height * 0.45)),
    radius: 18,
    velocity: 0,
  };
  pipes = [];
  spawnTimer = 0;
  lastTime = null;
  isPaused = false;
  scoreDisplay.textContent = score;
  updatePauseButton();
}

function startGame() {
  if (gameState === 'playing') return;
  showPage(gamePage);
  resizeCanvas();
  resetGame();
  const width = gameArea.clientWidth;
  spawnPipe(width + 120);
  spawnPipe(width + 120 + 320);
  drawFrame();
  gameState = 'playing';
  lastTime = performance.now();
  animationFrameId = requestAnimationFrame(gameLoop);
}

function endGame() {
  gameState = 'gameover';
  saveHighScore();
  finalScore.textContent = score;
  overlayBest.textContent = highScore;
  highScoreDisplay.textContent = highScore;
  bestScoreDisplay.textContent = highScore;
  showPage(gameOverPage);
  playHitSound();
}

function togglePause() {
  if (gameState !== 'playing') return;
  isPaused = !isPaused;
  updatePauseButton();
  if (!isPaused) {
    lastTime = performance.now();
    animationFrameId = requestAnimationFrame(gameLoop);
  } else {
    cancelAnimationFrame(animationFrameId);
  }
}

function updatePauseButton() {
  pauseButton.textContent = isPaused ? '▶' : '⏸';
}

function createAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playTone(freq, length = 0.08, type = 'triangle') {
  if (!soundEnabled) return;
  createAudioContext();
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(audioContext.destination);
  gain.gain.setValueAtTime(0.18, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + length);
  osc.start();
  osc.stop(audioContext.currentTime + length);
}

function playHitSound() {
  if (!soundEnabled) return;
  createAudioContext();
  const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 0.12, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  source.connect(filter);
  filter.connect(audioContext.destination);
  source.start();
}

function spawnPipe(startX) {
  const height = gameArea.clientHeight;
  const maxTop = height - groundHeight - gapHeight - 80;
  const topHeight = maxTop > 60 ? 60 + Math.random() * (maxTop - 60) : Math.max(60, height * 0.25);
  pipes.push({ x: startX, top: Math.round(topHeight), passed: false });
}

function updatePhysics(delta) {
  const deltaSeconds = delta / 1000;
  bird.velocity += gravity * deltaSeconds;
  bird.y += bird.velocity * deltaSeconds;

  const height = gameArea.clientHeight;
  if (bird.y - bird.radius < 0) {
    bird.y = bird.radius;
    bird.velocity = 0;
  }

  if (bird.y + bird.radius > height - groundHeight) {
    endGame();
    return;
  }

  spawnTimer += delta;
  if (spawnTimer >= spawnDelay) {
    spawnTimer -= spawnDelay;
    spawnPipe(gameArea.clientWidth + 20);
  }

  const speed = pipeSpeed * deltaSeconds;
  pipes.forEach((pipe) => {
    pipe.x -= speed;
    if (!pipe.passed && pipe.x + pipeWidth < bird.x - bird.radius) {
      pipe.passed = true;
      score += 1;
      scoreDisplay.textContent = score;
      playTone(720, 0.05, 'square');
    }
  });

  pipes = pipes.filter((pipe) => pipe.x + pipeWidth > -20);

  if (checkCollision()) {
    endGame();
  }
}

function checkCollision() {
  return pipes.some((pipe) => {
    const birdX = bird.x;
    const birdY = bird.y;
    const topRect = { x: pipe.x, y: 0, width: pipeWidth, height: pipe.top };
    const bottomRect = {
      x: pipe.x,
      y: pipe.top + gapHeight,
      width: pipeWidth,
      height: gameArea.clientHeight - groundHeight - pipe.top - gapHeight,
    };

    return (
      circleRectCollision(birdX, birdY, bird.radius, topRect) ||
      circleRectCollision(birdX, birdY, bird.radius, bottomRect)
    );
  });
}

function circleRectCollision(cx, cy, radius, rect) {
  const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
  const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

function drawFrame() {
  const width = gameArea.clientWidth;
  const height = gameArea.clientHeight;
  ctx.clearRect(0, 0, width, height);

  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#eaf6ff');
  gradient.addColorStop(1, '#fdf2fa');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  drawCloud(70, 70, 1.0);
  drawCloud(260, 110, 0.92);
  drawCloud(500, 65, 1.08);

  pipes.forEach((pipe) => {
    const pipeGradient = ctx.createLinearGradient(pipe.x, 0, pipe.x + pipeWidth, 0);
    pipeGradient.addColorStop(0, '#97d3ff');
    pipeGradient.addColorStop(1, '#65bffd');
    ctx.fillStyle = pipeGradient;
    ctx.fillRect(pipe.x, 0, pipeWidth, pipe.top);
    ctx.fillRect(pipe.x, pipe.top + gapHeight, pipeWidth, height - groundHeight - pipe.top - gapHeight);

    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillRect(pipe.x + pipeWidth * 0.25, pipe.top - 16, pipeWidth * 0.5, 22);
    ctx.fillRect(pipe.x + pipeWidth * 0.25, pipe.top + gapHeight, pipeWidth * 0.5, 22);
  });

  ctx.fillStyle = '#f5f0ef';
  ctx.fillRect(0, height - groundHeight, width, groundHeight);

  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(Math.min(0.4, bird.velocity / 700));
  ctx.fillStyle = '#ffd08e';
  ctx.beginPath();
  ctx.arc(0, 0, bird.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9c5d';
  ctx.beginPath();
  ctx.arc(-8, 2, bird.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(7, -5, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4c3d34';
  ctx.beginPath();
  ctx.arc(9, -4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCloud(x, y, scale) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x, y, 28 * scale, 0, Math.PI * 2);
  ctx.arc(x + 35 * scale, y + 10 * scale, 26 * scale, 0, Math.PI * 2);
  ctx.arc(x - 35 * scale, y + 10 * scale, 24 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function gameLoop(timestamp) {
  if (gameState !== 'playing' || isPaused) return;
  if (!lastTime) lastTime = timestamp;
  const delta = timestamp - lastTime;
  lastTime = timestamp;

  updatePhysics(delta);
  drawFrame();

  if (gameState === 'playing') {
    animationFrameId = requestAnimationFrame(gameLoop);
  }
}

function triggerFlap() {
  if (gameState !== 'playing' || isPaused) return;
  bird.velocity = jumpForce;
  playTone(520, 0.08, 'triangle');
}

function returnToMenu() {
  showPage(homePage);
  gameState = 'menu';
  cancelAnimationFrame(animationFrameId);
}

startButton.addEventListener('click', () => {
  if (gameState === 'menu') {
    startGame();
  }
});

restartButton.addEventListener('click', () => startGame());
menuButton.addEventListener('click', returnToMenu);
pauseButton.addEventListener('click', togglePause);
soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundButton.textContent = soundEnabled ? '🔊' : '🔇';
});

difficultyButtons.forEach((button) => {
  button.addEventListener('click', () => {
    setDifficulty(button.dataset.level);
    startGame();
  });
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    triggerFlap();
  }
});

['mousedown', 'touchstart'].forEach((type) => {
  window.addEventListener(type, (event) => {
    if (event.target.closest('.btn') || event.target.closest('.icon-btn')) return;
    triggerFlap();
  });
});

window.addEventListener('load', () => {
  resizeCanvas();
  loadHighScore();
  setDifficulty(difficulty);
  drawFrame();
});

window.addEventListener('resize', () => {
  resizeCanvas();
  if (gameState !== 'playing') {
    drawFrame();
  }
});

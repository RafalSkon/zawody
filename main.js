// ============================================
// ZAWODY – Gra dla dzieci | main.js
// ============================================
import { professions } from './data.js';

// ---- DOM refs ----
const screenStart = document.getElementById('screen-start');
const screenGame = document.getElementById('screen-game');
const screenEnd = document.getElementById('screen-end');
const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');
const itemsGrid = document.getElementById('items-grid');
const profEmoji = document.getElementById('profession-emoji');
const profName = document.getElementById('profession-name');
const scoreValue = document.getElementById('score-value');
const roundValue = document.getElementById('round-value');
const progressBar = document.getElementById('progress-bar');
const progressTxt = document.getElementById('progress-text');
const successOv = document.getElementById('round-success-overlay');
const finalScore = document.getElementById('final-score-value');
const starsBg = document.getElementById('stars-bg');

// ---- State ----
let gameState = {
    score: 0,
    round: 0,
    currentProfession: null,
    correctFound: 0,
    correctTotal: 0,
    queue: [],          // shuffled profession queue
    transitioning: false,
};

// ---- Helpers ----
function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function showScreen(screen) {
    [screenStart, screenGame, screenEnd].forEach(s => s.classList.remove('active'));
    screen.classList.add('active');
}

// ---- Stars on start screen ----
function createStars() {
    starsBg.innerHTML = '';
    const count = 60;
    for (let i = 0; i < count; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        const size = Math.random() * 4 + 1.5;
        star.style.cssText = `
      width: ${size}px; height: ${size}px;
      left: ${Math.random() * 100}%;
      top: ${Math.random() * 100}%;
      --dur: ${(Math.random() * 2.5 + 1.5).toFixed(1)}s;
      --delay: ${(Math.random() * 2).toFixed(1)}s;
    `;
        starsBg.appendChild(star);
    }
}

// ---- Confetti ----
const CONFETTI_COLORS = ['#FFD700', '#FF6B35', '#FF4DA6', '#29B6F6', '#4CAF50', '#BA68C8', '#FF5733'];
function spawnConfetti(container) {
    container.innerHTML = '';
    for (let i = 0; i < 40; i++) {
        const p = document.createElement('div');
        p.className = 'confetti-piece';
        const angle = (Math.random() - 0.5) * 360;
        const dist = (Math.random() * 120 + 60);
        p.style.cssText = `
      background: ${CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)]};
      left: calc(50% + ${(Math.random() - 0.5) * 80}px);
      top: 50%;
      --cf-x: ${Math.cos(angle) * dist}px;
      --cf-dur: ${(Math.random() * 0.8 + 0.7).toFixed(2)}s;
      --cf-delay: ${(Math.random() * 0.3).toFixed(2)}s;
      --cf-rot: ${Math.floor(Math.random() * 720) - 360}deg;
      border-radius: ${Math.random() > 0.5 ? '50%' : '3px'};
    `;
        container.appendChild(p);
    }
}

// ---- Sound (Web Audio) ----
let audioCtx;
function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function playCorrect() {
    try {
        const ctx = getAudioCtx();
        const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain); gain.connect(ctx.destination);
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.25, ctx.currentTime + i * 0.09);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.25);
            osc.start(ctx.currentTime + i * 0.09);
            osc.stop(ctx.currentTime + i * 0.09 + 0.3);
        });
    } catch (e) { /* silent fail */ }
}

function playWrong() {
    try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(250, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.25);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.3);
    } catch (e) { /* silent fail */ }
}

function playSuccess() {
    try {
        const ctx = getAudioCtx();
        const melody = [523, 587, 659, 784, 880];
        melody.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain); gain.connect(ctx.destination);
            osc.type = 'triangle';
            osc.frequency.value = freq;
            const t = ctx.currentTime + i * 0.1;
            gain.gain.setValueAtTime(0.22, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
            osc.start(t); osc.stop(t + 0.25);
        });
    } catch (e) { /* silent fail */ }
}

// ---- Build item cards ----
function buildGrid(profession) {
    itemsGrid.innerHTML = '';

    // Pick 4 correct + 4-5 wrong items
    const corrects = shuffle(profession.correctItems).slice(0, 4);
    const wrongs = shuffle(profession.wrongItems).slice(0, 5);
    const all = shuffle([...corrects, ...wrongs]);

    gameState.correctTotal = corrects.length;
    gameState.correctFound = 0;
    updateProgress();

    all.forEach(item => {
        const isCorrect = corrects.includes(item);
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
      <span class="item-emoji">${item.emoji}</span>
      <span class="item-label">${item.label}</span>
    `;
        card.addEventListener('click', () => handleItemClick(card, isCorrect));
        itemsGrid.appendChild(card);
    });
}

function updateProgress() {
    const { correctFound, correctTotal } = gameState;
    const pct = correctTotal > 0 ? (correctFound / correctTotal) * 100 : 0;
    progressBar.style.width = `${pct}%`;
    progressTxt.textContent = `${correctFound} / ${correctTotal}`;
}

// ---- Handle click ----
function handleItemClick(card, isCorrect) {
    if (card.classList.contains('correct') || card.classList.contains('wrong')) return;
    if (gameState.transitioning) return;

    if (isCorrect) {
        card.classList.add('correct', 'disabled');
        gameState.score += 10;
        gameState.correctFound++;
        scoreValue.textContent = gameState.score;
        updateProgress();
        playCorrect();

        if (gameState.correctFound >= gameState.correctTotal) {
            // Round complete!
            gameState.score += 20; // bonus za rundę
            scoreValue.textContent = gameState.score;
            gameState.transitioning = true;
            setTimeout(() => showRoundSuccess(), 400);
        }
    } else {
        card.classList.add('wrong', 'disabled');
        playWrong();
        setTimeout(() => {
            card.classList.remove('wrong');
            card.classList.add('wrong-dim');
        }, 600);
    }
}

// ---- Round success overlay ----
function showRoundSuccess() {
    const confettiContainer = document.getElementById('confetti-container');
    spawnConfetti(confettiContainer);
    successOv.classList.remove('hidden');
    playSuccess();
    setTimeout(() => {
        successOv.classList.add('hidden');
        gameState.transitioning = false;
        nextRound();
    }, 2000);
}

// ---- Next round / end game ----
function nextRound() {
    if (gameState.queue.length === 0) {
        endGame();
        return;
    }
    gameState.round++;
    gameState.currentProfession = gameState.queue.shift();
    roundValue.textContent = gameState.round;
    profEmoji.textContent = gameState.currentProfession.emoji;
    profName.textContent = gameState.currentProfession.name;
    buildGrid(gameState.currentProfession);
}

function endGame() {
    finalScore.textContent = gameState.score;
    showScreen(screenEnd);
}

// ---- Start game ----
function startGame() {
    gameState = {
        score: 0,
        round: 0,
        currentProfession: null,
        correctFound: 0,
        correctTotal: 0,
        queue: shuffle([...professions]),
        transitioning: false,
    };
    scoreValue.textContent = '0';
    showScreen(screenGame);
    nextRound();
}

// ---- Event listeners ----
btnStart.addEventListener('click', () => { startGame(); });
btnRestart.addEventListener('click', () => { startGame(); });

// ---- Init ----
createStars();
showScreen(screenStart);

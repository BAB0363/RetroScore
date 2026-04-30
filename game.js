const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const ui = document.getElementById('ui');

// Configuration Web Audio API
let audioCtx;
const pentatonicScale = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00];

function playNote() {
    if (!audioCtx || audioCtx.state === 'suspended') return;
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    const freq = pentatonicScale[Math.floor(Math.random() * pentatonicScale.length)];
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    
    gain.gain.setValueAtTime(0.05, audioCtx.currentTime); 
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.5);
}

let arena, balls = [], isRunning = false, isFinished = false;
const ballRadius = 6;
let currentHue = 180;

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    arena = { x: canvas.width / 2, y: canvas.height / 2, radius: Math.min(canvas.width, canvas.height) / 2.2 };
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

class Ball {
    constructor(x, y, hue) {
        this.x = x;
        this.y = y;
        this.radius = ballRadius;
        const angle = Math.random() * Math.PI * 2;
        // VITESSE RÉDUITE : On passe de 3-5 à 1.5-2.5 🐢
        const speed = 1.5 + Math.random() * 1.0;
        this.dx = Math.cos(angle) * speed;
        this.dy = Math.sin(angle) * speed;
        this.color = `hsl(${hue}, 100%, 50%)`;
        this.hue = hue;
    }

    update() {
        this.x += this.dx;
        this.y += this.dy;

        const distToCenter = Math.hypot(this.x - arena.x, this.y - arena.y);
        if (distToCenter + this.radius >= arena.radius) {
            const nx = (this.x - arena.x) / distToCenter;
            const ny = (this.y - arena.y) / distToCenter;
            
            const overlap = (distToCenter + this.radius) - arena.radius;
            this.x -= nx * overlap;
            this.y -= ny * overlap;

            const dotProduct = this.dx * nx + this.dy * ny;
            this.dx -= 2 * dotProduct * nx;
            this.dy -= 2 * dotProduct * ny;
            
            // ACCÉLÉRATION RÉDUITE : On passe de 1.01 à 1.002 pour plus de stabilité ⚡
            this.dx *= 1.002;
            this.dy *= 1.002;
        }
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

// APPARITION ALÉATOIRE : On calcule un point au hasard à l'intérieur du cercle 🎲
function spawnBallInArena() {
    currentHue = (currentHue + 2) % 360; 
    
    // Utilisation de coordonnées polaires pour un spawn uniforme dans le cercle
    const randomAngle = Math.random() * Math.PI * 2;
    const randomDist = Math.sqrt(Math.random()) * (arena.radius - ballRadius - 10);
    
    const spawnX = arena.x + Math.cos(randomAngle) * randomDist;
    const spawnY = arena.y + Math.sin(randomAngle) * randomDist;
    
    balls.push(new Ball(spawnX, spawnY, currentHue));
}

function checkBallCollisions() {
    let newBallsNeeded = 0;
    
    for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
            const b1 = balls[i];
            const b2 = balls[j];
            const dx = b1.x - b2.x;
            const dy = b1.y - b2.y;
            const distance = Math.max(Math.hypot(dx, dy), 0.1); 

            if (distance < b1.radius + b2.radius) {
                const overlap = (b1.radius + b2.radius - distance) / 2;
                const nx = dx / distance;
                const ny = dy / distance;
                b1.x += nx * overlap;
                b1.y += ny * overlap;
                b2.x -= nx * overlap;
                b2.y -= ny * overlap;

                const tempDx = b1.dx;
                const tempDy = b1.dy;
                b1.dx = b2.dx;
                b1.dy = b2.dy;
                b2.dx = tempDx;
                b2.dy = tempDy;

                playNote();
                newBallsNeeded++;
            }
        }
    }

    // Limite stricte pour une progression zen
    if (newBallsNeeded > 0 && balls.length < 2000) {
        spawnBallInArena();
    }
}

function initGame() {
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    } else if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    balls = [];
    currentHue = 180;
    // On commence avec deux balles bien espacées
    balls.push(new Ball(arena.x - arena.radius/2, arena.y, currentHue));
    balls.push(new Ball(arena.x + arena.radius/2, arena.y, currentHue));
    
    ui.style.opacity = '0';
    setTimeout(() => ui.style.display = 'none', 300);
    
    isRunning = true;
    isFinished = false;
    animate();
}

function animate() {
    if (!isRunning) return;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.beginPath();
    ctx.arc(arena.x, arena.y, arena.radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();

    balls.forEach(ball => {
        ball.update();
        ball.draw();
    });

    checkBallCollisions();

    // Fin quand le cercle est bien rempli
    if (balls.length > 1500) {
        isFinished = true;
        isRunning = false;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        setTimeout(() => {
            ui.innerHTML = "<h1>SATURATION ATTEINTE</h1><p>Cliquez pour recommencer</p>";
            ui.style.display = 'block';
            ui.style.opacity = '1';
        }, 500);
        return;
    }

    requestAnimationFrame(animate);
}

document.addEventListener('click', () => {
    if (!isRunning) initGame();
});

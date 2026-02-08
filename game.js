// --- KONFIGURATION & INITIALISIERUNG ---
// Global debug overlay and error handlers so runtime issues show on-screen
const __debugOverlay = document.createElement('div');
__debugOverlay.style.position = 'fixed';
__debugOverlay.style.left = '10px';
__debugOverlay.style.top = '10px';
__debugOverlay.style.background = 'rgba(0,0,0,0.7)';
__debugOverlay.style.color = 'white';
__debugOverlay.style.padding = '6px 8px';
__debugOverlay.style.zIndex = 999999;
__debugOverlay.style.fontSize = '12px';
__debugOverlay.style.lineHeight = '1.2';
__debugOverlay.style.whiteSpace = 'pre';
__debugOverlay.id = 'globalDebugOverlay';
if (document.body) document.body.appendChild(__debugOverlay); else document.addEventListener('DOMContentLoaded', () => document.body.appendChild(__debugOverlay));

function __showGlobalError(msg) {
    console.error(msg);
    try { __debugOverlay.innerText = String(msg); } catch (e) {}
}

window.addEventListener('error', (ev) => {
    __showGlobalError(ev.message + '\n' + (ev.filename || '') + ':' + (ev.lineno||'') );
});

window.addEventListener('unhandledrejection', (ev) => {
    __showGlobalError('UnhandledRejection: ' + (ev.reason && ev.reason.stack ? ev.reason.stack : ev.reason));
});
let level = 0; 
let maps = [
    './img/craftpix-901125-free-post-apocalyptic-pixel-art-game-backgrounds/PNG/Postapocalypce1/Bright/postapocalypse1.png',
    './img/craftpix-901125-free-post-apocalyptic-pixel-art-game-backgrounds/PNG/Postapocalypce2/Bright/postapocalypse2.png',
    './img/craftpix-901125-free-post-apocalyptic-pixel-art-game-backgrounds/PNG/Postapocalypce3/Bright/postapocalypse3.png',
    './img/craftpix-901125-free-post-apocalyptic-pixel-art-game-backgrounds/PNG/Postapocalypce4/Bright/postapocalypse4.png'
];

let character = new GameObject('./img/Alchemist/Idle/0_Bloody_Alchemist_Idle_000.png', 300, 3900, 800);
character.animate(0, 17, 70);
character.speed = 10; 
character.health = 150;

// ensure initial map is shown
setMap(maps[level]);

// fallback background in case images don't load (file:// or server issues)
document.body.style.backgroundColor = '#333';
document.body.style.backgroundImage = `url('${maps[level]}')`;
document.body.style.backgroundSize = 'cover';
document.body.style.backgroundPosition = 'center bottom';
document.body.style.backgroundAttachment = 'fixed';
document.body.style.margin = '0';
document.body.style.padding = '0';

let levelOrcCounts = [1, 2, 4, 8];
let currentOrcs = [];
let doorElement = null;

// --- LEVEL FUNKTIONEN ---

function setMap(src) {
    console.log('setMap called with:', src);
    document.querySelectorAll('.moving-map').forEach(m => m.remove());
    addMap(src);
    // also set fallback background
    setTimeout(() => {
        if (document.querySelectorAll('.moving-map').length === 0) {
            console.warn('No moving-map divs created; using background fallback');
            document.body.style.backgroundImage = `url('${src}')`;
        }
    }, 300);
}

function spawnOrc(x) {
    const base = './img/Orc/PNG/PNG Sequences/Idle/0_Orc_Idle_000.png';
    console.log('spawnOrc requested at', x);
    let o = new GameObject(base, x, 3900, 800);
    o.health = 30;
    o.speed = 5; 
    o.attackRate = 1000; 
    o._lastAttack = 0;
    o.dead = false;
    o.animate(0, 17, 100);

    o.hurt = function(dmg) {
        if (this.dead) return;
        this.health -= dmg;
        if (this.health > 0) {
            // play hurt animation even if a previous one is still running
            if (!this.forceAnimateOnce) {
                this.forceAnimateOnce = function(src, first, last, animationSpeed) {
                    // save current animation state
                    const originalImg = this.img;
                    const originalFirst = this.currentFirst || 0;
                    const originalLast = this.currentLast || 17;
                    const originalSpeed = this.currentAnimationSpeed || 100;

                    // set and play the hurt animation
                    this.img = src;
                    this.animate(first, last, animationSpeed);

                    // restore after animation completes
                    setTimeout(() => {
                        this.img = originalImg;
                        this.animate(originalFirst, originalLast, originalSpeed);
                    }, (last - first + 1) * animationSpeed + 20);
                };
            }
            this.forceAnimateOnce('./img/Orc/PNG/PNG Sequences/Hurt/0_Orc_Hurt_000.png', 0, 11, 80);
        } else {
            this.dead = true;
            const deathX = this.x; // Speicher die Welt-Position für die Tür
            this.animateOnce('./img/Orc/PNG/PNG Sequences/Dying/0_Orc_Dying_000.png', 0, 14, 80);
            setTimeout(() => {
                try { this.imgElement.remove(); } catch(e){}
                const idx = currentOrcs.indexOf(this);
                if (idx !== -1) currentOrcs.splice(idx, 1);
                
                // Tür spawnen wenn alle Orcs besiegt sind
                if (currentOrcs.length === 0) {
                    spawnDoor(deathX);
                }
            }, 1200);
        }
    };

    // KI-LOOP FÜR ORCS
    gameInterval(() => {
        if (o.dead || gameOver) return;

        const distWorld = Math.abs(o.x - character.x);
        const attackRange = 130;

        // Blickrichtung zum Spieler
        o.direction = (o.x > character.x) ? -1 : 1;
        o.imgElement.style.transform = `scaleX(${o.direction})`;

        if (distWorld > attackRange) {
            // Laufen
            o.x += o.direction * o.speed;
            o.imgElement.style.left = o.x + 'px';
            
            if (!o.img.includes('Running') && !o.isAnimatingOnce) {
                o.img = './img/Orc/PNG/PNG Sequences/Running/0_Orc_Running_000.png';
                o.animate(0, 11, 60);
            }
        } else {
            // Angreifen
            const now = Date.now();
            if (now - o._lastAttack > o.attackRate) {
                o._lastAttack = now;
                o.animateOnce('./img/Orc/PNG/PNG Sequences/Slashing/0_Orc_Slashing_000.png', 0, 11, 60);
                
                // Schaden beim Spieler verzögert anrechnen
                setTimeout(() => {
                    if (!o.dead && Math.abs(o.x - character.x) < attackRange + 50) {
                        character.health -= 15;
                        character.animateOnce('./img/Alchemist/Hurt/0_Bloody_Alchemist_Hurt_000.png', 0, 11, 60);
                        if (character.health <= 0) {
                            character.animateOnce('./img/Alchemist/Dying/0_Bloody_Alchemist_Dying_000.png', 0, 11, 100);
                            gameOver = true;
                            showEndText('Game Over');
                        }
                    }
                }, 400);
            }

            if (!o.img.includes('Idle') && !o.img.includes('Slashing') && !o.isAnimatingOnce) {
                o.img = './img/Orc/PNG/PNG Sequences/Idle/0_Orc_Idle_000.png';
                o.animate(0, 17, 100);
            }
        }
    }, 60);

    currentOrcs.push(o);
    return o;
}

function spawnOrcsForLevel(lvl) {
    currentOrcs.forEach(o => { try{o.imgElement.remove();}catch(e){} });
    currentOrcs = [];
        const count = levelOrcCounts[lvl] || 1; // Number of orcs to spawn
    console.log('spawnOrcsForLevel', lvl, 'count', count);
    for (let i = 0; i < count; i++) {
        // Spawne Orcs rechts vom Spieler mit Abstand
        const spawnX = character.x + 800 + (i * 400);
        spawnOrc(spawnX);
    }
    
        // debug overlay to help diagnose runtime issues
        const debugOverlay = document.createElement('div');
        debugOverlay.id = 'debugOverlay';
        debugOverlay.style.position = 'fixed';
        debugOverlay.style.right = '10px';
        debugOverlay.style.top = '10px';
        debugOverlay.style.background = 'rgba(0,0,0,0.7)';
        debugOverlay.style.color = 'white';
        debugOverlay.style.padding = '8px 10px';
        debugOverlay.style.zIndex = 99999;
        debugOverlay.style.fontSize = '12px';
        debugOverlay.style.lineHeight = '1.2';
        debugOverlay.style.whiteSpace = 'pre';
        document.body.appendChild(debugOverlay);
    
        const debugInterval = setInterval(() => {
            try {
                debugOverlay.innerText = `gameOver: ${!!gameOver}\norcs: ${currentOrcs.length}\nchar.x: ${Math.round(character.x)}\nchar.health: ${character.health}\nMAP_X: ${Math.round(MAP_X||0)}`;
            } catch (e) {
                debugOverlay.innerText = 'debug error';
            }
        }, 250);
}

function spawnDoor(x) {
    if (doorElement) doorElement.remove();
    doorElement = document.createElement('div');
    doorElement.style.position = 'absolute';
    
    // Tür erscheint 400 Pixel rechts vom letzten toten Orc
    let doorWorldX = x + 400; 
    
    doorElement.style.left = doorWorldX + 'px';
    doorElement.style.top = (character.y - 150) + 'px'; // Auf Spielerhöhe
    doorElement.style.width = '120px';
    doorElement.style.height = '180px';
    doorElement.style.background = 'url("./img/door.png"), linear-gradient(#663300,#221100)';
    doorElement.style.backgroundSize = 'cover';
    doorElement.style.border = '4px solid #331100';
    doorElement.style.zIndex = 2;
    document.body.appendChild(doorElement);

    const checkDoor = gameInterval(() => {
        if (!doorElement) { clearInterval(checkDoor); return; }
        
        let distToDoor = Math.abs(character.x - doorWorldX);
        if (distToDoor < 60) {
            clearInterval(checkDoor);
            enterDoor();
        }
    }, 100);
}

function enterDoor() {
    level++;
    if (doorElement) { doorElement.remove(); doorElement = null; }
    if (level >= maps.length) {
        showEndText('Sieg! Alle Level geschafft!');
        return;
    }
    setMap(maps[level]);
    // Reset Player
    character.x = 300;
    character.health = 150;
    character.imgElement.style.left = character.x + 'px';
    spawnOrcsForLevel(level);
}

// --- PLAYER STEUERUNG ---

function spaceKeyPressed(){
    if(character.isAttacking || gameOver) return;
    character.isAttacking = true;
    character.animateOnce('./img/Alchemist/Slashing/0_Bloody_Alchemist_Slashing_000.png', 0, 11, 40);

    setTimeout(() => {
        currentOrcs.forEach(o => {
            if (o.dead) return;
            const dist = Math.abs(character.x - o.x);
            if (dist < 150) { o.hurt(15); }
        });
    }, 150);

    setTimeout(() => { character.isAttacking = false; }, 440);
}

function rightKeyPressed(){
    if(gameOver) return;
    character.direction = 1;
    character.x += character.speed;
    character.imgElement.style.left = character.x + 'px';
    character.imgElement.style.transform = `scaleX(1)`;

    if (!character.img.includes('Running')) {
        character.img = './img/Alchemist/Running/0_Bloody_Alchemist_Running_000.png';
        character.animate(0, 11, 45);
    }
}

function leftKeyPressed(){
    if(gameOver) return;
    character.direction = -1;
    character.x -= character.speed;
    character.imgElement.style.left = character.x + 'px';
    character.imgElement.style.transform = `scaleX(-1)`;

    if (!character.img.includes('Running')) {
        character.img = './img/Alchemist/Running/0_Bloody_Alchemist_Running_000.png';
        character.animate(0, 11, 45);
    }
}

function stopMovement(){
    if (gameOver) return;
    if (!character.img.includes('Idle') && !character.isAttacking) {
        character.img = './img/Alchemist/Idle/0_Bloody_Alchemist_Idle_000.png';
        character.animate(0, 17, 70);
    }
}

function rightKeyReleased(){ stopMovement(); }
function leftKeyReleased(){ stopMovement(); }

function upKeyPressed(){
    if (character.isJumping || gameOver) return;
    character.img = './img/Alchemist/Jump Start/0_Bloody_Alchemist_Jump Start_000.png';
    character.animate(0, 5, 80);
    character.jump();
}

// --- START ---
spawnOrcsForLevel(level);

function showEndText(text) {
    const el = document.createElement('div');
    el.style = "position:fixed; left:50%; top:40%; transform:translate(-50%,-50%); font-size:80px; color:white; background:rgba(0,0,0,0.7); padding:20px; z-index:10000; font-family:sans-serif;";
    el.innerText = text;
    document.body.appendChild(el);
}
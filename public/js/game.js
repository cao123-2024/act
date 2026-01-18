class ThunderFighterGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.screens = {
            menu: document.getElementById('menuScreen'),
            join: document.getElementById('joinScreen'),
            lobby: document.getElementById('lobbyScreen'),
            rules: document.getElementById('rulesScreen'),
            game: document.getElementById('gameScreen'),
            gameOver: document.getElementById('gameOverScreen')
        };
        
        this.players = new Map();
        this.localPlayer = null;
        this.enemies = [];
        this.bullets = [];
        this.missiles = [];
        this.explosions = [];
        this.particles = [];
        
        this.gameStarted = false;
        this.lastEnemySpawn = 0;
        this.lastShot = 0;
        this.enemySpawnInterval = 5000;
        this.shootInterval = 500;
        this.enemyCounter = 0;
        this.bigEnemyCounter = 0;
        
        this.keys = {};
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
        
        this.setupUI();
        this.setupControls();
    }
    
    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    setupUI() {
        document.getElementById('createRoomBtn').addEventListener('click', () => {
            window.networkManager.createRoom();
        });
        
        document.getElementById('joinRoomBtn').addEventListener('click', () => {
            this.showScreen('join');
            window.networkManager.getRooms();
        });
        
        document.getElementById('rulesBtn').addEventListener('click', () => {
            this.showScreen('rules');
        });
        
        document.getElementById('backFromJoinBtn').addEventListener('click', () => {
            this.showScreen('menu');
        });
        
        document.getElementById('backFromRulesBtn').addEventListener('click', () => {
            this.showScreen('menu');
        });
        
        document.getElementById('joinBtn').addEventListener('click', () => {
            const roomCode = document.getElementById('roomCodeInput').value.toUpperCase();
            if (roomCode.length === 6) {
                window.networkManager.joinRoom(roomCode);
            }
        });
        
        document.getElementById('startGameBtn').addEventListener('click', () => {
            window.networkManager.startGame();
        });
        
        document.getElementById('leaveLobbyBtn').addEventListener('click', () => {
            location.reload();
        });
        
        document.getElementById('buyShipBtn').addEventListener('click', () => {
            if (this.localPlayer && this.localPlayer.coins >= 50 && !this.localPlayer.hasMainShip) {
                window.networkManager.buyMainShip();
            }
        });
        
        document.getElementById('upgradeBtn').addEventListener('click', () => {
            if (this.localPlayer && this.localPlayer.level > 0 && this.localPlayer.level < 10) {
                const cost = 100 * this.localPlayer.level;
                if (this.localPlayer.coins >= cost) {
                    window.networkManager.upgradeShip();
                }
            }
        });
        
        document.getElementById('playAgainBtn').addEventListener('click', () => {
            location.reload();
        });
        
        document.getElementById('mainMenuBtn').addEventListener('click', () => {
            location.reload();
        });
    }
    
    setupControls() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;
            
            if (this.gameStarted && this.localPlayer && this.localPlayer.hasMainShip) {
                if (e.key.toLowerCase() === 'e' && this.localPlayer.level >= 2) {
                    this.useSkill();
                }
                
                if (e.key === ' ' && this.localPlayer.level >= 3) {
                    e.preventDefault();
                    this.useUltimate();
                }
            }
        });
        
        window.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });
    }
    
    showScreen(screenName) {
        Object.values(this.screens).forEach(screen => {
            screen.classList.remove('active');
        });
        this.screens[screenName].classList.add('active');
    }
    
    onRoomCreated(data) {
        this.initializeLocalPlayer(data);
        document.getElementById('roomCode').textContent = data.roomId;
        this.showScreen('lobby');
        this.updateLobbyPlayers();
    }
    
    onRoomJoined(data) {
        this.initializeLocalPlayer(data);
        document.getElementById('roomCode').textContent = data.roomId;
        this.showScreen('lobby');
    }
    
    initializeLocalPlayer(data) {
        this.localPlayer = {
            id: data.playerId,
            x: this.canvas.width / 2,
            y: this.canvas.height - 150,
            width: 50,
            height: 50,
            speed: 5,
            health: data.playerData.health,
            maxHealth: data.playerData.maxHealth,
            coins: data.playerData.coins,
            level: data.playerData.level,
            hasMainShip: data.playerData.hasMainShip,
            skillCooldown: 0,
            ultimateCharge: 0,
            score: 0,
            damage: 1,
            kills: 0,
            color: this.getRandomShipColor()
        };
        
        this.players.set(data.playerId, this.localPlayer);
    }
    
    onPlayerJoined(data) {
        const player = {
            id: data.playerId,
            x: this.canvas.width / 2,
            y: this.canvas.height - 150,
            width: 50,
            height: 50,
            health: data.playerData.health,
            maxHealth: data.playerData.maxHealth,
            coins: data.playerData.coins,
            level: data.playerData.level,
            hasMainShip: data.playerData.hasMainShip,
            score: 0,
            color: this.getRandomShipColor()
        };
        
        this.players.set(data.playerId, player);
        this.updateLobbyPlayers();
    }
    
    onPlayerLeft(data) {
        this.players.delete(data.playerId);
        this.updateLobbyPlayers();
    }
    
    updateLobbyPlayers() {
        const playersList = document.getElementById('playersList');
        playersList.innerHTML = '<h3>玩家列表</h3>';
        
        this.players.forEach((player, id) => {
            const playerItem = document.createElement('div');
            playerItem.className = 'player-item';
            playerItem.innerHTML = `
                <span>玩家 ${id.substring(0, 6)}${id === this.localPlayer.id ? ' (你)' : ''}</span>
                <span style="color: ${player.color}">●</span>
            `;
            playersList.appendChild(playerItem);
        });
        
        const startBtn = document.getElementById('startGameBtn');
        startBtn.disabled = this.players.size < 2;
    }
    
    displayRoomsList(rooms) {
        const roomsList = document.getElementById('roomsList');
        roomsList.innerHTML = '<h3>可用房间</h3>';
        
        if (rooms.length === 0) {
            roomsList.innerHTML += '<p style="text-align: center; opacity: 0.5;">暂无可用房间</p>';
            return;
        }
        
        rooms.forEach(room => {
            const roomItem = document.createElement('div');
            roomItem.className = 'room-item';
            roomItem.innerHTML = `
                <div>
                    <strong>房间 ${room.id}</strong>
                    <div style="font-size: 0.9rem; opacity: 0.7;">玩家: ${room.players}/${room.maxPlayers}</div>
                </div>
            `;
            roomItem.addEventListener('click', () => {
                window.networkManager.joinRoom(room.id);
            });
            roomsList.appendChild(roomItem);
        });
    }
    
    onGameStarted() {
        this.showScreen('game');
        this.gameStarted = true;
        this.lastEnemySpawn = Date.now();
        this.updateHUD();
        this.gameLoop();
    }
    
    onPlayerUpdate(data) {
        const player = this.players.get(data.playerId);
        if (player && data.playerId !== this.localPlayer.id) {
            player.x = data.x;
            player.y = data.y;
        }
    }
    
    onShipPurchased(data) {
        const player = this.players.get(data.playerId);
        if (player) {
            player.hasMainShip = true;
            player.coins = data.coins;
            player.level = data.level;
            
            if (data.playerId === this.localPlayer.id) {
                this.updateHUD();
                document.getElementById('buyShipBtn').style.display = 'none';
                document.getElementById('upgradeBtn').style.display = 'block';
            }
        }
    }
    
    onShipUpgraded(data) {
        const player = this.players.get(data.playerId);
        if (player) {
            player.level = data.level;
            player.coins = data.coins;
            player.maxHealth = data.maxHealth;
            
            if (data.playerId === this.localPlayer.id) {
                this.updateEnemySpawnRate();
                this.updateDamage();
                this.updateHUD();
            }
        }
    }
    
    onBulletFired(data) {
        if (data.playerId !== this.localPlayer.id) {
            this.bullets.push({
                x: data.x,
                y: data.y,
                vx: data.vx,
                vy: data.vy,
                damage: data.damage,
                owner: data.playerId,
                radius: 5,
                color: this.players.get(data.playerId)?.color || '#fff'
            });
        }
    }
    
    onSkillUsed(data) {
        const player = this.players.get(data.playerId);
        if (player) {
            this.missiles.push({
                x: data.x,
                y: data.y,
                target: data.target,
                speed: 8,
                damage: 5,
                owner: data.playerId,
                radius: 8,
                trail: []
            });
        }
    }
    
    onUltimateUsed(data) {
        this.createUltimateEffect(data);
    }
    
    onHitConfirmed(data) {
        this.createHitEffect(data.x, data.y, data.damage);
    }
    
    onEnemyDestroyed(data) {
        const index = this.enemies.findIndex(e => e.id === data.enemyId);
        if (index !== -1) {
            this.createExplosion(this.enemies[index].x, this.enemies[index].y, this.enemies[index].isBig);
            this.enemies.splice(index, 1);
        }
    }
    
    getRandomShipColor() {
        const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#f7b731', '#5f27cd', '#00d2d3', '#ff9ff3'];
        return colors[Math.floor(Math.random() * colors.length)];
    }
    
    updateEnemySpawnRate() {
        const level = this.localPlayer.level;
        if (level === 1) {
            this.enemySpawnInterval = 5000;
        } else if (level === 2) {
            this.enemySpawnInterval = 3000;
        } else if (level >= 3) {
            this.enemySpawnInterval = 2000;
        }
    }
    
    updateDamage() {
        const level = this.localPlayer.level;
        if (level <= 4) {
            this.localPlayer.damage = level;
        } else {
            this.localPlayer.damage = 4 + (level - 4) * 2;
        }
    }
    
    updateHUD() {
        document.getElementById('coins').textContent = this.localPlayer.coins;
        document.getElementById('level').textContent = this.localPlayer.level;
        document.getElementById('score').textContent = `Score: ${this.localPlayer.score}`;
        
        const healthPercent = (this.localPlayer.health / this.localPlayer.maxHealth) * 100;
        const healthBar = document.getElementById('healthBar');
        healthBar.style.width = healthPercent + '%';
        document.getElementById('healthText').textContent = 
            `${Math.max(0, this.localPlayer.health)}/${this.localPlayer.maxHealth}`;
        
        if (this.localPlayer.level > 0) {
            const upgradeCost = 100 * this.localPlayer.level;
            document.getElementById('upgradeCost').textContent = upgradeCost;
            
            if (this.localPlayer.level >= 10) {
                document.getElementById('upgradeBtn').style.display = 'none';
            }
        }
    }
    
    gameLoop() {
        if (!this.gameStarted) return;
        
        this.update();
        this.render();
        
        requestAnimationFrame(() => this.gameLoop());
    }
    
    update() {
        if (!this.localPlayer || !this.localPlayer.hasMainShip) return;
        
        if (this.localPlayer.health <= 0) {
            this.endGame();
            return;
        }
        
        this.updateLocalPlayer();
        this.updateEnemies();
        this.updateBullets();
        this.updateMissiles();
        this.updateExplosions();
        this.updateParticles();
        this.updateSkillCooldowns();
        
        const now = Date.now();
        if (now - this.lastEnemySpawn > this.enemySpawnInterval) {
            this.spawnEnemy();
            this.lastEnemySpawn = now;
        }
        
        if (now - this.lastShot > this.shootInterval) {
            this.shoot();
            this.lastShot = now;
        }
    }
    
    updateLocalPlayer() {
        let moved = false;
        
        if ((this.keys['a'] || this.keys['arrowleft']) && this.localPlayer.x > 25) {
            this.localPlayer.x -= this.localPlayer.speed;
            moved = true;
        }
        if ((this.keys['d'] || this.keys['arrowright']) && this.localPlayer.x < this.canvas.width - 25) {
            this.localPlayer.x += this.localPlayer.speed;
            moved = true;
        }
        
        if (moved) {
            window.networkManager.sendPlayerUpdate({
                x: this.localPlayer.x,
                y: this.localPlayer.y
            });
        }
    }
    
    spawnEnemy() {
        if (!this.localPlayer.hasMainShip) return;
        
        this.enemyCounter++;
        
        const shouldSpawnBig = this.enemyCounter % 10 === 0 && this.localPlayer.level >= 4;
        
        const enemy = {
            id: Date.now() + Math.random(),
            x: Math.random() * (this.canvas.width - 60) + 30,
            y: -50,
            width: shouldSpawnBig ? 60 : 40,
            height: shouldSpawnBig ? 60 : 40,
            speed: shouldSpawnBig ? 1.5 : 2,
            health: shouldSpawnBig ? 20 : (this.localPlayer.level >= 4 ? 2 : 1),
            maxHealth: shouldSpawnBig ? 20 : (this.localPlayer.level >= 4 ? 2 : 1),
            isBig: shouldSpawnBig
        };
        
        this.enemies.push(enemy);
    }
    
    updateEnemies() {
        this.enemies.forEach((enemy, index) => {
            enemy.y += enemy.speed;
            
            if (enemy.y > this.canvas.height + 50) {
                this.enemies.splice(index, 1);
                return;
            }
            
            if (this.localPlayer && this.checkCollision(enemy, this.localPlayer)) {
                this.localPlayer.health -= 10;
                this.createExplosion(enemy.x, enemy.y, enemy.isBig);
                this.enemies.splice(index, 1);
                this.updateHUD();
                return;
            }
            
            this.players.forEach(player => {
                if (player.id !== this.localPlayer.id && player.hasMainShip) {
                    if (this.checkCollision(enemy, player)) {
                        this.createExplosion(enemy.x, enemy.y, enemy.isBig);
                        this.enemies.splice(index, 1);
                    }
                }
            });
        });
    }
    
    shoot() {
        if (!this.localPlayer || !this.localPlayer.hasMainShip) return;
        
        const bullet = {
            x: this.localPlayer.x,
            y: this.localPlayer.y - 30,
            vx: 0,
            vy: -10,
            damage: this.localPlayer.damage,
            owner: this.localPlayer.id,
            radius: 5,
            color: this.localPlayer.color
        };
        
        this.bullets.push(bullet);
        
        window.networkManager.shoot(bullet);
    }
    
    updateBullets() {
        this.bullets.forEach((bullet, bIndex) => {
            bullet.x += bullet.vx;
            bullet.y += bullet.vy;
            
            if (bullet.y < -10 || bullet.y > this.canvas.height + 10 ||
                bullet.x < -10 || bullet.x > this.canvas.width + 10) {
                this.bullets.splice(bIndex, 1);
                return;
            }
            
            if (bullet.owner === this.localPlayer.id) {
                this.enemies.forEach((enemy, eIndex) => {
                    const dx = bullet.x - enemy.x;
                    const dy = bullet.y - enemy.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    
                    if (distance < bullet.radius + enemy.width / 2) {
                        enemy.health -= bullet.damage;
                        this.createHitEffect(enemy.x, enemy.y, bullet.damage);
                        this.bullets.splice(bIndex, 1);
                        
                        if (enemy.health <= 0) {
                            this.localPlayer.coins += 10;
                            this.localPlayer.score += enemy.isBig ? 50 : 10;
                            this.localPlayer.kills++;
                            this.localPlayer.ultimateCharge += enemy.isBig ? 10 : 5;
                            if (this.localPlayer.ultimateCharge > 100) {
                                this.localPlayer.ultimateCharge = 100;
                            }
                            this.createExplosion(enemy.x, enemy.y, enemy.isBig);
                            this.enemies.splice(eIndex, 1);
                            this.updateHUD();
                            
                            window.networkManager.reportEnemyKilled({ enemyId: enemy.id });
                        }
                    }
                });
                
                this.players.forEach(player => {
                    if (player.id !== this.localPlayer.id && player.hasMainShip) {
                        const dx = bullet.x - player.x;
                        const dy = bullet.y - player.y;
                        const distance = Math.sqrt(dx * dx + dy * dy);
                        
                        if (distance < bullet.radius + player.width / 2) {
                            this.localPlayer.coins += 20;
                            this.localPlayer.score += 20;
                            this.localPlayer.ultimateCharge += 10;
                            if (this.localPlayer.ultimateCharge > 100) {
                                this.localPlayer.ultimateCharge = 100;
                            }
                            this.updateHUD();
                            this.bullets.splice(bIndex, 1);
                            
                            window.networkManager.reportHit({
                                x: player.x,
                                y: player.y,
                                damage: bullet.damage,
                                targetId: player.id
                            });
                        }
                    }
                });
            }
            
            this.bullets.forEach((otherBullet, obIndex) => {
                if (bIndex !== obIndex && bullet.owner !== otherBullet.owner) {
                    const dx = bullet.x - otherBullet.x;
                    const dy = bullet.y - otherBullet.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    
                    if (distance < bullet.radius + otherBullet.radius) {
                        this.createExplosion(bullet.x, bullet.y, false);
                        this.bullets.splice(Math.max(bIndex, obIndex), 1);
                        this.bullets.splice(Math.min(bIndex, obIndex), 1);
                    }
                }
            });
        });
    }
    
    useSkill() {
        if (this.localPlayer.skillCooldown > 0) return;
        
        let target = null;
        let minDist = Infinity;
        
        this.players.forEach(player => {
            if (player.id !== this.localPlayer.id && player.hasMainShip) {
                const dist = Math.abs(player.x - this.localPlayer.x);
                if (dist < minDist) {
                    minDist = dist;
                    target = player;
                }
            }
        });
        
        this.enemies.forEach(enemy => {
            const dist = Math.sqrt(
                Math.pow(enemy.x - this.localPlayer.x, 2) + 
                Math.pow(enemy.y - this.localPlayer.y, 2)
            );
            if (dist < minDist) {
                minDist = dist;
                target = enemy;
            }
        });
        
        if (target) {
            const missile = {
                x: this.localPlayer.x,
                y: this.localPlayer.y - 30,
                target: { x: target.x, y: target.y },
                speed: 8,
                damage: 5,
                owner: this.localPlayer.id,
                radius: 8,
                trail: []
            };
            
            this.missiles.push(missile);
            this.localPlayer.skillCooldown = 10000;
            
            window.networkManager.useSkill(missile);
        }
    }
    
    updateMissiles() {
        this.missiles.forEach((missile, index) => {
            if (missile.target) {
                const dx = missile.target.x - missile.x;
                const dy = missile.target.y - missile.y;
                const angle = Math.atan2(dy, dx);
                
                missile.x += Math.cos(angle) * missile.speed;
                missile.y += Math.sin(angle) * missile.speed;
            } else {
                missile.y -= missile.speed;
            }
            
            missile.trail.push({ x: missile.x, y: missile.y });
            if (missile.trail.length > 10) {
                missile.trail.shift();
            }
            
            if (missile.y < -50 || missile.y > this.canvas.height + 50 ||
                missile.x < -50 || missile.x > this.canvas.width + 50) {
                this.missiles.splice(index, 1);
                return;
            }
            
            if (missile.owner === this.localPlayer.id) {
                this.enemies.forEach((enemy, eIndex) => {
                    const dx = missile.x - enemy.x;
                    const dy = missile.y - enemy.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    
                    if (distance < missile.radius + enemy.width / 2) {
                        enemy.health -= missile.damage;
                        this.createExplosion(missile.x, missile.y, false);
                        this.missiles.splice(index, 1);
                        
                        if (enemy.health <= 0) {
                            this.localPlayer.coins += 10;
                            this.localPlayer.score += enemy.isBig ? 50 : 10;
                            this.localPlayer.kills++;
                            this.localPlayer.ultimateCharge += 5;
                            if (this.localPlayer.ultimateCharge > 100) {
                                this.localPlayer.ultimateCharge = 100;
                            }
                            this.createExplosion(enemy.x, enemy.y, enemy.isBig);
                            this.enemies.splice(eIndex, 1);
                            this.updateHUD();
                        }
                    }
                });
            }
        });
    }
    
    useUltimate() {
        if (this.localPlayer.ultimateCharge < 100) return;
        
        this.localPlayer.ultimateCharge = 0;
        
        const ultimateData = {
            x: this.localPlayer.x,
            y: this.localPlayer.y,
            playerId: this.localPlayer.id
        };
        
        this.createUltimateEffect(ultimateData);
        
        this.enemies.forEach((enemy, index) => {
            if (Math.abs(enemy.x - this.localPlayer.x) < 200) {
                this.createExplosion(enemy.x, enemy.y, enemy.isBig);
                this.localPlayer.coins += 10;
                this.localPlayer.score += enemy.isBig ? 50 : 10;
                this.localPlayer.kills++;
                this.enemies.splice(index, 1);
            }
        });
        
        this.updateHUD();
        
        window.networkManager.useUltimate(ultimateData);
    }
    
    createUltimateEffect(data) {
        for (let i = 0; i < 50; i++) {
            const angle = (Math.PI * 2 * i) / 50;
            this.particles.push({
                x: data.x,
                y: data.y,
                vx: Math.cos(angle) * 10,
                vy: Math.sin(angle) * 10,
                life: 60,
                maxLife: 60,
                radius: 8,
                color: '#f5576c'
            });
        }
    }
    
    updateSkillCooldowns() {
        if (this.localPlayer.skillCooldown > 0) {
            this.localPlayer.skillCooldown -= 16;
            if (this.localPlayer.skillCooldown < 0) {
                this.localPlayer.skillCooldown = 0;
            }
        }
        
        const skillBar = document.getElementById('skillBar');
        const skillPercent = this.localPlayer.level >= 2 ? 
            ((10000 - this.localPlayer.skillCooldown) / 10000) * 100 : 0;
        skillBar.style.width = skillPercent + '%';
        
        const ultimateBar = document.getElementById('ultimateBar');
        const ultimatePercent = this.localPlayer.level >= 3 ? 
            this.localPlayer.ultimateCharge : 0;
        ultimateBar.style.width = ultimatePercent + '%';
    }
    
    checkCollision(obj1, obj2) {
        const dx = obj1.x - obj2.x;
        const dy = obj1.y - obj2.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance < (obj1.width + obj2.width) / 2;
    }
    
    createExplosion(x, y, isBig) {
        const particleCount = isBig ? 30 : 15;
        const radius = isBig ? 50 : 30;
        
        for (let i = 0; i < particleCount; i++) {
            const angle = (Math.PI * 2 * i) / particleCount;
            const speed = Math.random() * 5 + 3;
            
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 30,
                maxLife: 30,
                radius: Math.random() * 4 + 2,
                color: ['#ff6b6b', '#f7b731', '#ff9ff3', '#fff'][Math.floor(Math.random() * 4)]
            });
        }
        
        this.explosions.push({
            x: x,
            y: y,
            radius: 0,
            maxRadius: radius,
            life: 20,
            maxLife: 20
        });
    }
    
    createHitEffect(x, y, damage) {
        for (let i = 0; i < 5; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 3 + 1;
            
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 15,
                maxLife: 15,
                radius: 2,
                color: '#fff'
            });
        }
    }
    
    updateExplosions() {
        this.explosions.forEach((explosion, index) => {
            explosion.life--;
            explosion.radius = (1 - explosion.life / explosion.maxLife) * explosion.maxRadius;
            
            if (explosion.life <= 0) {
                this.explosions.splice(index, 1);
            }
        });
    }
    
    updateParticles() {
        this.particles.forEach((particle, index) => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.life--;
            
            if (particle.life <= 0) {
                this.particles.splice(index, 1);
            }
        });
    }
    
    render() {
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.renderExplosions();
        this.renderParticles();
        this.renderEnemies();
        this.renderBullets();
        this.renderMissiles();
        this.renderPlayers();
    }
    
    renderPlayers() {
        this.players.forEach(player => {
            if (!player.hasMainShip) return;
            
            this.ctx.save();
            this.ctx.translate(player.x, player.y);
            
            this.ctx.fillStyle = player.color;
            this.ctx.shadowColor = player.color;
            this.ctx.shadowBlur = 15;
            
            this.ctx.beginPath();
            this.ctx.moveTo(0, -25);
            this.ctx.lineTo(-20, 20);
            this.ctx.lineTo(0, 10);
            this.ctx.lineTo(20, 20);
            this.ctx.closePath();
            this.ctx.fill();
            
            this.ctx.shadowBlur = 0;
            
            if (player.id === this.localPlayer.id) {
                this.ctx.strokeStyle = '#fff';
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.arc(0, 0, 35, 0, Math.PI * 2);
                this.ctx.stroke();
            }
            
            this.ctx.restore();
            
            if (player.level > 0) {
                this.ctx.fillStyle = '#fff';
                this.ctx.font = 'bold 14px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.fillText(`Lv.${player.level}`, player.x, player.y + 40);
            }
        });
    }
    
    renderEnemies() {
        this.enemies.forEach(enemy => {
            this.ctx.fillStyle = enemy.isBig ? '#ff3838' : '#ff6b6b';
            this.ctx.shadowColor = enemy.isBig ? '#ff3838' : '#ff6b6b';
            this.ctx.shadowBlur = 10;
            
            this.ctx.save();
            this.ctx.translate(enemy.x, enemy.y);
            this.ctx.rotate(Math.PI);
            
            this.ctx.beginPath();
            this.ctx.moveTo(0, -enemy.width / 2);
            this.ctx.lineTo(-enemy.width / 2, enemy.width / 2);
            this.ctx.lineTo(0, enemy.width / 3);
            this.ctx.lineTo(enemy.width / 2, enemy.width / 2);
            this.ctx.closePath();
            this.ctx.fill();
            
            this.ctx.restore();
            
            this.ctx.shadowBlur = 0;
            
            if (enemy.health < enemy.maxHealth) {
                const barWidth = enemy.width;
                const barHeight = 5;
                const healthPercent = enemy.health / enemy.maxHealth;
                
                this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                this.ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.height / 2 - 10, barWidth, barHeight);
                
                this.ctx.fillStyle = '#4ecdc4';
                this.ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.height / 2 - 10, barWidth * healthPercent, barHeight);
            }
        });
    }
    
    renderBullets() {
        this.bullets.forEach(bullet => {
            this.ctx.fillStyle = bullet.color;
            this.ctx.shadowColor = bullet.color;
            this.ctx.shadowBlur = 10;
            
            this.ctx.beginPath();
            this.ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.shadowBlur = 0;
        });
    }
    
    renderMissiles() {
        this.missiles.forEach(missile => {
            missile.trail.forEach((pos, index) => {
                const opacity = index / missile.trail.length;
                this.ctx.fillStyle = `rgba(245, 87, 108, ${opacity})`;
                this.ctx.beginPath();
                this.ctx.arc(pos.x, pos.y, missile.radius * opacity, 0, Math.PI * 2);
                this.ctx.fill();
            });
            
            this.ctx.fillStyle = '#f5576c';
            this.ctx.shadowColor = '#f5576c';
            this.ctx.shadowBlur = 15;
            
            this.ctx.beginPath();
            this.ctx.arc(missile.x, missile.y, missile.radius, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.shadowBlur = 0;
        });
    }
    
    renderExplosions() {
        this.explosions.forEach(explosion => {
            const alpha = explosion.life / explosion.maxLife;
            
            this.ctx.strokeStyle = `rgba(255, 107, 107, ${alpha})`;
            this.ctx.lineWidth = 3;
            this.ctx.beginPath();
            this.ctx.arc(explosion.x, explosion.y, explosion.radius, 0, Math.PI * 2);
            this.ctx.stroke();
            
            this.ctx.strokeStyle = `rgba(247, 183, 49, ${alpha * 0.5})`;
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(explosion.x, explosion.y, explosion.radius * 0.7, 0, Math.PI * 2);
            this.ctx.stroke();
        });
    }
    
    renderParticles() {
        this.particles.forEach(particle => {
            const alpha = particle.life / particle.maxLife;
            
            this.ctx.fillStyle = particle.color.includes('rgba') ? 
                particle.color.replace(/[\d.]+\)$/, alpha + ')') :
                particle.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
            
            this.ctx.beginPath();
            this.ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }
    
    endGame() {
        this.gameStarted = false;
        
        document.getElementById('finalScore').textContent = this.localPlayer.score;
        document.getElementById('finalKills').textContent = this.localPlayer.kills;
        document.getElementById('finalLevel').textContent = this.localPlayer.level;
        
        this.showScreen('gameOver');
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.game = new ThunderFighterGame();
});

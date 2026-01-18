class NetworkManager {
    constructor() {
        this.socket = io();
        this.playerId = null;
        this.roomId = null;
        this.setupSocketEvents();
    }
    
    setupSocketEvents() {
        this.socket.on('roomCreated', (data) => {
            this.playerId = data.playerId;
            this.roomId = data.roomId;
            if (window.game) {
                window.game.onRoomCreated(data);
            }
        });
        
        this.socket.on('roomJoined', (data) => {
            this.playerId = data.playerId;
            this.roomId = data.roomId;
            if (window.game) {
                window.game.onRoomJoined(data);
            }
        });
        
        this.socket.on('playerJoined', (data) => {
            if (window.game) {
                window.game.onPlayerJoined(data);
            }
        });
        
        this.socket.on('playerLeft', (data) => {
            if (window.game) {
                window.game.onPlayerLeft(data);
            }
        });
        
        this.socket.on('gameStarted', () => {
            if (window.game) {
                window.game.onGameStarted();
            }
        });
        
        this.socket.on('playerUpdate', (data) => {
            if (window.game) {
                window.game.onPlayerUpdate(data);
            }
        });
        
        this.socket.on('shipPurchased', (data) => {
            if (window.game) {
                window.game.onShipPurchased(data);
            }
        });
        
        this.socket.on('shipUpgraded', (data) => {
            if (window.game) {
                window.game.onShipUpgraded(data);
            }
        });
        
        this.socket.on('bulletFired', (data) => {
            if (window.game) {
                window.game.onBulletFired(data);
            }
        });
        
        this.socket.on('skillUsed', (data) => {
            if (window.game) {
                window.game.onSkillUsed(data);
            }
        });
        
        this.socket.on('ultimateUsed', (data) => {
            if (window.game) {
                window.game.onUltimateUsed(data);
            }
        });
        
        this.socket.on('hitConfirmed', (data) => {
            if (window.game) {
                window.game.onHitConfirmed(data);
            }
        });
        
        this.socket.on('enemyDestroyed', (data) => {
            if (window.game) {
                window.game.onEnemyDestroyed(data);
            }
        });
        
        this.socket.on('roomsList', (rooms) => {
            if (window.game) {
                window.game.displayRoomsList(rooms);
            }
        });
        
        this.socket.on('error', (message) => {
            alert(message);
        });
    }
    
    createRoom() {
        this.socket.emit('createRoom');
    }
    
    joinRoom(roomId) {
        this.socket.emit('joinRoom', roomId);
    }
    
    getRooms() {
        this.socket.emit('getRooms');
    }
    
    startGame() {
        this.socket.emit('startGame');
    }
    
    sendPlayerUpdate(data) {
        this.socket.emit('playerUpdate', data);
    }
    
    buyMainShip() {
        this.socket.emit('buyMainShip');
    }
    
    upgradeShip() {
        this.socket.emit('upgradeShip');
    }
    
    shoot(bulletData) {
        this.socket.emit('shoot', bulletData);
    }
    
    useSkill(skillData) {
        this.socket.emit('useSkill', skillData);
    }
    
    useUltimate(ultimateData) {
        this.socket.emit('useUltimate', ultimateData);
    }
    
    reportHit(hitData) {
        this.socket.emit('hitDetected', hitData);
    }
    
    reportEnemyKilled(enemyData) {
        this.socket.emit('enemyKilled', enemyData);
    }
}

window.networkManager = new NetworkManager();

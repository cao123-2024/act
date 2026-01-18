const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

const rooms = new Map();
const players = new Map();

class GameRoom {
  constructor(roomId) {
    this.id = roomId;
    this.players = [];
    this.gameState = {
      enemies: [],
      bullets: [],
      powerups: [],
      enemySpawnCounter: 0
    };
    this.gameStarted = false;
    this.lastUpdate = Date.now();
  }

  addPlayer(playerId, playerData) {
    if (this.players.length < 4) {
      this.players.push({ id: playerId, ...playerData });
      return true;
    }
    return false;
  }

  removePlayer(playerId) {
    this.players = this.players.filter(p => p.id !== playerId);
    if (this.players.length === 0) {
      return true;
    }
    return false;
  }

  startGame() {
    this.gameStarted = true;
    this.lastUpdate = Date.now();
  }

  update() {
    if (!this.gameStarted) return;

    const now = Date.now();
    const deltaTime = now - this.lastUpdate;
    this.lastUpdate = now;

    return this.gameState;
  }
}

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  socket.on('createRoom', () => {
    const roomId = generateRoomId();
    const room = new GameRoom(roomId);
    rooms.set(roomId, room);
    
    socket.join(roomId);
    players.set(socket.id, roomId);
    
    const playerData = {
      x: 400,
      y: 500,
      health: 100,
      maxHealth: 100,
      coins: 50,
      level: 0,
      hasMainShip: false,
      skillCooldown: 0,
      ultimateCharge: 0,
      score: 0
    };
    
    room.addPlayer(socket.id, playerData);
    
    socket.emit('roomCreated', { roomId, playerId: socket.id, playerData });
    console.log(`Room created: ${roomId}`);
  });

  socket.on('joinRoom', (roomId) => {
    const room = rooms.get(roomId);
    
    if (!room) {
      socket.emit('error', 'Room not found');
      return;
    }
    
    if (room.players.length >= 4) {
      socket.emit('error', 'Room is full');
      return;
    }
    
    socket.join(roomId);
    players.set(socket.id, roomId);
    
    const playerData = {
      x: 400,
      y: 500,
      health: 100,
      maxHealth: 100,
      coins: 50,
      level: 0,
      hasMainShip: false,
      skillCooldown: 0,
      ultimateCharge: 0,
      score: 0
    };
    
    room.addPlayer(socket.id, playerData);
    
    socket.emit('roomJoined', { roomId, playerId: socket.id, playerData });
    io.to(roomId).emit('playerJoined', { 
      playerId: socket.id, 
      playerData,
      totalPlayers: room.players.length 
    });
    
    console.log(`Player ${socket.id} joined room ${roomId}`);
  });

  socket.on('getRooms', () => {
    const availableRooms = Array.from(rooms.entries())
      .filter(([_, room]) => room.players.length < 4)
      .map(([id, room]) => ({
        id,
        players: room.players.length,
        maxPlayers: 4
      }));
    
    socket.emit('roomsList', availableRooms);
  });

  socket.on('startGame', () => {
    const roomId = players.get(socket.id);
    const room = rooms.get(roomId);
    
    if (room && room.players.length >= 2) {
      room.startGame();
      io.to(roomId).emit('gameStarted');
      console.log(`Game started in room ${roomId}`);
    }
  });

  socket.on('playerUpdate', (data) => {
    const roomId = players.get(socket.id);
    if (roomId) {
      socket.to(roomId).emit('playerUpdate', {
        playerId: socket.id,
        ...data
      });
    }
  });

  socket.on('buyMainShip', () => {
    const roomId = players.get(socket.id);
    const room = rooms.get(roomId);
    
    if (room) {
      const player = room.players.find(p => p.id === socket.id);
      if (player && player.coins >= 50 && !player.hasMainShip) {
        player.coins -= 50;
        player.hasMainShip = true;
        player.level = 1;
        player.maxHealth = 100;
        player.health = 100;
        
        io.to(roomId).emit('shipPurchased', {
          playerId: socket.id,
          coins: player.coins,
          level: player.level
        });
      }
    }
  });

  socket.on('upgradeShip', () => {
    const roomId = players.get(socket.id);
    const room = rooms.get(roomId);
    
    if (room) {
      const player = room.players.find(p => p.id === socket.id);
      if (player && player.level > 0 && player.level < 10) {
        const upgradeCost = 100 * player.level;
        if (player.coins >= upgradeCost) {
          player.coins -= upgradeCost;
          player.level++;
          
          if (player.level === 4) {
            player.maxHealth += 50;
            player.health = player.maxHealth;
          }
          
          io.to(roomId).emit('shipUpgraded', {
            playerId: socket.id,
            level: player.level,
            coins: player.coins,
            maxHealth: player.maxHealth
          });
        }
      }
    }
  });

  socket.on('shoot', (bulletData) => {
    const roomId = players.get(socket.id);
    if (roomId) {
      io.to(roomId).emit('bulletFired', {
        playerId: socket.id,
        ...bulletData
      });
    }
  });

  socket.on('useSkill', (skillData) => {
    const roomId = players.get(socket.id);
    if (roomId) {
      io.to(roomId).emit('skillUsed', {
        playerId: socket.id,
        ...skillData
      });
    }
  });

  socket.on('useUltimate', (ultimateData) => {
    const roomId = players.get(socket.id);
    if (roomId) {
      io.to(roomId).emit('ultimateUsed', {
        playerId: socket.id,
        ...ultimateData
      });
    }
  });

  socket.on('hitDetected', (hitData) => {
    const roomId = players.get(socket.id);
    if (roomId) {
      io.to(roomId).emit('hitConfirmed', {
        ...hitData
      });
    }
  });

  socket.on('enemyKilled', (enemyData) => {
    const roomId = players.get(socket.id);
    if (roomId) {
      io.to(roomId).emit('enemyDestroyed', {
        playerId: socket.id,
        ...enemyData
      });
    }
  });

  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    
    const roomId = players.get(socket.id);
    if (roomId) {
      const room = rooms.get(roomId);
      if (room) {
        const shouldDelete = room.removePlayer(socket.id);
        
        io.to(roomId).emit('playerLeft', { 
          playerId: socket.id,
          remainingPlayers: room.players.length 
        });
        
        if (shouldDelete) {
          rooms.delete(roomId);
          console.log(`Room ${roomId} deleted`);
        }
      }
      players.delete(socket.id);
    }
  });
});

function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

server.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log('🚀 Thunder Fighter Server Started!');
  console.log('='.repeat(50));
  console.log(`Server running on port: ${PORT}`);
  console.log(`Local:   http://localhost:${PORT}`);
  
  const { networkInterfaces } = require('os');
  const nets = networkInterfaces();
  
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`Network: http://${net.address}:${PORT}`);
      }
    }
  }
  
  console.log('='.repeat(50));
});

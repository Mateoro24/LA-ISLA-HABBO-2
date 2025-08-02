import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { 
  initializeGameState, 
  applyDiceEffect, 
  checkWinCondition,
  getNextPlayer,
  createRoundBasedTurnOrder
} from "../gameLogic";

export type GamePhase = "setup" | "playing" | "ended" | "auth";

export interface Player {
  id: string;
  serverId?: string;
  localId?: string;
  name: string;
  teamColor: string;
  code: string;
  position: [number, number, number];
  spriteIndex: number;
  isNPC: boolean;
}

export interface Team {
  id: string;
  color: string;
  players: string[];
  raftPosition: [number, number, number];
  planksToIsland: number;
  distanceToIsland: number;
}

export interface Plank {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number];
  color: string;
  teamId: string;
}

export interface Island {
  position: [number, number, number];
}

export interface DiceHistoryEntry {
  id: string;
  playerName: string;
  playerCode: string;
  teamColor: string;
  diceResult: number;
  effect: string;
  timestamp: Date;
}

interface HabboUser {
  uniqueId: string;
  name: string;
  figureString: string;
  motto: string;
}

interface LocalGameConfig {
  playersPerTeam: number;
  numTeams: number;
  playerNames: string[];
  playerTypes: ('player' | 'npc')[];
}

interface BridgeGameState {
  gamePhase: 'auth' | 'setup' | 'playing' | 'ended';
  teams: Team[];
  players: Player[];
  planks: Plank[];
  island: Island;
  turnOrder: string[];
  currentTurnIndex: number;
  currentPlayer: Player | null;
  currentRound: number;
  winningTeam: string | null;
  diceHistory: DiceHistoryEntry[];
  playersPerTeam: number;
  numTeams: number;
  playerNames: string[];
  currentTeam: number;
  teamProgress: number[];
  distanceToIsland: number;
  winner: number | null;
  authenticatedUser: HabboUser | null;
  gameMode: 'online' | 'offline';
  lastLocalGameConfig: LocalGameConfig | null;
  isNPCTurn: boolean;
  npcAction: string;
  onlineRoomId: string | null;
  isOnlineGame: boolean;
  setAuthenticatedUser: (user: HabboUser, mode: 'online' | 'offline') => void;
  initializeGame: (playersPerTeam: number, numTeams: number, playerNames: string[], playerTypes?: ('player' | 'npc')[]) => void;
  initializeOnlineGame: (playersPerTeam: number, numTeams: number, playerNames: string[], playerTypes: ('player' | 'npc')[], roomId: string, serverGameState: any) => void;
  rollDice: (result: number) => void;
  nextTurn: () => void;
  addProgress: (teamIndex: number, amount: number) => void;
  resetGame: () => void;
  resetToMenu: () => void;
  replayLastLocalGame: () => void;
  startAutoNPCTurn: () => void;
  pollGameState: () => void;
}

export const useBridgeGame = create<BridgeGameState>()(
  subscribeWithSelector((set, get) => ({
    // Initial state
    gamePhase: "auth",
    teams: [],
    players: [],
    planks: [],
    island: { position: [0, 0, 0] },
    turnOrder: [],
    currentTurnIndex: 0,
    currentPlayer: null,
    currentRound: 1,
    winningTeam: null,
    diceHistory: [],
    playersPerTeam: 2,
    numTeams: 2,
    playerNames: [],
    currentTeam: 0,
    teamProgress: [],
    distanceToIsland: 8,
    winner: null,
    authenticatedUser: null,
    gameMode: 'offline',
    lastLocalGameConfig: null,
    isNPCTurn: false,
    npcAction: '',
    onlineRoomId: null,
    isOnlineGame: false,

    setAuthenticatedUser: (user, mode) => set({ 
      authenticatedUser: user, 
      gameMode: mode
    }),

    initializeOnlineGame: (
      playersPerTeam: number, 
      numTeams: number, 
      playerNames: string[], 
      playerTypes: ('player' | 'npc')[],
      roomId: string,
      serverGameState: any
    ) => {
      console.log("Initializing online game with:", { playersPerTeam, numTeams, playerNames, playerTypes, roomId, serverGameState });

      // Get the current user's ID
      const currentUserId = get().authenticatedUser?.uniqueId;

      // Get room details to map player IDs correctly
      fetch(`/api/rooms/${roomId}`)
        .then(response => response.json())
        .then(roomData => {
          if (roomData && roomData.players) {
            // Create players using actual server player IDs
            // In online mode, ALL players are real players (no NPCs)
            const players = roomData.players.map((serverPlayer: any, index: number) => {
              const team = serverGameState.teams.find((team: any) => team.players.includes(serverPlayer.id));
              return {
                id: serverPlayer.id, // This is the server ID used for game logic
                serverId: serverPlayer.id, // Store server ID explicitly
                localId: serverPlayer.id, // Keep consistent mapping
                name: serverPlayer.name, // Use actual player name from server
                isNPC: false, // ALL players are real in online mode
                teamColor: team?.color || 'blue',
                code: `P${index + 1}`,
                position: [0, 0, 0] as [number, number, number],
                spriteIndex: index
              };
            });

            // Find current player based on server turn
            const currentPlayer = players.find(p => p.id === serverGameState.currentPlayerId || p.serverId === serverGameState.currentPlayerId) || players[0];

            console.log('Initialized players:', players.map(p => ({ id: p.id, serverId: p.serverId, localId: p.localId, name: p.name })));
            console.log('Current player:', currentPlayer);
            console.log('Current user ID:', currentUserId);

            // Convert dice history
            const diceHistory = serverGameState.diceHistory.map((entry: any) => {
              const player = players.find(p => p.id === entry.playerId || p.serverId === entry.playerId) || 
                           roomData.players.find((p: any) => p.id === entry.playerId);
              return {
                id: `dice-${entry.timestamp}`,
                playerName: player?.name || entry.playerName || 'Jugador Desconocido',
                playerCode: players.find(p => p.id === entry.playerId)?.code || 'P?',
                teamColor: players.find(p => p.id === entry.playerId)?.teamColor || 'blue',
                diceResult: entry.diceValue,
                effect: entry.effect,
                timestamp: new Date(entry.timestamp)
              };
            });

            // Map server teams to client teams with raft positions
            const mappedTeams = serverGameState.teams.map((team: any, index: number) => ({
              ...team,
              raftPosition: [Math.cos(index * (Math.PI * 2) / serverGameState.teams.length) * 20, 0, Math.sin(index * (Math.PI * 2) / serverGameState.teams.length) * 20] as [number, number, number]
            }));

            set({
              gamePhase: "playing",
              teams: mappedTeams,
              players,
              planks: [], // Online games don't use visual planks
              island: { position: [0, 0, 0] },
              turnOrder: serverGameState.turnOrder,
              currentTurnIndex: serverGameState.currentTurnIndex,
              currentPlayer,
              currentRound: serverGameState.currentRound,
              winningTeam: serverGameState.winningTeam || null,
              diceHistory,
              onlineRoomId: roomId,
              isOnlineGame: true
            });

            // Start polling for game state updates
            const startPolling = () => {
              const interval = setInterval(() => {
                get().pollGameState();
              }, 1000); // Poll every second for online games

              // Store interval reference to clean up later
              (window as any).gamePollingInterval = interval;
            };

            startPolling();
          }
        })
        .catch(error => {
          console.error('Error fetching room details:', error);
        });
    },

    initializeGame: (playersPerTeam: number, numTeams: number, playerNames: string[], playerTypes?: ('player' | 'npc')[]) => {
      console.log("Initializing game with:", { playersPerTeam, numTeams, playerNames, playerTypes });

      // Store config for local games (when playerTypes is provided, it's a local game)
      if (playerTypes) {
        set({
          lastLocalGameConfig: {
            playersPerTeam,
            numTeams,
            playerNames: [...playerNames],
            playerTypes: [...playerTypes]
          }
        });
      }

      const gameState = initializeGameState(playersPerTeam, numTeams, playerNames, playerTypes);

      // Create round-based turn order
      const roundBasedTurnOrder = createRoundBasedTurnOrder(gameState.players, gameState.teams);

      set({
        gamePhase: "playing",
        teams: gameState.teams,
        players: gameState.players,
        planks: gameState.planks,
        island: gameState.island,
        turnOrder: roundBasedTurnOrder,
        currentTurnIndex: 0,
        currentPlayer: gameState.players.find(p => p.id === roundBasedTurnOrder[0]) || null,
        currentRound: 1,
        winningTeam: null,
        diceHistory: []
      });

      // Auto-roll dice for NPCs
      const startAutoNPCTurn = () => {
        const state = get();
        if (state.currentPlayer?.isNPC && state.gamePhase === 'playing') {
          // Set NPC turn state
          set({ isNPCTurn: true, npcAction: `Es el turno de ${state.currentPlayer.name} (NPC)` });

          setTimeout(() => {
            set({ npcAction: `${state.currentPlayer?.name} está preparando el dado...` });

            setTimeout(() => {
              set({ npcAction: `${state.currentPlayer?.name} está lanzando el dado...` });

              setTimeout(() => {
                const diceResult = Math.floor(Math.random() * 6) + 1;
                set({ npcAction: `${state.currentPlayer?.name} obtuvo ${diceResult}` });

                setTimeout(() => {
                  state.rollDice(diceResult);
                  set({ isNPCTurn: false, npcAction: '' });
                }, 2000); // Show result for 2 seconds
              }, 2500); // Show "lanzando..." for 2.5 seconds
            }, 1500); // Show "preparando..." for 1.5 seconds
          }, 1500); // Show turn announcement for 1.5 seconds
        }
      };

      // Start NPC turn if first player is NPC
      setTimeout(startAutoNPCTurn, 100);
    },

    rollDice: async (result: number) => {
      console.log("Rolling dice:", result);
      const state = get();

      if (state.gamePhase !== "playing" || !state.currentPlayer) {
        console.log("Cannot roll dice in current state");
        return;
      }

      // Handle online games differently
      if (state.isOnlineGame && state.onlineRoomId) {
        try {
          const response = await fetch(`/api/rooms/${state.onlineRoomId}/roll-dice`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              playerId: state.currentPlayer.id,
              diceValue: result
            })
          });

          const data = await response.json();

          if (response.ok) {
            // Update local state with server response
            const { gameState } = data;

            // Convert server teams to client format
            const teams = gameState.teams.map((serverTeam: any, index: number) => ({
              ...serverTeam,
              raftPosition: [Math.cos(index * (Math.PI * 2) / gameState.teams.length) * 20, 0, Math.sin(index * (Math.PI * 2) / gameState.teams.length) * 20] as [number, number, number]
            }));

            // Update current player based on server turn
            const currentPlayer = state.players.find(p => p.id === gameState.currentPlayerId) || state.players[0];

            // Convert dice history
            const diceHistory = gameState.diceHistory.map((entry: any) => {
              const player = state.players.find(p => p.id === entry.playerId || p.serverId === entry.playerId);
              return {
                id: `dice-${entry.timestamp}`,
                playerName: player?.name || entry.playerName || 'Jugador Desconocido',
                playerCode: player?.code || 'P?',
                teamColor: player?.teamColor || 'blue',
                diceResult: entry.diceValue,
                effect: entry.effect,
                timestamp: new Date(entry.timestamp)
              };
            });

            set({
              teams,
              currentTurnIndex: gameState.currentTurnIndex,
              currentPlayer,
              currentRound: gameState.currentRound,
              diceHistory,
              winningTeam: gameState.winningTeam || null,
              gamePhase: gameState.winningTeam ? "ended" : "playing"
            });

            // Online games don't have NPCs - all players are real

          } else {
            console.error('Error rolling dice online:', data.error);
            // Show error to user but don't break the game
            set({ npcAction: `Error: ${data.error}` });
            setTimeout(() => set({ npcAction: '' }), 3000);
          }
        } catch (error) {
          console.error('Network error rolling dice:', error);
          set({ npcAction: 'Error de conexión al servidor' });
          setTimeout(() => set({ npcAction: '' }), 3000);
        }
        return;
      }

      // Get dice effect description
      const effects = {
        1: "Añadir tabla a la isla",
        2: "Robar tabla de otro equipo",
        3: "Añadir tabla a ti y otro equipo",
        4: "Intercambiar tablas con equipo",
        5: "Perder una tabla",
        6: "Donar tabla a otro equipo"
      };

      // Create history entry
      const historyEntry: DiceHistoryEntry = {
        id: `dice-${Date.now()}`,
        playerName: state.currentPlayer.name,
        playerCode: state.currentPlayer.code,
        teamColor: state.currentPlayer.teamColor,
        diceResult: result,
        effect: effects[result as keyof typeof effects],
        timestamp: new Date()
      };

      const updatedState = applyDiceEffect(
        result,
        state.currentPlayer,
        state.teams,
        state.players,
        state.planks
      );

      // Update history entry with detailed effect message
      historyEntry.effect = updatedState.effectMessage;

      // Check for win condition
      const winningTeam = checkWinCondition(updatedState.teams);

      if (winningTeam) {
        console.log("Game won by team:", winningTeam.color);
        set({
          gamePhase: "ended",
          teams: updatedState.teams,
          players: updatedState.players,
          planks: updatedState.planks,
          winningTeam: winningTeam.id,
          diceHistory: [historyEntry, ...state.diceHistory]
        });
      } else {
        // Move to next turn - ensure different team
        const currentPlayer = state.currentPlayer;
        const currentTeam = updatedState.teams.find(team => 
          currentPlayer && team.players.includes(currentPlayer.id)
        );

        let nextTurnIndex = (state.currentTurnIndex + 1) % state.turnOrder.length;
        let nextPlayer = updatedState.players.find(p => p.id === state.turnOrder[nextTurnIndex]) || null;
        let attempts = 0;

        // With round-based turn order, just advance to next player
        nextPlayer = updatedState.players.find(p => p.id === state.turnOrder[nextTurnIndex]) || state.currentPlayer;

        // Calculate current round based on total turns completed
        const totalPlayers = state.teams.reduce((sum, team) => sum + team.players.length, 0);
        const newRound = Math.floor((state.currentTurnIndex + 1) / totalPlayers) + 1;

        set({
          teams: updatedState.teams,
          players: updatedState.players,
          planks: updatedState.planks,
          currentTurnIndex: nextTurnIndex,
          currentPlayer: nextPlayer || state.currentPlayer,
          currentRound: newRound,
          diceHistory: [historyEntry, ...state.diceHistory],
          // Clear NPC state when it's a real player's turn
          isNPCTurn: nextPlayer?.isNPC || false,
          npcAction: nextPlayer?.isNPC ? '' : ''
        });

        // In online games, no auto-roll for NPCs since all players are real
        // Players will take their turns manually
      }
    },

    nextTurn: () => {
      const state = get();

      let nextTurnIndex = (state.currentTurnIndex + 1) % state.turnOrder.length;
      let nextPlayer = state.players.find(p => p.id === state.turnOrder[nextTurnIndex]) || state.currentPlayer;

      // Calculate current round based on total turns completed
      const totalPlayers = state.teams.reduce((sum, team) => sum + team.players.length, 0);
      const newRound = Math.floor((nextTurnIndex) / totalPlayers) + 1;

      set({
        currentTurnIndex: nextTurnIndex,
        currentPlayer: nextPlayer,
        currentRound: newRound
      });
    },

    addProgress: (teamIndex: number, amount: number) => {
      const state = get();
      const newProgress = [...state.teamProgress];
      newProgress[teamIndex] = (newProgress[teamIndex] || 0) + amount;
      set({ teamProgress: newProgress });
    },

    startAutoNPCTurn: () => {
      const state = get();
      if (state.currentPlayer?.isNPC && state.gamePhase === 'playing') {
        // Set NPC turn state
        set({ isNPCTurn: true, npcAction: `Es el turno de ${state.currentPlayer.name} (NPC)` });

        setTimeout(() => {
          set({ npcAction: `${state.currentPlayer?.name} está preparando el dado...` });

          setTimeout(() => {
            set({ npcAction: `${state.currentPlayer?.name} está lanzando el dado...` });

            setTimeout(() => {
              const diceResult = Math.floor(Math.random() * 6) + 1;
              set({ npcAction: `${state.currentPlayer?.name} obtuvo ${diceResult}` });

              setTimeout(() => {
                state.rollDice(diceResult);
                set({ isNPCTurn: false, npcAction: '' });
              }, 2000); // Show result for 2 seconds
            }, 2500); // Show "lanzando..." for 2.5 seconds
          }, 1500); // Show "preparando..." for 1.5 seconds
        }, 1500); // Show turn announcement for 1.5 seconds
      }
    },

    // Poll server for game state updates (online games)
    pollGameState: async () => {
      const state = get();
      if (!state.isOnlineGame || !state.onlineRoomId || state.gamePhase === 'ended') return;

      try {
        const response = await fetch(`/api/rooms/${state.onlineRoomId}`);
        const roomData = await response.json();

        if (response.ok && roomData.gameState) {
          // Always update to ensure synchronization
          const gameState = roomData.gameState;

          // Convert server teams to client format
          const teams = gameState.teams.map((serverTeam: any, index: number) => ({
            ...serverTeam,
            raftPosition: [Math.cos(index * (Math.PI * 2) / gameState.teams.length) * 20, 0, Math.sin(index * (Math.PI * 2) / gameState.teams.length) * 20] as [number, number, number]
          }));

          // Update current player based on server turn
          const currentPlayer = state.players.find(p => 
            p.id === gameState.currentPlayerId || 
            (p as any).serverId === gameState.currentPlayerId ||
            (p as any).localId === gameState.currentPlayerId
          );

          // Convert dice history
          const diceHistory = gameState.diceHistory.map((entry: any) => {
            const player = state.players.find(p => p.id === entry.playerId || p.serverId === entry.playerId);
            return {
              id: `dice-${entry.timestamp}`,
              playerName: player?.name || entry.playerName || 'Jugador Desconocido',
              playerCode: player?.code || 'P?',
              teamColor: player?.teamColor || 'blue',
              diceResult: entry.diceValue,
              effect: entry.effect,
              timestamp: new Date(entry.timestamp)
            };
          });

          const updatedState = {
            teams,
            currentTurnIndex: gameState.currentTurnIndex,
            currentPlayer: currentPlayer || state.currentPlayer,
            currentRound: gameState.currentRound,
            diceHistory,
            winningTeam: gameState.winningTeam || null,
            gamePhase: gameState.winningTeam ? "ended" as const : "playing" as const
          };

          // Only update if there are actual changes
          if (gameState.currentTurnIndex !== state.currentTurnIndex ||
              gameState.diceHistory.length !== state.diceHistory.length ||
              gameState.winningTeam !== state.winningTeam) {
            console.log('Updating game state from server:', updatedState);
            set(updatedState);
          }
        }
      } catch (error) {
        console.error('Error polling game state:', error);
        // Don't stop polling on error, just log it
      }
    },

    resetGame: () => set({
        gamePhase: 'auth',
        currentPlayer: null,
        currentTeam: 0,
        teamProgress: [],
        winner: null,
        authenticatedUser: null,
        gameMode: 'offline',
        teams: [],
        players: [],
        planks: [],
        turnOrder: [],
        currentTurnIndex: 0,
        currentRound: 1,
        winningTeam: null,
        diceHistory: []
      }),

    resetToMenu: () => {
      // Clean up polling interval
      if ((window as any).gamePollingInterval) {
        clearInterval((window as any).gamePollingInterval);
        delete (window as any).gamePollingInterval;
      }

      set(() => ({
        gamePhase: "auth",
        teams: [],
        players: [],
        planks: [],
        island: { position: [0, 0, 0] },
        turnOrder: [],
        currentTurnIndex: 0,
        currentPlayer: null,
        currentRound: 1,
        winningTeam: null,
        diceHistory: [],
        currentTeam: 0,
        teamProgress: [],
        winner: null,
        isNPCTurn: false,
        npcAction: '',
        onlineRoomId: null,
        isOnlineGame: false,
        // Maintain authentication data and last game config
        // authenticatedUser, gameMode, and lastLocalGameConfig are preserved
      }));
    },

    replayLastLocalGame: () => {
      const state = get();
      if (state.lastLocalGameConfig) {
        const config = state.lastLocalGameConfig;
        state.initializeGame(
          config.playersPerTeam,
          config.numTeams,
          config.playerNames,
          config.playerTypes
        );
      }
    },
  }))
);
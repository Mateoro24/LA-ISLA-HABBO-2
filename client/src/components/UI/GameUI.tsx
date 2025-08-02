import { useState } from "react";
import { useBridgeGame } from "../../lib/stores/useBridgeGame";
import { Button } from "./button";
import { Card, CardContent, CardHeader, CardTitle } from "./card";
import DiceRoller from "./DiceRoller";
import DiceHistory from "./DiceHistory";
import DraggableElement from "./DraggableElement";
import { Badge } from "./badge";

// Component for togglable team progress display
function TeamProgressToggle() {
  const [showProgress, setShowProgress] = useState(false);

  const toggleProgress = () => {
    setShowProgress(!showProgress);
  };
  const { teams } = useBridgeGame();

  const getTeamProgress = (teamId: string) => {
    const team = teams.find(t => t.id === teamId);
    return team ? team.planksToIsland : 0;
  };

  return (
    <div className="flex items-center space-x-2">
      <Button
        onClick={toggleProgress}
        className="bg-black/80 border-2 border-yellow-400 text-yellow-400 hover:bg-yellow-400 hover:text-black px-3 py-2 text-sm font-bold"
        style={{
          borderRadius: '0px',
          imageRendering: 'pixelated',
          fontFamily: 'monospace'
        }}
      >
        {showProgress ? '📊 OCULTAR PROGRESO' : '📊 VER PROGRESO'}
      </Button>
      
      {showProgress && (
        <div className="flex space-x-2">
          {teams.map((team) => (
            <Card key={team.id} className="bg-black/80 border-2 border-gray-600">
              <CardContent className="p-3">
                <div className="flex items-center space-x-2 mb-1">
                  <div className={`w-3 h-3 rounded-full bg-${team.color.toLowerCase()}-500`} />
                  <span className="text-white font-bold text-xs">{team.color}</span>
                </div>
                <div className="text-xs text-gray-300">
                  {getTeamProgress(team.id)}/{team.distanceToIsland}
                </div>
                <div className="w-12 bg-gray-700 rounded-full h-1.5 mt-1">
                  <div 
                    className={`bg-${team.color.toLowerCase()}-500 h-1.5 rounded-full transition-all`}
                    style={{ 
                      width: `${(getTeamProgress(team.id) / team.distanceToIsland) * 100}%` 
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

interface GameUIProps {
  onBackToMenu?: () => void;
}

export default function GameUI({ onBackToMenu }: GameUIProps) {
  const { 
    teams, 
    players,
    currentPlayer, 
    gamePhase, 
    turnOrder,
    currentTurnIndex,
    currentRound,
    resetGame,
    winningTeam,
    lastLocalGameConfig,
    replayLastLocalGame,
    isNPCTurn,
    npcAction
  } = useBridgeGame();

  const getCurrentTeamColor = () => {
    if (!currentPlayer) return 'blue';
    return currentPlayer.teamColor.toLowerCase();
  };

  const getTeamProgress = (teamId: string) => {
    const team = teams.find(t => t.id === teamId);
    return team ? team.planksToIsland : 0;
  };

  const getTeamDistance = () => {
    const team = teams.find(t => t.players.includes(currentPlayer?.id || ''));
    return team ? team.distanceToIsland : 8;
  };

  if (gamePhase === 'ended' && winningTeam) {
    const winningTeamData = teams.find(team => team.id === winningTeam);

    return (
      <div className="absolute inset-0 flex items-center justify-center bg-black/70 z-50">
        <Card className="bg-black/90 border-4 border-yellow-400 text-center max-w-md">
          <CardHeader>
            <CardTitle className="text-4xl font-bold text-yellow-400 mb-4">
              🏆 ¡VICTORIA! 🏆
            </CardTitle>
            <div className="text-2xl text-white mb-2">
              ¡Equipo <span className={`font-bold text-${winningTeamData?.color.toLowerCase()}-400`}>
                {winningTeamData?.color}
              </span> Ganó!
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <p className="text-cyan-300">
                ¡Construyó exitosamente un puente a la isla con {winningTeamData?.planksToIsland} tablas!
              </p>
              <div className="bg-cyan-900/30 rounded p-3 border border-cyan-600">
                <p className="text-cyan-200 font-bold mb-2">Jugadores Ganadores:</p>
                <div className="space-y-1">
                  {winningTeamData?.players.map(playerId => {
                    const player = players.find(p => p.id === playerId);
                    return player ? (
                      <div key={playerId} className="text-white text-sm">
                        🏆 {player.name}
                      </div>
                    ) : null;
                  })}
                </div>
              </div>
              <div className="space-y-4 pt-4">
                {/* Show replay button only for local games */}
                {lastLocalGameConfig && (
                  <Button 
                    onClick={replayLastLocalGame}
                    className="w-full bg-cyan-600 hover:bg-cyan-500 text-black font-bold"
                  >
                    🎮 Jugar de Nuevo 🎮
                  </Button>
                )}
                {onBackToMenu && (
                  <Button 
                    onClick={onBackToMenu}
                    className="w-full bg-amber-600 hover:bg-amber-500 text-black font-bold"
                  >
                    📋 Volver al Menú 📋
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 pointer-events-none">
      {/* Top UI Bar */}
      <div className="absolute top-4 left-4 right-4 z-50 flex justify-between items-start pointer-events-none">
        {/* NPC Turn Indicator */}
        {isNPCTurn && (
          <Card className="bg-purple-900/90 border-2 border-purple-400 pointer-events-auto animate-pulse">
            <CardContent className="p-3">
              <div className="flex items-center space-x-2">
                <span className="text-purple-400 text-lg">🤖</span>
                <div>
                  <div className="text-purple-300 font-bold text-sm">TURNO NPC</div>
                  <div className="text-purple-200 text-xs">{npcAction}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="bg-black/80 border-2 border-cyan-400 pointer-events-auto">
          <CardContent className="p-3">
            <div className="text-cyan-400 font-bold text-lg mb-2">
              Ronda {currentRound} - Turno Actual
            </div>
            {currentPlayer && (
              <div className="flex items-center space-x-2">
                <div className={`w-4 h-4 rounded-full bg-${getCurrentTeamColor()}-500`} />
                <span className="text-white font-mono">
                  {currentPlayer.name}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <TeamProgressToggle />
      </div>

      {/* Draggable Dice History */}
      <DraggableElement initialPosition={{ x: 900, y: 20 }} className="pointer-events-auto">
        <DiceHistory />
      </DraggableElement>

      {/* Draggable Dice Roller */}
      <DraggableElement initialPosition={{ x: 400, y: 500 }} className="pointer-events-auto">
        <DiceRoller />
      </DraggableElement>

      {/* Game Rules - Bottom Left */}
      <div className="absolute bottom-4 left-4 pointer-events-auto">
        <Card className="bg-black/80 border-2 border-purple-400 max-w-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-purple-400 text-sm">Efectos del Dado</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xs text-gray-300 space-y-1">
              <div>🎯 1: Añadir tabla a la isla</div>
              <div>🔄 2: Robar tabla de otro equipo</div>
              <div>🤝 3: Añadir tabla a ti y otro</div>
              <div>🔄 4: Intercambiar tablas con equipo</div>
              <div>❌ 5: Perder una tabla</div>
              <div>🎁 6: Donar tabla a otro equipo</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Controls - Bottom Right */}
      <div className="absolute bottom-4 right-4 pointer-events-auto">
        <Card className="bg-black/80 border-2 border-green-400">
          <CardContent className="p-3">
            <div className="text-green-400 font-bold text-sm mb-1">Controles</div>
            <div className="text-xs text-gray-300">
              <div>ESPACIO: Lanzar Dado</div>
              <div>ENTER: Confirmar Acción</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
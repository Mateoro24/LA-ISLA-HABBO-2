import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState } from "react";
import { KeyboardControls } from "@react-three/drei";
import "@fontsource/inter";
import Game from "./components/Game";
import { cn } from "./lib/utils";

// Define control keys for the game
const controls = [
  { name: "rollDice", keys: ["Space"] },
  { name: "confirmAction", keys: ["Enter"] },
  { name: "cancelAction", keys: ["Escape"] },
];

// Main App component
function App() {
  const [showCanvas, setShowCanvas] = useState(false);

  // Show the canvas once everything is loaded
  useEffect(() => {
    setShowCanvas(true);
  }, []);

  return (
    <div 
      className={cn(
        "w-full h-full relative overflow-hidden",
        "bg-gradient-to-b from-purple-900 via-blue-900 to-black",
        "font-mono" // 80s arcade font
      )}
      style={{ 
        width: '100vw', 
        height: '100vh', 
        position: 'relative', 
        overflow: 'hidden',
        background: 'linear-gradient(180deg, #1a0033 0%, #000066 50%, #000000 100%)'
      }}
    >
      {showCanvas && (
        <KeyboardControls map={controls}>
          <Game />
        </KeyboardControls>
      )}
    </div>
  );
}

export default App;

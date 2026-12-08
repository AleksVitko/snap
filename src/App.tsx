import { useState, useEffect, useRef, useCallback } from 'react';

const GRID_SIZE = 20;
const DIFFICULTY_SPEEDS: Record<string, number> = {
  easy: 150,
  medium: 100,
  hard: 65,
  extreme: 40,
};

interface Point {
  x: number;
  y: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
}

type GameState = 'idle' | 'running' | 'paused' | 'gameover';
type Difficulty = 'easy' | 'medium' | 'hard' | 'extreme';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const animFrameRef = useRef<number>(0);
  const foodPulseRef = useRef(0);

  const [gameState, setGameState] = useState<GameState>('idle');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() =>
    parseInt(localStorage.getItem('snakeHighScore') || '0') || 0
  );
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [isNewRecord, setIsNewRecord] = useState(false);

  const snakeRef = useRef<Point[]>([
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ]);
  const foodRef = useRef<Point>({ x: 15, y: 10 });
  const directionRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirectionRef = useRef<Point>({ x: 1, y: 0 });
  const scoreRef = useRef(0);
  const cellSizeRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const gameStateRef = useRef<GameState>('idle');
  const difficultyRef = useRef<Difficulty>('medium');

  // Sync refs
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const size = Math.min(wrapper.clientWidth, wrapper.clientHeight);
    canvas.width = size;
    canvas.height = size;
    cellSizeRef.current = size / GRID_SIZE;
  }, []);

  const spawnFood = useCallback(() => {
    let newFood: Point = { x: 0, y: 0 };
    let valid = false;
    while (!valid) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      valid = !snakeRef.current.some(
        (s) => s.x === newFood.x && s.y === newFood.y
      );
    }
    foodRef.current = newFood;
  }, []);

  const spawnParticles = useCallback((gx: number, gy: number) => {
    const cs = cellSizeRef.current;
    const cx = gx * cs + cs / 2;
    const cy = gy * cs + cs / 2;
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 / 8) * i + Math.random() * 0.5;
      const speed = 2 + Math.random() * 3;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        size: 2 + Math.random() * 3,
        color: Math.random() > 0.5 ? '#00d4aa' : '#7c3aed',
      });
    }
  }, []);

  const gameOver = useCallback(() => {
    setGameState('gameover');
    if (gameLoopRef.current) clearInterval(gameLoopRef.current);

    const finalScore = scoreRef.current;
    setScore(finalScore);

    if (finalScore > highScore) {
      setHighScore(finalScore);
      localStorage.setItem('snakeHighScore', String(finalScore));
      setIsNewRecord(true);
    } else {
      setIsNewRecord(false);
    }
  }, [highScore]);

  const gameStep = useCallback(() => {
    directionRef.current = { ...nextDirectionRef.current };
    const head = { ...snakeRef.current[0] };
    head.x += directionRef.current.x;
    head.y += directionRef.current.y;

    // Wall collision
    if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
      gameOver();
      return;
    }

    // Self collision
    for (const seg of snakeRef.current) {
      if (seg.x === head.x && seg.y === head.y) {
        gameOver();
        return;
      }
    }

    snakeRef.current.unshift(head);

    // Food collision
    if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
      scoreRef.current += 10;
      setScore(scoreRef.current);
      spawnParticles(foodRef.current.x, foodRef.current.y);
      spawnFood();
    } else {
      snakeRef.current.pop();
    }
  }, [gameOver, spawnFood, spawnParticles]);

  // Drawing functions
  const drawGrid = useCallback((ctx: CanvasRenderingContext2D) => {
    const cs = cellSizeRef.current;
    const size = cs * GRID_SIZE;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cs, 0);
      ctx.lineTo(i * cs, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cs);
      ctx.lineTo(size, i * cs);
      ctx.stroke();
    }
  }, []);

  const drawSnake = useCallback((ctx: CanvasRenderingContext2D) => {
    const cs = cellSizeRef.current;
    const snake = snakeRef.current;
    const dir = directionRef.current;
    const len = snake.length;

    for (let i = len - 1; i >= 0; i--) {
      const seg = snake[i];
      const x = seg.x * cs;
      const y = seg.y * cs;
      const pad = 1;
      const progress = i / len;
      const r = Math.round(0 + progress * 30);
      const g = Math.round(212 - progress * 100);
      const b = Math.round(170 - progress * 70);
      const alpha = 1 - progress * 0.3;

      if (i === 0) {
        ctx.shadowColor = 'rgba(0, 212, 170, 0.6)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#00d4aa';
        roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, 5);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Eyes
        const eyeSize = cs * 0.15;
        let e1x: number, e1y: number, e2x: number, e2y: number;
        if (dir.x === 1) { e1x = x + cs * 0.7; e1y = y + cs * 0.3; e2x = x + cs * 0.7; e2y = y + cs * 0.7; }
        else if (dir.x === -1) { e1x = x + cs * 0.3; e1y = y + cs * 0.3; e2x = x + cs * 0.3; e2y = y + cs * 0.7; }
        else if (dir.y === -1) { e1x = x + cs * 0.3; e1y = y + cs * 0.3; e2x = x + cs * 0.7; e2y = y + cs * 0.3; }
        else { e1x = x + cs * 0.3; e1y = y + cs * 0.7; e2x = x + cs * 0.7; e2y = y + cs * 0.7; }

        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(e1x, e1y, eyeSize, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(e2x, e2y, eyeSize, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a1a3e';
        ctx.beginPath(); ctx.arc(e1x, e1y, eyeSize * 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(e2x, e2y, eyeSize * 0.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        roundRect(ctx, x + pad + 1, y + pad + 1, cs - (pad + 1) * 2, cs - (pad + 1) * 2, 4);
        ctx.fill();
      }
    }
  }, []);

  const drawFood = useCallback((ctx: CanvasRenderingContext2D) => {
    const cs = cellSizeRef.current;
    const food = foodRef.current;
    const x = food.x * cs + cs / 2;
    const y = food.y * cs + cs / 2;
    const baseR = cs * 0.35;
    const pulseR = baseR + Math.sin(foodPulseRef.current) * 2;

    ctx.shadowColor = 'rgba(239, 68, 68, 0.6)';
    ctx.shadowBlur = 15 + Math.sin(foodPulseRef.current) * 5;

    ctx.beginPath();
    ctx.arc(x, y, pulseR + 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
    ctx.fill();

    const gradient = ctx.createRadialGradient(x, y, 0, x, y, pulseR);
    gradient.addColorStop(0, '#ff6b6b');
    gradient.addColorStop(1, '#ef4444');
    ctx.beginPath();
    ctx.arc(x, y, pulseR, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x - pulseR * 0.3, y - pulseR * 0.3, pulseR * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fill();
    ctx.shadowBlur = 0;
  }, []);

  const drawParticles = useCallback((ctx: CanvasRenderingContext2D) => {
    for (const p of particlesRef.current) {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#1a1a3e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawGrid(ctx);
    drawFood(ctx);
    drawSnake(ctx);
    drawParticles(ctx);
  }, [drawGrid, drawFood, drawSnake, drawParticles]);

  // Render loop
  const renderLoop = useCallback(() => {
    foodPulseRef.current += 0.05;

    // Update particles
    const particles = particlesRef.current;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.03;
      if (p.life <= 0) particles.splice(i, 1);
    }

    drawFrame();
    animFrameRef.current = requestAnimationFrame(renderLoop);
  }, [drawFrame]);

  // Start game
  const startGame = useCallback(() => {
    snakeRef.current = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    directionRef.current = { x: 1, y: 0 };
    nextDirectionRef.current = { x: 1, y: 0 };
    scoreRef.current = 0;
    particlesRef.current = [];

    setScore(0);
    setGameState('running');
    spawnFood();

    if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    gameLoopRef.current = setInterval(gameStep, DIFFICULTY_SPEEDS[difficultyRef.current]);

    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    animFrameRef.current = requestAnimationFrame(renderLoop);
  }, [gameStep, renderLoop, spawnFood]);

  const togglePause = useCallback(() => {
    if (gameStateRef.current !== 'running' && gameStateRef.current !== 'paused') return;

    if (gameStateRef.current === 'running') {
      setGameState('paused');
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    } else {
      setGameState('running');
      gameLoopRef.current = setInterval(gameStep, DIFFICULTY_SPEEDS[difficultyRef.current]);
    }
  }, [gameStep]);

  const handleDirectionInput = useCallback((dir: string) => {
    if (gameStateRef.current !== 'running') return;
    const d = directionRef.current;
    switch (dir) {
      case 'up': if (d.y !== 1) nextDirectionRef.current = { x: 0, y: -1 }; break;
      case 'down': if (d.y !== -1) nextDirectionRef.current = { x: 0, y: 1 }; break;
      case 'left': if (d.x !== 1) nextDirectionRef.current = { x: -1, y: 0 }; break;
      case 'right': if (d.x !== -1) nextDirectionRef.current = { x: 1, y: 0 }; break;
    }
  }, []);

  // Keyboard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      const state = gameStateRef.current;

      if (state === 'idle') {
        startGame();
        return;
      }

      if (state === 'gameover' && (e.key === 'r' || e.key === 'R' || e.key === ' ')) {
        startGame();
        return;
      }

      switch (e.key) {
        case 'ArrowUp': case 'w': case 'W': handleDirectionInput('up'); break;
        case 'ArrowDown': case 's': case 'S': handleDirectionInput('down'); break;
        case 'ArrowLeft': case 'a': case 'A': handleDirectionInput('left'); break;
        case 'ArrowRight': case 'd': case 'D': handleDirectionInput('right'); break;
        case ' ':
          if (state === 'running' || state === 'paused') togglePause();
          break;
        case 'r': case 'R':
          startGame();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [startGame, togglePause, handleDirectionInput]);

  // Touch swipe
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let startX = 0, startY = 0;

    const onTouchStart = (e: TouchEvent) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (gameStateRef.current !== 'running') return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        handleDirectionInput(dx > 0 ? 'right' : 'left');
      } else {
        handleDirectionInput(dy > 0 ? 'down' : 'up');
      }
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchend', onTouchEnd);
    };
  }, [handleDirectionInput]);

  // Resize
  useEffect(() => {
    resizeCanvas();
    drawFrame();
    const onResize = () => {
      resizeCanvas();
      drawFrame();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [resizeCanvas, drawFrame]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Difficulty change during game
  useEffect(() => {
    if (gameState === 'running' && gameLoopRef.current) {
      clearInterval(gameLoopRef.current);
      gameLoopRef.current = setInterval(gameStep, DIFFICULTY_SPEEDS[difficulty]);
    }
  }, [difficulty, gameState, gameStep]);

  // Initial render
  useEffect(() => {
    resizeCanvas();
    drawFrame();
    animFrameRef.current = requestAnimationFrame(renderLoop);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  return (
    <div className="game-container">
      <header className="game-header">
        <h1 className="game-title">🐍 Змейка</h1>
        <div className="score-panel">
          <div className="score-item">
            <span className="score-label">Счёт</span>
            <span className="score-value" key={score}>{score}</span>
          </div>
          <div className="score-item">
            <span className="score-label">Рекорд</span>
            <span className="score-value high">{highScore}</span>
          </div>
        </div>
      </header>

      <div className="controls-bar">
        <div className="difficulty-selector">
          <label htmlFor="difficulty">Сложность:</label>
          <select
            id="difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Difficulty)}
          >
            <option value="easy">Легко</option>
            <option value="medium">Средне</option>
            <option value="hard">Сложно</option>
            <option value="extreme">Экстрим</option>
          </select>
        </div>
        <div className="action-buttons">
          <button
            className="btn btn-pause"
            onClick={togglePause}
            title="Пауза (Пробел)"
          >
            <span className="btn-icon">{gameState === 'paused' ? '▶️' : '⏸️'}</span>
            <span className="btn-text">{gameState === 'paused' ? 'Играть' : 'Пауза'}</span>
          </button>
          <button
            className="btn btn-restart"
            onClick={startGame}
            title="Перезапуск (R)"
          >
            <span className="btn-icon">🔄</span>
            <span className="btn-text">Заново</span>
          </button>
        </div>
      </div>

      <div className="game-board-wrapper" ref={wrapperRef}>
        <canvas ref={canvasRef} />

        {gameState === 'idle' && (
          <div className="overlay">
            <div className="overlay-content">
              <div className="overlay-icon">🐍</div>
              <h2 className="overlay-title">Змейка</h2>
              <p className="overlay-text">Нажмите «Начать» или любую клавишу</p>
              <button className="btn btn-start" onClick={startGame}>
                ▶ Начать игру
              </button>
            </div>
          </div>
        )}

        {gameState === 'gameover' && (
          <div className="overlay">
            <div className="overlay-content">
              <div className="overlay-icon">💀</div>
              <h2 className="overlay-title">Игра окончена!</h2>
              <p className="overlay-text">Ваш счёт: <strong>{score}</strong></p>
              {isNewRecord && <p className="overlay-text new-record">🏆 Новый рекорд!</p>}
              <button className="btn btn-start" onClick={startGame}>
                🔄 Играть снова
              </button>
            </div>
          </div>
        )}

        {gameState === 'paused' && (
          <div className="overlay">
            <div className="overlay-content">
              <div className="overlay-icon">⏸️</div>
              <h2 className="overlay-title">Пауза</h2>
              <p className="overlay-text">Нажмите пробел или кнопку для продолжения</p>
            </div>
          </div>
        )}
      </div>

      <div className="mobile-controls">
        <div className="d-pad">
          <button
            className="d-btn d-up"
            onTouchStart={(e) => { e.preventDefault(); handleDirectionInput('up'); }}
            onClick={() => handleDirectionInput('up')}
            aria-label="Вверх"
          >▲</button>
          <div className="d-middle">
            <button
              className="d-btn d-left"
              onTouchStart={(e) => { e.preventDefault(); handleDirectionInput('left'); }}
              onClick={() => handleDirectionInput('left')}
              aria-label="Влево"
            >◀</button>
            <div className="d-center" />
            <button
              className="d-btn d-right"
              onTouchStart={(e) => { e.preventDefault(); handleDirectionInput('right'); }}
              onClick={() => handleDirectionInput('right')}
              aria-label="Вправо"
            >▶</button>
          </div>
          <button
            className="d-btn d-down"
            onTouchStart={(e) => { e.preventDefault(); handleDirectionInput('down'); }}
            onClick={() => handleDirectionInput('down')}
            aria-label="Вниз"
          >▼</button>
        </div>
      </div>

      <footer className="game-footer">
        <p>
          Управление: <kbd>↑↓←→</kbd> или <kbd>WASD</kbd> | <kbd>Пробел</kbd> — пауза | <kbd>R</kbd> — перезапуск
        </p>
      </footer>
    </div>
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

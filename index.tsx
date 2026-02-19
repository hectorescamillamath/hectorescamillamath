
import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom/client';

// ==========================================
// 1. TIPOS (Types)
// ==========================================
type GameStatus = 'IDLE' | 'COUNTDOWN' | 'PLAYING' | 'FINISHED' | 'REVIEWING';
type OperationType = 'SUM' | 'SUB' | 'MULT' | 'DIV' | 'POW' | 'ROOT';
type OperationCategory = 'SUMA' | 'RESTA' | 'MULTIPLICACION' | 'DIVISION' | 'GENERAL';

interface MathProblem {
  expression: string;
  answer: number;
  type: OperationType;
}

interface GameHistoryEntry {
  problem: string;
  userAnswer: number;
  correctAnswer: number;
  isCorrect: boolean;
}

// ==========================================
// 2. UTILIDADES MATEMÁTICAS (Math Utils)
// ==========================================
const generateProblem = (level: number, category: OperationCategory): MathProblem => {
  const r = (max: number) => Math.floor(Math.random() * max) + 1;
  const rand = Math.random();
  let type: OperationType = 'SUM';

  if (category === 'SUMA') type = 'SUM';
  else if (category === 'RESTA') type = 'SUB';
  else if (category === 'MULTIPLICACION') type = (level >= 5 && rand > 0.8) ? 'POW' : 'MULT';
  else if (category === 'DIVISION') type = (level >= 5 && rand > 0.8) ? 'ROOT' : 'DIV';
  else { 
    if (level >= 5) {
      if (rand < 0.1) type = 'POW';
      else if (rand < 0.2) type = 'ROOT';
      else if (rand < 0.4) type = 'MULT';
      else if (rand < 0.6) type = 'DIV';
      else if (rand < 0.8) type = 'SUM';
      else type = 'SUB';
    } else {
      if (level <= 2) type = rand > 0.5 ? 'SUM' : 'SUB';
      else if (rand < 0.4) type = 'SUM';
      else if (rand < 0.8) type = 'SUB';
      else type = 'MULT';
    }
  }

  let expression = '';
  let answer = 0;

  switch (type) {
    case 'POW':
      const base = r(9);
      answer = base * base;
      expression = `${base}²`;
      break;
    case 'ROOT':
      answer = r(10);
      expression = `√${answer * answer}`;
      break;
    case 'SUM':
      const s1 = r(10 * level), s2 = r(10 * level);
      answer = s1 + s2;
      expression = `${s1} + ${s2}`;
      break;
    case 'SUB':
      const b1 = r(20 * level), b2 = r(10 * level);
      answer = Math.max(b1, b2) - Math.min(b1, b2);
      expression = `${Math.max(b1, b2)} - ${Math.min(b1, b2)}`;
      break;
    case 'MULT':
      const m1 = r(8 + level), m2 = r(4 + level);
      answer = m1 * m2;
      expression = `${m1} × ${m2}`;
      break;
    case 'DIV':
      const dAns = r(8 + level), d2 = r(4 + level);
      answer = dAns;
      expression = `${dAns * d2} ÷ ${d2}`;
      break;
  }
  return { expression, answer, type };
};

// ==========================================
// 3. COMPONENTES UI (UI Components)
// ==========================================
const CircularTimer: React.FC<{ timeLeft: number; total: number }> = ({ timeLeft, total }) => {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (timeLeft / total) * circumference;
  const isUrgent = timeLeft < 10;

  return (
    <div className="relative flex items-center justify-center w-32 h-32 md:w-36 md:h-36">
      <svg className="transform -rotate-90 w-full h-full">
        <circle cx="50%" cy="50%" r={radius} stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-100" />
        <circle 
          cx="50%" cy="50%" r={radius} stroke="currentColor" strokeWidth="8" fill="transparent" 
          strokeDasharray={circumference} 
          style={{ strokeDashoffset: offset, transition: 'stroke-dashoffset 1s linear' }} 
          className={isUrgent ? 'text-rufinoRed' : 'text-rufinoBlue'} 
          strokeLinecap="round" 
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={`text-4xl md:text-5xl font-black ${isUrgent ? 'text-rufinoRed animate-pulse' : 'text-rufinoBlue'}`}>
          {Math.max(0, timeLeft)}
        </span>
        <span className="text-[7px] font-bold uppercase tracking-widest text-slate-400">segundos</span>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [status, setStatus] = useState<GameStatus>('IDLE');
  const [playerName, setPlayerName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<OperationCategory>('GENERAL');
  const [initialTime, setInitialTime] = useState(60);
  const [countdown, setCountdown] = useState(3);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [solvedCount, setSolvedCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [currentProblem, setCurrentProblem] = useState<MathProblem | null>(null);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'incorrect'; value: number } | null>(null);
  const [gameHistory, setGameHistory] = useState<GameHistoryEntry[]>([]);

  const timerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const startNewProblem = useCallback(() => {
    const newLevel = Math.floor(solvedCount / 5) + 1;
    setLevel(newLevel);
    setCurrentProblem(generateProblem(newLevel, selectedCategory));
    setUserInput('');
  }, [solvedCount, selectedCategory]);

  const startGame = () => {
    if (!playerName.trim()) return;
    setStatus('COUNTDOWN');
    setCountdown(3);
    setScore(0);
    setLevel(1);
    setSolvedCount(0);
    setCorrectCount(0);
    setIncorrectCount(0);
    setGameHistory([]);
    setTimeLeft(initialTime);
    setFeedback(null);
  };

  useEffect(() => {
    if (status === 'COUNTDOWN') {
      const interval = window.setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(interval);
            setStatus('PLAYING');
            startNewProblem();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [status, startNewProblem]);

  useEffect(() => {
    if (status === 'PLAYING') {
      timerRef.current = window.setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleGameOver();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }
  }, [status]);

  useEffect(() => {
    if (status === 'PLAYING' && inputRef.current && !feedback) {
      inputRef.current.focus();
    }
  }, [status, currentProblem, feedback]);

  const handleGameOver = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setStatus('FINISHED');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProblem || userInput.trim() === '' || feedback) return;
    
    const userVal = parseInt(userInput);
    const isCorrect = userVal === currentProblem.answer;
    
    setGameHistory(prev => [...prev, {
      problem: currentProblem.expression,
      userAnswer: userVal,
      correctAnswer: currentProblem.answer,
      isCorrect: isCorrect
    }]);

    setFeedback({ type: isCorrect ? 'correct' : 'incorrect', value: currentProblem.answer });
    
    if (isCorrect) {
      setScore(s => s + (level * 10));
      setSolvedCount(c => c + 1);
      setCorrectCount(c => c + 1);
      setTimeLeft(t => t + 1);
    } else {
      setScore(s => Math.max(0, s - 5));
      setIncorrectCount(c => c + 1);
      setTimeLeft(t => Math.max(0, t - 1));
    }
    setTimeout(() => { 
      setFeedback(null); 
      if (status === 'PLAYING') startNewProblem(); 
    }, 600);
  };

  const incorrectHistory = gameHistory.filter(h => !h.isCorrect);

  return (
    <div className="w-full min-h-screen flex items-center justify-center p-4 bg-slate-50">
      <div className="w-full max-w-xl bg-white rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.1)] overflow-hidden border-[8px] border-rufinoBlue relative">
        
        {/* ENCABEZADO */}
        <div className="bg-rufinoBlue p-5 text-white flex justify-between items-center border-b-8 border-rufinoRed">
          <div className="flex items-center gap-3">
             <div className="bg-white p-1.5 rounded-xl">
                <img src="./logo.png" alt="Logo" className="h-10 w-auto" onError={e => e.currentTarget.src = "https://www.svgrepo.com/show/491953/math.svg"} />
             </div>
             <div>
                <h1 className="text-2xl font-black italic tracking-tighter leading-none">RUFINOMATH</h1>
                <p className="text-[7px] uppercase font-bold tracking-widest text-rufinoRed bg-white px-2 py-0.5 rounded mt-1 inline-block">COLEGIO JOSÉ CUERVO IED</p>
             </div>
          </div>
          {status === 'PLAYING' && (
            <div className="text-right">
              <span className="text-[9px] font-black uppercase text-slate-300">PUNTAJE</span>
              <p className="text-3xl font-black leading-none">{score}</p>
            </div>
          )}
        </div>

        {/* ÁREA DE CONTENIDO */}
        <div className="p-8 min-h-[500px] flex flex-col items-center justify-center bg-white">
          
          {/* INICIO (IDLE) */}
          {status === 'IDLE' && (
            <div className="w-full text-center space-y-6 animate-in fade-in duration-300">
              <h2 className="text-3xl font-black text-rufinoBlue italic uppercase">Configuración</h2>
              <div className="space-y-4 text-left max-w-xs mx-auto">
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-1.5 block tracking-widest">Estudiante</label>
                  <input type="text" value={playerName} onChange={e => setPlayerName(e.target.value)} placeholder="Tu nombre..." className="w-full p-4 rounded-xl border-4 border-slate-100 font-bold text-lg focus:border-rufinoBlue outline-none transition-all" />
                </div>
                
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-1.5 block tracking-widest">Operación</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['SUMA', 'RESTA', 'MULTIPLICACION', 'DIVISION', 'GENERAL'].map(cat => (
                      <button 
                        key={cat} 
                        onClick={() => setSelectedCategory(cat as any)} 
                        className={`p-2.5 rounded-lg text-[9px] font-black border-2 transition-all ${selectedCategory === cat ? 'bg-rufinoRed text-white border-rufinoRed' : 'bg-slate-50 text-slate-400 border-slate-100'}`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-1.5 block tracking-widest">Tiempo de Juego</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[30, 60, 120].map(t => (
                      <button key={t} onClick={() => setInitialTime(t)} className={`py-2.5 rounded-lg font-black text-xs border-2 transition-all ${initialTime === t ? 'bg-rufinoBlue text-white border-rufinoBlue' : 'bg-white text-slate-400 border-slate-100'}`}>{t}s</button>
                    ))}
                  </div>
                </div>
              </div>
              <button onClick={startGame} disabled={!playerName.trim()} className="w-full max-w-xs bg-rufinoRed text-white py-5 rounded-[2rem] font-black uppercase tracking-widest text-xl shadow-lg hover:brightness-110 active:scale-95 transition-all disabled:opacity-20">Comenzar</button>
            </div>
          )}

          {/* CUENTA REGRESIVA */}
          {status === 'COUNTDOWN' && <span className="text-[10rem] font-black text-rufinoBlue animate-bounce italic">{countdown}</span>}

          {/* JUEGO (PLAYING) */}
          {status === 'PLAYING' && (
            <div className="w-full flex flex-col items-center">
              <CircularTimer timeLeft={timeLeft} total={initialTime} />
              
              <div className="flex gap-10 mt-4 mb-2">
                <div className="text-center"><p className="text-[9px] font-bold text-slate-400 uppercase">Correctas</p><p className="text-2xl font-black text-green-600 leading-none">{correctCount}</p></div>
                <div className="text-center"><p className="text-[9px] font-bold text-slate-400 uppercase">Incorrectas</p><p className="text-2xl font-black text-rufinoRed leading-none">{incorrectCount}</p></div>
              </div>

              <div className="h-40 flex items-center justify-center relative w-full">
                {feedback && (
                  <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/90 animate-in zoom-in duration-200">
                    <span className={`text-9xl font-black ${feedback.type === 'correct' ? 'text-green-500' : 'text-rufinoRed'}`}>
                      {feedback.type === 'correct' ? '✓' : feedback.value}
                    </span>
                  </div>
                )}
                <span className="text-7xl md:text-8xl font-black text-rufinoBlue italic tracking-tighter">{currentProblem?.expression}</span>
              </div>
              
              <form onSubmit={handleSubmit} className="flex gap-3 w-full max-w-sm mt-2">
                <input ref={inputRef} type="number" inputMode="numeric" value={userInput} onChange={e => setUserInput(e.target.value)} placeholder="?" className="w-full p-5 text-5xl font-black border-4 border-slate-100 rounded-2xl text-center focus:border-rufinoBlue outline-none" autoComplete="off" />
                <button type="submit" className="bg-rufinoBlue text-white px-8 rounded-2xl font-black text-2xl shadow active:scale-95 transition-all">OK</button>
              </form>
            </div>
          )}

          {/* RESULTADOS (FINISHED) */}
          {status === 'FINISHED' && (
            <div className="w-full text-center space-y-10 animate-in fade-in duration-500 py-10">
              <div>
                <h2 className="text-4xl font-black text-rufinoRed italic uppercase leading-none">Desafío Terminado</h2>
                <p className="text-lg font-bold text-slate-400 mt-2">{playerName}</p>
                <div className="bg-slate-50 p-8 rounded-3xl border-2 border-slate-100 mt-6 inline-block px-12">
                  <p className="text-[10px] font-black uppercase text-slate-400 mb-1">Puntaje Final</p>
                  <p className="text-8xl font-black text-rufinoBlue leading-none">{score}</p>
                </div>
              </div>

              <div className="flex flex-col gap-3 max-w-xs mx-auto">
                <button onClick={() => setStatus('REVIEWING')} className="bg-rufinoBlue text-white py-5 rounded-2xl font-black uppercase tracking-widest shadow hover:brightness-110 transition-all text-lg">Revisar Errores</button>
                <button onClick={startGame} className="bg-rufinoRed text-white py-5 rounded-2xl font-black uppercase tracking-widest shadow hover:brightness-110 transition-all text-lg">Intentar de nuevo</button>
                <button onClick={() => setStatus('IDLE')} className="text-rufinoBlue font-black uppercase tracking-widest text-xs hover:underline mt-4">Volver al Inicio</button>
              </div>
            </div>
          )}

          {/* REVISIÓN (REVIEWING) */}
          {status === 'REVIEWING' && (
            <div className="w-full flex flex-col items-center animate-in slide-in-from-right duration-300">
              <h2 className="text-3xl font-black text-rufinoRed italic uppercase mb-6">Revisión Técnica</h2>
              <div className="w-full max-h-[350px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                {incorrectHistory.length > 0 ? (
                  incorrectHistory.map((h, i) => (
                    <div key={i} className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border-2 border-slate-100">
                      <div className="flex flex-col">
                        <span className="text-[8px] font-bold text-slate-400 uppercase">Operación</span>
                        <span className="text-2xl font-black text-rufinoBlue leading-none">{h.problem}</span>
                      </div>
                      <div className="flex gap-6 text-right">
                        <div>
                          <p className="text-[8px] font-bold text-rufinoRed uppercase">Tuya</p>
                          <p className="text-xl font-bold text-rufinoRed leading-none">{h.userAnswer}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-bold text-green-600 uppercase">Bien</p>
                          <p className="text-xl font-black text-green-600 leading-none">{h.correctAnswer}</p>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-10">
                    <div className="text-6xl mb-4">🏆</div>
                    <p className="text-xl font-black text-green-600 uppercase">¡Perfecto!</p>
                    <p className="text-slate-400 font-bold">No cometiste ningún error.</p>
                  </div>
                )}
              </div>
              <button onClick={() => setStatus('FINISHED')} className="mt-8 w-full max-w-xs bg-rufinoRed text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow active:scale-95 transition-all">Cerrar Revisión</button>
            </div>
          )}
        </div>
      </div>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #0E0266; border-radius: 10px; }
      `}</style>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(<App />);

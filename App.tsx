
import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom/client';
import { GameStatus, MathProblem, RankingEntry, OperationCategory } from './types';
import { generateProblem } from './utils/mathUtils';

const DEFAULT_DURATION = 60;

const CircularTimer: React.FC<{ timeLeft: number; total: number }> = ({ timeLeft, total }) => {
  const radius = 65;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (timeLeft / total) * circumference;
  const isUrgent = timeLeft < 10;

  return (
    <div className="relative flex items-center justify-center w-36 h-36 md:w-40 md:h-40">
      <svg className="transform -rotate-90 w-full h-full">
        <circle cx="50%" cy="50%" r={radius} stroke="currentColor" strokeWidth="12" fill="transparent" className="text-slate-100" />
        <circle
          cx="50%" cy="50%" r={radius} stroke="currentColor" strokeWidth="12" fill="transparent"
          strokeDasharray={circumference}
          style={{ strokeDashoffset: offset, transition: 'stroke-dashoffset 0.5s linear' }}
          className={`${isUrgent ? 'text-rufinoRed' : 'text-rufinoBlue'}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={`text-4xl md:text-5xl font-black ${isUrgent ? 'text-rufinoRed animate-pulse' : 'text-rufinoBlue'}`}>
          {Math.max(0, timeLeft)}
        </span>
        <span className="text-[7px] font-bold uppercase tracking-widest text-slate-400">Segundos</span>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [status, setStatus] = useState<GameStatus | 'REVIEWING'>('IDLE');
  const [playerName, setPlayerName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<OperationCategory>('GENERAL');
  const [initialTime, setInitialTime] = useState(DEFAULT_DURATION);
  const [countdown, setCountdown] = useState(3);
  const [timeLeft, setTimeLeft] = useState(DEFAULT_DURATION);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [solvedCount, setSolvedCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [currentProblem, setCurrentProblem] = useState<MathProblem | null>(null);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'incorrect'; value: number } | null>(null);
  const [ranking, setRanking] = useState<RankingEntry[]>([]);
  const [gameHistory, setGameHistory] = useState<any[]>([]);

  const timerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const savedRanking = localStorage.getItem('rufino_ranking');
    if (savedRanking) {
      try {
        setRanking(JSON.parse(savedRanking));
      } catch (e) {
        setRanking([]);
      }
    }
  }, []);

  const startNewProblem = useCallback(() => {
    const newLevel = Math.floor(solvedCount / 5) + 1;
    setLevel(newLevel);
    setCurrentProblem(generateProblem(newLevel, solvedCount, selectedCategory));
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
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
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

    const newEntry: RankingEntry = {
      name: playerName,
      score: score,
      date: new Date().toLocaleDateString()
    };
    const newRanking = [...ranking, newEntry]
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    setRanking(newRanking);
    localStorage.setItem('rufino_ranking', JSON.stringify(newRanking));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (feedback) return;
    setUserInput(e.target.value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProblem || userInput.trim() === '' || feedback) return;

    const userVal = parseInt(userInput);
    const isCorrect = userVal === currentProblem.answer;
    
    setGameHistory(prev => [...prev, {
      problem: currentProblem.expression,
      type: currentProblem.type,
      userAnswer: userVal,
      correctAnswer: currentProblem.answer,
      isCorrect: isCorrect
    }]);

    setFeedback({ type: isCorrect ? 'correct' : 'incorrect', value: currentProblem.answer });

    if (isCorrect) {
      setScore(prev => prev + (level * 10));
      setSolvedCount(prev => prev + 1);
      setCorrectCount(prev => prev + 1);
      setTimeLeft(prev => prev + 2);
    } else {
      setScore(prev => Math.max(0, prev - 5));
      setIncorrectCount(prev => prev + 1);
      setTimeLeft(prev => Math.max(0, prev - 1));
    }

    setTimeout(() => {
      setFeedback(null);
      startNewProblem();
    }, 450);
  };

  const categories: { key: OperationCategory; label: string }[] = [
    { key: 'SUMA', label: 'Suma' },
    { key: 'RESTA', label: 'Resta' },
    { key: 'MULTIPLICACION', label: 'Multiplicación' },
    { key: 'DIVISION', label: 'División' },
    { key: 'GENERAL', label: 'Todas las operaciones' }
  ];

  const incorrectHistory = gameHistory.filter(h => !h.isCorrect);

  return (
    <div className="min-h-screen flex items-center justify-center p-2 sm:p-4 bg-slate-100">
      <div className="w-full max-w-2xl bg-white rounded-[2.5rem] md:rounded-[3.5rem] shadow-[0_20px_50px_rgba(14,2,102,0.15)] overflow-hidden border-[6px] md:border-[10px] border-rufinoBlue relative">
        
        {/* Header Bar */}
        <div className="bg-rufinoBlue p-4 md:p-6 text-white flex justify-between items-center border-b-[6px] border-rufinoRed">
          <div className="flex items-center gap-4">
            <div className="bg-white p-1 rounded-xl shadow-lg flex items-center justify-center">
               <img src="./logo.png" alt="Logo Rufino" className="h-10 md:h-16 w-auto object-contain" onError={(e) => { e.currentTarget.src = "https://www.svgrepo.com/show/491953/math.svg"; }} />
            </div>
            <div className="flex flex-col">
              <h1 className="text-xl md:text-3xl font-black tracking-tighter italic leading-none">RUFINOMATH</h1>
              <span className="text-[6px] md:text-[8px] font-bold uppercase tracking-[0.2em] text-rufinoRed bg-white px-2 py-0.5 rounded mt-1 self-start">COLEGIO JOSÉ CUERVO IED</span>
            </div>
          </div>
          {status === 'PLAYING' && (
            <div className="text-right">
              <p className="text-[8px] uppercase font-bold text-slate-300">Puntaje</p>
              <p className="text-xl md:text-2xl font-black">{score}</p>
            </div>
          )}
        </div>

        {/* Content Area */}
        <div className="p-6 md:p-10 min-h-[450px] md:min-h-[550px] flex flex-col items-center justify-center relative bg-white">
          
          {status === 'IDLE' && (
            <div className="w-full text-center space-y-6">
              <div className="space-y-4">
                <h2 className="text-3xl md:text-5xl font-black text-rufinoBlue uppercase italic">Configuración</h2>
                <div className="w-full max-w-sm mx-auto space-y-6 text-left">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Nombre del Estudiante</label>
                    <input type="text" value={playerName} onChange={(e) => setPlayerName(e.target.value)} placeholder="Escribe aquí..." className="w-full px-6 py-4 rounded-2xl border-4 border-slate-100 focus:border-rufinoBlue outline-none text-xl font-bold" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Operaciones</label>
                    <div className="grid grid-cols-2 gap-2">
                      {categories.map(cat => (
                        <button key={cat.key} onClick={() => setSelectedCategory(cat.key)} className={`px-2 py-3 rounded-xl text-[10px] font-black transition-all border-2 ${selectedCategory === cat.key ? 'bg-rufinoRed text-white border-rufinoRed' : 'bg-slate-50 text-slate-500 border-slate-100 hover:bg-slate-100'}`}>
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Tiempo de Juego</label>
                    <div className="grid grid-cols-3 gap-3">
                      {[30, 60, 120].map(t => (
                        <button key={t} onClick={() => setInitialTime(t)} className={`py-3 rounded-xl font-black text-sm border-2 ${initialTime === t ? 'bg-rufinoBlue text-white border-rufinoBlue' : 'bg-white text-slate-400 border-slate-100'}`}>{t}s</button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <button onClick={startGame} disabled={!playerName.trim()} className="w-full max-w-sm bg-rufinoRed text-white font-black py-5 rounded-[2rem] text-2xl shadow-[0_8px_0_#5a0000] active:translate-y-[8px] active:shadow-none transition-all uppercase animate-pulse-fast disabled:bg-slate-200 disabled:shadow-none">Comenzar</button>
            </div>
          )}

          {status === 'COUNTDOWN' && <span className="text-[12rem] font-black text-rufinoBlue animate-bounce italic">{countdown}</span>}

          {status === 'PLAYING' && (
            <div className="w-full flex flex-col items-center">
              <div className="absolute top-4 left-6 flex gap-4">
                <div className="text-center">
                  <span className="text-[8px] font-black text-slate-400 uppercase">Bien</span>
                  <p className="text-xl font-black text-green-600">{correctCount}</p>
                </div>
                <div className="text-center">
                  <span className="text-[8px] font-black text-slate-400 uppercase">Mal</span>
                  <p className="text-xl font-black text-rufinoRed">{incorrectCount}</p>
                </div>
              </div>
              <CircularTimer timeLeft={timeLeft} total={initialTime} />
              <div className="h-48 flex items-center justify-center relative w-full mt-4">
                {feedback && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center">
                    {feedback.type === 'correct' ? <div className="text-green-500 text-9xl font-black animate-ping">✓</div> : <div className="bg-rufinoRed text-white px-8 py-4 rounded-3xl shadow-2xl scale-125 border-4 border-white text-center"><p className="text-xs font-bold uppercase">Era:</p><p className="text-6xl font-black">{feedback.value}</p></div>}
                  </div>
                )}
                <div className={`text-7xl md:text-9xl font-black text-rufinoBlue italic transition-all ${feedback ? 'opacity-10 blur-sm' : 'opacity-100'}`}>{currentProblem?.expression}</div>
              </div>
              <form onSubmit={handleSubmit} className="flex gap-4 w-full max-w-md">
                <input ref={inputRef} type="number" value={userInput} onChange={handleInputChange} disabled={!!feedback} placeholder="?" className="w-full text-5xl font-black border-4 border-slate-100 rounded-3xl p-6 text-center focus:border-rufinoBlue outline-none" autoComplete="off" />
                <button type="submit" disabled={!!feedback} className="bg-rufinoBlue text-white font-black px-10 rounded-3xl text-2xl shadow-lg active:scale-95 transition-all">OK</button>
              </form>
            </div>
          )}

          {status === 'FINISHED' && (
            <div className="w-full text-center space-y-6">
              <h2 className="text-5xl font-black text-rufinoRed uppercase italic">Resultados</h2>
              <div className="bg-slate-50 p-6 rounded-3xl border-2 border-slate-100">
                <p className="text-xs font-black uppercase text-slate-400 mb-2">Puntaje Obtenido</p>
                <p className="text-7xl font-black text-rufinoBlue">{score}</p>
                <div className="flex justify-center gap-8 mt-4">
                  <div><p className="text-[10px] font-bold text-slate-400">ACIERTOS</p><p className="text-2xl font-black text-green-600">{correctCount}</p></div>
                  <div><p className="text-[10px] font-bold text-slate-400">ERRORES</p><p className="text-2xl font-black text-rufinoRed">{incorrectCount}</p></div>
                </div>
              </div>
              
              <div className="w-full">
                <p className="text-xs font-black uppercase text-slate-400 mb-2">Top 5 del Colegio</p>
                <div className="bg-white rounded-2xl border-2 border-slate-100 overflow-hidden">
                  {ranking.map((entry, idx) => (
                    <div key={idx} className={`flex justify-between p-3 border-b last:border-0 ${entry.name === playerName && entry.score === score ? 'bg-rufinoBlue/5' : ''}`}>
                      <span className="font-bold text-slate-700">{idx + 1}. {entry.name}</span>
                      <span className="font-black text-rufinoBlue">{entry.score} pts</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <button onClick={() => setStatus('REVIEWING')} className="w-full bg-rufinoBlue text-white font-black py-4 rounded-2xl text-xl uppercase tracking-widest">Revisar Errores</button>
                <button onClick={startGame} className="w-full bg-rufinoRed text-white font-black py-4 rounded-2xl text-xl uppercase tracking-widest shadow-lg">Jugar de Nuevo</button>
              </div>
            </div>
          )}

          {status === 'REVIEWING' && (
            <div className="w-full flex flex-col h-full max-h-[500px]">
              <h2 className="text-3xl font-black text-rufinoRed uppercase italic mb-4 text-center">Operaciones Fallidas</h2>
              <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                {incorrectHistory.length > 0 ? (
                  incorrectHistory.map((h, i) => (
                    <div key={i} className="bg-slate-50 p-4 rounded-2xl border-2 border-slate-100 flex justify-between items-center animate-in slide-in-from-left duration-300" style={{ animationDelay: `${i * 50}ms` }}>
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-400">OPERACIÓN</span>
                        <span className="text-2xl font-black text-rufinoBlue">{h.problem}</span>
                      </div>
                      <div className="flex gap-4 text-right">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-rufinoRed">TUYA</span>
                          <span className="text-xl font-bold text-rufinoRed">{h.userAnswer}</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-green-600">CORRECTA</span>
                          <span className="text-xl font-black text-green-600">{h.correctAnswer}</span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-10">
                    <div className="text-6xl mb-4">🏆</div>
                    <p className="text-2xl font-black text-green-600 uppercase">¡Perfecto!</p>
                    <p className="text-slate-500 font-bold">No tuviste errores en esta sesión.</p>
                  </div>
                )}
              </div>
              <button onClick={() => setStatus('IDLE')} className="mt-6 w-full bg-rufinoRed text-white font-black py-5 rounded-2xl text-xl uppercase shadow-lg active:scale-95 transition-all">Finalizar Revisión</button>
            </div>
          )}
        </div>
      </div>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #0E0266; border-radius: 10px; }
      `}</style>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(<App />);

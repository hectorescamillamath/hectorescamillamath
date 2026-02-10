
import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI, Type } from "@google/genai";

// ==========================================
// 1. TIPOS (Types)
// ==========================================
type GameStatus = 'IDLE' | 'COUNTDOWN' | 'PLAYING' | 'FINISHED';
type OperationType = 'SUM' | 'SUB' | 'MULT' | 'DIV' | 'POW' | 'ROOT';
type OperationCategory = 'SUMA' | 'RESTA' | 'MULTIPLICACION' | 'DIVISION' | 'GENERAL';

interface MathProblem {
  expression: string;
  answer: number;
  type: OperationType;
}

interface RankingEntry {
  name: string;
  score: number;
  date: string;
}

interface GameResult {
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  history: any[];
}

// ==========================================
// 2. UTILIDADES MATEMÁTICAS (Math Utils)
// ==========================================
const generateProblem = (level: number, category: OperationCategory): MathProblem => {
  const r = (max: number) => Math.floor(Math.random() * max) + 1;
  const rand = Math.random();
  let type: OperationType = 'SUM';

  // Selección de tipo de operación según categoría y nivel
  if (category === 'SUMA') type = 'SUM';
  else if (category === 'RESTA') type = 'SUB';
  else if (category === 'MULTIPLICACION') type = (level >= 5 && rand > 0.7) ? 'POW' : 'MULT';
  else if (category === 'DIVISION') type = (level >= 5 && rand > 0.7) ? 'ROOT' : 'DIV';
  else { // CATEGORÍA GENERAL (Todas)
    if (level >= 5) {
      if (rand < 0.1) type = 'POW';
      else if (rand < 0.2) type = 'ROOT';
      else if (rand < 0.4) type = 'MULT';
      else if (rand < 0.6) type = 'DIV';
      else if (rand < 0.8) type = 'SUM';
      else type = 'SUB';
    } else {
      if (level <= 2) type = rand > 0.5 ? 'SUM' : 'SUB';
      else if (rand < 0.3) type = 'SUM';
      else if (rand < 0.6) type = 'SUB';
      else if (rand < 0.8) type = 'MULT';
      else type = 'DIV';
    }
  }

  let expression = '';
  let answer = 0;

  switch (type) {
    case 'POW':
      const base = r(8 + level);
      answer = base * base;
      expression = `${base}²`;
      break;
    case 'ROOT':
      answer = r(10 + level);
      expression = `√${answer * answer}`;
      break;
    case 'SUM':
      const s1 = r(20 * level), s2 = r(20 * level);
      answer = s1 + s2;
      expression = `${s1} + ${s2}`;
      break;
    case 'SUB':
      const b1 = r(30 * level), b2 = r(20 * level);
      answer = Math.max(b1, b2) - Math.min(b1, b2);
      expression = `${Math.max(b1, b2)} - ${Math.min(b1, b2)}`;
      break;
    case 'MULT':
      const m1 = r(10 + level), m2 = r(5 + level);
      answer = m1 * m2;
      expression = `${m1} × ${m2}`;
      break;
    case 'DIV':
      const dAns = r(8 + level), d2 = r(5 + level);
      answer = dAns;
      expression = `${dAns * d2} ÷ ${d2}`;
      break;
  }
  return { expression, answer, type };
};

// ==========================================
// 3. SERVICIO DE IA (Gemini)
// ==========================================
const getAIReview = async (result: GameResult) => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `Analiza el desempeño de este estudiante en un desafío matemático de 1 minuto:
      - Puntaje: ${result.score} puntos
      - Aciertos: ${result.correctAnswers}/${result.totalQuestions}
      Proporciona un comentario breve y motivador en español, una fortaleza y un consejo.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            strength: { type: Type.STRING },
            advice: { type: Type.STRING },
            rank: { type: Type.STRING }
          },
          required: ["summary", "strength", "advice", "rank"]
        }
      }
    });
    return JSON.parse(response.text.trim());
  } catch (e) {
    return null;
  }
};

// ==========================================
// 4. COMPONENTES UI (UI Components)
// ==========================================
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
          className={isUrgent ? 'text-rufinoRed' : 'text-rufinoBlue'} 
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
  const [status, setStatus] = useState<GameStatus>('IDLE');
  const [playerName, setPlayerName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<OperationCategory>('GENERAL');
  const [initialTime, setInitialTime] = useState(60);
  const [countdown, setCountdown] = useState(3);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [solvedCount, setSolvedCount] = useState(0);
  const [currentProblem, setCurrentProblem] = useState<MathProblem | null>(null);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'incorrect'; value: number } | null>(null);
  const [ranking, setRanking] = useState<RankingEntry[]>([]);
  const [aiReview, setAiReview] = useState<any>(null);

  const timerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('rufino_ranking');
    if (saved) setRanking(JSON.parse(saved));
  }, []);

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
    setTimeLeft(initialTime);
    setFeedback(null);
    setAiReview(null);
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
    if (status === 'PLAYING' && inputRef.current && !feedback) inputRef.current.focus();
  }, [status, currentProblem, feedback]);

  const handleGameOver = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setStatus('FINISHED');
    
    const finalScore = score;
    const finalSolved = solvedCount;

    // Guardar Ranking
    const newEntry = { name: playerName, score: finalScore, date: new Date().toLocaleDateString() };
    const newRanking = [...ranking, newEntry].sort((a, b) => b.score - a.score).slice(0, 5);
    setRanking(newRanking);
    localStorage.setItem('rufino_ranking', JSON.stringify(newRanking));

    // Obtener Reseña de IA
    const review = await getAIReview({
      score: finalScore,
      totalQuestions: finalSolved + 1,
      correctAnswers: finalSolved,
      history: []
    });
    setAiReview(review);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProblem || userInput.trim() === '' || feedback) return;
    const isCorrect = parseInt(userInput) === currentProblem.answer;
    setFeedback({ type: isCorrect ? 'correct' : 'incorrect', value: currentProblem.answer });
    if (isCorrect) {
      setScore(s => s + (level * 10));
      setSolvedCount(c => c + 1);
      setTimeLeft(t => t + 2);
    } else {
      setScore(s => Math.max(0, s - 5));
      setTimeLeft(t => Math.max(0, t - 1));
    }
    setTimeout(() => { setFeedback(null); startNewProblem(); }, 850);
  };

  return (
    <div className="w-full h-full flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border-[8px] border-rufinoBlue relative">
        {/* Encabezado */}
        <div className="bg-rufinoBlue p-6 text-white flex justify-between items-center border-b-4 border-rufinoRed">
          <div>
            <h1 className="text-2xl font-black italic tracking-tighter">RUFINOMATH</h1>
            <p className="text-[8px] uppercase font-bold tracking-widest text-rufinoRed bg-white px-2 rounded mt-1 inline-block">Pro Edition</p>
          </div>
          {status === 'PLAYING' && <div className="text-right"><p className="text-2xl font-black">{score} pts</p></div>}
        </div>

        <div className="p-8 min-h-[450px] flex flex-col items-center justify-center bg-white relative">
          {status === 'IDLE' && (
            <div className="w-full text-center space-y-6">
              <h2 className="text-4xl font-black text-rufinoBlue italic">¿LISTO?</h2>
              <div className="space-y-4">
                <input type="text" value={playerName} onChange={e => setPlayerName(e.target.value)} placeholder="Tu Nombre..." className="w-full p-4 rounded-2xl border-4 border-slate-100 font-bold text-center focus:border-rufinoBlue outline-none transition-all" />
                <div className="grid grid-cols-2 gap-2">
                  {['SUMA', 'RESTA', 'MULTIPLICACION', 'DIVISION', 'GENERAL'].map(cat => (
                    <button 
                      key={cat} 
                      onClick={() => setSelectedCategory(cat as any)} 
                      className={`p-3 rounded-xl text-[10px] font-black border-2 transition-all ${selectedCategory === cat ? 'bg-rufinoRed text-white border-rufinoRed shadow-lg' : 'bg-slate-50 text-slate-400 border-slate-100'}`}
                    >
                      {cat === 'GENERAL' ? 'TODAS LAS OPERACIONES' : cat}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={startGame} disabled={!playerName} className="w-full bg-rufinoRed text-white py-5 rounded-[2rem] font-black uppercase tracking-widest shadow-xl animate-pulse-fast active:scale-95 transition-all">Comenzar Juego</button>
            </div>
          )}

          {status === 'COUNTDOWN' && <span className="text-[12rem] font-black text-rufinoBlue animate-bounce italic">{countdown}</span>}

          {status === 'PLAYING' && (
            <div className="w-full flex flex-col items-center">
              <CircularTimer timeLeft={timeLeft} total={initialTime} />
              <div className="h-40 flex items-center justify-center relative w-full overflow-hidden">
                {feedback && (
                  <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/90 animate-in fade-in zoom-in duration-300">
                    <div className="flex flex-col items-center">
                       <span className={`text-8xl font-black ${feedback.type === 'correct' ? 'text-green-500' : 'text-rufinoRed'}`}>
                         {feedback.type === 'correct' ? '✓' : feedback.value}
                       </span>
                       {feedback.type === 'incorrect' && <span className="text-[10px] font-bold text-rufinoRed uppercase">¡Uy! La respuesta era esa</span>}
                    </div>
                  </div>
                )}
                <span className="text-7xl font-black text-rufinoBlue italic tracking-tighter">{currentProblem?.expression}</span>
              </div>
              <form onSubmit={handleSubmit} className="flex gap-3 w-full max-w-sm">
                <input ref={inputRef} type="number" inputMode="numeric" value={userInput} onChange={e => setUserInput(e.target.value)} placeholder="?" className="w-full p-5 text-5xl font-black border-4 border-slate-100 rounded-[1.5rem] text-center focus:border-rufinoBlue outline-none shadow-inner" autoComplete="off" />
                <button type="submit" className="bg-rufinoBlue text-white px-10 rounded-[1.5rem] font-black text-2xl shadow-lg active:translate-y-1 transition-all">OK</button>
              </form>
            </div>
          )}

          {status === 'FINISHED' && (
            <div className="text-center space-y-8 w-full">
              <div>
                <h2 className="text-5xl font-black text-rufinoRed italic tracking-tighter">FIN DEL JUEGO</h2>
                <p className="text-6xl font-black text-rufinoBlue my-4">{score} pts</p>
              </div>

              {aiReview && (
                <div className="bg-slate-50 p-6 rounded-[2rem] border-2 border-slate-100 text-left animate-in slide-in-from-bottom duration-500">
                   <p className="text-rufinoBlue font-black uppercase text-xs mb-2 tracking-widest">Rango: {aiReview.rank}</p>
                   <p className="text-sm text-slate-600 mb-3 italic">"{aiReview.summary}"</p>
                   <div className="flex gap-2">
                     <span className="bg-green-100 text-green-700 text-[9px] font-bold px-2 py-1 rounded">💪 {aiReview.strength}</span>
                     <span className="bg-blue-100 text-blue-700 text-[9px] font-bold px-2 py-1 rounded">💡 {aiReview.advice}</span>
                   </div>
                </div>
              )}

              <div className="flex flex-col gap-3">
                <button onClick={() => setStatus('IDLE')} className="bg-rufinoRed text-white p-5 rounded-[2rem] font-black uppercase tracking-widest shadow-lg">Volver al Inicio</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(<App />);

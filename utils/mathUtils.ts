
import { MathProblem, OperationType, OperationCategory } from '../types';

export const generateProblem = (level: number, solvedCount: number, category: OperationCategory): MathProblem => {
  let expression = '';
  let answer = 0;
  let type: OperationType = 'SUM';

  const r = (max: number) => Math.floor(Math.random() * max) + 1;

  // Helper to determine what operation to use based on category
  const getOperationType = (): OperationType => {
    const rand = Math.random();

    if (category === 'SUMA') return 'SUM';
    if (category === 'RESTA') return 'SUB';
    
    if (category === 'MULTIPLICACION') {
      // Powers available from level 5
      if (level >= 5 && rand > 0.7) return 'POW';
      return 'MULT';
    }
    
    if (category === 'DIVISION') {
      // Roots available from level 5
      if (level >= 5 && rand > 0.7) return 'ROOT';
      return 'DIV';
    }
    
    // GENERAL category logic: Todas las operaciones
    // Higher levels introduce more complex types
    if (level >= 5) {
      if (rand < 0.1) return 'POW';
      if (rand < 0.2) return 'ROOT';
      if (rand < 0.4) return 'MULT';
      if (rand < 0.6) return 'DIV';
      if (rand < 0.8) return 'SUM';
      return 'SUB';
    }
    
    // Low level general logic
    if (level <= 2) return rand > 0.5 ? 'SUM' : 'SUB';
    
    // Mid level general logic (3-4)
    if (rand < 0.3) return 'SUM';
    if (rand < 0.6) return 'SUB';
    if (rand < 0.8) return 'MULT';
    return 'DIV';
  };

  const selectedType = getOperationType();

  switch (selectedType) {
    case 'POW':
      // Small powers for mental math
      const base = level >= 8 ? r(12) : r(8);
      const exp = Math.random() > 0.8 ? 3 : 2;
      answer = Math.pow(base, exp);
      expression = `${base}${exp === 2 ? '²' : '³'}`;
      type = 'POW';
      break;
    case 'ROOT':
      // Perfect squares for roots
      answer = r(10 + level);
      expression = `√${answer * answer}`;
      type = 'ROOT';
      break;
    case 'SUM':
      if (level >= 4 && category === 'GENERAL') {
        const a = r(15 * level), b = r(15 * level), c = r(10 * level);
        expression = `${a} + ${b} + ${c}`;
        answer = a + b + c;
      } else {
        const a = r(25 * level), b = r(25 * level);
        expression = `${a} + ${b}`;
        answer = a + b;
      }
      type = 'SUM';
      break;
    case 'SUB':
      const a_sub = r(40 * level), b_sub = r(30 * level);
      const high = Math.max(a_sub, b_sub);
      const low = Math.min(a_sub, b_sub);
      expression = `${high} - ${low}`;
      answer = high - low;
      type = 'SUB';
      break;
    case 'MULT':
      if (level >= 6 && category === 'GENERAL') {
          // Parentheses or combined for advanced general
          const ma = r(6), mb = r(6), mc = r(level + 2);
          if (Math.random() > 0.5) {
            expression = `(${ma} + ${mb}) × ${mc}`;
            answer = (ma + mb) * mc;
          } else {
            expression = `${ma} × ${mb} + ${mc}`;
            answer = (ma * mb) + mc;
          }
      } else {
          const ma = r(10 + level), mb = r(4 + level);
          expression = `${ma} × ${mb}`;
          answer = ma * mb;
      }
      type = 'MULT';
      break;
    case 'DIV':
      const div_ans = r(8 + level);
      const div_b = r(level + 4);
      expression = `${div_ans * div_b} ÷ ${div_b}`;
      answer = div_ans;
      type = 'DIV';
      break;
  }

  return { expression, answer, type, difficulty: level };
};

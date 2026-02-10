
import { GoogleGenAI, Type } from "@google/genai";
import { GameResult, AIReview } from "../types";

export const getAIReview = async (result: GameResult): Promise<AIReview> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Analizar qué tipo de operación tuvo más errores
  const errorMap: Record<string, number> = {};
  result.history.forEach(h => {
    if (!h.isCorrect) {
      errorMap[h.type] = (errorMap[h.type] || 0) + 1;
    }
  });

  const mostDifficult = Object.entries(errorMap).sort((a, b) => b[1] - a[1])[0]?.[0] || "Ninguna";

  const prompt = `Analiza el desempeño de este estudiante en un desafío de 1 minuto:
    - Puntaje: ${result.score}
    - Aciertos: ${result.correctAnswers}/${result.totalQuestions}
    - Operación más difícil detectada: ${mostDifficult}
    - Historial de intentos: ${JSON.stringify(result.history.map(h => ({ op: h.type, ok: h.isCorrect })))}
    
    Proporciona una reseña en español para el estudiante.
    1. Un resumen motivador.
    2. Su principal fortaleza.
    3. UN CONSEJO MUY ESPECÍFICO basado en la operación "${mostDifficult}" que fue la que más falló (o felicítalo si no falló ninguna).
    4. Un nombre de rango divertido relacionado con matemáticas.`;

  try {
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
    return {
      summary: "¡Excelente esfuerzo en el desafío!",
      strength: "Persistencia",
      advice: "Sigue practicando para mejorar tu velocidad mental.",
      rank: "Guerrero Matemático"
    };
  }
};

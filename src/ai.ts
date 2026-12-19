const MODEL = 'gemini-3.5-flash-lite';

export async function draftReviewComment(params: {
  employeeName: string;
  outputQuality: number;
  attendance: number;
  teamwork: number;
  notes: string;
}): Promise<string> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string;
  if (!apiKey) {
    throw new Error('VITE_GEMINI_API_KEY is missing in .env');
  }

  const prompt = `Draft a concise, constructive monthly performance check-in comment for ${params.employeeName} at Crystal Group.
Scores (1-5):
- Output Quality: ${params.outputQuality}/5
- Attendance: ${params.attendance}/5
- Teamwork: ${params.teamwork}/5
Rough notes: ${params.notes || 'None'}

Write 2-3 sentences under 60 words. Acknowledge strengths from higher scores and add one practical suggestion if any score is 3 or lower. Plain text only.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error: ${errText}`);
  }

  const data = await res.json();
  return (
    data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
    'No response generated.'
  );
}
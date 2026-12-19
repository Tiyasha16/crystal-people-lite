const MODEL = 'gemini-3.5-flash-lite';

export async function draftReviewComment({
  employeeName,
  role,
  reviewMonth,
  outputQuality,
  attendance,
  teamwork,
  notes,
}) {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing VITE_GEMINI_API_KEY in .env');
  }

  const prompt = [
    'Write a concise, constructive monthly check-in comment (under 60 words) for an employee.',
    `Employee: ${employeeName} (${role})`,
    `Month: ${reviewMonth}`,
    `Ratings (1-5): Output Quality ${outputQuality}/5, Attendance ${attendance}/5, Teamwork ${teamwork}/5`,
    notes ? `Manager notes: ${notes}` : 'Manager notes: none',
    'Keep the tone supportive, specific, and professional. Output only the comment text.',
  ].join('\n');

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

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Gemini API error: ${JSON.stringify(data)}`);
  }

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return text;
}
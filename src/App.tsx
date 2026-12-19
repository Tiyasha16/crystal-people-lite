import { useEffect, useState } from 'react';
import { Snowflake, Sparkles, LogOut } from 'lucide-react';
import { supabase, type Employee, type Review } from './supabase';
import { draftReviewComment } from './ai';

type Session =
  | { role: 'manager' }
  | { role: 'employee'; employee: Employee };

function ScoreSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{label} (1–5)</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function App() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [selectedEmpId, setSelectedEmpId] = useState('emp-01');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reviewEmpId, setReviewEmpId] = useState('emp-01');
  const [outputQuality, setOutputQuality] = useState(4);
  const [attendance, setAttendance] = useState(4);
  const [teamwork, setTeamwork] = useState(4);
  const [notes, setNotes] = useState('');
  const [comment, setComment] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  async function loadData() {
    setLoading(true);
    setError(null);
    const [empRes, revRes] = await Promise.all([
      supabase.from('employees').select('*').order('name'),
      supabase.from('reviews').select('*').order('created_at', { ascending: false }),
    ]);

    if (empRes.error) setError(empRes.error.message);
    else setEmployees(empRes.data || []);

    if (revRes.error) setError(revRes.error.message);
    else setReviews(revRes.data || []);

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleDraftComment() {
    const emp = employees.find((e) => e.id === reviewEmpId);
    if (!emp) return;
    setAiLoading(true);
    setError(null);
    try {
      const text = await draftReviewComment({
        employeeName: emp.name,
        outputQuality,
        attendance,
        teamwork,
        notes,
      });
      setComment(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI draft failed');
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) {
      setError('Please enter a written comment.');
      return;
    }
    setSaving(true);
    setError(null);
    setSavedMsg('');
    const month = new Date().toISOString().slice(0, 7);

    const { error: insertErr } = await supabase.from('reviews').insert({
      employee_id: reviewEmpId,
      review_month: month,
      output_quality: outputQuality,
      attendance,
      teamwork,
      comment: comment.trim(),
    });

    if (insertErr) {
      setError(insertErr.message);
    } else {
      setSavedMsg('Review saved.');
      setComment('');
      setNotes('');
      await loadData();
    }
    setSaving(false);
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2.5">
            <Snowflake className="h-6 w-6 text-sky-600" />
            <h1 className="text-lg font-bold text-slate-900">Crystal People</h1>
          </div>

          {error && (
            <p className="mb-3 rounded bg-red-50 p-2.5 text-xs text-red-700">{error}</p>
          )}

          <div className="space-y-4">
            <button
              onClick={() => setSession({ role: 'manager' })}
              className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
            >
              Login as Manager
            </button>

            <div className="space-y-2 border-t border-slate-100 pt-4">
              <select
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                disabled={loading || employees.length === 0}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  const found = employees.find((e) => e.id === selectedEmpId);
                  if (found) setSession({ role: 'employee', employee: found });
                }}
                disabled={loading || employees.length === 0}
                className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Login as Employee
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2 font-bold">
            <Snowflake className="h-5 w-5 text-sky-600" />
            Crystal People —{' '}
            {session.role === 'manager' ? 'Manager' : session.employee.name}
          </div>
          <button
            onClick={() => {
              setSession(null);
              setError(null);
              setSavedMsg('');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        {error && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        )}

        {session.role === 'manager' ? (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold">Monthly Check-in Review</h2>

            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Employee</span>
              <select
                value={reviewEmpId}
                onChange={(e) => setReviewEmpId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.role})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <ScoreSelect
                label="Output Quality"
                value={outputQuality}
                onChange={setOutputQuality}
              />
              <ScoreSelect
                label="Attendance"
                value={attendance}
                onChange={setAttendance}
              />
              <ScoreSelect label="Teamwork" value={teamwork} onChange={setTeamwork} />
            </div>

            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">
                Rough notes (optional)
              </span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Quick context for AI draft"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Comment</span>
                <button
                  type="button"
                  onClick={handleDraftComment}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200 hover:bg-sky-100 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiLoading ? 'Drafting…' : 'Draft with AI'}
                </button>
              </div>
              <textarea
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write a comment or draft with AI…"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-700">{savedMsg}</span>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Submit Review'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">
              {session.employee.name} — Score History
            </h2>

            {reviews
              .filter((r) => r.employee_id === session.employee.id)
              .map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {r.review_month}
                    </span>
                    <span>{new Date(r.created_at).toLocaleString()}</span>
                  </div>
                  <div className="mt-2 flex gap-4 text-xs font-medium text-slate-700">
                    <span>Output Quality: {r.output_quality}/5</span>
                    <span>Attendance: {r.attendance}/5</span>
                    <span>Teamwork: {r.teamwork}/5</span>
                  </div>
                  <p className="mt-2.5 text-sm text-slate-800">{r.comment}</p>
                </div>
              ))}
          </div>
        )}
      </main>
    </div>
  );
}
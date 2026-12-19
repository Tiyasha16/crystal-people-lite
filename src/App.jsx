import { useEffect, useState } from 'react';
import { Snowflake, Sparkles, LogOut } from 'lucide-react';
import { supabase } from './supabase';
import { draftReviewComment } from './ai';

function getCurrentMonth() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function ScoreSelect({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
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
  const [employees, setEmployees] = useState([]);
  const [session, setSession] = useState(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [reviews, setReviews] = useState([]);

  const [reviewEmployeeId, setReviewEmployeeId] = useState('');
  const [reviewMonth, setReviewMonth] = useState(getCurrentMonth());
  const [outputQuality, setOutputQuality] = useState(4);
  const [attendance, setAttendance] = useState(4);
  const [teamwork, setTeamwork] = useState(4);
  const [notes, setNotes] = useState('');
  const [comment, setComment] = useState('');

  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingEmployees(true);
      setError('');
      const { data, error: err } = await supabase
        .from('employees')
        .select('id, name, role, department')
        .order('name');

      if (!active) return;
      if (err) {
        setError(err.message);
      } else {
        const list = data || [];
        setEmployees(list);
        if (list.length > 0) {
          setSelectedEmployeeId(list[0].id);
          setReviewEmployeeId(list[0].id);
        }
      }
      setLoadingEmployees(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  async function loadReviews(employeeId) {
    setLoadingReviews(true);
    setError('');
    let query = supabase
      .from('reviews')
      .select('id, employee_id, review_month, output_quality, attendance, teamwork, comment, created_at')
      .order('review_month', { ascending: false })
      .order('created_at', { ascending: false });

    if (employeeId) {
      query = query.eq('employee_id', employeeId);
    }

    const { data, error: err } = await query;
    if (err) {
      setError(err.message);
    } else {
      setReviews(data || []);
    }
    setLoadingReviews(false);
  }

  function loginAsManager() {
    setSession({ role: 'manager' });
    setStatusMsg('');
    setError('');
    loadReviews();
  }

  function loginAsEmployee() {
    if (!selectedEmployeeId) return;
    const emp = employees.find((e) => e.id === selectedEmployeeId);
    if (!emp) return;
    setSession({ role: 'employee', employee: emp });
    setStatusMsg('');
    setError('');
    loadReviews(emp.id);
  }

  function logout() {
    setSession(null);
    setReviews([]);
    setStatusMsg('');
    setError('');
  }

  async function handleDraftWithAi() {
    const emp = employees.find((e) => e.id === reviewEmployeeId);
    if (!emp) return;
    setDraftingAi(true);
    setError('');
    setStatusMsg('');
    try {
      const draft = await draftReviewComment({
        employeeName: emp.name,
        role: emp.role,
        reviewMonth,
        outputQuality,
        attendance,
        teamwork,
        notes,
      });
      setComment(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDraftingAi(false);
    }
  }

  async function handleSubmitReview(e) {
    e.preventDefault();
    if (!reviewEmployeeId) return;
    setSubmitting(true);
    setError('');
    setStatusMsg('');

    const { error: err } = await supabase.from('reviews').insert({
      employee_id: reviewEmployeeId,
      review_month: reviewMonth,
      output_quality: outputQuality,
      attendance,
      teamwork,
      comment: comment.trim(),
    });

    setSubmitting(false);
    if (err) {
      setError(err.message);
      return;
    }

    setNotes('');
    setComment('');
    setStatusMsg('Review saved.');
    await loadReviews();
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2 text-slate-900">
            <Snowflake className="h-5 w-5 text-sky-600" />
            <h1 className="text-lg font-semibold">Crystal People</h1>
          </div>

          {error && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={loginAsManager}
            disabled={loadingEmployees}
            className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
          >
            Login as Manager
          </button>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              disabled={loadingEmployees || employees.length === 0}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.role})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loginAsEmployee}
              disabled={loadingEmployees || !selectedEmployeeId}
              className="w-full rounded-lg bg-slate-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Login as Employee
            </button>
          </div>
        </div>
      </div>
    );
  }

  const employeeMap = new Map(employees.map((e) => [e.id, e]));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Snowflake className="h-5 w-5 text-sky-600" />
            <span className="font-semibold">Crystal People</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {session.role === 'manager'
                ? 'Manager'
                : `${session.employee.name} · ${session.employee.department}`}
            </span>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            Switch Role
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
            {statusMsg}
          </div>
        )}

        {session.role === 'manager' && (
          <form
            onSubmit={handleSubmitReview}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
          >
            <h2 className="text-base font-semibold">Monthly Check-in Review</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1">Employee</span>
                <select
                  value={reviewEmployeeId}
                  onChange={(e) => setReviewEmployeeId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1">Review Month</span>
                <input
                  type="month"
                  value={reviewMonth}
                  onChange={(e) => setReviewMonth(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <ScoreSelect label="Output Quality (1–5)" value={outputQuality} onChange={setOutputQuality} />
              <ScoreSelect label="Attendance (1–5)" value={attendance} onChange={setAttendance} />
              <ScoreSelect label="Teamwork (1–5)" value={teamwork} onChange={setTeamwork} />
            </div>

            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-1">
                Rough notes (optional)
              </span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Quick context for AI draft"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Comment</span>
                <button
                  type="button"
                  onClick={handleDraftWithAi}
                  disabled={draftingAi}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {draftingAi ? 'Drafting...' : 'Draft with AI'}
                </button>
              </div>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write a comment or draft with AI..."
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          </form>
        )}

        <section className="space-y-3">
          <h2 className="text-base font-semibold">
            {session.role === 'manager' ? 'Submitted Reviews' : 'Your Check-in History'}
          </h2>

          {loadingReviews ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : reviews.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              No reviews yet.
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => {
                const emp = employeeMap.get(r.employee_id);
                return (
                  <article
                    key={r.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-medium">
                          {emp ? emp.name : r.employee_id}
                        </span>
                        {emp && (
                          <span className="ml-2 text-xs text-slate-500">
                            {emp.role} · {emp.department}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-slate-500">{r.review_month}</span>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                      <span>Output: <strong>{r.output_quality}/5</strong></span>
                      <span>Attendance: <strong>{r.attendance}/5</strong></span>
                      <span>Teamwork: <strong>{r.teamwork}/5</strong></span>
                    </div>

                    {r.comment && <p className="text-sm text-slate-700">{r.comment}</p>}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
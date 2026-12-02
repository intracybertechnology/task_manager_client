import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Modal } from './dialog';
import GuideAttendanceAction from './guide-attendance-action';
import { CalendarCheck, CheckSquare, FileText, Users, LayoutDashboard, ArrowRight, ArrowLeft, X } from 'lucide-react';

// The welcome guide: one step at a time. It opens by itself until the person
// finishes it once, and can be reopened any time from "How it works" in the
// sidebar. The steps and their text come from the server
// (services/onboarding.service.js).
//
// Layout rule: the footer only moves through the guide. "Next" (or "Done" on the
// last step) is on every step, so the last step can always be reached. What a
// step asks the person to do, such as opening its page, sits in the body above.

const ICONS = { CalendarCheck, CheckSquare, FileText, Users, LayoutDashboard };

export default function WelcomeGuide() {
  const { guide, guideOpen, setGuideOpen, finishGuide } = useAuth();
  const navigate = useNavigate();
  // Which step is showing. It is put back to the first step whenever the guide
  // is closed, so it always opens at the start.
  const [step, setStep] = useState(0);

  // Nothing to show until the guide has loaded. The app is fully usable
  // meanwhile, and everything below runs after this check.
  if (!guideOpen || !guide?.steps?.length) return null;

  const steps = guide.steps;
  // Clamped, so a step number past the end can never show an empty guide.
  const index = Math.min(step, steps.length - 1);
  const current = steps[index];
  const last = index === steps.length - 1;
  const firstTime = !guide.completed_at;
  const Icon = ICONS[current.icon] || CheckSquare;

  // Hide the guide for now, without recording it as finished. For someone who
  // has not finished it, it opens again at the next sign-in.
  const closeForNow = () => {
    setStep(0);
    setGuideOpen(false);
  };

  // Finish the guide, so it does not open by itself again.
  const done = () => {
    setStep(0);
    finishGuide();
  };

  // Open the page where this step is done. The guide gets out of the way, but
  // going to a page is not finishing: the steps not read yet, including the
  // last one, are still shown next time.
  const followLink = () => {
    closeForNow();
    navigate(current.link.to);
  };

  return (
    <Modal open onOpenChange={(o) => { if (!o) closeForNow(); }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden border border-slate-100">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900">{guide.heading}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{guide.subheading}</p>
            <p className="text-[11px] font-semibold text-slate-400 mt-1.5">
              Step {index + 1} of {steps.length}
            </p>
          </div>
          <button
            type="button"
            onClick={closeForNow}
            className="flex-shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            aria-label="Close the guide"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* The step: what it is, and how to do it from here */}
        <div className="p-5 overflow-y-auto">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center flex-shrink-0">
              <Icon className="w-5 h-5" />
            </span>
            <h3 className="text-base font-bold text-slate-900">{current.title}</h3>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed mt-4">{current.text}</p>

          {current.note && (
            <p className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              {current.note}
            </p>
          )}

          {/* Employees and managers can mark attendance here. Admins do not
              mark attendance, so they never see this control. */}
          {current.key === 'attendance' && guide.role !== 'ADMIN' && (
            <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <GuideAttendanceAction />
            </div>
          )}

          {/* Other steps are done on a page: offer to open it */}
          {current.link && (
            <button
              type="button"
              onClick={followLink}
              className="mt-4 flex items-center gap-1.5 px-3 py-2 border border-brand text-brand hover:bg-brand-light rounded-lg text-xs font-semibold transition"
            >
              {current.link.label}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Dots: where you are, and a way to jump between steps */}
          <div className="mt-5 flex items-center justify-center gap-1.5">
            {steps.map((s, i) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setStep(i)}
                aria-label={`Go to step ${i + 1}: ${s.title}`}
                title={s.title}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-brand' : 'w-1.5 bg-slate-300 hover:bg-slate-400'}`}
              />
            ))}
          </div>
        </div>

        {/* Footer: moving through the guide, nothing else. "Next" is on every
            step but the last, which has "Done" instead. */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between gap-2">
          {index === 0 ? (
            <button
              type="button"
              onClick={closeForNow}
              className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
            >
              {firstTime ? 'Later' : 'Close'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep(index - 1)}
              className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
            >
              <span className="flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /> Back</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            {/* From the second step on, the guide can also be finished here
                without reading further. Not on the first step, where "Later"
                is already the way out. */}
            {index > 0 && !last && (
              <button
                type="button"
                onClick={done}
                className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
              >
                Skip
              </button>
            )}
            <button
              type="button"
              onClick={last ? done : () => setStep(index + 1)}
              className="px-4 py-2 bg-brand hover:bg-brand-dark text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              {last ? 'Done' : 'Next'}
              {!last && <ArrowRight className="inline w-3.5 h-3.5 -mt-0.5" />}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

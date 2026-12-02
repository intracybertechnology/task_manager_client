import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Modal } from './dialog';
import GuideAttendanceAction from './guide-attendance-action';
import { CalendarCheck, CheckSquare, FileText, Users, LayoutDashboard, ArrowRight, ArrowLeft, X } from 'lucide-react';

// The one-time welcome guide: a short list of steps, one at a time. It opens by
// itself until the person finishes it once. The full "How it works" reference
// is a separate component (how-it-works.jsx).
// The steps and their text come from the server (services/onboarding.service.js).
//
// Layout rule: the footer only moves through the guide. "Next" (or "Done" on the
// last step) is on every step, so the last step can always be reached. What a
// step asks the person to do, such as opening its page, sits in the body above.
//
// Shape: a bottom sheet on phones and a centred card on wider screens. The
// footer is written in phone order (main button first, quiet links below) and
// reordered into a single row from the `sm` breakpoint up.

const ICONS = { CalendarCheck, CheckSquare, FileText, Users, LayoutDashboard };

// Shared button styles. Taller on phones, where they are pressed with a thumb.
const primaryButton =
  'flex items-center justify-center gap-1.5 px-4 py-3 sm:py-2 bg-brand hover:bg-brand-dark text-white rounded-xl sm:rounded-lg text-sm sm:text-xs font-semibold shadow-sm transition';
const quietButton =
  'px-4 py-3 sm:px-3 sm:py-2 text-sm sm:text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl sm:rounded-lg transition';
const closeButton =
  'flex-shrink-0 p-2 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition';

export default function WelcomeGuide() {
  const { guide, guideOpen, closeHelp, finishGuide } = useAuth();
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
  const first = index === 0;
  const Icon = ICONS[current.icon] || CheckSquare;

  // Hide the guide for now, without recording it as finished. For someone who
  // has not finished it, it opens again at the next sign-in.
  const closeForNow = () => {
    setStep(0);
    closeHelp();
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
    <Modal open sheetOnMobile onOpenChange={(o) => { if (!o) closeForNow(); }}>
      <div className="sheet-on-mobile sheet-safe-bottom bg-white shadow-xl flex flex-col overflow-hidden border border-slate-100">
        {/* Handle, so the sheet reads as a sheet */}
        <div className="sm:hidden pt-2 flex justify-center" aria-hidden="true">
          <span className="w-9 h-1 rounded-full bg-slate-200" />
        </div>

        {/* Header. On phones: the counter and the close button on one row, with
            the welcome title on the first step only. Wider screens: the full
            heading on every step, as before. */}
        <div className="px-5 pt-3 pb-3 sm:p-5 sm:pb-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="min-w-0 pt-0.5 sm:pt-0">
            {/* Phones: the full heading on the first step only */}
            <div className="sm:hidden">
              {first && <h2 className="text-lg font-bold text-slate-900">{guide.heading}</h2>}
              <p className="text-xs text-slate-500 mt-0.5">
                {first ? guide.subheading : `Step ${index + 1} of ${steps.length}`}
              </p>
            </div>
            {/* Wider screens: heading, subheading and counter on every step */}
            <div className="hidden sm:block">
              <h2 className="text-lg font-bold text-slate-900">{guide.heading}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{guide.subheading}</p>
              <p className="text-[11px] font-semibold text-slate-400 mt-1.5">
                Step {index + 1} of {steps.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeForNow}
            className={closeButton}
            aria-label="Close the guide"
            title="Close"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        {/* The step: what it is, and how to do it from here */}
        <div className="p-5 overflow-y-auto">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center flex-shrink-0">
              <Icon className="w-5 h-5" />
            </span>
            <h3 className="text-lg sm:text-base font-bold text-slate-900">{current.title}</h3>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed mt-4">{current.text}</p>

          {current.note && (
            <p className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[13px] sm:text-xs text-amber-900 leading-relaxed">
              {current.note}
            </p>
          )}

          {/* Employees and managers can mark attendance here. Admins do not
              mark attendance, so they never see this control. */}
          {current.key === 'guide-attendance' && guide.role !== 'ADMIN' && (
            <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <GuideAttendanceAction />
            </div>
          )}

          {/* Other steps are done on a page: offer to open it */}
          {current.link && (
            <button
              type="button"
              onClick={followLink}
              className="mt-4 flex w-full sm:w-auto items-center justify-center gap-1.5 px-4 py-3 sm:py-2 border border-brand text-brand hover:bg-brand-light rounded-xl sm:rounded-lg text-sm sm:text-xs font-semibold transition"
            >
              {current.link.label}
              <ArrowRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          )}

          {/* Dots: where you are, and a way to jump between steps. Larger on
              phones, where they are tapped. */}
          <div className="mt-5 flex items-center justify-center gap-2 sm:gap-1.5">
            {steps.map((s, i) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setStep(i)}
                aria-label={`Go to step ${i + 1}: ${s.title}`}
                title={s.title}
                className={`rounded-full transition-all ${
                  i === index ? 'w-8 sm:w-6 h-2 sm:h-1.5 bg-brand' : 'w-2 sm:w-1.5 h-2 sm:h-1.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Footer: moving through the guide, nothing else. "Next" is on every
            step but the last, which has "Done" instead.

            Phones: the main button full width, then one row of quiet links.
            Wider screens: quiet links on the left, main button on the right.
            The order utilities move each piece into place, so the markup is
            written once. */}
        <div className="px-5 pt-3 sm:p-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          {/* 1. Quiet links: "Later" on the first step, "Back" and "Skip" after */}
          <div className="order-last sm:order-first flex items-center justify-center sm:justify-start gap-1">
            {first ? (
              <button type="button" onClick={closeForNow} className={quietButton}>
                Later
              </button>
            ) : (
              <>
                <button type="button" onClick={() => setStep(index - 1)} className={quietButton}>
                  <span className="flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Back</span>
                </button>
                {/* From the second step on, the guide can also be finished here
                    without reading further. Not on the first step, where
                    "Later" is already the way out. */}
                {!last && (
                  <button type="button" onClick={done} className={quietButton}>
                    Skip
                  </button>
                )}
              </>
            )}
          </div>

          {/* 2. The main button: Next, or Done on the last step */}
          <button
            type="button"
            onClick={last ? done : () => setStep(index + 1)}
            className={`${primaryButton} w-full sm:w-auto`}
          >
            {last ? 'Done' : 'Next'}
            {!last && <ArrowRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />}
          </button>
        </div>
      </div>
    </Modal>
  );
}

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from './dialog';
import {
  CalendarCheck, CheckSquare, FileText, Users, LayoutDashboard, ArrowRight, ArrowLeft, X, Bell, KeyRound,
  Building2, Tags, Repeat, AlertTriangle, UserX, CalendarDays, ShieldAlert, Sun, Clock, Calendar,
  BellRing, Network,
} from 'lucide-react';

// "How it works": the full reference for the signed-in person's role. Every page
// the role can open, grouped by theme, with what it is for, the rule that
// catches people out, and a link to the page.
//
// Shape: a bottom sheet on phones and a centred card on wider screens.
//
// Wide screens show two panes side by side: the list of groups and topics on
// the left, and the chosen topic on the right.
//
// Phones do not have room for two panes, so they show one at a time:
//   the topic list  ->  tap a topic  ->  the topic, with a back arrow to the list
// The topic strip at the top of the reading view moves between neighbours.
//
// This is a reference, not the one-time guide: opening it never changes whether
// the guide has been finished, and closing it only closes it.
// The topics and their text come from the server (services/onboarding.service.js).

const ICONS = {
  CalendarCheck, CheckSquare, FileText, Users, LayoutDashboard, Bell, KeyRound, Building2, Tags,
  Repeat, AlertTriangle, UserX, CalendarDays, ShieldAlert, Sun, Clock, Calendar,
  BellRing, Network,
};

const closeButton =
  'flex-shrink-0 p-2 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition';
const quietButton =
  'px-4 py-3 sm:px-3 sm:py-2 text-sm sm:text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl sm:rounded-lg transition disabled:opacity-40 disabled:hover:bg-transparent';
const primaryButton =
  'flex items-center justify-center gap-1.5 px-4 py-3 sm:py-2 bg-brand hover:bg-brand-dark text-white rounded-xl sm:rounded-lg text-sm sm:text-xs font-semibold shadow-sm transition';

// One row of the topic list: the icon, the title, and the group on phones
// (where the list is not divided into group headings).
function TopicRow({ item, group, active, onPhone, onClick }) {
  const Icon = ICONS[item.icon] || CheckSquare;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      className={`w-full flex items-center gap-3 text-left rounded-xl transition ${
        active ? 'bg-brand text-white' : 'text-slate-700 hover:bg-slate-100 active:bg-slate-200'
      } ${onPhone ? 'px-3 py-3' : 'px-2 py-2'}`}
    >
      <span
        className={`w-8 h-8 flex-shrink-0 rounded-lg flex items-center justify-center ${
          active ? 'bg-white/20 text-white' : 'bg-brand-light text-brand'
        }`}
      >
        <Icon className="w-4 h-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm sm:text-xs font-semibold leading-snug">{item.title}</span>
        {onPhone && <span className={`block text-[11px] mt-0.5 ${active ? 'text-white/80' : 'text-slate-400'}`}>{group}</span>}
      </span>
      {onPhone && !active && <ArrowRight className="w-4 h-4 flex-shrink-0 text-slate-300" />}
    </button>
  );
}

export default function HowItWorks({ topics, onOpenChange }) {
  const navigate = useNavigate();
  // Every topic in one ordered list, so one number says which is showing.
  const flat = topics.flatMap((group) => group.items.map((item) => ({ group: group.group, item })));
  const [index, setIndex] = useState(0);
  // Phones only: whether the list of topics or the chosen topic is showing.
  const [reading, setReading] = useState(false);

  if (flat.length === 0) return null;

  const current = flat[index];
  const Icon = ICONS[current.item.icon] || CheckSquare;
  const isFirst = index === 0;
  const isLast = index === flat.length - 1;

  // Choosing a topic from the list. On a phone this also moves to the reading
  // view and scrolls it back to the top.
  const choose = (i, fromList) => {
    setIndex(i);
    if (fromList) {
      setReading(true);
      const pane = document.getElementById('how-it-works-topic');
      if (pane) pane.scrollTop = 0;
    }
  };

  // Opening a page's link closes the reference and goes there. It is only a
  // shortcut: it does not mark anything as read.
  const followLink = () => {
    onOpenChange(false);
    navigate(current.item.link.to);
  };

  const topicList = (onPhone) =>
    topics.map((group) => (
      <div key={group.group}>
        {/* Group headings in the side list. On phones the group is written under
            each topic instead, because the list fills the screen and long lists
            of small headings are hard to scan. */}
        {!onPhone && (
          <p className="px-2 pb-1 pt-3 first:pt-0 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {group.group}
          </p>
        )}
        {group.items.map((item) => (
          <TopicRow
            key={item.key}
            item={item}
            group={group.group}
            active={flat.findIndex((f) => f.item === item) === index}
            onPhone={onPhone}
            onClick={() => choose(flat.findIndex((f) => f.item === item), onPhone)}
          />
        ))}
      </div>
    ));

  return (
    <Modal open sheetOnMobile onOpenChange={onOpenChange}>
      <div className="sheet-on-mobile sheet-wide sheet-safe-bottom bg-white shadow-xl flex flex-col overflow-hidden border border-slate-100">
        {/* Handle, so the sheet reads as a sheet */}
        <div className="sm:hidden pt-2 flex justify-center" aria-hidden="true">
          <span className="w-9 h-1 rounded-full bg-slate-200" />
        </div>

        {/* Header */}
        <div className="px-5 pt-3 pb-3 sm:p-5 sm:pb-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="min-w-0 flex items-center gap-1">
            {/* Phones: a back arrow on the reading view, back to the list */}
            {reading && (
              <button
                type="button"
                onClick={() => setReading(false)}
                className="sm:hidden -ml-2 mr-1 p-2 rounded-lg text-slate-500 hover:bg-slate-100 active:bg-slate-200 transition"
                aria-label="Back to the list of topics"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-lg sm:text-base font-bold text-slate-900">How it works</h2>
              <p className="hidden sm:block text-xs text-slate-500 mt-0.5">Everything this account can do, page by page.</p>
              <p className="sm:hidden text-xs text-slate-500 mt-0.5">
                {reading ? `${index + 1} of ${flat.length}` : 'Everything this account can do'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className={closeButton}
            aria-label="Close"
            title="Close"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Wide screens: the list of groups and topics on the left */}
          <nav aria-label="Topics" className="hidden md:block md:w-72 flex-shrink-0 border-r border-slate-100 overflow-y-auto p-3">
            {topicList(false)}
          </nav>

          {/* Phones: the list of topics, then the reading view, one at a time */}
          <nav
            aria-label="Topics"
            className={`md:hidden flex-1 min-h-0 overflow-y-auto p-3 ${reading ? 'hidden' : 'block'}`}
          >
            {topicList(true)}
          </nav>

          <div
            id="how-it-works-topic"
            className={`flex-1 min-w-0 flex-col ${reading ? 'flex' : 'hidden md:flex'}`}
          >
            {/* Phones: a strip of the topics, to step between neighbours */}
            <div className="md:hidden border-b border-slate-100 px-4 py-2.5 overflow-x-auto hide-scrollbar">
              <div className="flex gap-1.5 w-max">
                {flat.map(({ item }, i) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => choose(i, false)}
                    aria-current={i === index ? 'true' : undefined}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs transition ${
                      i === index ? 'bg-brand text-white font-semibold' : 'bg-white text-slate-600 border border-slate-200'
                    }`}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            </div>

            {/* The chosen topic */}
            <div className="flex-1 min-h-0 overflow-y-auto p-5">
              <p className="hidden md:block text-[10px] font-bold uppercase tracking-wider text-slate-400">{current.group}</p>
              <div className="flex items-center gap-3 mt-1">
                <span className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5" />
                </span>
                <h3 className="text-lg sm:text-base font-bold text-slate-900">{current.item.title}</h3>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed mt-4">{current.item.text}</p>

              {current.item.note && (
                <p className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[13px] sm:text-xs text-amber-900 leading-relaxed">
                  {current.item.note}
                </p>
              )}
            </div>

            {/* Footer: open the page, move between topics, close.
                Phones: the main button full width, then one row of quiet links.
                Wider screens: quiet links on the left, main buttons on the right. */}
            <div className="px-5 pt-3 sm:px-4 sm:py-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="order-last sm:order-first flex items-center justify-center sm:justify-start">
                <button type="button" disabled={isFirst} onClick={() => choose(index - 1, false)} className={quietButton}>
                  <span className="flex items-center gap-1"><ArrowLeft className="w-4 h-4 sm:hidden" /> Previous</span>
                </button>
                <button type="button" disabled={isLast} onClick={() => choose(index + 1, false)} className={quietButton}>
                  <span className="flex items-center gap-1">Next <ArrowRight className="w-4 h-4 sm:hidden" /></span>
                </button>
                <span className="hidden sm:inline ml-1 text-[11px] text-slate-400 whitespace-nowrap">
                  {index + 1} of {flat.length}
                </span>
                <button type="button" onClick={() => onOpenChange(false)} className={`${quietButton} sm:hidden`}>
                  Close
                </button>
              </div>

              <div className="flex items-center justify-end gap-2">
                {current.item.link && (
                  <button type="button" onClick={followLink} className={`${primaryButton} w-full sm:w-auto`}>
                    {current.item.link.label} <ArrowRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="hidden sm:block px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

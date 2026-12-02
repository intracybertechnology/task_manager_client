import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from './dialog';
import {
  CalendarCheck, CheckSquare, FileText, Users, LayoutDashboard, ArrowRight, X, Bell, KeyRound,
  Building2, Tags, Repeat, AlertTriangle, UserX, CalendarDays, ShieldAlert, Sun, Clock, Calendar,
} from 'lucide-react';

// "How it works": the full reference for the signed-in person's role. Every page
// the role can open, grouped by theme, with what it is for, the rule that
// catches people out, and a link to the page.
//
// Layout: on wide screens a list of topics on the left and the chosen topic on
// the right. On phones the topics become a scrolling strip at the top, so any
// topic is one tap away and the reading area stays below it.
//
// This is a reference, not the one-time guide: opening it never changes whether
// the guide has been finished, and closing it only closes it.
// The topics and their text come from the server (services/onboarding.service.js).

const ICONS = {
  CalendarCheck, CheckSquare, FileText, Users, LayoutDashboard, Bell, KeyRound, Building2, Tags,
  Repeat, AlertTriangle, UserX, CalendarDays, ShieldAlert, Sun, Clock, Calendar,
};

// Each topic gets a stable id for scrolling, built from its key.
const topicId = (key) => `how-it-works-${key}`;

export default function HowItWorks({ topics, onOpenChange }) {
  const navigate = useNavigate();
  // Every topic in one ordered list, so one number says which is showing.
  const flat = topics.flatMap((group) => group.items.map((item) => ({ group: group.group, item })));
  const [index, setIndex] = useState(0);

  if (flat.length === 0) return null;

  const current = flat[index];
  const Icon = ICONS[current.item.icon] || CheckSquare;
  const isFirst = index === 0;
  const isLast = index === flat.length - 1;

  // Choosing a topic on a phone also brings its chip into view.
  const choose = (i) => {
    setIndex(i);
    const chip = document.getElementById(topicId(flat[i].item.key));
    if (chip && chip.scrollIntoView) {
      chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  // Opening a page's link closes the reference and goes there. It is only a
  // shortcut: it does not mark anything as read.
  const followLink = () => {
    onOpenChange(false);
    navigate(current.item.link.to);
  };

  const topicButton = (item, i, onPhone) => {
    const active = i === index;
    return (
      <button
        key={onPhone ? `${item.key}-phone` : item.key}
        id={onPhone ? topicId(item.key) : undefined}
        type="button"
        onClick={() => choose(i)}
        aria-current={active ? 'true' : undefined}
        className={
          onPhone
            ? `flex-shrink-0 px-3 py-1.5 rounded-full text-xs transition border ${
                active ? 'bg-brand text-white border-brand font-semibold' : 'bg-white text-slate-600 border-slate-200'
              }`
            : `w-full text-left px-2 py-1.5 rounded-lg text-xs transition ${
                active ? 'bg-brand text-white font-semibold' : 'text-slate-600 hover:bg-slate-100'
              }`
        }
      >
        {item.title}
      </button>
    );
  };

  return (
    <Modal open onOpenChange={onOpenChange}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900">How it works</h2>
            <p className="text-xs text-slate-500 mt-0.5">Everything this account can do, page by page.</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex-shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            aria-label="Close"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Phones: the topics as a strip that scrolls sideways */}
        <div className="md:hidden border-b border-slate-100 px-4 py-3 overflow-x-auto">
          <div className="flex gap-1.5 w-max">
            {flat.map(({ item }, i) => topicButton(item, i, true))}
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Wide screens: the list of groups and topics */}
          <nav aria-label="Topics" className="hidden md:block md:w-64 flex-shrink-0 border-r border-slate-100 overflow-y-auto p-3 space-y-4">
            {topics.map((group) => (
              <div key={group.group}>
                <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{group.group}</p>
                {group.items.map((item) => topicButton(item, flat.findIndex((f) => f.item === item), false))}
              </div>
            ))}
          </nav>

          {/* The chosen topic */}
          <div className="flex-1 min-w-0 overflow-y-auto p-5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{current.group}</p>
            <div className="flex items-center gap-3 mt-1">
              <span className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center flex-shrink-0">
                <Icon className="w-5 h-5" />
              </span>
              <h3 className="text-base font-bold text-slate-900">{current.item.title}</h3>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mt-4">{current.item.text}</p>

            {current.item.note && (
              <p className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                {current.item.note}
              </p>
            )}
          </div>
        </div>

        {/* Footer: move between topics, open the page, close */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => choose(index - 1)}
              className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={isLast}
              onClick={() => choose(index + 1)}
              className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Next
            </button>
            <span className="ml-1 text-[11px] text-slate-400 whitespace-nowrap">{index + 1} of {flat.length}</span>
          </div>

          <div className="flex items-center gap-2">
            {current.item.link && (
              <button
                type="button"
                onClick={followLink}
                className="px-4 py-2 bg-brand hover:bg-brand-dark text-white rounded-lg text-xs font-semibold shadow-sm transition"
              >
                {current.item.link.label} <ArrowRight className="inline w-3.5 h-3.5 -mt-0.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

"use client";

import { useState, type ReactNode } from "react";

interface SplitPaneProps {
  leftLabel: string;
  rightLabel: string;
  left: ReactNode;
  right: ReactNode;
}

export function SplitPane({
  leftLabel,
  rightLabel,
  left,
  right,
}: SplitPaneProps) {
  const [activeTab, setActiveTab] = useState<"left" | "right">("left");

  const tabs = [
    { id: "left" as const, label: leftLabel, panelId: "split-panel-left" },
    { id: "right" as const, label: rightLabel, panelId: "split-panel-right" },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-hidden">
      {/* Mobile view switcher */}
      <div className="flex border-b border-slate-200 bg-white px-4 py-2 lg:hidden print:hidden">
        <div
          role="group"
          aria-label="Workspace view"
          className="grid w-full grid-cols-2 rounded-lg bg-slate-100 p-1"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isActive}
                aria-controls={tab.panelId}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-white text-brand-navy shadow-xs"
                    : "text-brand-gray hover:text-brand-navy"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Split panes */}
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-2 lg:grid-rows-1 lg:overflow-hidden print:block print:overflow-visible">
        <section
          id="split-panel-left"
          aria-label={leftLabel}
          className={`${
            activeTab === "left" ? "flex" : "hidden"
          } min-h-0 flex-1 flex-col border-r border-slate-200 bg-white lg:flex lg:overflow-hidden print:hidden`}
        >
          {left}
        </section>

        <section
          id="split-panel-right"
          aria-label={rightLabel}
          className={`${
            activeTab === "right" ? "block" : "hidden"
          } min-h-0 flex-1 bg-slate-100 lg:block lg:overflow-y-auto print:block print:bg-white print:overflow-visible`}
        >
          {right}
        </section>
      </div>
    </div>
  );
}

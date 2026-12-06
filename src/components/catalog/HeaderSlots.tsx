"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

/**
 * The site header lives in the root layout, so pages add their own header controls
 * (Discover's filter toggle, the mobile header search) through named slots:
 *   nav:     after the logo, before the Discover / Events tabs
 *   actions: on the right, just before the account menu
 * A page renders <HeaderSlot name="…">…</HeaderSlot>; the header renders <HeaderSlotTarget name="…" />.
 */
type SlotName = "nav" | "actions";
type Slots = Partial<Record<SlotName, React.ReactNode>>;
type SetSlot = (name: SlotName, content: React.ReactNode) => void;

// Two contexts: pages only need the (stable) setter, so filling a slot never re-renders the page.
const SetSlotContext = createContext<SetSlot | null>(null);
const SlotsContext = createContext<Slots>({});

export function HeaderSlotsProvider({ children }: { children: React.ReactNode }) {
  const [slots, setSlots] = useState<Slots>({});
  const setSlot = useCallback<SetSlot>((name, content) => {
    setSlots((current) => (current[name] === content ? current : { ...current, [name]: content }));
  }, []);
  return (
    <SetSlotContext.Provider value={setSlot}>
      <SlotsContext.Provider value={slots}>{children}</SlotsContext.Provider>
    </SetSlotContext.Provider>
  );
}

/** Rendered by the header: where a slot's content appears. */
export function HeaderSlotTarget({ name }: { name: SlotName }) {
  const content = useContext(SlotsContext)[name];
  return content ? <div className="header-slot">{content}</div> : null;
}

/** Rendered by a page: shows its children in the header. Without a site header (e.g. in tests) they render in place. */
export function HeaderSlot({ name, children }: { name: SlotName; children: React.ReactNode }) {
  const setSlot = useContext(SetSlotContext);
  useEffect(() => {
    setSlot?.(name, children);
  }, [setSlot, name, children]);
  useEffect(() => () => setSlot?.(name, null), [setSlot, name]);
  return setSlot ? null : <>{children}</>;
}

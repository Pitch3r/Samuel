"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * The button for a form that script handles. It stays disabled until the page's script is running: pressed earlier,
 * as can happen on a slow connection, the browser would send the form itself, and what was typed would be lost after
 * showing up in the address bar. It is separate from the form so that only the button is redrawn at that moment,
 * because redrawing a field empties it while someone is typing.
 */
export function SubmitButton({ disabled, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return <button {...props} type="submit" disabled={!ready || disabled} />;
}

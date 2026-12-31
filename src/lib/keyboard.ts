import type { KeyboardEvent } from "react";

const NEXT = new Set(["ArrowRight", "ArrowDown"]);
const PREVIOUS = new Set(["ArrowLeft", "ArrowUp"]);

/**
 * Arrow-key movement for tab lists and radio groups built from buttons, as the ARIA
 * patterns expect: the arrows move to the next or previous option and select it, and
 * Home and End jump to the first and last. Attach to the group's onKeyDown.
 */
export function moveWithArrows(event: KeyboardEvent<HTMLElement>) {
  const { key } = event;
  if (!NEXT.has(key) && !PREVIOUS.has(key) && key !== "Home" && key !== "End") return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"], [role="radio"]')).filter(
    (item) => !item.hasAttribute("disabled"),
  );
  const current = items.indexOf(document.activeElement as HTMLElement);
  if (current === -1) return;
  event.preventDefault();
  const target = key === "Home" ? 0 : key === "End" ? items.length - 1 : (current + (NEXT.has(key) ? 1 : -1) + items.length) % items.length;
  items[target].focus();
  items[target].click();
}

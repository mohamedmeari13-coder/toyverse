"use client";

import { useEffect, useRef } from "react";

/**
 * Inside a GET form: apply each change as soon as it is made (text fields after a pause), and hide
 * the form's "Show results" button, which stays for visitors without scripts.
 */
export function AutoSubmit() {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    form.querySelectorAll<HTMLElement>("[data-no-js-only]").forEach((b) => (b.hidden = true));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const send = () => form.requestSubmit();
    const onChange = (e: Event) => {
      const el = e.target as HTMLInputElement;
      if (el.type === "text" || el.inputMode === "numeric") return;
      send();
    };
    const onInput = (e: Event) => {
      const el = e.target as HTMLInputElement;
      if (el.inputMode !== "numeric") return;
      clearTimeout(timer);
      timer = setTimeout(send, 800);
    };
    // Empty fields stay out of the address (?age=3-5, not ?age=3-5&min=&max=): disabled fields are
    // not sent, and they come back on the next tick.
    const onSubmit = () => {
      const empty = [...form.querySelectorAll<HTMLInputElement>("input[name]:not([type=checkbox]):not([type=radio])")].filter((i) => !i.disabled && i.value.trim() === "");
      empty.forEach((i) => (i.disabled = true));
      setTimeout(() => empty.forEach((i) => (i.disabled = false)));
    };
    form.addEventListener("change", onChange);
    form.addEventListener("input", onInput);
    form.addEventListener("submit", onSubmit);
    return () => {
      clearTimeout(timer);
      form.removeEventListener("change", onChange);
      form.removeEventListener("input", onInput);
      form.removeEventListener("submit", onSubmit);
    };
  }, []);
  return <span ref={marker} hidden />;
}

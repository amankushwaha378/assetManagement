import type { ComponentProps } from "react";

export function DialogForm({
  onKeyDownCapture,
  ...props
}: ComponentProps<"form">) {
  return (
    <form
      aria-keyshortcuts="Control+Enter Meta+Enter"
      {...props}
      onKeyDownCapture={(event) => {
        onKeyDownCapture?.(event);
        if (
          event.defaultPrevented ||
          event.key !== "Enter" ||
          (!event.ctrlKey && !event.metaKey) ||
          event.altKey ||
          event.shiftKey ||
          event.nativeEvent.isComposing
        )
          return;

        const form = event.currentTarget;
        const target = event.target;
        if (!(target instanceof HTMLElement) || !form.contains(target)) return;
        if (
          !target.matches(
            "input, textarea, select, [role=combobox], [data-slot=popover-trigger]",
          )
        )
          return;

        event.preventDefault();
        if (event.repeat) return;

        const submit = form.querySelector<HTMLButtonElement>(
          'button[type="submit"]',
        );
        if (submit && submit.form === form && !submit.matches(":disabled")) {
          form.requestSubmit(submit);
        }
      }}
    />
  );
}

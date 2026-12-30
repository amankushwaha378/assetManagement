import { Fragment } from "react";
import type { maintenanceTaskActions } from "../row-actions";

export function TaskSheetActions({ actions }: {
  actions: ReturnType<typeof maintenanceTaskActions>;
}) {
  return (
    <>
      {actions.map((action) => (
        <Fragment key={action.label}>{action.render()}</Fragment>
      ))}
    </>
  );
}

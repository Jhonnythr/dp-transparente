import type { ReactNode } from "react";

import type { CalculationStatus } from "@/calculations/types";
import { StatusBadge } from "@/components/common/StatusBadge";

export function PageHeader({
  title,
  description,
  status,
  eyebrow,
  actions,
}: {
  title: string;
  description?: string;
  status?: CalculationStatus;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="border-b border-border bg-soft">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
          {status ? <StatusBadge status={status} /> : null}
        </div>
        {description ? (
          <p className="mt-3 max-w-2xl text-base text-muted-foreground">{description}</p>
        ) : null}
        {actions ? <div className="mt-6 flex flex-wrap gap-3">{actions}</div> : null}
      </div>
    </div>
  );
}

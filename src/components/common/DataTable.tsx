import type { ReactNode } from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface DataTableColumn<Row> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
}

/** Tabela responsiva: rola horizontalmente em telas pequenas. */
export function DataTable<Row>({
  columns,
  rows,
  caption,
  emptyMessage = "Nenhum dado para exibir.",
  className,
}: {
  columns: DataTableColumn<Row>[];
  rows: Row[];
  caption?: string;
  emptyMessage?: string;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-card", className)}>
      <div className="overflow-x-auto">
        <Table>
          {caption ? (
            <caption className="px-4 py-3 text-left text-xs text-muted-foreground">
              {caption}
            </caption>
          ) : null}
          <TableHeader>
            <TableRow className="bg-muted/60">
              {columns.map((column) => (
                <TableHead
                  key={column.key}
                  className={cn(
                    "whitespace-nowrap text-xs font-semibold uppercase tracking-wide",
                    column.align === "right" && "text-right",
                  )}
                >
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length ? (
              rows.map((row, rowIndex) => (
                <TableRow key={rowIndex}>
                  {columns.map((column) => (
                    <TableCell
                      key={column.key}
                      className={cn(
                        "whitespace-nowrap text-sm",
                        column.align === "right" && "text-numeric text-right",
                      )}
                    >
                      {column.render(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

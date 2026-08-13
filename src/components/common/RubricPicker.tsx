import { Info, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { incidenceLabels, searchRubrics, type RubricDefinition, type RubricKind } from "@/calculations/rubricas";
import { InfoModal } from "@/components/common/InfoModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Busca de rubricas da biblioteca por nome, parte do nome ou sinônimos. */
export function RubricPicker({
  kind,
  referenceDate,
  onSelect,
  placeholder,
}: {
  kind: RubricKind;
  referenceDate: string;
  onSelect: (rubric: RubricDefinition) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const results = useMemo(
    () => searchRubrics(kind, query, referenceDate).slice(0, 8),
    [kind, query, referenceDate],
  );

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder ?? "Pesquisar rendimento (ex.: grat, hora, falta)"}
          aria-label={kind === "earning" ? "Pesquisar rendimento" : "Pesquisar desconto"}
          className="pl-9"
        />
      </div>

      <ul className="max-h-64 space-y-1 overflow-y-auto">
        {results.map((rubric) => (
          <li key={rubric.id}>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {rubric.name}
                  {rubric.status === "coming-soon" ? (
                    <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      Em breve
                    </span>
                  ) : null}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {incidenceLabels(rubric.incidence).join(" · ") || "Sem incidências"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <InfoModal
                  trigger={
                    <Button type="button" variant="ghost" size="icon" aria-label="Ver incidências">
                      <Info className="size-4" />
                    </Button>
                  }
                  title={rubric.name}
                  description={rubric.description}
                >
                  <p>{rubric.incidenceNote}</p>
                  {rubric.esocialNature ? (
                    <p className="text-xs">Natureza (eSocial): {rubric.esocialNature}</p>
                  ) : null}
                  {rubric.sourceLabel ? (
                    <p className="text-xs">ⓘ Fonte: {rubric.sourceLabel}</p>
                  ) : null}
                  <p className="text-xs">
                    Vigência das regras cadastradas: desde {rubric.startDate}
                    {rubric.endDate ? ` até ${rubric.endDate}` : " (atual)"}.
                  </p>
                  <p className="text-xs">
                    Esta informação é uma referência de apoio: a incidência pode depender da
                    natureza específica da verba e da situação do trabalhador.
                  </p>
                </InfoModal>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={rubric.status === "coming-soon"}
                  onClick={() => {
                    onSelect(rubric);
                    setQuery("");
                  }}
                >
                  <Plus className="size-4" />
                  Adicionar
                </Button>
              </div>
            </div>
          </li>
        ))}
        {results.length === 0 ? (
          <li className="text-sm text-muted-foreground">
            Nenhuma rubrica encontrada para “{query}”.
          </li>
        ) : null}
      </ul>
    </div>
  );
}

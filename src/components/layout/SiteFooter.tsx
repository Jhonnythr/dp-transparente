import { Link } from "@tanstack/react-router";

import { calculatorCategories, calculatorsByCategory } from "@/config/calculators";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-surface">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-1">
          <p className="font-display text-base font-semibold">CalculaDP</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Ferramenta gratuita e aberta de cálculos de Departamento Pessoal e folha de
            pagamento. Sem cadastro, sem login.
          </p>
        </div>

        {calculatorCategories.map((category) => (
          <div key={category}>
            <p className="text-sm font-semibold">{category}</p>
            <ul className="mt-3 space-y-2">
              {calculatorsByCategory(category).map((calculator) => (
                <li key={calculator.id}>
                  <Link
                    to={calculator.path}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {calculator.shortTitle}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} CalculaDP. Uso livre e gratuito.</p>
          <p>
            Os resultados são estimativas de apoio e não substituem a orientação de um
            profissional de Departamento Pessoal.
          </p>
        </div>
      </div>
    </footer>
  );
}

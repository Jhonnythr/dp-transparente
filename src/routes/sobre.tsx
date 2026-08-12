import { createFileRoute } from "@tanstack/react-router";

import { InfoCard } from "@/components/common/InfoCard";
import { PageHeader } from "@/components/common/PageHeader";

const title = "Sobre o CalculaDP | Cálculos de Departamento Pessoal";
const description =
  "O CalculaDP é uma ferramenta online gratuita e aberta para cálculos de Departamento Pessoal e folha de pagamento brasileira, com memória de cálculo transparente.";

export const Route = createFileRoute("/sobre")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="Sobre"
        title="Sobre o CalculaDP"
        description="Uma ferramenta pública de cálculos trabalhistas, feita para ser simples de usar e fácil de auditar."
      />

      <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-12 sm:px-6">
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Objetivo</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            O CalculaDP reúne, em um só lugar, os cálculos do dia a dia de Departamento Pessoal:
            folha de pagamento, salário bruto e líquido, INSS, IRRF, FGTS, férias, 13º salário,
            custo do funcionário para a empresa e rescisão. A proposta é que qualquer pessoa —
            profissional de DP, gestor, contador ou trabalhador — consiga conferir valores sem
            depender de planilhas fechadas.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Transparência acima de tudo</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Todo resultado vem acompanhado de uma memória de cálculo passo a passo e da indicação
            da tabela legal utilizada, com seu período de vigência. As regras (faixas, alíquotas,
            parcelas a deduzir, tetos e valores de referência) ficam em uma camada separada do
            código, versionada por vigência — o que permite manter cálculos de anos anteriores e
            cadastrar novas tabelas sem refazer o sistema.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Uso livre, sem cadastro</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            O site é público e gratuito. Não há login, senha, cadastro, conta de usuário, plano
            pago nem área privada. Os dados digitados são usados apenas para o cálculo exibido na
            tela.
          </p>
        </section>

        <InfoCard tone="warning" title="Etapa atual do projeto">
          Esta versão entrega a fundação: arquitetura, navegação, componentes reutilizáveis, motor
          de cálculo e camada de regras legais. As fórmulas ainda não estão implementadas e, por
          isso, nenhuma calculadora exibe valores — nada é estimado ou simulado.
        </InfoCard>

        <InfoCard title="Aviso">
          Os resultados do CalculaDP são estimativas de apoio e não substituem a análise de um
          profissional de Departamento Pessoal, contabilidade ou jurídico.
        </InfoCard>
      </div>
    </>
  );
}

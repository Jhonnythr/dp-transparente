# Calcula Brasil

Sim. A Parte 1 deve ser somente a fundação do sistema, sem tentar implementar todas as calculadoras ainda. Mas já vamos deixar a arquitetura preparada para receber as fórmulas depois.

E vou deixar explícito que é site público, sem login, sem senha e sem cadastro.

Cole este prompt no Lovable:

Crie a fundação de um site público chamado CalculaDP, voltado para cálculos de Departamento Pessoal e folha de pagamento brasileira.

1. OBJETIVO DO PROJETO

O CalculaDP será uma ferramenta online gratuita e aberta para qualquer pessoa utilizar.

O objetivo é futuramente oferecer calculadoras de:

Folha de pagamento;

Salário bruto → líquido;

Salário líquido → bruto;

INSS;

IRRF;

FGTS;

Férias;

13º salário;

Custo mensal e anual do funcionário para a empresa;

Rescisão;

Outros cálculos de Departamento Pessoal.

Nesta primeira etapa, NÃO implementar todas essas calculadoras. Construir apenas a fundação, arquitetura, navegação e componentes necessários para que os próximos módulos sejam adicionados de forma organizada.

2. SITE PÚBLICO — SEM LOGIN

Este é um requisito obrigatório.

O site NÃO deve possuir:

Login;

Senha;

Cadastro;

Conta de usuário;

Autenticação;

Área privada;

Assinatura;

Plano pago;

Perfil de usuário.

Qualquer pessoa deve conseguir acessar o site e utilizar as calculadoras diretamente.

Não criar tabela de usuários e não implementar sistema de autenticação.

3. ESTRUTURA PRINCIPAL

Criar uma aplicação web responsiva com:

Header

Logo/nome: CalculaDP

Menu de navegação

Link para Início

Link para Calculadoras

Link para Sobre

Menu principal

Criar as seguintes categorias:

Folha

Folha de pagamento

Salário líquido → bruto

Benefícios trabalhistas

Férias

13º salário

Empresa

Custo do funcionário

Rescisão

Rescisão — Em breve

Não é necessário que todas essas páginas tenham cálculos nesta primeira etapa. As páginas futuras podem aparecer como "Em breve".

4. DASHBOARD / PÁGINA INICIAL

Criar uma página inicial profissional explicando o objetivo do CalculaDP.

Título principal:

Calculadora de Departamento Pessoal

Subtítulo:

Calcule salários, descontos, encargos e outros valores trabalhistas de forma simples e transparente.

Criar cards para as principais calculadoras:

Folha de pagamento

Calcule salário bruto, descontos e salário líquido.

Salário líquido → bruto

Descubra qual salário bruto é necessário para atingir determinado salário líquido.

Férias

Calcule férias e 1/3 constitucional.

13º salário

Calcule o décimo terceiro salário.

Custo do funcionário

Veja quanto um funcionário representa de custo mensal e anual para a empresa.

Rescisão

Calculadora de rescisão trabalhista.
Status: Em breve

Os cards que ainda não possuem funcionalidade devem aparecer claramente como "Em breve" e não devem gerar resultados falsos.

5. ARQUITETURA

Organizar o projeto de forma modular.

Separar:

componentes de interface;

páginas;

componentes de formulário;

componentes de resultado;

componentes de tabelas;

lógica de cálculo;

tipos/interfaces TypeScript;

constantes;

regras legais;

utilitários matemáticos.

IMPORTANTE:

A interface NÃO deve conter diretamente as fórmulas trabalhistas.

Criar uma camada separada para o futuro Calculation Engine / Motor de Cálculos.

Exemplo conceitual:

UI → Dados de entrada → Motor de cálculo → Resultado → Memória de cálculo → UI

6. MOTOR DE CÁLCULOS

Criar a estrutura inicial para um motor de cálculos independente da interface.

Criar uma organização semelhante a:

/calculations
/inss
/irrf
/fgts
/salary
/vacation
/thirteenth
/termination

Nesta primeira etapa, NÃO inventar fórmulas ou regras incompletas.

Criar apenas a estrutura necessária para que as fórmulas sejam implementadas posteriormente.

Quando uma calculadora ainda não estiver implementada, mostrar:

"Este cálculo ainda está em desenvolvimento."

Nunca mostrar números fictícios como se fossem resultados reais.

7. TABELAS E REGRAS LEGAIS

Criar uma arquitetura para armazenar regras trabalhistas por período de vigência.

As fórmulas não devem possuir valores de INSS, IRRF, salário mínimo ou outros parâmetros legais espalhados pelo código.

Preparar uma estrutura para:

nome da regra;

tipo;

data inicial de vigência;

data final de vigência;

faixas;

alíquotas;

parcelas a deduzir;

limites;

valores de referência.

A arquitetura deve permitir futuramente cadastrar uma nova tabela para 2027 sem precisar reconstruir todo o sistema.

Nesta primeira etapa, apenas criar a estrutura. As tabelas e fórmulas serão implementadas nos próximos prompts.

8. COMPONENTES REUTILIZÁVEIS

Criar componentes reutilizáveis para:

Input monetário;

Input numérico;

Select;

Checkbox;

Radio;

Tabela;

Card de resultado;

Card de informação;

Botão de calcular;

Botão limpar;

Seção de memória de cálculo;

Badge de status;

Modal;

Tooltip de explicação.

Valores monetários devem utilizar formato brasileiro:

R$ 1.234,56

9. PADRÃO VISUAL

Criar uma identidade visual profissional de sistema de Departamento Pessoal.

O visual deve transmitir:

confiança;

precisão;

simplicidade;

profissionalismo.

Evitar aparência excessivamente corporativa ou complicada.

Priorizar:

boa hierarquia visual;

bastante espaço;

cards;

tabelas limpas;

formulários fáceis de entender;

excelente visual em desktop;

boa experiência em celular.

10. PÁGINAS

Criar inicialmente:

/

Página inicial.

/calculadoras

Lista de calculadoras.

/folha

Página preparada para a calculadora de folha.

/liquido-para-bruto

Página preparada para cálculo reverso.

/ferias

Página marcada como "Em breve".

/decimo-terceiro

Página marcada como "Em breve".

/custo-funcionario

Página marcada como "Em breve".

/rescisao

Página marcada como "Em breve".

/sobre

Página explicando o objetivo do CalculaDP.

11. IMPORTANTE SOBRE OS CÁLCULOS

Não criar cálculos trabalhistas fictícios nesta etapa.

Não assumir alíquotas, limites ou regras sem que elas sejam explicitamente implementadas em uma etapa posterior.

A partir das próximas etapas, cada fórmula deverá:

Receber os dados de entrada;

Buscar os parâmetros legais corretos;

Executar o cálculo;

Retornar o resultado;

Retornar a memória de cálculo;

Informar qual regra/tabela foi utilizada;

Respeitar a vigência da regra.

O usuário deve conseguir entender de onde veio cada valor.

12. MEMÓRIA DE CÁLCULO

Criar desde já um componente reutilizável chamado:

Memória de cálculo

Ele deverá futuramente mostrar passo a passo como o resultado foi obtido.

Exemplo conceitual:

Salário bruto: R$ X.XXX,XX

Base de INSS: R$ X.XXX,XX

INSS:

Faixa 1: R$ XXX × X%

Faixa 2: R$ XXX × X%

Faixa 3: R$ XXX × X%

Total INSS: R$ XXX,XX

O componente deve ser expansível/recolhível para não poluir a interface.

Nesta etapa, criar apenas o componente visual.

13. RESPONSIVIDADE

O sistema deve funcionar corretamente em:

Desktop;

Notebook;

Tablet;

Celular.

As tabelas devem possuir comportamento adequado em telas pequenas.

14. SEO BÁSICO

Preparar a aplicação para SEO.

Utilizar:

títulos adequados;

meta descriptions;

headings semânticos;

URLs amigáveis.

A página inicial deve ser preparada para termos relacionados a:

calculadora de salário;

cálculo de INSS;

cálculo de IRRF;

calculadora de folha de pagamento;

cálculo trabalhista;

calculadora de Departamento Pessoal.

15. O QUE NÃO FAZER NESTA ETAPA

Não implementar:

Login;

Cadastro;

Banco de usuários;

Assinaturas;

Pagamentos;

Área administrativa;

Rescisão;

Férias;

13º;

Cálculo completo de INSS;

Cálculo completo de IRRF;

Cálculo completo de FGTS;

Cálculo reverso de salário.

Esses módulos serão implementados progressivamente em prompts posteriores.

O objetivo desta etapa é criar uma fundação sólida e profissional para o projeto.

Antes de finalizar, verifique se a aplicação está organizada para que as próximas etapas possam adicionar fórmulas sem precisar reestruturar a interface ou o projeto inteiro.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://dp-transparente.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/77957e84-f637-4ef4-9ec7-cd37c7a0bf41).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

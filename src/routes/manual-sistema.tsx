import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpen, Search, ArrowUpRight, CheckCircle2, Lightbulb, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/manual-sistema")({
  head: () => ({
    meta: [
      { title: "Manual do Sistema | Grupo Sorrisos" },
      { name: "description", content: "Guia completo de cada módulo e tela da Plataforma Gestão Grupo Sorrisos." },
      { property: "og:title", content: "Manual do Sistema | Grupo Sorrisos" },
      { property: "og:description", content: "O que cada tela da plataforma faz e como utilizá-la." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Manual,
});

type Screen = {
  to: string;
  name: string;
  summary: string;
  features: string[];
  steps?: string[];
  tip?: string;
};
type Module = { id: string; name: string; intro: string; screens: Screen[] };

const modules: Module[] = [
  {
    id: "principal",
    name: "Principal",
    intro: "Acompanhamento do trabalho diário: dashboard, projetos, tarefas, agenda e registro de horas.",
    screens: [
      {
        to: "/",
        name: "Dashboard",
        summary: "Visão geral da operação com indicadores, gráficos e atividades recentes.",
        features: [
          "Indicadores de projetos, tarefas e prazos em tempo real",
          "Gráficos de andamento e produtividade da equipe",
          "Atalhos para as ações mais usadas",
          "Busca geral e criação rápida de tarefas pelo topo da tela",
        ],
      },
      {
        to: "/projetos",
        name: "Projetos",
        summary: "Cadastro e acompanhamento de projetos corporativos e clínicos.",
        features: [
          "Criar projetos pelo assistente por etapas",
          "Acompanhar progresso, responsáveis e prazos",
          "Filtrar e pesquisar projetos por status",
        ],
      },
      {
        to: "/templates",
        name: "Templates",
        summary: "Modelos reutilizáveis de projetos e tarefas.",
        features: [
          "Criar, editar e remover modelos padronizados",
          "Usar um modelo para iniciar um novo projeto em segundos",
          "Confirmação de segurança antes de excluir",
        ],
      },
      {
        to: "/kanban",
        name: "Kanban",
        summary: "Quadro visual das tarefas por situação.",
        features: [
          "Arrastar tarefas entre colunas",
          "Visualizar responsável, prioridade e prazo",
          "Abrir painel completo de detalhes, comentários e subtarefas",
        ],
      },
      {
        to: "/minhas-tarefas",
        name: "Minhas Tarefas",
        summary: "Lista das tarefas atribuídas ao usuário logado.",
        features: [
          "Filtrar por situação, prioridade e prazo",
          "Concluir tarefas rapidamente",
          "Iniciar o cronômetro de horas direto da tarefa",
        ],
      },
      {
        to: "/calendario",
        name: "Calendário",
        summary: "Agenda mensal de prazos, entregas e eventos.",
        features: ["Visualização mensal interativa", "Destaque de prazos críticos e entregas"],
      },
      {
        to: "/timesheet",
        name: "Timesheet",
        summary: "Registro e controle de horas trabalhadas.",
        features: [
          "Cronômetro iniciado a partir das tarefas",
          "Lançamentos por projeto e período",
          "Consolidação de totais de horas",
        ],
      },
    ],
  },
  {
    id: "estoque",
    name: "Estoque",
    intro:
      "Controle completo de materiais por filial e depósito, com NF-e XML, kits odontológicos, EPIs, FEFO, Curva ABC e inventários.",
    screens: [
      {
        to: "/meuestoque",
        name: "Meu Estoque",
        summary: "Central operacional completa do estoque da filial com recursos avançados.",
        features: [
          "Importação de NF-e (XML) com leitura automática de itens, lotes e entrada no estoque",
          "Kits e Procedimentos Odontológicos com baixa automática dos insumos",
          "Controle de entrega de EPIs com registro de Certificado de Aprovação (CA)",
          "Reposição em 1 clique gerando pedido direto para o Centro de Distribuição",
          "Aba Validades (FEFO) com faixas de 30, 60 e 90 dias",
          "Aba Curva ABC & Giro identificando itens classe A/B/C e materiais parados (≥ 60 dias)",
        ],
        steps: [
          "Selecione a unidade no topo ou visualize todas as filiais permitidas",
          "Use os botões rápidos para importar XML de NF-e, baixar Kit ou entregar EPI",
          "Consulte as abas Validades (FEFO) e Curva ABC para agir antes de perdas ou rupturas",
        ],
      },
      {
        to: "/estoque",
        name: "Visão Geral do Estoque",
        summary: "Painel executivo do estoque da filial selecionada.",
        features: [
          "Valor total em estoque, disponível e reservado",
          "Itens abaixo do mínimo, zerados, a caminho e reposição sugerida",
          "Validade, cobertura em dias, saídas de 30 dias, lotes e inventários",
          "Gráficos de valor por unidade, movimentação de 14 dias, saúde e categoria",
          "Alertas críticos, maiores valores e transferências abertas",
        ],
        tip: "Use o seletor de filial no topo para alternar rapidamente a unidade analisada.",
      },
      {
        to: "/estoque-avancado",
        name: "Inteligência de Estoque",
        summary: "Recursos analíticos para reduzir faltas, excessos e perdas por validade.",
        features: [
          "Reposição automática sugerida por consumo real",
          "Leitura de código de barras pela câmera, leitor USB ou digitação",
          "Saída por FEFO (primeiro que vence, primeiro que sai)",
          "Consumo por procedimento odontológico",
          "Previsão de cobertura em dias e classificação Curva ABC",
          "Aprovação independente de ajustes de inventário",
        ],
      },
      {
        to: "/materiais",
        name: "Materiais e Produtos",
        summary: "Catálogo central de materiais e política de estoque mínimo/máximo.",
        features: [
          "Cadastro e edição em painel lateral direito por etapas",
          "Código, SKU, código de barras, categoria, unidade, fabricante, marca, fornecedor e descrição",
          "Certificado de Aprovação (CA) obrigatório para categorias de EPIs",
          "Custo com máscara monetária em reais (R$)",
          "Ressuprimento Inteligente em painel lateral: lista itens abaixo do mínimo, permite marcar/desmarcar e ajustar quantidades antes de gerar pedido ao CD ou requisição de compra",
        ],
        steps: [
          "Clique em Novo Material para abrir o painel lateral de cadastro",
          "Preencha categoria, identificação, custo e política de mínimo/máximo",
          "Para repor faltas, clique em Ressuprimento no topo, revise os itens e confirme o envio",
        ],
      },
      {
        to: "/categorias-materiais",
        name: "Categorias de Materiais",
        summary: "Classificação dos produtos do catálogo e regra de exigência de CA.",
        features: [
          "Criar, editar e excluir categorias de materiais",
          "Definir quais categorias exigem Certificado de Aprovação (CA) obrigatório",
          "Organização refletida automaticamente no catálogo e relatórios",
        ],
      },
      {
        to: "/movimentacoes",
        name: "Movimentações",
        summary: "Entradas, saídas, ajustes manuais e importação de NF-e XML.",
        features: [
          "Movimentar múltiplos materiais em lote de uma só vez",
          "Importação de NF-e (XML) diretamente pela tela",
          "Revisão prévia mostrando saldo e valor antes e depois da movimentação",
          "Destaque automático para itens que ficarão abaixo do mínimo",
          "Validação completa de todas as linhas antes de gravar no banco",
        ],
        steps: [
          "Clique em Nova movimentação (ou Importar NF-e XML)",
          "Escolha o tipo (entrada, saída ou transferência) e a filial",
          "Selecione os materiais, quantidades e motivo",
          "Confira a revisão antes/depois e confirme",
        ],
      },
      {
        to: "/transferencias",
        name: "Transferências",
        summary: "Envio e recebimento de materiais entre filiais e depósitos.",
        features: [
          "Assistente de transferência por etapas em painel lateral",
          "Acompanhamento de envio, trânsito e recebimento",
          "Gráficos de fluxo de materiais entre unidades",
        ],
      },
      {
        to: "/lotes-validades",
        name: "Lotes e Validades",
        summary: "Rastreabilidade de lotes e controle preventivo de vencimentos.",
        features: [
          "Cadastro de lotes com data de validade e quantidade por filial",
          "Alertas de lotes vencidos e a vencer",
          "Gráfico por faixa de vencimento",
        ],
      },
      {
        to: "/inventarios",
        name: "Inventários",
        summary: "Contagem física periódica e conciliação de divergências.",
        features: [
          "Inventário completo da filial ou filtrado por categoria",
          "Modo contagem cega (oculta o saldo esperado durante a conferência)",
          "Acompanhamento de progresso da contagem",
          "Conciliação de diferenças com revisão independente antes do ajuste",
          "Histórico completo de inventários realizados",
        ],
      },
    ],
  },
  {
    id: "compras",
    name: "Pedidos & Compras",
    intro: "Fluxo ponta a ponta: do pedido da clínica até cotação, aprovação, recebimento conferido e entrada no estoque.",
    screens: [
      {
        to: "/central-pendencias",
        name: "Central de Pendências",
        summary: "Tudo o que aguarda sua decisão ou ação em um único painel.",
        features: [
          "Aprovações, respostas de fornecedores, recebimentos e inventários pendentes",
          "Separação entre minhas ações e pendências da equipe",
          "Atalho direto para abrir e resolver cada item",
        ],
      },
      {
        to: "/orcamentos-compras",
        name: "Orçamentos de Compras",
        summary: "Controle de limite mensal de gastos por filial.",
        features: [
          "Definir teto mensal por unidade",
          "Escolher entre apenas alertar ou bloquear aprovações acima do limite",
          "Acompanhar valor comprometido e saldo disponível em tempo real",
        ],
      },
      {
        to: "/desempenho-compras",
        name: "Desempenho de Compras",
        summary: "Indicadores de eficiência do setor de suprimentos.",
        features: [
          "Tempo médio de aprovação dos pedidos",
          "Pedidos em atraso e gargalos por etapa",
          "Economia obtida nas rodadas de cotação",
          "Qualidade e pontualidade das entregas por fornecedor",
        ],
      },
      {
        to: "/pedidos",
        name: "Pedidos de Materiais",
        summary: "Solicitações das filiais ao CD ou a fornecedores com fluxo auditável.",
        features: [
          "Visualização em Lista e Kanban com filtros, prioridades e alertas de atraso",
          "Novo pedido em etapas: identificação, origem (manual ou CSV), materiais, condições e revisão",
          "Importação de CSV com reconciliação por código, código de barras ou nome",
          "Etapas de aprovação configuráveis com histórico e observações",
          "Pedidos concluídos ficam bloqueados (somente leitura) com Protocolo de Conclusão (PRT-...), check de encerramento, data/responsável e impressão do protocolo",
        ],
        steps: [
          "Clique em Novo pedido e escolha CD ou fornecedor",
          "Adicione os itens manualmente ou importe via CSV",
          "Revise saldos, orçamento e envie para aprovação",
          "Ao concluir, consulte o protocolo de encerramento no painel lateral",
        ],
        tip: "As etapas do pedido são configuradas em Configurações → Etapas do pedido (nomes, cores, responsáveis e regras condicionais).",
      },
      {
        to: "/centro-distribuicao",
        name: "Centro de Distribuição",
        summary: "Operação logística de separação e expedição do CD.",
        features: [
          "Separação e expedição dos pedidos aprovados das filiais",
          "Sugestões de reposição consolidadas por unidade",
          "Acompanhamento de entregas e recebimentos",
        ],
      },
      {
        to: "/compras",
        name: "Compras e Fornecedores",
        summary: "Requisições, cotações comparativas, ordens de compra e recebimento.",
        features: [
          "Nova Requisição de Compra em painel lateral com suporte a múltiplos materiais e busca no catálogo",
          "Comparação de cotações com preço, frete, prazo e avaliação do fornecedor",
          "Conferência de recebimento parcial, itens danificados e divergência de preço",
          "Entrada no estoque realizada somente após validação do recebimento",
        ],
      },
      {
        to: "/fornecedores",
        name: "Pedidos por Fornecedor",
        summary: "Gestão de cotações enviadas aos fornecedores e respostas versionadas.",
        features: [
          "Solicitar preços e acompanhar rodadas de resposta",
          "Importar resposta do fornecedor via CSV",
          "Conferir valores, solicitar correção ou aprovar a compra",
          "Painel lateral com etapas, observações e histórico completo",
        ],
      },
    ],
  },
  {
    id: "ia",
    name: "Automação & IA",
    intro: "Regras automáticas integradas aos módulos do ERP e análises inteligentes.",
    screens: [
      {
        to: "/automacoes",
        name: "Automações",
        summary: "Regras do tipo “quando acontecer, o sistema executa”.",
        features: [
          "Criação e edição em painel lateral direito com prévia visual do fluxo (Quando → Então)",
          "6 modelos prontos em 1 clique para Estoque, Tarefas, Pedidos, Compras e Fornecedores",
          "Cobertura para todos os 10 módulos do sistema",
          "Combinação de múltiplas ações (notificar, criar tarefa, definir prioridade, mover coluna, registrar e-mail)",
          "Regras de atraso e prazo próximo podem ser executadas sob demanda",
        ],
      },
      {
        to: "/insights",
        name: "IA Insights",
        summary: "Análises e recomendações geradas a partir dos dados da operação.",
        features: [
          "Destaques automáticos de riscos, gargalos e oportunidades",
          "Assistente de IA disponível para consultas rápidas",
        ],
      },
    ],
  },
  {
    id: "negocios",
    name: "Negócios",
    intro: "Relacionamento comercial, carteira de clientes e controle financeiro.",
    screens: [
      {
        to: "/comercial",
        name: "Comercial",
        summary: "Funil de oportunidades e propostas.",
        features: ["Etapas do funil com valores consolidados", "Acompanhamento de propostas e fechamentos"],
      },
      {
        to: "/clientes",
        name: "Clientes",
        summary: "Cadastro e histórico de clientes.",
        features: ["Empresas, contatos e histórico de interações", "Pesquisa e filtros rápidos"],
      },
      {
        to: "/financeiro",
        name: "Financeiro",
        summary: "Receitas, despesas e faturas.",
        features: ["Indicadores financeiros consolidados", "Valores com máscara em reais (R$)"],
      },
    ],
  },
  {
    id: "documentos",
    name: "Documentos & Portais",
    intro: "Repositório de arquivos, fluxos de aprovação e portais externos.",
    screens: [
      {
        to: "/documentos",
        name: "Documentos",
        summary: "Repositório central de arquivos.",
        features: ["Organização por projeto e tipo de documento", "Pesquisa rápida de arquivos"],
      },
      {
        to: "/aprovacoes",
        name: "Aprovações",
        summary: "Aprovação formal de documentos e entregas.",
        features: ["Aprovar ou recusar com comentário obrigatório", "Histórico auditável das decisões"],
      },
      {
        to: "/portal-cliente",
        name: "Portal do Cliente",
        summary: "Área externa para clientes acompanharem projetos, documentos e faturas.",
        features: [
          "Consulta de projetos, documentos e faturas",
          "Aba de Pedidos de Compras com resposta de preços e envio de CSV",
        ],
      },
      {
        to: "/portal-fornecedor",
        name: "Portal do Fornecedor",
        summary: "Ambiente dedicado para fornecedores responderem cotações.",
        features: [
          "Visualização dos pedidos de cotação recebidos",
          "Preenchimento de preços unitários manualmente ou via importação CSV",
          "Envio de observações comerciais com retorno imediato para conferência",
        ],
      },
    ],
  },
  {
    id: "gestao",
    name: "Gestão",
    intro: "Cadastros administrativos, unidades, pessoas, permissões e central de relatórios.",
    screens: [
      {
        to: "/cadastros",
        name: "Central de Cadastros",
        summary: "Hub com atalhos diretos para todos os cadastros mestres.",
        features: ["Acesso rápido a fornecedores, filiais, materiais, clientes, equipe e perfis"],
      },
      {
        to: "/cadastro-fornecedores",
        name: "Cadastro de Fornecedores",
        summary: "Ficha completa de fornecedores e controle de acesso ao portal.",
        features: [
          "Cadastro em etapas em painel lateral: identificação, contato, condições comerciais, acesso ao portal e revisão",
          "Habilitar ou bloquear acesso ao portal do fornecedor",
          "Resumo de pedidos, pendências e compras por fornecedor",
          "Filtros por categoria e status de acesso",
        ],
      },
      {
        to: "/filiais",
        name: "Filiais",
        summary: "Unidades do grupo e seus depósitos.",
        features: [
          "Indicadores e distribuição regional das unidades",
          "Painel lateral direito de detalhes da filial com acesso rápido à edição",
          "Cadastro e edição por etapas: identificação, localização, gestão e depósitos",
        ],
      },
      {
        to: "/equipe",
        name: "Equipe",
        summary: "Pessoas, departamentos e vínculo com filiais.",
        features: [
          "Cadastro do colaborador com perfil, departamento e filial",
          "Controle de acesso a uma filial específica ou a todas as unidades",
          "Visão de membros, funções e carga de trabalho",
        ],
      },
      {
        to: "/usuarios-filiais",
        name: "Usuários e Filiais",
        summary: "Vínculo detalhado de permissões de usuários por unidade.",
        features: [
          "Definir quais filiais cada usuário pode visualizar e operar",
          "Gestão rápida de escopo operacional por unidade",
        ],
      },
      {
        to: "/relatorios",
        name: "Relatórios Inteligentes",
        summary: "Central analítica com 8 relatórios de estoque e compras exportáveis.",
        features: [
          "8 relatórios prontos: Posição de Estoque, Abaixo do Mínimo/Ruptura, Validades FEFO, Curva ABC, Movimentações, Inventários, Pedidos & Compras e Valor por Filial",
          "Painel lateral direito para filtros inteligentes por filial, categoria e período",
          "Visualização completa com KPIs, insights automáticos e tabela detalhada",
          "Exportação direta em PDF, HTML e CSV",
        ],
      },
      {
        to: "/perfis",
        name: "Perfis de Acesso",
        summary: "Controle granular das telas e permissões de cada perfil.",
        features: [
          "Criar e editar perfis de acesso",
          "Liberar ou bloquear telas individualmente ou por módulo inteiro",
          "Busca rápida de telas dentro do configurador",
        ],
      },
    ],
  },
  {
    id: "sistema",
    name: "Sistema",
    intro: "Preferências globais, e-mail transacional/SMTP e etapas de aprovação.",
    screens: [
      {
        to: "/configuracoes",
        name: "Configurações",
        summary: "Ajustes gerais da plataforma, e-mail SMTP/API e fluxos de aprovação.",
        features: [
          "Central de Envio de E-mails em painel lateral: suporte a SMTP (com presets Google Workspace, Microsoft 365, Zoho, Amazon SES) e APIs (Resend, SendGrid, Mailgun, etc.)",
          "Exibição segura da chave cadastrada, campo Reply-To, prévia da assinatura HTML e envio real de e-mail de teste",
          "Etapas do pedido: nomes, cores, responsáveis e regras condicionais",
          "Preferências de perfil, aparência (tema claro/escuro), segurança e integrações",
        ],
      },
      {
        to: "/manual-sistema",
        name: "Manual do Sistema",
        summary: "Guia completo e pesquisável de todos os módulos e telas da plataforma.",
        features: [
          "Busca instantânea por tela, funcionalidade ou passo a passo",
          "Filtro por módulo e atalho direto para abrir qualquer tela",
        ],
      },
    ],
  },
];

function Manual() {
  const [q, setQ] = useState("");
  const [activeMod, setActiveMod] = useState<string>("all");

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return modules
      .filter((m) => activeMod === "all" || m.id === activeMod)
      .map((m) => ({
        ...m,
        screens: t
          ? m.screens.filter((s) =>
              [s.name, s.to, s.summary, ...s.features, ...(s.steps ?? []), s.tip ?? ""]
                .join(" ")
                .toLowerCase()
                .includes(t),
            )
          : m.screens,
      }))
      .filter((m) => m.screens.length > 0);
  }, [q, activeMod]);

  const total = modules.reduce((n, m) => n + m.screens.length, 0);
  const shown = filtered.reduce((n, m) => n + m.screens.length, 0);

  return (
    <AppShell title="Manual do Sistema" subtitle={`${modules.length} módulos · ${total} telas documentadas`}>
      <div className="p-4 md:p-8 space-y-6">
        <section className="rounded-xl border border-border bg-card p-6 flex flex-col md:flex-row gap-4 md:items-center">
          <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <BookOpen className="h-6 w-6" />
          </div>
          <div className="flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold">Guia Completo da Plataforma Gestão Grupo Sorrisos</h2>
              <Badge variant="secondary" className="text-[11px] gap-1">
                <Sparkles className="h-3 w-3" />
                Atualizado
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Consulte o que cada tela faz, os principais recursos e o passo a passo das operações de estoque, compras,
              pedidos, automações, relatórios e configurações.
            </p>
          </div>
          <div className="relative md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Buscar tela, recurso ou passo..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </section>

        <nav className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setActiveMod("all")}>
            <Badge variant={activeMod === "all" ? "default" : "secondary"} className="cursor-pointer">
              Todos os módulos · {total}
            </Badge>
          </button>
          {modules.map((m) => (
            <button key={m.id} type="button" onClick={() => setActiveMod(m.id)}>
              <Badge variant={activeMod === m.id ? "default" : "secondary"} className="cursor-pointer">
                {m.name} · {m.screens.length}
              </Badge>
            </button>
          ))}
        </nav>

        {q.trim() && (
          <p className="text-xs text-muted-foreground">
            Exibindo {shown} {shown === 1 ? "tela" : "telas"} para “{q}”.
          </p>
        )}

        {filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Nada encontrado para “{q}”. Tente buscar por outro termo ou selecione “Todos os módulos”.
          </div>
        )}

        {filtered.map((m) => (
          <section key={m.id} id={m.id} className="space-y-3 scroll-mt-20">
            <div>
              <h2 className="text-lg font-semibold">{m.name}</h2>
              <p className="text-sm text-muted-foreground">{m.intro}</p>
            </div>
            <div className="grid lg:grid-cols-2 gap-4">
              {m.screens.map((s) => (
                <article key={s.to} className="rounded-xl border border-border bg-card p-5 space-y-3 flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{s.name}</h3>
                        <span className="text-[11px] font-mono text-muted-foreground">{s.to}</span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">{s.summary}</p>
                    </div>
                    <Button asChild size="sm" variant="outline" className="shrink-0">
                      <Link to={s.to}>
                        Abrir
                        <ArrowUpRight className="h-4 w-4 ml-1" />
                      </Link>
                    </Button>
                  </div>
                  <ul className="space-y-1.5">
                    {s.features.map((f) => (
                      <li key={f} className="flex gap-2 text-sm">
                        <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  {s.steps && (
                    <div className="pt-1">
                      <p className="text-xs font-medium uppercase text-muted-foreground mb-1">Passo a passo</p>
                      <ol className="list-decimal pl-5 text-sm space-y-0.5">
                        {s.steps.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {s.tip && (
                    <p className="flex gap-2 text-sm rounded-lg bg-muted p-3 mt-auto">
                      <Lightbulb className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <span>{s.tip}</span>
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </AppShell>
  );
}

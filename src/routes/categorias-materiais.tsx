import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { StockStat } from "@/components/stock-ui";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import {
  useStock,
  materials,
  categoryItems,
  balanceOf,
  brl,
  useStockSession,
  addCategory,
  updateCategory,
  deleteCategory,
  type StockCategory,
} from "@/lib/stock-live";
import {
  Plus,
  Search,
  Tags,
  ShieldCheck,
  Package,
  Wallet,
  Pencil,
  Trash2,
  Stethoscope,
  Wrench,
  Scissors,
  Sparkles,
  Briefcase,
  FileText,
  Shapes,
  CheckCircle2,
  Layers,
  Info,
  Loader2,
} from "lucide-react";

export const Route = createFileRoute("/categorias-materiais")({
  head: () => ({
    meta: [
      { title: "Categorias de Materiais | Grupo Sorrisos" },
      { name: "description", content: "Cadastro e edição das categorias de materiais do estoque." },
      { property: "og:title", content: "Categorias de Materiais | Grupo Sorrisos" },
      { property: "og:description", content: "Gerencie as categorias utilizadas no cadastro de materiais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CategoriasMateriaisPage,
});

const catIcons: Record<string, typeof Package> = {
  "Materiais odontológicos": Stethoscope,
  Descartáveis: Trash2,
  Equipamentos: Wrench,
  Instrumentais: Scissors,
  Limpeza: Sparkles,
  Escritório: Briefcase,
  EPIs: ShieldCheck,
  Administrativos: FileText,
  Outros: Shapes,
};

const HERO_BG_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='240' viewBox='0 0 640 240'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23020617'/%3E%3Cstop offset='55%25' stop-color='%230f172a'/%3E%3Cstop offset='100%25' stop-color='%23082f49'/%3E%3C/linearGradient%3E%3Cpattern id='grid' width='32' height='32' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 32 0 L 0 0 0 32' fill='none' stroke='rgba(148,163,184,0.10)' stroke-width='1'/%3E%3C/pattern%3E%3CradialGradient id='glow1' cx='82%25' cy='18%25' r='55%25'%3E%3Cstop offset='0%25' stop-color='rgba(56,189,248,0.28)'/%3E%3Cstop offset='100%25' stop-color='rgba(56,189,248,0)'/%3E%3C/radialGradient%3E%3CradialGradient id='glow2' cx='15%25' cy='90%25' r='45%25'%3E%3Cstop offset='0%25' stop-color='rgba(16,185,129,0.20)'/%3E%3Cstop offset='100%25' stop-color='rgba(16,185,129,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='640' height='240' fill='url(%23g)'/%3E%3Crect width='640' height='240' fill='url(%23grid)'/%3E%3Crect width='640' height='240' fill='url(%23glow1)'/%3E%3Crect width='640' height='240' fill='url(%23glow2)'/%3E%3Cg stroke='rgba(255,255,255,0.07)' fill='none'%3E%3Ccircle cx='540' cy='48' r='76'/%3E%3Ccircle cx='540' cy='48' r='116'/%3E%3C/g%3E%3C/svg%3E")`;

function CategoriasMateriaisPage() {
  const stock = useStock();
  const ses = useStockSession();
  const canManage = ses.can("estoque.movimentar");

  const [query, setQuery] = useState("");
  const [caFilter, setCaFilter] = useState<"all" | "ca" | "normal">("all");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<StockCategory | null>(null);

  const [name, setName] = useState("");
  const [requiresCa, setRequiresCa] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const enriched = useMemo(() => {
    return categoryItems.map((cat) => {
      const linked = materials.filter((m) => m.category === cat.name);
      const value = linked.reduce((sum, m) => sum + balanceOf(stock, m.id) * m.cost, 0);
      return { ...cat, materialCount: linked.length, stockValue: value };
    });
  }, [stock]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return enriched.filter((cat) => {
      if (caFilter === "ca" && !cat.requiresCa) return false;
      if (caFilter === "normal" && cat.requiresCa) return false;
      if (needle && !cat.name.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [enriched, query, caFilter]);

  const totalCa = enriched.filter((c) => c.requiresCa).length;
  const totalMaterials = materials.length;
  const totalValue = enriched.reduce((sum, c) => sum + c.stockValue, 0);

  const editingStats = useMemo(() => {
    if (!editing) return null;
    return enriched.find((c) => c.id === editing.id) ?? null;
  }, [editing, enriched]);

  function openNew() {
    setEditing(null);
    setName("");
    setRequiresCa(false);
    setSheetOpen(true);
  }

  function openEdit(cat: StockCategory) {
    setEditing(cat);
    setName(cat.name);
    setRequiresCa(cat.requiresCa);
    setSheetOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Informe o nome da categoria.");
      return;
    }
    setSaving(true);
    const err = editing
      ? await updateCategory(editing.id, { name: trimmed, requiresCa })
      : await addCategory({ name: trimmed, requiresCa });
    setSaving(false);
    if (err) {
      toast.error(err);
      return;
    }
    toast.success(editing ? "Categoria atualizada com sucesso." : "Categoria cadastrada com sucesso.");
    setSheetOpen(false);
  }

  async function handleDelete() {
    if (!editing) return;
    setDeleting(true);
    const err = await deleteCategory(editing.id);
    setDeleting(false);
    if (err) {
      toast.error(err);
      return;
    }
    toast.success("Categoria excluída.");
    setSheetOpen(false);
  }

  const PreviewIcon = catIcons[name.trim()] ?? (requiresCa ? ShieldCheck : Tags);

  return (
    <AppShell
      title="Categorias de Materiais"
      subtitle="Classificação exibida no cadastro de materiais e filtros de estoque"
      primaryAction={
        canManage ? (
          <Button size="sm" onClick={openNew}>
            <Plus className="h-4 w-4 mr-1" />
            Nova Categoria
          </Button>
        ) : null
      }
    >
      <div className="p-4 md:p-8 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StockStat label="Categorias ativas" value={enriched.length} icon={Tags} />
          <StockStat label="Exigem CA (EPI)" value={totalCa} icon={ShieldCheck} tone="warning" />
          <StockStat label="Materiais vinculados" value={totalMaterials} icon={Package} />
          <StockStat label="Valor em estoque" value={brl(totalValue)} icon={Wallet} tone="success" />
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar categoria por nome..."
              className="pl-9"
            />
          </div>
          <select
            value={caFilter}
            onChange={(e) => setCaFilter(e.target.value as "all" | "ca" | "normal")}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">Todas as regras</option>
            <option value="ca">Exige Certificado de Aprovação (CA)</option>
            <option value="normal">Classificação padrão</option>
          </select>
        </div>

        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground uppercase tracking-wide">
              <tr>
                <th className="text-left font-medium px-4 py-3">Categoria</th>
                <th className="text-left font-medium px-4 py-3">Regra CA</th>
                <th className="text-left font-medium px-4 py-3">Materiais</th>
                <th className="text-left font-medium px-4 py-3">Valor em estoque</th>
                <th className="text-right font-medium px-4 py-3">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                    Nenhuma categoria encontrada.
                  </td>
                </tr>
              )}
              {rows.map((cat) => {
                const Icon = catIcons[cat.name] ?? (cat.requiresCa ? ShieldCheck : Tags);
                return (
                  <tr
                    key={cat.id}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => canManage && openEdit(cat)}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium truncate">{cat.name}</div>
                          <div className="text-xs text-muted-foreground">ID #{cat.id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {cat.requiresCa ? (
                        <Badge variant="outline" className="bg-warning/10 text-warning border-warning/30">
                          <ShieldCheck className="h-3 w-3 mr-1" />
                          Exige CA
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-muted/60 text-muted-foreground">
                          Padrão
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-semibold">{cat.materialCount}</span>
                      <span className="text-xs text-muted-foreground ml-1">
                        {cat.materialCount === 1 ? "item" : "itens"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-medium whitespace-nowrap">{brl(cat.stockValue)}</td>
                    <td className="px-4 py-3.5 text-right">
                      {canManage && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(cat);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1.5" />
                          Editar
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-[520px] p-0 flex flex-col gap-0 overflow-hidden border-l border-border [&>button]:text-white/80 [&>button]:hover:text-white [&>button]:bg-white/10 [&>button]:hover:bg-white/20 [&>button]:h-8 [&>button]:w-8 [&>button]:rounded-full [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:top-4 [&>button]:right-4"
        >
          {/* Dark top hero banner */}
          <div
            className="relative shrink-0 px-6 pt-8 pb-6 text-white border-b border-white/10 bg-slate-950"
            style={{
              backgroundImage: HERO_BG_SVG,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-sm">
              <Layers className="h-3 w-3" />
              {editing ? `Editando categoria #${editing.id}` : "Gestão de Estoque"}
            </div>
            <SheetTitle className="mt-3 text-xl font-semibold tracking-tight text-white">
              {editing ? "Editar Categoria" : "Nova Categoria"}
            </SheetTitle>
            <SheetDescription className="mt-1 text-xs leading-relaxed text-slate-300 max-w-md">
              {editing
                ? "Atualize o nome ou as regras de conformidade desta categoria no catálogo de materiais."
                : "Cadastre uma nova categoria para organizar materiais, filtros de estoque e pedidos."}
            </SheetDescription>
          </div>

          {/* Form content */}
          <form onSubmit={handleSave} className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="cat-name" className="text-sm font-medium">
                    Nome da categoria <span className="text-destructive">*</span>
                  </Label>
                  <span className="text-[11px] text-muted-foreground">{name.trim().length}/100</span>
                </div>
                <Input
                  id="cat-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  placeholder="Ex.: Implantes, Ortodontia, Descartáveis..."
                  autoFocus
                  className="h-10"
                />
                <p className="text-xs text-muted-foreground">
                  Este nome será exibido na etapa de classificação do cadastro de materiais.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted/25 p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <ShieldCheck className="h-4 w-4 text-warning" />
                      Exigir Certificado de Aprovação (CA)
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Ative para categorias de EPIs ou itens que precisam de número de CA obrigatório no cadastro.
                    </p>
                  </div>
                  <Switch
                    id="cat-requires-ca"
                    checked={requiresCa}
                    onCheckedChange={setRequiresCa}
                    aria-label="Exigir Certificado de Aprovação (CA)"
                  />
                </div>
              </div>

              {/* Live preview */}
              <div className="space-y-2">
                <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Pré-visualização no cadastro de materiais
                </div>
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <PreviewIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">
                      {name.trim() || "Nome da categoria"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {requiresCa ? "Exige Certificado de Aprovação (CA)" : "Classificação padrão do catálogo"}
                    </div>
                  </div>
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                </div>
              </div>

              {/* Impact summary when editing */}
              {editing && editingStats && (
                <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <Info className="h-3.5 w-3.5" />
                    Impacto no catálogo
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-[11px] text-muted-foreground">Materiais vinculados</div>
                      <div className="text-lg font-semibold mt-0.5">{editingStats.materialCount}</div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-[11px] text-muted-foreground">Valor em estoque</div>
                      <div className="text-lg font-semibold mt-0.5">{brl(editingStats.stockValue)}</div>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {editingStats.materialCount > 0
                      ? "Ao renomear esta categoria, todos os materiais vinculados passam a exibir o novo nome automaticamente."
                      : "Esta categoria ainda não possui materiais vinculados e pode ser excluída se não for utilizada."}
                  </p>
                </div>
              )}
            </div>

            {/* Sticky footer */}
            <div className="shrink-0 border-t border-border bg-muted/20 px-6 py-4 flex items-center justify-between gap-3">
              <div>
                {editing && editingStats?.materialCount === 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    disabled={deleting || saving}
                    onClick={handleDelete}
                  >
                    {deleting ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Trash2 className="h-4 w-4 mr-1.5" />}
                    Excluir
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={() => setSheetOpen(false)} disabled={saving || deleting}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving || deleting || !name.trim()}>
                  {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                  {editing ? "Salvar alterações" : "Cadastrar categoria"}
                </Button>
              </div>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}

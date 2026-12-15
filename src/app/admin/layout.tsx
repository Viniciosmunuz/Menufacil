import { CreditCard, LayoutDashboard, MessageSquareText, ReceiptText, Store, TriangleAlert, Wallet } from "lucide-react";
import type { Viewport } from "next";

import { PanelShell } from "@/components/panel/panel-shell";
import { SemZoom, viewportSemZoom } from "@/components/sem-zoom";
import { requireAdmin } from "@/server/auth/dal";

export const viewport: Viewport = viewportSemZoom;

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdmin();

  return (
    <PanelShell
      homeHref="/admin"
      context="Administração da plataforma"
      userName={user.name}
      nav={[
        { href: "/admin", label: "Visão geral", icon: <LayoutDashboard />, exact: true },
        { href: "/admin/restaurantes", label: "Restaurantes", icon: <Store /> },
        { href: "/admin/pedidos", label: "Pedidos", icon: <ReceiptText /> },
        { href: "/admin/contatos", label: "Contatos", icon: <MessageSquareText /> },
        // os filtros da pagina inicial do site; a tela existia sem nenhum
        // caminho ate ela, so pela URL digitada na mao
        // quanto a plataforma custa no mes: o fixo mais o gasto da Lia
        { href: "/admin/custo", label: "Custo", icon: <Wallet /> },
        // o que a plataforma paga para ficar de pe, e quando vence
        { href: "/admin/assinaturas", label: "Assinaturas", icon: <CreditCard /> },
        // o que quebrou em producao; o alarme e o celular, esta e a oficina
        { href: "/admin/erros", label: "Erros", icon: <TriangleAlert /> },
      ]}
      // no celular, o mesmo jeito do painel do dono: o dia a dia fica
      // embaixo, e Contatos vai para "Mais"
      barraDeBaixo={{ fixos: ["/admin", "/admin/restaurantes", "/admin/pedidos"], nome: "Administração" }}
    >
      <SemZoom>{children}</SemZoom>
    </PanelShell>
  );
}

import { redirect } from "next/navigation";

// O gasto da Anthropic virou uma parte da tela de Custo, ao lado do fixo
// do mês: as duas contas só respondem à pergunta que interessa somadas.
//
// O endereço continua de pé porque ele está em favorito e em link antigo
// -- e um 404 num caminho que funcionava ontem parece sistema quebrado.
export default function AnthropicPage() {
  redirect("/admin/custo");
}

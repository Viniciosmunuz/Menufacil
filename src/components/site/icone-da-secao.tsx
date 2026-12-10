import type { ComponentPropsWithoutRef, ComponentType } from "react";

import {
  Beef,
  Beer,
  CakeSlice,
  Coffee,
  Croissant,
  CupSoda,
  Drumstick,
  EggFried,
  Fish,
  Hamburger,
  IceCreamCone,
  LeafyGreen,
  Pizza,
  Popcorn,
  Salad,
  Soup,
  Utensils,
  UtensilsCrossed,
  Wheat,
  Wine,
  type LucideIcon,
} from "lucide-react";

import { IconeCombo, IconeKikao } from "@/components/site/icones-desenhados";

/**
 * Um ícone de seção: quase todos vêm do lucide, dois são desenhados aqui
 * no mesmo traço. Quem usa não precisa saber de qual dos dois veio.
 */
export type IconeSecao = LucideIcon | ComponentType<ComponentPropsWithoutRef<"svg">>;

/**
 * O ícone de uma seção do cardápio, adivinhado pelo nome que o dono deu.
 *
 * Por que adivinhar em vez de cadastrar: ninguém ia preencher. O dono
 * cadastra o cardápio inteiro de madrugada, com o restaurante para abrir no
 * dia seguinte; um campo a mais por seção seria um campo vazio em todo
 * restaurante. Assim funciona sozinho, no dia seguinte, em todos eles --
 * inclusive nos que já estão no ar.
 *
 * **Nunca fica vazio.** O que não casa com nenhuma regra recebe o talher,
 * que é o neutro: não afirma nada sobre o prato e não compete com os
 * vizinhos. Antes essas seções ficavam sem ícone nenhum, e numa barra em
 * que as outras têm, a que não tem parece defeito -- é o caso de "Kikão",
 * nome que só existe dentro de um restaurante e que lista nenhuma vai
 * adivinhar. O genérico resolve o buraco sem inventar um significado.
 *
 * A ordem importa: ganha o primeiro que casar. "Salada de frango" é salada,
 * não frango, e por isso salada vem antes.
 */
const REGRAS: [termos: string[], icone: IconeSecao][] = [
  [["salada"], Salad],
  [["caldo", "sopa", "canja"], Soup],
  [["pizza", "calzone"], Pizza],
  [["massa", "macarrao", "lasanha", "espaguete", "nhoque", "talharim", "penne", "yakisoba", "yakissoba", "miojo"], Wheat],
  [["panqueca", "omelete", "omelette", "ovo", "crepe", "tapioca"], EggFried],
  [["grelhado", "grelha", "chapa", "na brasa"], Beef],
  // o kikão antes do lanche porque é o mais específico dos dois: "Lanche
  // Kikão" é kikão.
  [["kikao"], IconeKikao],
  [["lanche", "burger", "burguer", "hamburguer", "sanduiche", "cachorro quente", "hot dog", "misto"], Hamburger],
  // depois do lanche porque "Combo de hambúrguer" é hambúrguer antes de
  // ser combo.
  [["combo"], IconeCombo],
  [["isca", "frango", "drumet", "tulipa"], Drumstick],
  [["porcao", "fritas", "batata", "petisco", "aperitivo", "entrada"], Popcorn],
  [["churrasco", "carne", "espetinho", "picanha", "costela", "parrilla"], Beef],
  [["sushi", "temaki", "sashimi", "combinado", "japones", "peixe", "tilapia", "camarao"], Fish],
  [["acai", "sorvete", "milkshake", "milk shake", "shake", "picole"], IceCreamCone],
  [["sobremesa", "doce", "pudim", "bolo", "torta", "brownie", "mousse"], CakeSlice],
  [["esfiha", "esfirra", "salgado", "pastel", "empada", "coxinha", "pao", "padaria"], Croissant],
  [["cerveja", "chopp", "long neck", "gelada"], Beer],
  [["vinho", "drink", "caipirinha", "coquetel", "destilado", "dose"], Wine],
  [["cafe", "cappuccino", "expresso", "chá", "cha quente"], Coffee],
  [["bebida", "refrigerante", "refri", "suco", "agua", "lata"], CupSoda],
  [["vegetariano", "vegano", "natural", "fit", "light"], LeafyGreen],
  [["marmita", "prato feito", "executivo", "almoco", "refeicao", "self service"], Utensils],
  // o que vai junto do prato: arroz, farofa, fritas à parte. Fica por
  // último porque é o mais genérico da lista -- "Acompanhamentos de
  // massa" tem de cair em massa, não aqui.
  [["acompanhamento", "adicional", "extra", "a parte"], UtensilsCrossed],
];

/** minúsculas e sem acento: o dono escreve "Porções", "PORCOES" e "porcao" */
const limpar = (texto: string) =>
  texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export function iconeDaSecao(nome: string): IconeSecao {
  const alvo = limpar(nome);
  for (const [termos, icone] of REGRAS) {
    if (termos.some((t) => alvo.includes(limpar(t)))) return icone;
  }
  return Utensils;
}

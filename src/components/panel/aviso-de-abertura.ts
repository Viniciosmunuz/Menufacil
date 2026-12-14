"use client";

/**
 * O recado de "o dono acabou de abrir a loja".
 *
 * O botão de abrir é um formulário que vai ao servidor e redesenha a
 * página; a janela dos esgotados é outra coisa, noutro canto da tela.
 * Para uma saber do clique na outra sem ninguém esperar ninguém, o botão
 * grita aqui no mesmo instante do toque, e quem quiser escuta.
 *
 * É de propósito que isto não passa pelo servidor: a loja tem de abrir na
 * hora, e a janela não pode atrasar nem um décimo disso. O formulário
 * segue o caminho dele; este recado é um passageiro.
 */

type Ouvinte = () => void;

const ouvintes = new Set<Ouvinte>();

export function avisarQueAbriu() {
  for (const ouvir of ouvintes) ouvir();
}

export function aoAbrirALoja(ouvir: Ouvinte) {
  ouvintes.add(ouvir);
  return () => {
    ouvintes.delete(ouvir);
  };
}

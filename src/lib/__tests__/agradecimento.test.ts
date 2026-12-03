import { describe, expect, it } from "vitest";

import { soUmAgradecimento, soUmCumprimento } from "@/server/ia/saudacao";

// A regra que faz a Lia ficar calada, e o estrago que ela causa se errar
// para o lado largo: um "sim" tratado como despedida perde um pedido
// fechado. No `atender` ela só vale quando a última fala da IA foi texto
// pronto -- aqui testa-se só o reconhecimento da frase.

describe("soUmAgradecimento", () => {
  it("reconhece o que encerra a conversa", () => {
    for (const texto of [
      "Ok",
      "ok",
      "OK!",
      "Obrigado",
      "obrigada",
      "obg",
      "Valeu",
      "vlw",
      "Blz",
      "Beleza",
      "Certo",
      "Perfeito",
      "Tá bom",
      "Ok, obrigado",
      "Obrigado, boa noite",
      "Valeu mesmo, obrigado",
      "Muito obrigado",
      "Até mais",
      "Tchau",
      "👍",
      "🙏",
      "Sim, obrigado",
    ]) {
      expect(soUmAgradecimento(texto), texto).toBe(true);
    }
  });

  it("não engole pergunta nem pedido", () => {
    for (const texto of [
      "Ok, e quanto tempo demora?",
      "Obrigado, mas quero mudar o endereço",
      "Beleza, me manda o cardápio",
      "Certo, quero 2 hambúrgueres",
      "Valeu, mas o pedido não chegou",
      "Tem X-tudo?",
      "Quanto é a entrega?",
      "Meia",
      "Cartão",
      "Rua Paracuúba, 40",
      "Dinheiro",
      "Entrega",
    ]) {
      expect(soUmAgradecimento(texto), texto).toBe(false);
    }
  });

  it("entende a vogal esticada do WhatsApp", () => {
    // a Letícia mandou "obrigadaa" em 02/12/2026 e a Lia chamou uma pessoa
    for (const texto of ["obrigadaa", "obrigadooo", "okk", "okkk", "vlww", "valeuu", "brigadaa", "tchauuu"]) {
      expect(soUmAgradecimento(texto), texto).toBe(true);
    }
    // e o mesmo vale para quem chega
    for (const texto of ["oiii", "olaa", "boaa noite"]) {
      expect(soUmCumprimento(texto), texto).toBe(true);
    }
  });

  it("recusa mensagem longa, mesmo só com palavra de despedida", () => {
    expect(soUmAgradecimento("ok ok ok ok ok ok ok ok obrigado obrigado")).toBe(false);
  });

  it("não confunde chegada com despedida", () => {
    // "oi" abre a conversa e pede resposta; não pode virar silêncio
    for (const texto of ["Oi", "Olá", "Bom dia", "Oi, boa noite"]) {
      expect(soUmAgradecimento(texto), texto).toBe(false);
      expect(soUmCumprimento(texto), texto).toBe(true);
    }
  });

  it("vazio não é nada", () => {
    expect(soUmAgradecimento("")).toBe(false);
    expect(soUmAgradecimento("   ")).toBe(false);
  });
});

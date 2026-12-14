import { describe, expect, it } from "vitest";

import { dddExiste } from "@/lib/ddd";
import { normalizePhone, pareceCelular } from "@/lib/format";
import { mascara } from "@/components/site/whatsapp-input";

describe("dddExiste", () => {
  it("aceita os que existem", () => {
    for (const d of [11, 21, 31, 47, 61, 71, 85, 92, 99]) expect(dddExiste(d), String(d)).toBe(true);
  });

  it("recusa os que nunca existiram", () => {
    // estes passavam na regra antiga, que só exigia não começar com zero
    for (const d of [10, 20, 23, 25, 26, 29, 30, 36, 39, 40, 50, 52, 56, 57, 58, 59, 60, 70, 72, 76, 78, 80, 90]) {
      expect(dddExiste(d), String(d)).toBe(false);
    }
  });
});

describe("pareceCelular com o DDD conferido", () => {
  it("passa o celular de verdade", () => {
    expect(pareceCelular(normalizePhone("(92) 99999-0000"))).toBe(true);
    expect(pareceCelular(normalizePhone("(11) 98888-7777"))).toBe(true);
  });

  it("barra o DDD inventado, que antes passava", () => {
    expect(pareceCelular(normalizePhone("(23) 99999-0000"))).toBe(false);
    expect(pareceCelular(normalizePhone("(56) 99999-0000"))).toBe(false);
  });

  it("continua barrando fixo e dígito faltando", () => {
    expect(pareceCelular(normalizePhone("(92) 3232-0000"))).toBe(false);
    expect(pareceCelular(normalizePhone("(92) 9999-0000"))).toBe(false);
  });
});

// O que mais pode dar errado nesta mudança: o cliente que já pediu antes
// tem nome, número e endereço guardados no navegador em mf_cliente, e o
// número foi guardado como texto com máscara. Se a máscara nova não
// entender o formato velho, quem já é cliente abre o cardápio e vê o
// próprio número embaralhado.
describe("o número que já estava salvo no navegador", () => {
  it("atravessa a máscara nova sem mudar", () => {
    for (const salvo of ["(92) 99999-0000", "92999990000", "+55 92 99999-0000", "(92) 9999-0000"]) {
      const digitos = salvo.replace(/\D/g, "").replace(/^55/, "").slice(0, 11);
      expect(mascara(salvo).replace(/\D/g, ""), salvo).toBe(digitos);
    }
  });

  it("o inválido continua preenchido, para o cliente corrigir", () => {
    // é o que a tela faz: marca, mas não apaga
    const salvo = "(23) 99999-0000";
    expect(mascara(salvo)).toBe("(23) 99999-0000");
    expect(pareceCelular(normalizePhone(salvo))).toBe(false);
  });

  it("o campo vazio nasce com o 92, e não atrapalha quem é de fora", () => {
    expect(mascara("92")).toBe("(92) ");
    expect(mascara("11988887777")).toBe("(11) 98888-7777");
  });
});

// O preenchimento automático do navegador às vezes entrega o número com o
// 55 do país na frente. O corte de 11 dígitos comia os dois últimos e o
// cliente via o próprio número embaralhado -- defeito que já existia, visto
// agora porque este teste olhou o formato salvo.
describe("o 55 do país", () => {
  it("cai quando sobra número demais", () => {
    expect(mascara("+55 92 99999-0000")).toBe("(92) 99999-0000");
    expect(mascara("5592999990000")).toBe("(92) 99999-0000");
  });

  it("mas 55 continua sendo o DDD de Santa Maria", () => {
    expect(mascara("55999990000")).toBe("(55) 99999-0000");
    expect(pareceCelular(normalizePhone("(55) 99999-0000"))).toBe(true);
  });
});

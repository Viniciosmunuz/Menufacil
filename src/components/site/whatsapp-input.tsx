"use client";

import { useState, type InputHTMLAttributes } from "react";

import { Input } from "@/components/ui/field";

// O campo do WhatsApp do cliente, com o formato se montando enquanto ele
// digita: 92999990000 vira (92) 99999-0000 na frente dele.
//
// O servidor já exigia o DDD e já respondia "Informe o número com DDD" --
// só que depois de errar, com o pedido todo preenchido. No celular, de pé,
// quem digita o número sem DDD não lê a dica embaixo do campo; o que a
// pessoa lê é o que está acontecendo com o que ela acabou de digitar.
//
// A máscara é só o que se vê. O que vai para o servidor são os mesmos
// dígitos de sempre, normalizados lá -- a tela não decide nada sobre o que
// é um número válido.

/**
 * 11 dígitos no máximo: DDD + 9 do celular.
 *
 * O 55 do começo cai quando sobra número demais -- é o preenchimento
 * automático do navegador, que às vezes entrega +55 92 99999-0000. Antes
 * disso o corte de 11 dígitos comia os dois últimos e o cliente via o
 * próprio número embaralhado sem entender.
 *
 * Só quando passa de 11, nunca antes: 55 também é o DDD de Santa Maria, e
 * (55) 99999-0000 tem exatamente 11 dígitos.
 */
export function mascara(valor: string) {
  let d = valor.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length < 2) return d;
  // Fechar o parêntese assim que o DDD está completo mostra que aqueles
  // dois primeiros dígitos são o DDD, e não o começo do número. É o que
  // deixa o 92 que já vem preenchido ser entendido como DDD.
  if (d.length === 2) return `(${d}) `;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function WhatsappInput({ defaultValue, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  // Presidente Figueiredo é 92, e é de onde vem quase todo cliente. Quem
  // for de fora apaga e põe o seu: dois dígitos de trabalho para poucos,
  // contra dois a menos para quase todos.
  const [valor, setValor] = useState(() => mascara(String(defaultValue ?? "") || "92"));

  return (
    <Input
      {...props}
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      placeholder="(92) 99999-0000"
      value={valor}
      onChange={(e) => {
        const campo = e.currentTarget;
        // Reformatar com o cursor no meio do texto o empurraria para o fim a
        // cada tecla. Quem está corrigindo um dígito lá atrás fica com o que
        // digitou; o formato se arruma sozinho quando a pessoa volta ao fim.
        const noFim = campo.selectionStart === campo.value.length;
        setValor(noFim ? mascara(campo.value) : campo.value);
        props.onChange?.(e);
      }}
      onBlur={(e) => {
        setValor(mascara(e.currentTarget.value));
        props.onBlur?.(e);
      }}
    />
  );
}

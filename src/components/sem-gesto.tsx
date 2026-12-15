"use client";

import { useEffect } from "react";

// O que falta para o iPhone obedecer.
//
// O `user-scalable=no` do viewport o Safari ignora desde o iOS 10, e o
// `touch-action: manipulation` mata só o toque duplo -- a pinça continua
// ampliando. Quem a desliga é o `gesturestart`, que é um evento só do
// WebKit e por isso não existe nos tipos do DOM.
//
// Sem isto, o pedido ("não dar zoom em nenhuma tela de dentro") valeria no
// Android e não no aparelho em que o garçom mais trabalha.
//
// Os três eventos: começar, mudar e terminar. Barrar só o primeiro deixa
// passar o gesto que começou antes da tela carregar.

export function SemGesto() {
  useEffect(() => {
    const barra = (e: Event) => e.preventDefault();
    const nomes = ["gesturestart", "gesturechange", "gestureend"];
    for (const n of nomes) document.addEventListener(n, barra, { passive: false });
    return () => {
      for (const n of nomes) document.removeEventListener(n, barra);
    };
  }, []);

  return null;
}

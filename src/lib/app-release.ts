// Versão do Menu Fácil para PC publicada no site.
//
// Os arquivos ficam em public/app: o instalador e o latest.yml que o
// programa lê para saber se saiu versão nova. Publicar uma versão é gerar
// o instalador, copiar os dois para lá e mudar o número aqui.

export const APP_VERSION = "1.6.3";

/** instalador da versão atual, dentro da pasta que o programa também consulta */
export const APP_SETUP_PATH = `/app/MenuFacil-Setup-${APP_VERSION}.exe`;

// O Menu Fácil Celular: o mesmo serviço do PC, num celular Android com
// impressora Bluetooth, para restaurante que não tem computador.
//
// O arquivo não mora aqui. Ele é gerado e guardado no GitHub, e o link
// abaixo aponta sempre para a última versão publicada lá -- decisão dele
// em 11/12/2026: o APK tem 5 MB, e o instalador do PC já ocupa 90 no
// repositório e em todo deploy da Vercel. Publicar versão nova é criar
// uma tag `v*` no menufacil-celular; aqui não se mexe.

export const APP_ANDROID_VERSION = "1.0.0";

export const APP_ANDROID_URL = "https://github.com/Viniciosmunuz/menufacil-celular/releases/latest/download/menu-facil-celular.apk";

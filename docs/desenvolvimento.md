# Desenvolvimento

## Preparar

Você precisa do Node.js 20 ou mais novo. Os testes usam o Playwright com o Chromium dele:

```sh
cd tests
npm install
npx playwright install chromium
```

Para usar a extensão enquanto desenvolve, carregue a pasta `caixa-apostas-extension` em
`chrome://extensions` (Modo do desenvolvedor → **Carregar sem compactação**). Depois de mudar o
código, clique em ↻ no cartão da extensão e recarregue a aba do site.

## Testes de unidade

```sh
cd tests
npm run unit
```

Cobrem as funções puras de `lib/`: leitura do texto colado (separadores, zeros à esquerda, a regra
do 100 na Lotomania, repetidos, fora do volante, quantidade), a formatação ao colar, as rotas do
site e a separação entre Mega-Sena e Mega da Virada.

## Teste de ponta a ponta

```sh
cd tests
node painel.mjs --aceitar-termos             # sem janela
node painel.mjs --aceitar-termos --visivel   # vendo o navegador
```

Roda no **site real**, num Chromium com perfil temporário e sem login, e descarta o perfil no fim.
Ele:

1. abre o volante da Mega da Virada e cola jogos válidos, repetidos e com erro;
2. confere o texto formatado e a prévia;
3. inclui dois jogos e confere o contador do site, a lista do painel e o total;
4. troca para a Quina e a +Milionária e confere o texto por loteria, a cor e o aviso;
5. testa os atalhos e a lixeira (cancelar, confirmar, tirar do carrinho);
6. remove tudo e confere que o carrinho do site ficou vazio.

**Nada é pago.** Sem login, o carrinho fica só no navegador de teste.

Um perfil novo cai na confirmação de idade dos termos de uso do site. O teste só responde "Sim"
(e rejeita os cookies) quando recebe `--aceitar-termos`. Sem essa opção, ele para e explica.

## Imagens da documentação

As imagens de `docs/imagens/` são geradas por um script, no site real, do mesmo jeito que o teste
de ponta a ponta:

```sh
cd tests
node capturas.mjs --aceitar-termos
```

Em dias de muito movimento, o site põe os visitantes numa sala de espera. O script aguarda a vez por
até 20 minutos. Para não depender do site, use `node capturas.mjs --sem-site`: o painel é o de
verdade, com os dados de exemplo de `site-simulado.mjs` (concursos, volantes e carrinho). Na visão
geral, a foto do site continua a que já existe.

No site real, o script coloca dois jogos no carrinho para as capturas e tira os dois no fim. Ele precisa do
[ImageMagick](https://imagemagick.org) (comando `magick`) para montar a visão geral e a imagem das
cores. Rode de novo quando o visual do painel mudar.

## Instaladores e release

Os modelos ficam em `instaladores/`, com `@VERSAO@` e `@SHA256@` no lugar dos valores. O
`build.sh` gera em `dist/` o zip (a partir do último commit) e os scripts prontos:

```sh
bash instaladores/build.sh
bash tests/installers.sh     # Linux e Mac, numa home temporária
```

| Arquivo | O que é |
|---|---|
| `install.sh`, `uninstall.sh` | Linux e Mac (compatíveis com o Bash 3.2 do Mac) |
| `install.bat`, `uninstall.bat` | o que se abre no Windows; só ASCII. Baixam o `.ps1` se ele não estiver ao lado |
| `install.ps1` | instala e, com `-Desinstalar`, remove (Windows PowerShell 5.1) |

O workflow `testes.yml` roda os testes de unidade, monta o release e testa os instaladores no
Linux, no Mac e no Windows.

Para publicar uma versão:

1. Mude `version` no `manifest.json` e o `CHANGELOG.md`, e envie ao `master`.
2. Com o workflow verde, baixe o artefato dele, para publicar os mesmos arquivos testados:
   `gh run download <id> -n release -D dist`.
3. Crie o release com a tag `v<versão>` e **todos** os arquivos de `dist/`. Os scripts baixam o zip
   por essa tag.

## Estilo do código

- JavaScript puro, módulos ES, sem etapa de build e sem dependências de execução.
- Nomes, comentários e textos da interface em português.
- Funções que não dependem do navegador ficam em `lib/`, com testes.
- Nada de `innerHTML` com dados: o painel monta os elementos com `createElement` e `textContent`.
- Cada arquivo-fonte começa com o aviso da MPL 2.0.

## Contribuir

1. Abra um [issue](https://github.com/asantos43/caixa-apostas/issues) descrevendo o problema ou a
   ideia. Para erros, diga a loteria, a tela do site e o que apareceu no registro do painel.
2. Faça um fork, crie um branch e mande um pull request.
3. Rode os testes de unidade e, se mexeu em `content/` ou no painel, o de ponta a ponta.
4. Se a mudança aparece na tela, atualize as imagens com `capturas.mjs`.

Contribuições entram sob a [MPL 2.0](../LICENSE).

Uma regra não muda: **a extensão nunca aciona pagamento.** Pull requests que façam isso não
serão aceitos.

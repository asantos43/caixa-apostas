# Privacidade e segurança

## Resumo

- A extensão **não envia dados para lugar nenhum**. Ela não tem servidor, não usa análise de uso
  e não carrega código de fora.
- Ela **nunca paga**: não clica em "pagar" nem em "Ir para pagamento".
- Ela **não lê nem guarda senha**, login ou dados pessoais.
- O que fica guardado é **só o texto que você colou**, no seu navegador.

## Permissões

O Chrome mostra estas permissões na instalação. Cada uma tem um motivo:

| Permissão | Para quê |
|---|---|
| `sidePanel` | abrir o painel ao lado da página |
| `storage` | guardar no navegador o texto colado de cada loteria |
| `scripting` | ligar o painel a uma aba do site que já estava aberta antes da instalação |
| acesso a `https://www.loteriasonline.caixa.gov.br/*` | ler o volante e o carrinho e marcar os jogos, **só neste site** |

A extensão não pede acesso a outros sites, às abas em geral, ao histórico, a downloads nem aos
cookies.

## O que é guardado

| Onde | O quê | Quando sai |
|---|---|---|
| `chrome.storage.local` (chave `rascunhos`) | o texto colado de cada loteria | ao limpar o texto, pela lixeira ou ao remover a extensão |

O carrinho em si é do site. Sem login, o próprio site o guarda no navegador. A extensão só lê
essa lista para mostrá-la no painel quando a página não tem o carrinho carregado.

## O que a extensão faz no site

Tudo acontece na aba da CAIXA, como se fosse você:

- **Incluir:** limpa o volante, ajusta a quantidade de dezenas, marca cada número, confere se ficou
  igual ao texto e clica em **Colocar no carrinho**.
- **Remover:** chama a própria função de exclusão do site para a aposta escolhida.
- **Ler:** a loteria, o concurso, as regras do volante e as apostas do carrinho.

Nenhuma dessas ações sai do navegador além das que o próprio site faria com os seus cliques.

## O que os instaladores fazem

Os scripts baixam a extensão do GitHub, conferem o SHA-256 e mexem só na pasta
`extensoes-chrome/caixa-apostas-extension` do seu usuário. Não pedem administrador, não mudam a
configuração do sistema e não enviam dados. No Windows, a liberação de scripts
(`-ExecutionPolicy Bypass`) vale só para aquela execução.

## Código aberto

Todo o código está neste repositório, sob a [MPL 2.0](../LICENSE), sem arquivos minificados nem
dependências de execução. A política de segurança do manifesto só permite scripts da própria
extensão (`script-src 'self'`). O funcionamento interno está descrito na
[arquitetura](arquitetura.md).

## Encontrou um problema de segurança?

Abra um [issue](https://github.com/asantos43/caixa-apostas/issues) sem detalhes que permitam
abusar da falha, e diga como prefere ser contatado.

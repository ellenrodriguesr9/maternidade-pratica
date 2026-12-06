# Maternidade Prática

Comparador de preços para mães (começando por fraldas), com links de afiliada do Mercado Livre, da Shopee e da Amazon.

## Como funciona

- **Planilha** (Google Sheets): é o painel de controle. Cada linha é um produto (linha, tamanho, quantidade no pacote, links e ID do catálogo do Mercado Livre).
- **Robô** (`robo/atualizar.py`): roda todo dia às 06:17 pelo GitHub Actions, lê a planilha, busca os preços e grava `data/produtos.json`.
- **Site** (`index.html`): lê `data/produtos.json` e mostra o menor preço por fralda. Pode ser instalado como app no celular.

## Segredos (Settings → Secrets and variables → Actions)

| Nome | Para quê |
|---|---|
| `SHEET_ID` | id da planilha de produtos |
| `SHOPEE_APP_ID`, `SHOPEE_SECRET` | API de afiliados da Shopee |
| `ML_CLIENT_ID`, `ML_CLIENT_SECRET`, `ML_REFRESH_TOKEN` | API do Mercado Livre |
| `GH_PAT` | permite ao robô renovar o token do Mercado Livre |

Para rodar o robô na hora: aba **Actions → Atualizar preços → Run workflow**.

# Apoteose Manager — Simulador de Carnaval RJ & SP

Simulador e gerenciador do Carnaval do Rio de Janeiro e de São Paulo para jogar diretamente no navegador (computador, celular e tablet).

## Publicar e jogar online no GitHub Pages

O projeto já inclui a versão compilada pronta em `docs/` e o workflow automático de deploy. Você pode ativar de qualquer uma das duas formas:

### Opção 1 — Mais rápida (sem precisar de Actions)
1. Envie todos os arquivos deste projeto para seu repositório no GitHub (branch `main`).
2. Acesse **Settings → Pages**.
3. Em **Build and deployment → Source**, deixe **Deploy from a branch**, selecione a branch **`main`** e a pasta **`/docs`** (ou `/ (root)`, que redireciona automaticamente para `/docs/`).
4. Salve e aguarde ~1 minuto para o link ficar online.

### Opção 2 — Deploy automático com GitHub Actions
1. Envie todos os arquivos (incluindo `.github/workflows/deploy.yml`) para seu repositório no GitHub.
2. Acesse **Settings → Pages** e selecione **GitHub Actions** em **Source**.
3. Aguarde a conclusão do workflow **Deploy para GitHub Pages** na aba **Actions**.

## Rodar localmente

```bash
npm install --legacy-peer-deps
npm run dev
```

Para gerar o build de produção (atualiza `dist/` e `docs/`):

```bash
npm run build
npm run preview
```

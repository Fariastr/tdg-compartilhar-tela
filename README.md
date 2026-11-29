# TDG · Compartilhar Tela

Site de compartilhamento de tela com visual premium e sala funcional.

## Rodar

```bash
npm install
npm run dev
```

O comando sobe **duas** coisas: o site em `http://localhost:5173/` e o servidor de sinalização em `ws://localhost:8787`.

Se quiser rodar separadamente:

```bash
npm run dev:web     # só o site
npm run signal      # só a sinalização
```

## Site no ar

- **Site:** https://tdg-compartilhar-tela.gabrielfariasnh.workers.dev/
- **ADMIN:** https://tdg-compartilhar-tela.gabrielfariasnh.workers.dev/admin
- **Sinalização:** `wss://tdg-sinal.gabrielfariasnh.workers.dev`
- **API:** `https://tdg-api.gabrielfariasnh.workers.dev`
- **Código:** https://github.com/Fariastr/tdg-compartilhar-tela
- Exemplo de sala: https://tdg-compartilhar-tela.gabrielfariasnh.workers.dev/sala/TDG-R2HA

O site é um Worker com **assets estáticos** e `not_found_handling: single-page-application`, então links `/sala/XXXX` abertos diretamente funcionam. A sinalização é um segundo Worker com um **Durable Object por sala** (`worker/index.mjs`), usando WebSocket Hibernation — presença, tranca e offer/answer/ICE são replicados exatamente como no servidor local. O painel admin usa um terceiro Worker (`worker-api/index.mjs`) com banco **D1**: senha com hash, notificações, salas públicas e textos valem para todos os visitantes.

## Publicar uma atualização

Basta dar `git push` na branch `main`. O GitHub Actions (`.github/workflows/deploy.yml`) compila e publica os três Workers automaticamente. Os segredos do repositório são `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.

Para publicar manualmente:

```bash
$env:VITE_API_URL = "https://tdg-api.gabrielfariasnh.workers.dev"
$env:VITE_WS_URL = "wss://tdg-sinal.gabrielfariasnh.workers.dev"
npm run build
npm run site:deploy
npm run signal:deploy
npm run api:deploy
```

## O que já está pronto

- Home com **Compartilhe sem complicar**, Salas Públicas, **Privar**, Download (visual, "Em Desenvolvimento") e sino de notificações
- Tema dark premium, vidro transparente e tipografia limpa
- Fundos do React Bits: **Light Rays** + **Particles**
- Animações do React Bits: **Star Border** + **Ripple Distortion**
- Logo final em vidro
- Sala com captura de tela real (`getDisplayMedia`) e áudio da tela
- **Várias pessoas transmitindo ao mesmo tempo** (até 4 telas por sala)
- Tela em destaque + **coluna lateral** com as outras transmissões
- Cada participante escolhe qual transmissão fica grande — sem afetar os outros
- **Volume por transmissão** (slider e botão de silenciar)
- Controles flutuantes: transmitir/parar, copiar link, participantes, tranca/senha, qualidade e sair
- Presença real: quem está na sala e quem está transmitindo
- Nome opcional ao entrar; se não escolhido, um apelido engraçado é sorteado
- Painel admin em `/admin` (também por `/?admin=1` ou `#/admin`)
- Autenticação do painel com API compartilhada (modo local disponível como fallback)

## Como funciona a transmissão

Cada pessoa que transmite cria uma conexão **WebRTC** com cada participante. O servidor em `server/index.mjs` só entrega os convites (offer/answer/ICE), presença, tranca e qualidade — o vídeo/áudio trafega direto entre os navegadores.

Isso significa que funciona entre **pessoas e dispositivos diferentes**, desde que todos consigam alcançar o servidor de sinalização. Para testar na sua rede, abra o site pelo IP da máquina (por exemplo `http://192.168.1.10:5173/`): o client usa o mesmo host na porta `8787`.

Em HTTPS/produção, defina `VITE_WS_URL` apontando para o servidor `wss://` (veja `.env.example`). O build publicado já usa `wss://tdg-sinal.gabrielfariasnh.workers.dev`. O navegador exige `localhost` ou HTTPS para capturar a tela.

> O código de sinalização está isolado em `src/services/signal.ts` e `src/services/roomSession.ts`. Trocar WebSocket por outro provedor não mexe na tela da sala.

## Login do admin (fase atual)

Sem configuração, o login usa apenas este navegador (`localStorage`):

- Usuário abre `/admin`
- Senha inicial: `admin`
- A sessão continua após recarregar a página
- O painel tem **Sair** e troca de senha em **Segurança**

## Quando a API existir

Copie `.env.example` para `.env.local` e defina as URLs:

```env
VITE_API_URL=https://sua-api.com
VITE_WS_URL=wss://sinalizacao.seudominio.com
```

Com `VITE_API_URL`, o site usa automaticamente `ApiAuth` em `src/services/auth.ts`. Os endpoints esperados são:

| Método | Rota | Corpo | Resposta |
| --- | --- | --- | --- |
| `POST` | `/auth/login` | `{ "password": "..." }` | `{ "token": "...", "role": "admin", "expiresAt"?: number }` |
| `GET` | `/auth/session` | — | o mesmo formato acima, ou `401` |
| `POST` | `/auth/logout` | — | `204` |
| `PATCH` | `/auth/password` | `{ "currentPassword": "...", "newPassword": "..." }` | `204` |

As requisições autenticadas enviam `Authorization: Bearer <token>`.
Se precisar de um formato diferente, altere apenas `src/services/auth.ts` — a tela do admin não muda.

> Notificações, salas e textos da home ainda usam `localStorage`.

## Próxima fase

Salas persistidas no servidor, migração dos dados do painel para a API e gravação das transmissões.

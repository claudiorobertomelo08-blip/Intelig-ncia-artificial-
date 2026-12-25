# Guia Técnico de Infraestrutura Privada — Ollama + Qwen 3:8B (`qwen3:8b`)

- **Produto:** GX-IA-EX — Inteligência Própria (Grupo X Soluções Tecnológicas de Impacto)
- **Fase:** Missão 02 — Preparação Técnica (nenhuma infraestrutura externa instalada, contratada ou orçada nesta missão)
- **Aviso obrigatório:** **todos os valores de hardware abaixo são estimativas técnicas de referência**, não inventário de infraestrutura existente nem autorização de compra/gasto. As medições definitivas dependem da execução real (`P-GX-08`).

---

## 1. Requisitos estimados de hardware (EXCLUSIVAMENTE estimativas)

| Perfil | CPU (estimativa) | RAM do sistema (estimativa) | GPU / VRAM (estimativa) | Armazenamento SSD (estimativa) | Perfil de uso esperado |
|---|---|---|---|---|---|
| **Mínimo (validação sintética em CPU)** | 8 vCPUs modernas (AVX2/AVX-512) | 16 GB | Sem GPU dedicada (inferência lenta em CPU) | 30 GB livres (SO + Ollama + `qwen3:8b` quantizado) | Apenas testes funcionais curtos e diagnóstico; **não recomendado** para carga concorrente |
| **Recomendado (homologação privada leve)** | 8–12 vCPUs | 32 GB | GPU com **12 GB a 16 GB VRAM** (ex.: classe NVIDIA L4 / RTX 4060 Ti 16 GB / equivalente) | 60–100 GB NVMe | Inferência fluida em `qwen3:8b` (quantização padrão ~4 bits ~5,2 GB + contexto e folga operacional) |
| **Folga operacional (múltiplas tarefas sintéticas/concorrentes)** | 16 vCPUs | 64 GB | GPU com **24 GB VRAM** ou superior | 150 GB NVMe | Maior margem para contexto amplo, concorrência controlada e logs externos futuros |

*Observação:* o artefato `qwen3:8b` quantizado padrão no Ollama ocupa aproximadamente 5 GB em disco (estimativa; conferir tamanho e digest exatos no momento do pull e validar juridicamente em `P-GX-07`).

---

## 2. Instalação oficial do Ollama (ambiente privado aprovado pelo fundador)

1. Utilizar sistema operacional Linux servidor (ex.: Ubuntu LTS) atualizado em rede privada sem IP público exposto na porta do Ollama.
2. Instalar exclusivamente a partir do canal oficial do Ollama (verificando checksum/assinatura da release antes da execução).
3. Fixar a versão instalada e registrar o valor retornado por `GET http://127.0.0.1:11434/api/version`.
4. Configurar o serviço systemd com usuário dedicado sem privilégios administrativos e bind restrito ao loopback ou interface privada:

```ini
[Service]
Environment="OLLAMA_HOST=127.0.0.1:11434"
Environment="OLLAMA_KEEP_ALIVE=10m"
Environment="OLLAMA_NUM_PARALLEL=2"
Environment="OLLAMA_MAX_LOADED_MODELS=1"
```

---

## 3. Obtenção e registro do modelo de referência (`qwen3:8b`)

```bash
# Executar apenas após conferência jurídica/licença (P-GX-07)
ollama pull qwen3:8b

# Registrar lista e digest exato do artefato obtido
ollama list
ollama show qwen3:8b --modelfile
```

- Registrar em ata técnica: versão do Ollama, nome completo/tag do modelo, `digest` SHA-256 reportado por `/api/tags`, licença conferida e perfil de hardware real.
- Não substituir `qwen3:8b` sem justificativa técnica e nova decisão expressa do fundador.

---

## 4. Rede privada e proteção do serviço

1. **Nunca expor a porta `11434` à internet pública.**
2. Se Ollama e GX-IA-EX estiverem na mesma máquina: manter `OLLAMA_HOST=127.0.0.1:11434`.
3. Se estiverem em hosts privados distintos:
   - Usar VLAN/VPC privada e firewall liberando `11434/tcp` **apenas** a partir do IP interno do servidor da GX-IA-EX.
   - Preferir túnel privado autenticado ou proxy interno com TLS mútuo (mTLS).
   - Adicionar explicitamente o IP privado ou hostname interno em `GX_OLLAMA_ALLOWLIST`.
4. No proxy de borda da GX-IA-EX, bloquear qualquer encaminhamento direto para `/ollama/*`, `/api/generate`, `/api/chat` ou `/api/tags` (além do bloqueio já existente na aplicação — `RN-GX-160`).
5. Desabilitar redirecionamentos HTTP no serviço interno (o adaptador da Camada 06 já rejeita `3xx`).

---

## 5. Conexão com a GX-IA-EX

Configurar fora do código-fonte (em `.env` privado ou gerenciador de segredos):

```bash
GX_ENV="homologacao"
GX_RUNTIME_MODE="ollama"
OLLAMA_BASE_URL="http://127.0.0.1:11434"
OLLAMA_MODEL="qwen3:8b"
GX_OLLAMA_ALLOWLIST="127.0.0.1,localhost,::1"
GX_OLLAMA_ALLOWED_PORTS="11434"
GX_INTERACTIVE_TIMEOUT_MS="15000"
GX_ASYNC_TIMEOUT_MS="45000"
GX_ALLOW_SIMULATION="false"
```

*Nota:* enquanto não houver provedor corporativo real de autenticação de operadores (`homologadoParaProducao = true`), `GX_ENV="producao"` permanece bloqueado automaticamente (*fail-closed*).

---

## 6. Procedimento de diagnóstico e validação real

1. Executar a verificação de integração real (opt-in, somente dados sintéticos):

```bash
GX_RUN_LIVE_OLLAMA_TESTS=true \
OLLAMA_BASE_URL="http://127.0.0.1:11434" \
npm run test:gx:live
```

2. Ou acionar pelo console técnico autenticado (aba **Runtime e qualidade**):
   - **Executar diagnóstico real** (marcando *Tentar sonda real de inferência*): verifica `DG-01` (política de endpoint), `DG-02` (`/api/tags`), `DG-03` (`/api/version`), `DG-04` (presença e digest de `qwen3:8b`), `DG-05` (sonda JSON real) e `DG-06` (política de degradação).
   - **Executar no Ollama real** (bateria `gx-quality-v1`, casos `Q-01` a `Q-10`).
3. Validar testes negativos de resiliência em ambiente privado:
   - Parar temporariamente o serviço Ollama e confirmar retorno `indisponivel`, abertura do circuit breaker e ausência de queda do processo da GX-IA-EX.
   - Reiniciar o serviço e confirmar recuperação controlada após cooldown ou reset manual autorizado.

---

## 7. Critérios objetivos de aceitação para sair desta etapa

- [ ] `DG-01` a `DG-06` aprovados contra daemon Ollama privado real.
- [ ] Digest SHA-256 e licença do artefato `qwen3:8b` registrados e aprovados (`P-GX-07`).
- [ ] Porta `11434` comprovadamente inacessível fora da rede privada.
- [ ] Bateria sintética `gx-quality-v1` executada com `inferencia_real_qwen: true` e limiares revisados pelo fundador (`P-GX-06`).
- [ ] Queda, timeout e resposta inválida do Ollama testados sem derrubar o núcleo nem acionar ferramentas.
- [ ] Latência e consumo real de RAM/VRAM/CPU documentados (`P-GX-08`) antes de qualquer decisão de gasto ou produção.

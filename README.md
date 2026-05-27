# Blua

Pitch site para o **Blua** — agente de IA voltado para healthcare, integrado a um anel inteligente que captura dados biométricos em tempo real (batimentos, SpO2, sono, passos, calorias).

## Stack

- HTML / CSS / Vanilla JS
- GSAP + ScrollTrigger (transições cinematográficas)
- Assets em `screenshots/` e `uploads/`

## Estrutura

```
.
├── Blua Pitch.html       # Página principal do pitch
├── main.js               # Lógica principal + GSAP
├── ring.js               # Render/animação do anel
├── styles.css            # Estilos
├── tweaks.jsx            # Componentes auxiliares
├── tweaks-panel.jsx      # Painel de ajustes
├── screenshots/          # Mockups e visuais
└── uploads/              # Mídia adicional
```

## Rodar localmente

```bash
# qualquer servidor estático serve
python3 -m http.server 8000
# abre http://localhost:8000/Blua%20Pitch.html
```

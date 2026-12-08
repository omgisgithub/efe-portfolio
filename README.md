# efe.works

Personal portfolio of Efe Seyhan, Vienna — [efe.works](https://www.efe.works/) ([English](https://www.efe.works/en/)).

![Efe Seyhan — portfolio](img/og-en.jpg)

## How the sky works

No WebGL and no JS libraries. One painted sky video packs both the footage (top two-thirds of the frame) and its cloud mask (bottom-left third, half resolution) into the same video frame so the two stay frame-locked:

1. **Sky** — the painted cloud footage drawn to a 2D `<canvas>` behind the headline.
2. **Text** — live, selectable HTML typography (`Newsreader` + `Schibsted Grotesk`).
3. **Mask** — the cloud silhouette from the same frame composited over the text so clouds pass in front of the letters.

The same pipeline drives the opening hero, the interactive layer breakdown on the page, and the Bernardo Bellotto Vienna panorama in the footer.

## Featured work

- **[uslovie](https://uslovie.efe.works/)** — landing page for Vienna EPM maths prep courses (procedural Blender scene, scroll transition from exam desk to live HTML).
- **[Pitchside](https://pitchside.efe.works/)** — Rust + egui desktop terminal for Polymarket live football markets, plus an editorial newspaper site with an interactive replay terminal.
- **[Aruaq](https://aruaq.efe.works/)** — dark event page for Almaty using depth-map lighting and 1-bit dithering ([case study](https://aruaq.efe.works/case)).
- **[SLOPOLY](https://slopoly.efe.works/)** — AI-bubble parody board game in framework-free TypeScript and Cloudflare Durable Objects.

## Local preview

Static site — serve the repository root directly:

```bash
python3 -m http.server 8000
```

## Credits

- **Vienna panorama:** Bernardo Bellotto, *Vienna Viewed from the Belvedere Palace*, c. 1760, KHM Vienna, public domain.
- **Clouds:** *"Wolken über Hof (Saale)"* by PantheraLeo1359531, Wikimedia Commons, CC BY 4.0, repainted.

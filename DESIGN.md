---
name: Notyx Edu
description: Consola Académica Editorial & Táctil para seguimiento escolar y gamificación
stitchProjectId: "2021917517416604210"
stitchDesignSystem: "assets/15225389790211875878"
colors:
  paper-base: "#F6F5F0"
  inset-ledger: "#EFECE4"
  sidebar-cream: "#FBF9F5"
  plaque-white: "#FFFFFF"
  border-stone: "#E2DEC9"
  border-stone-strong: "#D5D0BC"
  ink-primary: "#14171F"
  ink-secondary: "#475063"
  ink-muted: "#6E7687"
  primary-indigo: "#3730A3"
  primary-navy: "#2B3A67"
  emerald-surgical: "#059669"
  amber-seal: "#D97706"
  crimson-signal: "#DC2626"
typography:
  display:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    tracking: "-0.025em"
  body:
    fontFamily: "'Plus Jakarta Sans', sans-serif"
  data:
    fontFamily: "'JetBrains Mono', monospace"
    fontVariantNumeric: "tabular-nums"
rounded:
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
---

# Design System: Notyx Edu — "Consola Académica Editorial & Táctil"

**Stitch Project ID:** `2021917517416604210`

## 1. Visual Theme & Atmosphere
Una consola académica diseñada con la claridad física de un libro de actas moderno y la respuesta táctil de un instrumento de precisión. Rechaza los fondos azulados genéricos y los bordes excesivamente redondeados (`rounded-[40px]`) en favor de papel técnico cálido (`#F6F5F0`), ledgers rebajados (`#EFECE4`), placas blancas de lectura nítida (`#FFFFFF`) delimitadas por filetes piedra cálida (`1px solid #E2DEC9`) y tinta carbón de altísimo contraste (`#14171F`).

## 2. Color Palette & Roles
- **Papel Técnico Cálido (`#F6F5F0`)**: Lienzo base de todas las vistas para evitar fatiga en proyectores y pantallas móviles.
- **Ledger Rebajado (`#EFECE4`)**: Superficie de barras segmentadas, cabeceras de tablas, paneles de filtros y barras de progreso vacías.
- **Crema Lateral (`#FBF9F5`)**: Barra lateral de navegación docente y estudiantil.
- **Tinta Carbón (`#14171F`) & Grafito (`#475063`)**: Tipografía primaria y secundaria con contraste WCAG AA/AAA garantizado.
- **Índigo Académico (`#3730A3`)**: Acento institucional para acciones principales, controles activos y autoridad docente.
- **Esmeralda Quirúrgico (`#059669`)**: Asistencias presentes, estados en vivo, aprobados y enlaces habilitados.
- **Ámbar Sello (`#D97706`)**: Notyx Coins, rachas, llegadas tarde y avisos preventivos.
- **Carmesí Señal (`#DC2626`)**: Ausencias, estudiantes en riesgo y alertas de bloqueo o error.

## 3. Typography Rules
- **Títulos y Display (`Bricolage Grotesque`)**: Pesos 600–800, tracking `-0.025em`, `text-wrap: balance`. Sin gradientes en texto.
- **Interfaz y Lectura (`Plus Jakarta Sans`)**: Pesos 400–700, `text-wrap: pretty`, cuerpo entre 14px–16px.
- **Cifras, Notas, DNI y Códigos (`JetBrains Mono`)**: Obligatorio `font-variant-numeric: tabular-nums` en tablas, notas, porcentajes, códigos de clase, monedas y temporizadores.

## 4. Component Stylings & Concentric Geometry
- **Tarjetas y Placas**: Radio `16px` (`rounded-2xl`), borde `1px solid #E2DEC9`, sombra vertical sutil `0 2px 6px rgba(20, 23, 31, 0.04)`. Prohibido anidar tarjetas con doble sombra.
- **Sub-paneles y Controles Segmentados**: Radio `12px` (`rounded-xl`).
- **Botones táctiles y Celdas**: Radio `8px–10px` (`rounded-lg` / `rounded-xl`), transiciones explícitas (`transition-colors`, `transition-transform`, `transition-shadow` de 150–200ms) con compresión `active:scale-[0.98]`.
- **Tarjetas 3D y Tienda**: Se respeta la colección de skins y rarezas de `StudentCard` y `ShopCard`, enmarcadas dentro de vitrinas limpias con radios `16px`.
